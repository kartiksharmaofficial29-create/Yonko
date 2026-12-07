"""
Strict State Machine for Ticket Status Lifecycle Transitions.
Enforces auditable workflows and prevents invalid state transitions.
"""
from typing import Set, Tuple
from django.utils import timezone
from .models import TicketStatus, TicketEventType

ALLOWED_TRANSITIONS: Set[Tuple[str, str]] = {
    (TicketStatus.OPEN, TicketStatus.UNDER_REVIEW),
    (TicketStatus.OPEN, TicketStatus.ASSIGNED),
    (TicketStatus.OPEN, TicketStatus.CLOSED),
    (TicketStatus.OPEN, TicketStatus.CANCELLED),
    (TicketStatus.UNDER_REVIEW, TicketStatus.ASSIGNED),
    (TicketStatus.UNDER_REVIEW, TicketStatus.CLOSED),
    (TicketStatus.UNDER_REVIEW, TicketStatus.CANCELLED),
    (TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS),
    (TicketStatus.ASSIGNED, TicketStatus.ON_HOLD),
    (TicketStatus.ASSIGNED, TicketStatus.CLOSED),
    (TicketStatus.ASSIGNED, TicketStatus.CANCELLED),
    (TicketStatus.IN_PROGRESS, TicketStatus.ON_HOLD),
    (TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED),
    (TicketStatus.IN_PROGRESS, TicketStatus.CLOSED),
    (TicketStatus.IN_PROGRESS, TicketStatus.CANCELLED),
    (TicketStatus.ON_HOLD, TicketStatus.IN_PROGRESS),
    (TicketStatus.ON_HOLD, TicketStatus.CLOSED),
    (TicketStatus.ON_HOLD, TicketStatus.CANCELLED),
    (TicketStatus.RESOLVED, TicketStatus.CLOSED),
}

class InvalidTransitionError(Exception):
    def __init__(self, from_status: str, to_status: str, reason: str = ""):
        msg = f"Cannot transition ticket from '{from_status}' to '{to_status}'."
        if reason:
            msg += f" {reason}"
        super().__init__(msg)
        self.from_status = from_status
        self.to_status = to_status
        self.reason = reason


class TicketStateMachine:
    @classmethod
    def can_transition(cls, from_status: str, to_status: str) -> bool:
        return (from_status, to_status) in ALLOWED_TRANSITIONS

    @classmethod
    def validate_transition(cls, ticket, to_status: str, user, resolution_note: str = None):
        from_status = ticket.status

        # 1. State machine transition validity check
        if not cls.can_transition(from_status, to_status):
            allowed = [t[1] for t in ALLOWED_TRANSITIONS if t[0] == from_status]
            allowed_str = ", ".join(allowed) if allowed else "None (terminal state)"
            raise InvalidTransitionError(
                from_status,
                to_status,
                reason=f"Allowed transitions from '{from_status}': {allowed_str}."
            )

        # 2. Role-based transition permissions check
        if user.role == 'technician':
            # Technicians can only transition Assigned -> In Progress -> Resolved, or On Hold
            if to_status not in [TicketStatus.IN_PROGRESS, TicketStatus.ON_HOLD, TicketStatus.RESOLVED]:
                raise InvalidTransitionError(
                    from_status,
                    to_status,
                    reason="Technicians are not authorized to perform this transition."
                )

        if to_status == TicketStatus.CLOSED and user.role not in ['supervisor', 'admin']:
            raise InvalidTransitionError(
                from_status,
                to_status,
                reason="Only a Supervisor or Admin can close a resolved ticket."
            )

        # 3. Resolution note validation
        if to_status == TicketStatus.RESOLVED:
            if not resolution_note or not resolution_note.strip():
                raise InvalidTransitionError(
                    from_status,
                    to_status,
                    reason="A resolution note is strictly required when marking a ticket as Resolved."
                )

    @classmethod
    def apply_transition(cls, ticket, to_status: str, user, note: str = None, resolution_note: str = None):
        cls.validate_transition(ticket, to_status, user, resolution_note=resolution_note)

        from_status = ticket.status
        now = timezone.now()

        ticket.status = to_status

        # Timestamp triggers
        if to_status == TicketStatus.IN_PROGRESS and not ticket.started_at:
            ticket.started_at = now
        elif to_status == TicketStatus.RESOLVED:
            ticket.resolved_at = now
            ticket.resolution_note = resolution_note
        elif to_status == TicketStatus.CLOSED:
            ticket.closed_at = now

        ticket.save()

        # Audit event record
        event_type = TicketEventType.STATUS_CHANGED
        if to_status == TicketStatus.RESOLVED:
            event_type = TicketEventType.RESOLVED
        elif to_status == TicketStatus.CLOSED:
            event_type = TicketEventType.CLOSED
        elif to_status == TicketStatus.CANCELLED:
            event_type = TicketEventType.CANCELLED

        from .models import TicketEvent
        event = TicketEvent.objects.create(
            ticket=ticket,
            actor=user,
            event_type=event_type,
            from_status=from_status,
            to_status=to_status,
            note=note or (f"Status changed to {to_status}" if not resolution_note else resolution_note),
        )

        try:
            from apps.analytics.services import AnalyticsService, NotificationService
            action_name = f"ticket_{to_status}"
            desc = f"Work order {ticket.ticket_number} transitioned from {from_status} to {to_status}."
            if resolution_note:
                desc += f" Resolution: {resolution_note[:100]}"
            elif note:
                desc += f" Note: {note[:100]}"
            AnalyticsService.record_activity(
                organization=ticket.organization,
                actor=user,
                action=action_name,
                description=desc,
                target_type='ticket',
                target_id=str(ticket.id),
                metadata={
                    'ticket_number': ticket.ticket_number,
                    'from_status': from_status,
                    'to_status': to_status,
                    'resolution_note': resolution_note,
                }
            )
            NotificationService.notify_ticket_transition(
                ticket=ticket,
                from_status=from_status,
                to_status=to_status,
                actor=user,
                note=resolution_note or note,
            )
        except Exception:
            pass

        return ticket, event
