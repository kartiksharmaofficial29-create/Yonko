from django.db import models
from django.conf import settings
from apps.reports.models import MaintenanceCategory, PriorityLevel

class TicketStatus(models.TextChoices):
    OPEN = 'open', 'Open'
    UNDER_REVIEW = 'under_review', 'Under Review'
    ASSIGNED = 'assigned', 'Assigned'
    IN_PROGRESS = 'in_progress', 'In Progress'
    ON_HOLD = 'on_hold', 'On Hold'
    RESOLVED = 'resolved', 'Resolved'
    CLOSED = 'closed', 'Closed'
    CANCELLED = 'cancelled', 'Cancelled'


class TicketEventType(models.TextChoices):
    CREATED = 'created', 'Created'
    ANALYZED = 'analyzed', 'Analyzed'
    REVIEWED = 'reviewed', 'Reviewed'
    ASSIGNED = 'assigned', 'Assigned'
    REASSIGNED = 'reassigned', 'Reassigned'
    STATUS_CHANGED = 'status_changed', 'Status Changed'
    NOTE_ADDED = 'note_added', 'Note Added'
    RESOLVED = 'resolved', 'Resolved'
    CLOSED = 'closed', 'Closed'
    CANCELLED = 'cancelled', 'Cancelled'


class Ticket(models.Model):
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='tickets'
    )
    ticket_number = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        help_text="Human-readable ticket identifier, e.g. RR-2026-000123"
    )
    fault_report = models.OneToOneField(
        'reports.FaultReport',
        on_delete=models.CASCADE,
        related_name='ticket'
    )
    machine = models.ForeignKey(
        'machines.Machine',
        on_delete=models.CASCADE,
        related_name='tickets'
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_tickets',
        help_text="Supervisor or Admin who converted/created the ticket"
    )
    assigned_technician = models.ForeignKey(
        'technicians.TechnicianProfile',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_tickets',
        help_text="Internal technician assigned by the Supervisor"
    )
    status = models.CharField(
        max_length=30,
        choices=TicketStatus.choices,
        default=TicketStatus.OPEN,
        db_index=True
    )
    priority = models.CharField(
        max_length=20,
        choices=PriorityLevel.choices,
        default=PriorityLevel.MEDIUM,
        db_index=True
    )
    category = models.CharField(
        max_length=20,
        choices=MaintenanceCategory.choices,
        default=MaintenanceCategory.UNKNOWN,
        db_index=True
    )
    title = models.CharField(max_length=255, help_text="Short summary title")
    description = models.TextField(help_text="Cleaned and verified issue description")
    assigned_at = models.DateTimeField(null=True, blank=True)
    started_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    resolution_note = models.TextField(null=True, blank=True, help_text="Mandatory technician summary upon resolution")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'tickets'
        verbose_name = 'Ticket'
        verbose_name_plural = 'Tickets'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.ticket_number} - {self.title} ({self.get_status_display()})"


class TicketEvent(models.Model):
    ticket = models.ForeignKey(
        Ticket,
        on_delete=models.CASCADE,
        related_name='events'
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='ticket_events'
    )
    event_type = models.CharField(
        max_length=30,
        choices=TicketEventType.choices
    )
    from_status = models.CharField(max_length=30, blank=True, null=True)
    to_status = models.CharField(max_length=30, blank=True, null=True)
    note = models.TextField(blank=True, null=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ticket_events'
        verbose_name = 'Ticket Event'
        verbose_name_plural = 'Ticket Events'
        ordering = ['created_at']

    def __str__(self):
        return f"{self.ticket.ticket_number} - {self.event_type} by {self.actor} at {self.created_at}"
