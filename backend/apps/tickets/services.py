"""
Ticket Management Service Layer.
Handles technician assignment, audit events, notes, and semantic similarity queries.
"""
from django.db import transaction
from django.utils import timezone
from apps.nlp_engine.embeddings import EmbeddingService
from apps.technicians.models import TechnicianProfile, AvailabilityStatus
from apps.technicians.services import TechnicianMatchingService
from .models import Ticket, TicketEvent, TicketStatus, TicketEventType
from .state_machine import TicketStateMachine, InvalidTransitionError

class TicketService:
    @classmethod
    def assign_technician(cls, ticket: Ticket, technician_profile: TechnicianProfile, actor, note: str = "") -> Ticket:
        """
        Assigns or reassigns technician to a ticket.
        Updates status to ASSIGNED, creates TicketEvent, and timestamps assignment.
        """
        is_reassignment = bool(ticket.assigned_technician and ticket.assigned_technician != technician_profile)

        with transaction.atomic():
            old_technician_name = ticket.assigned_technician.user.full_name if ticket.assigned_technician else "None"
            ticket.assigned_technician = technician_profile
            ticket.assigned_at = timezone.now()

            # Transition status to assigned if currently open or under_review
            if ticket.status in [TicketStatus.OPEN, TicketStatus.UNDER_REVIEW]:
                ticket.status = TicketStatus.ASSIGNED

            ticket.save()

            event_type = TicketEventType.REASSIGNED if is_reassignment else TicketEventType.ASSIGNED
            event_note = (
                f"Reassigned from {old_technician_name} to {technician_profile.user.full_name}."
                if is_reassignment
                else f"Assigned to {technician_profile.user.full_name}."
            )
            if note:
                event_note += f" Note: {note}"

            TicketEvent.objects.create(
                ticket=ticket,
                actor=actor,
                event_type=event_type,
                to_status=ticket.status,
                note=event_note,
                metadata={
                    "technician_id": technician_profile.id,
                    "technician_name": technician_profile.user.full_name,
                }
            )

        try:
            from apps.analytics.services import AnalyticsService, NotificationService
            AnalyticsService.record_activity(
                organization=ticket.organization,
                actor=actor,
                action='technician_assigned' if not is_reassignment else 'technician_reassigned',
                description=f"Work order {ticket.ticket_number} assigned to technician {technician_profile.user.full_name}.",
                target_type='ticket',
                target_id=str(ticket.id),
                metadata={'technician_id': technician_profile.id, 'technician_name': technician_profile.user.full_name}
            )
            NotificationService.notify_ticket_assigned(
                ticket=ticket,
                technician_profile=technician_profile,
                actor=actor,
                is_reassignment=is_reassignment,
            )
        except Exception:
            pass

        return ticket

    @classmethod
    def transition_status(
        cls,
        ticket: Ticket,
        to_status: str,
        actor,
        note: str = None,
        resolution_note: str = None
    ) -> Ticket:
        """
        Transitions ticket status through TicketStateMachine.
        """
        with transaction.atomic():
            ticket, _ = TicketStateMachine.apply_transition(
                ticket=ticket,
                to_status=to_status,
                user=actor,
                note=note,
                resolution_note=resolution_note,
            )
        return ticket

    @classmethod
    def add_work_note(cls, ticket: Ticket, actor, note: str) -> TicketEvent:
        """
        Adds work note / audit event to ticket.
        """
        event = TicketEvent.objects.create(
            ticket=ticket,
            actor=actor,
            event_type=TicketEventType.NOTE_ADDED,
            note=note,
        )

        try:
            from apps.analytics.services import AnalyticsService, NotificationService
            AnalyticsService.record_activity(
                organization=ticket.organization,
                actor=actor,
                action='note_added',
                description=f"Work note recorded on ticket {ticket.ticket_number}: {note[:80]}",
                target_type='ticket',
                target_id=str(ticket.id),
                metadata={'note_preview': note[:100]}
            )
            NotificationService.notify_ticket_note(ticket=ticket, actor=actor, note=note)
        except Exception:
            pass

        return event

    @classmethod
    def get_similar_tickets(cls, ticket: Ticket, top_k: int = 5):
        """
        Finds semantically similar historical resolved tickets within the same company.
        """
        historical = (
            Ticket.objects.filter(organization=ticket.organization)
            .exclude(id=ticket.id)
            .select_related('machine')
            .values('id', 'ticket_number', 'description', 'category', 'status', 'machine__name')[:30]
        )

        historical_formatted = [
            {
                "id": t['id'],
                "ticket_number": t['ticket_number'],
                "raw_text": t['description'],
                "final_category": t['category'],
                "machine_name": t['machine__name'],
            }
            for t in historical
        ]

        emb = EmbeddingService()
        return emb.find_similar_fault_reports(ticket.description, historical_formatted, top_k=top_k)

    @classmethod
    def get_technician_recommendations(cls, ticket: Ticket):
        """
        Computes explainable technician ranking for this ticket within the same company.
        """
        component = None
        if ticket.fault_report_id and isinstance(ticket.fault_report.nlp_result, dict):
            component = (ticket.fault_report.nlp_result.get("extracted") or {}).get("component")
        matcher = TechnicianMatchingService()
        return matcher.match_technicians(
            category=ticket.category,
            machine_type=ticket.machine.machine_type,
            component=component,
            report_text=f"{ticket.title} {ticket.description}".strip(),
            top_k=10,
            organization=ticket.organization,
        )

    @classmethod
    def get_audit_report(cls, ticket: Ticket, requested_by=None) -> dict:
        """
        Builds a complete chronological audit dossier for a ticket from initial fault report
        through triage, dispatch, work notes, resolution, and archive closure.
        """
        from apps.analytics.models import ActivityLog
        from django.db.models import Q

        ticket = (
            Ticket.objects.select_related(
                'organization',
                'machine',
                'created_by',
                'assigned_technician__user',
                'fault_report__reported_by',
            )
            .prefetch_related('assigned_technician__skills', 'events__actor', 'fault_report__images')
            .get(pk=ticket.pk)
        )

        def _hours_between(start_dt, end_dt):
            if not start_dt or not end_dt:
                return None
            return round(max(0.0, (end_dt - start_dt).total_seconds() / 3600.0), 2)

        events_qs = ticket.events.select_related('actor').order_by('created_at', 'id')
        events_list = [
            {
                'id': ev.id,
                'timestamp': ev.created_at.isoformat() if ev.created_at else None,
                'actor_name': ev.actor.full_name if ev.actor else 'System',
                'actor_role': ev.actor.role if ev.actor else 'system',
                'event_type': ev.event_type,
                'event_type_label': ev.get_event_type_display(),
                'from_status': ev.from_status,
                'to_status': ev.to_status,
                'note': ev.note or '',
                'metadata': ev.metadata or {},
            }
            for ev in events_qs
        ]

        log_filter = Q(target_type='ticket', target_id=str(ticket.id))
        if ticket.fault_report_id:
            log_filter |= Q(target_type='fault_report', target_id=str(ticket.fault_report_id))

        activity_logs = [
            {
                'id': log.id,
                'timestamp': log.created_at.isoformat() if log.created_at else None,
                'actor_name': log.actor_name,
                'actor_role': log.actor_role,
                'action': log.action,
                'description': log.description,
                'target_type': log.target_type,
                'target_id': log.target_id,
                'metadata': log.metadata or {},
            }
            for log in ActivityLog.objects.filter(organization=ticket.organization).filter(log_filter).order_by('created_at', 'id')
        ]

        report = ticket.fault_report
        checklist = []
        if report and isinstance(report.nlp_result, dict):
            checklist = report.nlp_result.get('recommended_checklist') or []

        tech = ticket.assigned_technician
        return {
            'organization_name': ticket.organization.name if ticket.organization else 'WAPOL Operations',
            'generated_at': timezone.now().isoformat(),
            'generated_by': {
                'name': getattr(requested_by, 'full_name', None) or 'Authorized Operator',
                'role': getattr(requested_by, 'role', None) or 'system',
            },
            'ticket': {
                'id': ticket.id,
                'ticket_number': ticket.ticket_number,
                'title': ticket.title,
                'description': ticket.description,
                'category': ticket.category,
                'priority': ticket.priority,
                'status': ticket.status,
                'resolution_note': ticket.resolution_note or '',
                'created_at': ticket.created_at.isoformat() if ticket.created_at else None,
                'assigned_at': ticket.assigned_at.isoformat() if ticket.assigned_at else None,
                'started_at': ticket.started_at.isoformat() if ticket.started_at else None,
                'resolved_at': ticket.resolved_at.isoformat() if ticket.resolved_at else None,
                'closed_at': ticket.closed_at.isoformat() if ticket.closed_at else None,
                'created_by_name': ticket.created_by.full_name if ticket.created_by else 'System',
                'created_by_role': ticket.created_by.role if ticket.created_by else 'system',
                'assigned_technician_name': tech.user.full_name if tech and tech.user else None,
                'assigned_technician_code': tech.employee_code if tech else None,
                'assigned_technician_area': tech.service_area if tech else None,
                'assigned_technician_skills': [s.name for s in tech.skills.all()] if tech else [],
            },
            'metrics': {
                'response_time_hours': _hours_between(ticket.created_at, ticket.assigned_at),
                'active_work_hours': _hours_between(ticket.started_at or ticket.assigned_at, ticket.resolved_at),
                'total_turnaround_hours': _hours_between(ticket.created_at, ticket.closed_at or ticket.resolved_at),
                'event_count': len(events_list),
                'activity_log_count': len(activity_logs),
            },
            'machine': {
                'id': ticket.machine.id,
                'name': ticket.machine.name,
                'machine_type': ticket.machine.machine_type,
                'model_number': ticket.machine.model_number or '',
                'serial_number': ticket.machine.serial_number or '',
                'location': ticket.machine.location,
                'criticality': ticket.machine.criticality,
                'status': ticket.machine.status,
            } if ticket.machine else None,
            'fault_report': {
                'id': report.id,
                'raw_text': report.raw_text,
                'normalized_text': report.normalized_text or '',
                'extraction_confidence': report.extraction_confidence,
                'supervisor_notes': report.supervisor_notes or '',
                'reported_by_name': report.reported_by.full_name if report.reported_by else 'Supervisor',
                'created_at': report.created_at.isoformat() if report.created_at else None,
                'evidence_images': [
                    {
                        'id': img.id,
                        'original_filename': img.original_filename,
                        'uploaded_at': img.uploaded_at.isoformat() if img.uploaded_at else None,
                    }
                    for img in report.images.all()
                ],
                'recommended_checklist': checklist,
            } if report else None,
            'events': events_list,
            'activity_logs': activity_logs,
        }
