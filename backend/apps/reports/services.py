"""
Service Layer for Fault Reports and NLP Triage Coordination.
"""
import logging
from typing import Dict, Any, List
from django.db import transaction
from django.conf import settings
from apps.common.utils import generate_ticket_number
from apps.common.validators import sanitize_and_reencode_image
from apps.nlp_engine.pipeline import NLPPipeline
from .models import FaultReport, EvidenceImage, NLPAnalysisLog, FaultReportStatus

logger = logging.getLogger(__name__)

class ReportService:
    def __init__(self):
        self.pipeline = NLPPipeline()

    def create_report(
        self,
        machine,
        reported_by,
        raw_text: str,
        image_files: List = None
    ) -> FaultReport:
        org = reported_by.organization or machine.organization
        if not org:
            raise ValueError("Reporter must belong to an active company workspace.")
        with transaction.atomic():
            report = FaultReport.objects.create(
                organization=org,
                machine=machine,
                reported_by=reported_by,
                raw_text=raw_text,
                status=FaultReportStatus.DRAFT,
            )

            if image_files:
                for img in image_files[:3]:
                    sanitized_file, orig_name = sanitize_and_reencode_image(img)
                    EvidenceImage.objects.create(
                        fault_report=report,
                        image=sanitized_file,
                        original_filename=orig_name,
                        uploaded_by=reported_by,
                    )

        try:
            from apps.analytics.services import AnalyticsService, NotificationService
            AnalyticsService.record_activity(
                organization=org,
                actor=reported_by,
                action='report_created',
                description=f"Fault report #{report.id} created for machine {machine.name}.",
                target_type='fault_report',
                target_id=str(report.id),
                metadata={'machine_id': machine.id, 'machine_name': machine.name}
            )
            NotificationService.notify_fault_report_created(report=report, actor=reported_by)
        except Exception:
            pass

        return report

    def analyze_report(self, report: FaultReport, force_gemini: bool = False) -> Dict[str, Any]:
        """
        Executes NLP pipeline on fault report, records NLPAnalysisLog, and updates report state.
        """
        historical_reports = list(
            FaultReport.objects.filter(
                organization=report.organization,
                status=FaultReportStatus.CONVERTED_TO_TICKET,
            ).exclude(id=report.id).values('id', 'raw_text', 'final_category')[:20]
        )

        analysis_output = self.pipeline.analyze(
            raw_text=report.raw_text,
            machine_criticality=report.machine.criticality,
            historical_reports=historical_reports,
            force_gemini=force_gemini
        )

        # Update FaultReport record
        report.normalized_text = analysis_output.get("normalized_text")
        report.nlp_result = analysis_output
        report.extraction_confidence = analysis_output.get("confidence", 0.0)
        report.final_category = analysis_output.get("suggested_category", "unknown")
        report.final_priority = analysis_output.get("suggested_priority", "medium")
        if report.status == FaultReportStatus.DRAFT:
            report.status = FaultReportStatus.ANALYZED
        report.save()

        # Audit log in NLPAnalysisLog
        NLPAnalysisLog.objects.create(
            fault_report=report,
            engine_version="1.0.0",
            spacy_result=analysis_output.get("spacy_result", {}),
            embedding_result=analysis_output.get("embedding_result", {}),
            gemini_result=analysis_output.get("gemini_result"),
            final_result=analysis_output,
            latency_ms=analysis_output.get("latency_ms", 0),
            success=True,
        )

        try:
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=report.organization,
                actor=None,
                action='report_analyzed',
                description=f"NLP triage suggested {report.final_category}/{report.final_priority} (confidence: {report.extraction_confidence:.2f}) on report #{report.id}.",
                target_type='fault_report',
                target_id=str(report.id),
                metadata={'category': report.final_category, 'priority': report.final_priority, 'confidence': report.extraction_confidence}
            )
        except Exception:
            pass

        return analysis_output

    def convert_to_ticket(self, report: FaultReport, created_by) -> Any:
        """
        Converts reviewed fault report into formal maintenance Ticket.
        """
        from apps.tickets.models import Ticket, TicketEvent, TicketStatus, TicketEventType
        from apps.tickets.services import TicketService

        if hasattr(report, 'ticket'):
            try:
                if report.ticket:
                    raise ValueError(f"Report #{report.id} has already been converted to ticket {report.ticket.ticket_number}")
            except Exception as e:
                if isinstance(e, ValueError):
                    raise
                pass

        org = report.organization

        with transaction.atomic():
            # Generate next unique ticket number
            ticket_seq = Ticket.objects.count() + 1
            ticket_number = generate_ticket_number(sequence=ticket_seq)
            while Ticket.objects.filter(ticket_number=ticket_number).exists():
                ticket_seq += 1
                ticket_number = generate_ticket_number(sequence=ticket_seq)

            title = f"{report.machine.name}: {report.final_category.capitalize()} Issue"
            if report.nlp_result and report.nlp_result.get("extracted", {}).get("component"):
                comp = report.nlp_result["extracted"]["component"]
                title = f"{report.machine.name} - {comp.capitalize()} Failure"

            description = report.normalized_text or report.raw_text

            ticket = Ticket.objects.create(
                organization=org,
                ticket_number=ticket_number,
                fault_report=report,
                machine=report.machine,
                created_by=created_by,
                status=TicketStatus.OPEN,
                priority=report.final_priority,
                category=report.final_category,
                title=title,
                description=description,
            )

            # Record Creation Event
            TicketEvent.objects.create(
                ticket=ticket,
                actor=created_by,
                event_type=TicketEventType.CREATED,
                to_status=TicketStatus.OPEN,
                note="Ticket created from reviewed fault report.",
                metadata={"report_id": report.id, "confidence": report.extraction_confidence}
            )

            # Mark report converted
            report.status = FaultReportStatus.CONVERTED_TO_TICKET
            report.save()

        try:
            from apps.analytics.services import AnalyticsService, NotificationService
            AnalyticsService.record_activity(
                organization=org,
                actor=created_by,
                action='ticket_converted',
                description=f"Fault report #{report.id} converted into work order {ticket.ticket_number}.",
                target_type='ticket',
                target_id=str(ticket.id),
                metadata={'ticket_number': ticket.ticket_number, 'report_id': report.id}
            )
            NotificationService.notify_ticket_converted(report=report, ticket=ticket, actor=created_by)
        except Exception:
            pass

        return ticket
