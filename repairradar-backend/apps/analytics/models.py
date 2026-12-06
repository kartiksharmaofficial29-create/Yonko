from django.db import models
from django.conf import settings

class ActivityLog(models.Model):
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='activity_logs'
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='activity_logs'
    )
    actor_name = models.CharField(max_length=255)
    actor_role = models.CharField(max_length=50)
    action = models.CharField(max_length=100, db_index=True)
    description = models.TextField()
    target_type = models.CharField(max_length=50, blank=True, null=True)
    target_id = models.CharField(max_length=50, blank=True, null=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'activity_logs'
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.actor_role.upper()}] {self.actor_name}: {self.action} ({self.created_at})"


class Notification(models.Model):
    """
    Role-scoped in-app notifications circulated across Admin, Supervisor, and Technician users
    when tickets, fault reports, work notes, or technician availability statuses change.
    """
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='sent_notifications',
    )
    actor_name = models.CharField(max_length=255, blank=True, default='System')
    actor_role = models.CharField(max_length=50, blank=True, default='system')
    title = models.CharField(max_length=200)
    message = models.TextField()
    category = models.CharField(max_length=40, default='ticket', db_index=True)
    link_url = models.CharField(max_length=255, blank=True, default='/tickets')
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['recipient', 'is_read', '-created_at'], name='notificatio_recipie_9202bc_idx'),
        ]

    def __str__(self):
        return f"To {self.recipient_id}: {self.title} ({'read' if self.is_read else 'unread'})"
