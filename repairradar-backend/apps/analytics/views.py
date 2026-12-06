import csv
import io
from django.http import HttpResponse
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from apps.common.permissions import IsSupervisorOrAdmin, IsAdmin
from apps.common.pagination import StandardResultsSetPagination
from apps.common.excel_export import (
    build_operations_xlsx,
    format_report_label,
    format_report_timestamp,
    sanitize_csv_cell,
)
from .models import ActivityLog, Notification
from .services import AnalyticsService
from .serializers import (
    DashboardSummarySerializer,
    AnalyticsOverviewSerializer,
    NLPPerformanceSerializer,
    ActivityLogSerializer,
    NotificationSerializer,
)


def _parse_days_param(raw_value, default: int = 30) -> int:
    try:
        parsed = int(raw_value)
    except (TypeError, ValueError):
        return default
    return max(1, min(parsed, 365))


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
        days = _parse_days_param(request.query_params.get('days'), default=30)
        data = AnalyticsService.get_analytics_overview(days=days, organization=request.user.organization)
        serializer = AnalyticsOverviewSerializer(data)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)


class NLPPerformanceView(APIView):
    """
    Triage pipeline metrics scoped to user's company.
    """
    permission_classes = (IsSupervisorOrAdmin,)

    def get(self, request, *args, **kwargs):
        data = AnalyticsService.get_nlp_performance(organization=request.user.organization)
        serializer = NLPPerformanceSerializer(data)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)


