"""
Analytics and Dashboard Business Logic Service.
Aggregates ticket operational metrics, trends, and NLP performance logs.
"""
from datetime import timedelta
from collections import Counter
from django.utils import timezone
from django.db.models import Count, Avg, F, Q
from apps.tickets.models import Ticket, TicketStatus
from apps.reports.models import FaultReport, FaultReportStatus, NLPAnalysisLog
from apps.machines.models import Machine, MachineStatus
from apps.technicians.models import TechnicianProfile, AvailabilityStatus

class AnalyticsService:
    @classmethod
    def get_dashboard_summary(cls, organization=None) -> dict:
        now = timezone.now()
        overdue_threshold = now - timedelta(hours=48)

        tickets_base = Ticket.objects.filter(organization=organization) if organization else Ticket.objects.all()
        techs_base = TechnicianProfile.objects.filter(user__organization=organization) if organization else TechnicianProfile.objects.all()
        machines_base = Machine.objects.filter(organization=organization) if organization else Machine.objects.all()
        reports_base = FaultReport.objects.filter(organization=organization) if organization else FaultReport.objects.all()

        # Ticket counts
        total_tickets = tickets_base.count()
        open_tickets = tickets_base.filter(status=TicketStatus.OPEN).count()
        assigned_tickets = tickets_base.filter(status=TicketStatus.ASSIGNED).count()
        in_progress_tickets = tickets_base.filter(status=TicketStatus.IN_PROGRESS).count()
        resolved_tickets = tickets_base.filter(status__in=[TicketStatus.RESOLVED, TicketStatus.CLOSED]).count()

        # Overdue: active tickets created over 48h ago
        overdue_tickets = tickets_base.filter(
            status__in=[TicketStatus.OPEN, TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS, TicketStatus.UNDER_REVIEW],
            created_at__lt=overdue_threshold
        ).count()

        active_techs = techs_base.filter(availability=AvailabilityStatus.AVAILABLE).count()
        operational_machines = machines_base.filter(status=MachineStatus.OPERATIONAL).count()
        pending_reports = reports_base.filter(
            status__in=[FaultReportStatus.DRAFT, FaultReportStatus.ANALYZED, FaultReportStatus.UNDER_REVIEW]
        ).count()

        return {
            "total_tickets": total_tickets,
            "open_tickets": open_tickets,
            "assigned_tickets": assigned_tickets,
            "in_progress_tickets": in_progress_tickets,
            "resolved_tickets": resolved_tickets,
            "overdue_tickets": overdue_tickets,
            "active_technicians_count": active_techs,
            "operational_machines_count": operational_machines,
            "pending_reports_count": pending_reports,
        }

    @classmethod
    def get_analytics_overview(cls, days: int = 30, organization=None) -> dict:
        now = timezone.now()
        start_date = now - timedelta(days=days)

        tickets_qs = Ticket.objects.filter(created_at__gte=start_date)
        if organization:
            tickets_qs = tickets_qs.filter(organization=organization)
        total_tickets = tickets_qs.count()

        # Group by status
        status_counts = {item['status']: item['count'] for item in tickets_qs.values('status').annotate(count=Count('id'))}
        
        # Group by category
        category_counts = {item['category']: item['count'] for item in tickets_qs.values('category').annotate(count=Count('id'))}

        # Group by priority
        priority_counts = {item['priority']: item['count'] for item in tickets_qs.values('priority').annotate(count=Count('id'))}

        # Tickets trend daily for last 7 or 30 days
        daily_trend = []
        for d in range(min(days, 30)):
            day_target = (now - timedelta(days=d)).date()
            cnt = tickets_qs.filter(created_at__date=day_target).count()
            daily_trend.append({"date": day_target.isoformat(), "count": cnt})
        daily_trend.reverse()

        # Average resolution time in hours
        resolved_tickets = tickets_qs.filter(
            resolved_at__isnull=False,
            started_at__isnull=False
        )
        avg_res_hours = 0.0
        if resolved_tickets.exists():
            total_seconds = sum(
                (t.resolved_at - t.started_at).total_seconds()
                for t in resolved_tickets
                if t.resolved_at and t.started_at
            )
            avg_res_hours = round(total_seconds / (resolved_tickets.count() * 3600), 2)

        # Common symptoms and components from NLP results
        reports = FaultReport.objects.filter(created_at__gte=start_date).exclude(nlp_result={})
        if organization:
            reports = reports.filter(organization=organization)
        symptom_counter = Counter()
        component_counter = Counter()

        for r in reports:
            ext = r.nlp_result.get('extracted', {}) if isinstance(r.nlp_result, dict) else {}
            for s in ext.get('symptoms', []):
                symptom_counter[s] += 1
            if comp := ext.get('component'):
                component_counter[comp] += 1

        top_symptoms = [{"symptom": k, "count": v} for k, v in symptom_counter.most_common(5)]
        top_components = [{"component": k, "count": v} for k, v in component_counter.most_common(5)]

        return {
            "time_window_days": days,
            "total_tickets": total_tickets,
            "tickets_by_status": status_counts,
            "tickets_by_category": category_counts,
            "tickets_by_priority": priority_counts,
            "tickets_trend_daily": daily_trend,
            "avg_resolution_time_hours": avg_res_hours,
            "common_symptoms": top_symptoms,
            "common_components": top_components,
        }

    @classmethod
    def get_nlp_performance(cls, organization=None) -> dict:
        logs_qs = NLPAnalysisLog.objects.filter(fault_report__organization=organization) if organization else NLPAnalysisLog.objects.all()
        reports_qs = FaultReport.objects.filter(organization=organization) if organization else FaultReport.objects.all()
        total_logs = logs_qs.count()
        if total_logs == 0:
            return {
                "total_analyses": 0,
                "successful_analyses": 0,
                "failed_analyses": 0,
                "success_rate_percent": 100.0,
                "avg_latency_ms": 0.0,
                "avg_confidence": 0.0,
                "gemini_enriched_count": 0,
                "gemini_utilization_percent": 0.0,
                "supervisor_review_rate_percent": 100.0,
            }

        successful = logs_qs.filter(success=True).count()
        failed = total_logs - successful
        success_rate = round((successful / total_logs) * 100, 1)

        avg_latency = logs_qs.aggregate(Avg('latency_ms'))['latency_ms__avg'] or 0.0

        # Confidence from reports
        avg_confidence = reports_qs.aggregate(Avg('extraction_confidence'))['extraction_confidence__avg'] or 0.0

        gemini_count = logs_qs.filter(gemini_result__isnull=False).exclude(gemini_result={}).count()
        gemini_pct = round((gemini_count / total_logs) * 100, 1)

        # Percentage requiring review: by product boundary rule, all tickets require supervisor confirmation
        return {
            "total_analyses": total_logs,
            "successful_analyses": successful,
            "failed_analyses": failed,
            "success_rate_percent": success_rate,
            "avg_latency_ms": round(avg_latency, 1),
            "avg_confidence": round(avg_confidence, 2),
            "gemini_enriched_count": gemini_count,
            "gemini_utilization_percent": gemini_pct,
            "supervisor_review_rate_percent": 100.0,
        }

    @classmethod
    def record_activity(
        cls,
        organization,
        actor,
        action: str,
        description: str,
        target_type: str = None,
        target_id: str = None,
        metadata: dict = None
    ):
        try:
            from .models import ActivityLog

            org = organization or (getattr(actor, 'organization', None) if actor else None)
            if not org:
                return None
            actor_name = actor.full_name if (actor and hasattr(actor, 'full_name') and actor.full_name) else (str(actor) if actor else "System")
            actor_role = actor.role if (actor and hasattr(actor, 'role') and actor.role) else "system"
            user_fk = actor if (actor and hasattr(actor, 'is_authenticated') and actor.is_authenticated) else None

            return ActivityLog.objects.create(
                organization=org,
                actor=user_fk,
                actor_name=actor_name,
                actor_role=actor_role,
                action=action,
                description=description,
                target_type=target_type,
                target_id=str(target_id) if target_id else None,
                metadata=metadata or {},
            )
        except Exception:
            return None
