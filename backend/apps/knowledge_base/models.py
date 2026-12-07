from django.db import models
from django.conf import settings
from apps.reports.models import MaintenanceCategory

class KnowledgeBaseItem(models.Model):
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='kb_items'
    )
    category = models.CharField(
        max_length=20,
        choices=MaintenanceCategory.choices,
        db_index=True
    )
    title = models.CharField(max_length=255)
    content = models.TextField(help_text="Standard inspection guidance and safety protocols")
    checklist = models.JSONField(
        default=list,
        help_text="List of generic inspection checklist action strings"
    )
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_kb_items'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'knowledge_base_items'
        verbose_name = 'Knowledge Base Item'
        verbose_name_plural = 'Knowledge Base Items'
        ordering = ['category', 'title']

    def __str__(self):
        return f"[{self.get_category_display()}] {self.title}"
