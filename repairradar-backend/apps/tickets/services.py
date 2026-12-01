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
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=ticket.organization,
                actor=actor,
                action='technician_assigned' if not is_reassignment else 'technician_reassigned',
                description=f"Work order {ticket.ticket_number} assigned to technician {technician_profile.user.full_name}.",
                target_type='ticket',
                target_id=str(ticket.id),
                metadata={'technician_id': technician_profile.id, 'technician_name': technician_profile.user.full_name}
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
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=ticket.organization,
                actor=actor,
                action='note_added',
                description=f"Work note recorded on ticket {ticket.ticket_number}: {note[:80]}",
                target_type='ticket',
                target_id=str(ticket.id),
                metadata={'note_preview': note[:100]}
            )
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
        matcher = TechnicianMatchingService()
        return matcher.match_technicians(
            category=ticket.category,
            machine_type=ticket.machine.machine_type,
            report_text=ticket.description,
            top_k=5,
            organization=ticket.organization,
        )
