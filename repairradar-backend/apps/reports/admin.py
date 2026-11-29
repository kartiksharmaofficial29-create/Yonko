from django.contrib import admin
from .models import FaultReport, EvidenceImage, NLPAnalysisLog

class EvidenceImageInline(admin.TabularInline):
    model = EvidenceImage
    extra = 0
    readonly_fields = ('uploaded_at', 'uploaded_by')


@admin.register(FaultReport)
class FaultReportAdmin(admin.ModelAdmin):
    list_display = ('id', 'machine', 'reported_by', 'status', 'final_category', 'final_priority', 'extraction_confidence', 'created_at')
    list_filter = ('status', 'final_category', 'final_priority')
    search_fields = ('raw_text', 'machine__name', 'reported_by__full_name')
    inlines = [EvidenceImageInline]


@admin.register(NLPAnalysisLog)
class NLPAnalysisLogAdmin(admin.ModelAdmin):
    list_display = ('id', 'fault_report', 'engine_version', 'latency_ms', 'success', 'created_at')
    list_filter = ('success', 'engine_version')
