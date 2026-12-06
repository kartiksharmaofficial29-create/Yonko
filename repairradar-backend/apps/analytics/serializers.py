from rest_framework import serializers

class DashboardSummarySerializer(serializers.Serializer):
    total_tickets = serializers.IntegerField()
    open_tickets = serializers.IntegerField()
    assigned_tickets = serializers.IntegerField()
    in_progress_tickets = serializers.IntegerField()
    resolved_tickets = serializers.IntegerField()
    overdue_tickets = serializers.IntegerField()
    active_technicians_count = serializers.IntegerField()
    operational_machines_count = serializers.IntegerField()
    pending_reports_count = serializers.IntegerField()


class AnalyticsOverviewSerializer(serializers.Serializer):
    time_window_days = serializers.IntegerField()
    total_tickets = serializers.IntegerField()
    tickets_by_status = serializers.DictField()
    tickets_by_category = serializers.DictField()
    tickets_by_priority = serializers.DictField()
    tickets_trend_daily = serializers.ListField(child=serializers.DictField())
    avg_resolution_time_hours = serializers.FloatField()
    common_symptoms = serializers.ListField(child=serializers.DictField())
    common_components = serializers.ListField(child=serializers.DictField())


class NLPPerformanceSerializer(serializers.Serializer):
    total_analyses = serializers.IntegerField()
    successful_analyses = serializers.IntegerField()
    failed_analyses = serializers.IntegerField()
    success_rate_percent = serializers.FloatField()
    avg_latency_ms = serializers.FloatField()
    avg_confidence = serializers.FloatField()
    gemini_enriched_count = serializers.IntegerField()
    gemini_utilization_percent = serializers.FloatField()
    supervisor_review_rate_percent = serializers.FloatField()


class ActivityLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.EmailField(source='actor.email', read_only=True)

    class Meta:
        from .models import ActivityLog
        model = ActivityLog
        fields = (
            'id',
            'actor',
            'actor_name',
            'actor_role',
            'actor_email',
            'action',
            'description',
            'target_type',
            'target_id',
            'metadata',
            'created_at',
        )
        read_only_fields = fields


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        from .models import Notification
        model = Notification
        fields = (
            'id',
            'actor',
            'actor_name',
            'actor_role',
            'title',
            'message',
            'category',
            'link_url',
            'is_read',
            'created_at',
        )
        read_only_fields = fields
