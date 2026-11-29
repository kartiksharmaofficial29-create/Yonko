from django.db import models
from django.conf import settings

class FaultReportStatus(models.TextChoices):
    DRAFT = 'draft', 'Draft'
    ANALYZED = 'analyzed', 'Analyzed'
    UNDER_REVIEW = 'under_review', 'Under Review'
    CONVERTED_TO_TICKET = 'converted_to_ticket', 'Converted to Ticket'
    DISCARDED = 'discarded', 'Discarded'


class MaintenanceCategory(models.TextChoices):
    MECHANICAL = 'mechanical', 'Mechanical'
    ELECTRICAL = 'electrical', 'Electrical'
    HYDRAULIC = 'hydraulic', 'Hydraulic'
    PNEUMATIC = 'pneumatic', 'Pneumatic'
    UNKNOWN = 'unknown', 'Unknown'


class PriorityLevel(models.TextChoices):
    LOW = 'low', 'Low'
    MEDIUM = 'medium', 'Medium'
    HIGH = 'high', 'High'
    URGENT = 'urgent', 'Urgent'
    CRITICAL = 'critical', 'Critical'


class FaultReport(models.Model):
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='fault_reports'
    )
    machine = models.ForeignKey(
        'machines.Machine',
        on_delete=models.CASCADE,
        related_name='fault_reports'
    )
    reported_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='fault_reports',
        limit_choices_to={'role__in': ['supervisor', 'admin']}
    )
    raw_text = models.TextField(help_text="Original free-text fault report entered by the supervisor")
    normalized_text = models.TextField(blank=True, null=True, help_text="Preprocessed, cleaned text")
    status = models.CharField(
        max_length=30,
        choices=FaultReportStatus.choices,
        default=FaultReportStatus.DRAFT,
        db_index=True
    )
    nlp_result = models.JSONField(
        default=dict,
        blank=True,
        help_text="Full structured NLP analysis payload containing suggested fields, checklist, and explanation"
    )
    extraction_confidence = models.FloatField(
        default=0.0,
        help_text="NLP extraction confidence score from 0.0 to 1.0"
    )
    final_category = models.CharField(
        max_length=20,
        choices=MaintenanceCategory.choices,
        default=MaintenanceCategory.UNKNOWN,
        db_index=True,
        help_text="Category confirmed by Supervisor"
    )
    final_priority = models.CharField(
        max_length=20,
        choices=PriorityLevel.choices,
        default=PriorityLevel.MEDIUM,
        db_index=True,
        help_text="Priority level confirmed by Supervisor"
    )
    supervisor_notes = models.TextField(blank=True, null=True, help_text="Supervisor review annotations or adjustments")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'fault_reports'
        verbose_name = 'Fault Report'
        verbose_name_plural = 'Fault Reports'
        ordering = ['-created_at']

    def __str__(self):
        return f"Report #{self.id} on {self.machine.name} ({self.get_status_display()})"


class EvidenceImage(models.Model):
    fault_report = models.ForeignKey(
        FaultReport,
        on_delete=models.CASCADE,
        related_name='images'
    )
    image = models.ImageField(upload_to='evidence/%Y/%m/%d/')
    original_filename = models.CharField(max_length=255)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='uploaded_images'
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'evidence_images'
        verbose_name = 'Evidence Image'
        verbose_name_plural = 'Evidence Images'
        ordering = ['uploaded_at']

    def __str__(self):
        return f"Image for Report #{self.fault_report_id} ({self.original_filename})"


class NLPAnalysisLog(models.Model):
    fault_report = models.ForeignKey(
        FaultReport,
        on_delete=models.CASCADE,
        related_name='analysis_logs'
    )
    engine_version = models.CharField(max_length=50, default='1.0.0')
    spacy_result = models.JSONField(default=dict)
    embedding_result = models.JSONField(default=dict)
    gemini_result = models.JSONField(null=True, blank=True)
    final_result = models.JSONField(default=dict)
    latency_ms = models.IntegerField(help_text="Pipeline execution latency in milliseconds")
    success = models.BooleanField(default=True)
    error_message = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'nlp_analysis_logs'
        verbose_name = 'NLP Analysis Log'
        verbose_name_plural = 'NLP Analysis Logs'
        ordering = ['-created_at']

    def __str__(self):
        return f"Log for Report #{self.fault_report_id} - {'Success' if self.success else 'Failed'} ({self.latency_ms}ms)"
