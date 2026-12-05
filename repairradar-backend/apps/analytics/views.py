import csv
import io
import json
from django.http import HttpResponse
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.renderers import JSONRenderer, BaseRenderer
from apps.common.permissions import IsSupervisorOrAdmin, IsAdmin
from apps.common.pagination import StandardResultsSetPagination
from .models import ActivityLog
from .services import AnalyticsService
from .serializers import (
    DashboardSummarySerializer,
    AnalyticsOverviewSerializer,
    NLPPerformanceSerializer,
    ActivityLogSerializer,
)

class CSVRenderer(BaseRenderer):
    media_type = 'text/csv'
    format = 'csv'

    def render(self, data, accepted_media_type=None, renderer_context=None):
        return data


class DashboardSummaryView(APIView):
    """
    High-level operational stats for company dashboard cards.
    """
    permission_classes = (IsSupervisorOrAdmin,)

    def get(self, request, *args, **kwargs):
        data = AnalyticsService.get_dashboard_summary(organization=request.user.organization)
        serializer = DashboardSummarySerializer(data)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)


class AnalyticsOverviewView(APIView):
    """
    Comprehensive ticket, category, and resolution trends scoped to user's company.
    """
    permission_classes = (IsSupervisorOrAdmin,)

    def get(self, request, *args, **kwargs):
        days = int(request.query_params.get('days', 30))
        data = AnalyticsService.get_analytics_overview(days=days, organization=request.user.organization)
        serializer = AnalyticsOverviewSerializer(data)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)


class NLPPerformanceView(APIView):
    """
    NLP pipeline metrics scoped to user's company.
    """
    permission_classes = (IsSupervisorOrAdmin,)

    def get(self, request, *args, **kwargs):
        data = AnalyticsService.get_nlp_performance(organization=request.user.organization)
        serializer = NLPPerformanceSerializer(data)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)


class AnalyticsExportView(APIView):
    """
    Export company analytics report in JSON or CSV format.
    """
    permission_classes = (IsSupervisorOrAdmin,)
    renderer_classes = (JSONRenderer, CSVRenderer)

    def get(self, request, *args, **kwargs):
        export_format = request.query_params.get('format', 'json').lower()
        overview_data = AnalyticsService.get_analytics_overview(organization=request.user.organization)

        if export_format == 'csv':
            buffer = io.StringIO()
            writer = csv.writer(buffer)
            writer.writerow(['Metric', 'Value'])
            writer.writerow(['Total Tickets', overview_data['total_tickets']])
            writer.writerow(['Avg Resolution Time (Hours)', overview_data['avg_resolution_time_hours']])
            for cat, count in overview_data['tickets_by_category'].items():
                writer.writerow([f"Category: {cat}", count])
            for pri, count in overview_data['tickets_by_priority'].items():
                writer.writerow([f"Priority: {pri}", count])

            response = HttpResponse(buffer.getvalue(), content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="repairradar_analytics_export.csv"'
            return response

        return Response({
            'success': True,
            'exported_at': str(overview_data.get('time_window_days')),
            'data': overview_data
        }, status=status.HTTP_200_OK)


class SupervisorActivityView(APIView):
    """
    Supervisor & System Activity Audit Trail API.
    Provides immutable log of supervisor triage reviews, assignments, status changes, and closures.
    Accessible to Admins.
    """
    permission_classes = (IsAdmin,)

    def get(self, request, *args, **kwargs):
        from django.db.models import Q
        queryset = (
            ActivityLog.objects.filter(organization=request.user.organization)
            .exclude(action='admin_registered')
            .select_related('actor', 'organization')
        )

        # Filter by action category
        action = request.query_params.get('action')
        if action and action != 'all':
            queryset = queryset.filter(action=action)

        # Filter by actor role
        actor_role = request.query_params.get('actor_role')
        if actor_role and actor_role != 'all':
            queryset = queryset.filter(actor_role=actor_role)

        # Search term
        search = request.query_params.get('search')
        if search:
            queryset = queryset.filter(
                Q(actor_name__icontains=search) |
                Q(description__icontains=search) |
                Q(target_id__icontains=search) |
                Q(action__icontains=search)
            )

        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ActivityLogSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)