class AnalyticsExportView(APIView):
    """
    Export company operations & analytics report in structured CSV or rich JSON bundle.
    Supports ?export_format=csv (avoids DRF ?format= renderer 406 conflict) as well as ?format=csv.
    """
    permission_classes = (IsSupervisorOrAdmin,)

    def perform_content_negotiation(self, request, force=False):
        # Allow direct HttpResponse CSV/XLSX downloads regardless of Axios Accept: application/json header
        fmt = (request.query_params.get('export_format') or request.query_params.get('format') or 'json').lower()
        if fmt == 'csv':
            return (self.get_renderers()[0], 'text/csv')
        if fmt == 'xlsx':
            return (self.get_renderers()[0], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        return super().perform_content_negotiation(request, force=force)

    def get(self, request, *args, **kwargs):
        export_format = (
            request.query_params.get('export_format')
            or request.query_params.get('format')
            or 'json'
        ).lower()
        days = _parse_days_param(request.query_params.get('days'), default=30)
        bundle = AnalyticsService.get_export_report_bundle(days=days, organization=request.user.organization)
        overview_data = bundle['overview']
        summary = bundle['summary']

        safe_org = ''.join(c if c.isalnum() else '_' for c in bundle['organization_name'].lower()).strip('_') or 'wapol'

        if export_format == 'xlsx':
            xlsx_bytes = build_operations_xlsx(bundle)
            response = HttpResponse(
                xlsx_bytes,
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            )
            response['Content-Disposition'] = f'attachment; filename="{safe_org}_operations_report.xlsx"'
            return response

        if export_format == 'csv':
            buffer = io.StringIO()
            buffer.write('\ufeff')  # UTF-8 BOM for clean Excel rendering
            writer = csv.writer(buffer)

            writer.writerow(['WAPOL Operations & Maintenance Report'])
            writer.writerow(['Company', sanitize_csv_cell(bundle['organization_name'])])
            writer.writerow(['Generated At', format_report_timestamp(bundle['generated_at'])])
            writer.writerow(['Window (Days)', bundle['time_window_days']])
            writer.writerow([])

            writer.writerow(['EXECUTIVE SUMMARY', 'VALUE'])
            writer.writerow(['Total Work Orders (All Time)', summary['total_tickets']])
            writer.writerow(['Open Work Orders', summary['open_tickets']])
            writer.writerow(['Assigned Work Orders', summary['assigned_tickets']])
            writer.writerow(['In Progress Work Orders', summary['in_progress_tickets']])
            writer.writerow(['Resolved / Closed Work Orders', summary['resolved_tickets']])
            writer.writerow(['Overdue (>48h)', summary['overdue_tickets']])
            writer.writerow(['Pending Fault Reports', summary['pending_reports_count']])
            writer.writerow(['Operational Machines', summary['operational_machines_count']])
            writer.writerow(['Active Technicians', summary['active_technicians_count']])
            writer.writerow(['Window Work Orders', overview_data['total_tickets']])
            writer.writerow(['Avg Resolution Time (Hours)', overview_data['avg_resolution_time_hours']])
            writer.writerow([])

            writer.writerow(['CATEGORY BREAKDOWN', 'COUNT'])
            for cat, count in overview_data['tickets_by_category'].items():
                writer.writerow([sanitize_csv_cell(format_report_label(cat)), count])
            if not overview_data['tickets_by_category']:
                writer.writerow(['No category records in window', 0])
            writer.writerow([])

            writer.writerow(['PRIORITY BREAKDOWN', 'COUNT'])
            for pri, count in overview_data['tickets_by_priority'].items():
                writer.writerow([sanitize_csv_cell(format_report_label(pri)), count])
            if not overview_data['tickets_by_priority']:
                writer.writerow(['No priority records in window', 0])
            writer.writerow([])

            writer.writerow(['WORK ORDERS', 'Title', 'Machine', 'Category', 'Priority', 'Status', 'Assignee', 'Created (UTC)'])
            for t in bundle['tickets']:
                writer.writerow([
                    sanitize_csv_cell(t['ticket_number']),
                    sanitize_csv_cell(t['title']),
                    sanitize_csv_cell(t['machine']),
                    sanitize_csv_cell(format_report_label(t['category'])),
                    sanitize_csv_cell(format_report_label(t['priority'])),
                    sanitize_csv_cell(format_report_label(t['status'])),
                    sanitize_csv_cell(t['assignee']),
                    format_report_timestamp(t['created_at']),
                ])
            writer.writerow([])

            writer.writerow(['TECHNICIAN ROSTER', 'Employee Code', 'Availability', 'Service Area', 'Active Tickets', 'Status Note'])
            for tech in bundle['technicians']:
                writer.writerow([
                    sanitize_csv_cell(tech['name']),
                    sanitize_csv_cell(tech['employee_code']),
                    sanitize_csv_cell(format_report_label(tech['availability'])),
                    sanitize_csv_cell(tech['service_area']),
                    tech['active_tickets'],
                    sanitize_csv_cell(tech['status_note']),
                ])

            response = HttpResponse(buffer.getvalue(), content_type='text/csv; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="{safe_org}_operations_report.csv"'
            return response

        return Response({
            'success': True,
            'exported_at': bundle['generated_at'],
            'data': bundle,
        }, status=status.HTTP_200_OK)


class NotificationListView(APIView):
    """
    Returns role-scoped notifications for the authenticated user (Admin, Supervisor, or Technician).
    """
    permission_classes = (IsAuthenticated,)

    def get(self, request, *args, **kwargs):
        user = request.user
        if not getattr(user, 'organization_id', None):
            return Response({'success': True, 'unread_count': 0, 'results': []}, status=status.HTTP_200_OK)

        qs = Notification.objects.filter(
            organization_id=user.organization_id,
            recipient=user,
        ).order_by('-created_at')

        unread_count = qs.filter(is_read=False).count()
        items = list(qs[:25])
        serializer = NotificationSerializer(items, many=True)
        return Response({
            'success': True,
            'unread_count': unread_count,
            'results': serializer.data,
        }, status=status.HTTP_200_OK)


class NotificationMarkReadView(APIView):
    """
    Marks one notification (?id or body notification_id) or all notifications for the current user as read.
    """
    permission_classes = (IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        user = request.user
        if not getattr(user, 'organization_id', None):
            return Response({'success': True, 'unread_count': 0}, status=status.HTTP_200_OK)

        qs = Notification.objects.filter(organization_id=user.organization_id, recipient=user)
        mark_all = bool(request.data.get('mark_all'))
        notification_id = request.data.get('notification_id')

        if mark_all:
            qs.filter(is_read=False).update(is_read=True)
        elif notification_id is not None:
            qs.filter(id=notification_id).update(is_read=True)

        unread_count = qs.filter(is_read=False).count()
        return Response({'success': True, 'unread_count': unread_count}, status=status.HTTP_200_OK)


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
