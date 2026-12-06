import csv
import io
from datetime import datetime
from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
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
from .pdf_export import build_audit_report_pdf, build_operations_report_pdf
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
        # Allow direct HttpResponse PDF/CSV/XLSX downloads regardless of Axios Accept: application/json header
        fmt = (request.query_params.get('export_format') or request.query_params.get('format') or 'json').lower()
        if fmt == 'pdf':
            return (self.get_renderers()[0], 'application/pdf')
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

        if export_format == 'pdf':
            pdf_bytes = build_operations_report_pdf(bundle)
            response = HttpResponse(pdf_bytes, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{safe_org}_operations_report.pdf"'
            return response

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


def _parse_iso_date(raw_value: str):
    cleaned = (raw_value or '').strip()
    if not cleaned:
        return None
    try:
        return datetime.strptime(cleaned, '%Y-%m-%d').date()
    except ValueError:
        return None


def _filter_supervisor_activity_queryset(request):
    queryset = (
        ActivityLog.objects.filter(organization=request.user.organization)
        .exclude(action='admin_registered')
        .select_related('actor', 'organization')
    )

    action = (request.query_params.get('action') or '').strip()
    if action and action != 'all':
        queryset = queryset.filter(action=action)

    actor_role = (request.query_params.get('actor_role') or '').strip()
    if actor_role and actor_role != 'all':
        queryset = queryset.filter(actor_role=actor_role)

    search = (request.query_params.get('search') or '').strip()
    if search:
        queryset = queryset.filter(
            Q(actor_name__icontains=search) |
            Q(description__icontains=search) |
            Q(target_id__icontains=search) |
            Q(action__icontains=search)
        )

    date_from = _parse_iso_date(request.query_params.get('date_from', ''))
    if date_from:
        queryset = queryset.filter(created_at__date__gte=date_from)

    date_to = _parse_iso_date(request.query_params.get('date_to', ''))
    if date_to:
        queryset = queryset.filter(created_at__date__lte=date_to)

    return queryset, {
        'action': action if action and action != 'all' else 'All',
        'role': actor_role if actor_role and actor_role != 'all' else 'All',
        'search': search or 'None',
        'date_from': date_from.isoformat() if date_from else '',
        'date_to': date_to.isoformat() if date_to else '',
    }


def _format_audit_reference(log: ActivityLog) -> str:
    if not log.target_type and not log.target_id:
        return '-'
    if log.target_type == 'ticket' and log.target_id:
        return f"WO #{log.target_id}"
    if log.target_type == 'fault_report' and log.target_id:
        return f"Report #{log.target_id}"
    if log.target_type == 'technician' and log.target_id:
        return f"Tech #{log.target_id}"
    return f"{log.target_type or 'record'}:{log.target_id or '-'}"


class NotificationListView(APIView):
    """
    Returns role-scoped notifications for the authenticated user (Admin, Supervisor, or Technician).
    Supports ?status=all|unread while always returning accurate per-user unread_count.
    """
    permission_classes = (IsAuthenticated,)

    def get(self, request, *args, **kwargs):
        user = request.user
        if not getattr(user, 'organization_id', None):
            return Response({'success': True, 'unread_count': 0, 'results': []}, status=status.HTTP_200_OK)

        base_qs = Notification.objects.filter(
            organization_id=user.organization_id,
            recipient=user,
        ).order_by('-created_at')

        unread_count = base_qs.filter(is_read=False).count()
        status_filter = (request.query_params.get('status') or 'all').strip().lower()
        qs = base_qs.filter(is_read=False) if status_filter == 'unread' else base_qs

        items = list(qs[:50])
        serializer = NotificationSerializer(items, many=True)
        return Response({
            'success': True,
            'unread_count': unread_count,
            'results': serializer.data,
        }, status=status.HTTP_200_OK)


class NotificationMarkReadView(APIView):
    """
    Marks one notification (notification_id) or all notifications for the current user as read.
    Strictly scoped to (organization, recipient=request.user).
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
            notif = qs.filter(id=notification_id).first()
            if not notif:
                return Response(
                    {'success': False, 'message': 'Notification not found.'},
                    status=status.HTTP_404_NOT_FOUND,
                )
            if not notif.is_read:
                notif.is_read = True
                notif.save(update_fields=['is_read'])
        else:
            return Response(
                {'success': False, 'message': 'Provide notification_id or mark_all=true.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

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
        queryset, _ = _filter_supervisor_activity_queryset(request)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ActivityLogSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class SupervisorActivityExportView(APIView):
    """
    Exports ALL matching Supervisor Activity Audit Trail records across pages as PDF or CSV.
    Strictly restricted to users authorized to view the audit log (Company Admins).
    """
    permission_classes = (IsAdmin,)

    def perform_content_negotiation(self, request, force=False):
        fmt = (request.query_params.get('export_format') or request.query_params.get('format') or 'pdf').strip().lower()
        if fmt == 'csv':
            return (self.get_renderers()[0], 'text/csv')
        if fmt == 'pdf':
            return (self.get_renderers()[0], 'application/pdf')
        return super().perform_content_negotiation(request, force=force)

    def get(self, request, *args, **kwargs):
        export_format = (
            request.query_params.get('export_format')
            or request.query_params.get('format')
            or 'pdf'
        ).strip().lower()

        if export_format not in ('pdf', 'csv'):
            return Response(
                {'success': False, 'message': 'Unsupported export format. Use pdf or csv.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        queryset, filter_meta = _filter_supervisor_activity_queryset(request)
        logs = list(queryset)

        org_name = getattr(request.user.organization, 'name', 'WAPOL Plant')
        date_stamp = timezone.now().strftime('%Y-%m-%d')

        if export_format == 'csv':
            buffer = io.StringIO()
            buffer.write('\ufeff')
            writer = csv.writer(buffer)
            writer.writerow([
                'Timestamp (UTC)',
                'Actor Name',
                'Actor Role',
                'Actor Email',
                'Action',
                'Description',
                'Related Record',
            ])
            for log in logs:
                writer.writerow([
                    log.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                    sanitize_csv_cell(log.actor_name or 'System'),
                    sanitize_csv_cell(log.actor_role or ''),
                    sanitize_csv_cell(getattr(log.actor, 'email', '') or ''),
                    sanitize_csv_cell(format_report_label(log.action)),
                    sanitize_csv_cell(log.description),
                    sanitize_csv_cell(_format_audit_reference(log)),
                ])

            response = HttpResponse(buffer.getvalue(), content_type='text/csv; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="wapol_audit_report_{date_stamp}.csv"'
            return response

        date_from = filter_meta['date_from']
        date_to = filter_meta['date_to']
        if date_from and date_to:
            date_range = f"{date_from} to {date_to}"
        elif date_from:
            date_range = f"From {date_from}"
        elif date_to:
            date_range = f"Up to {date_to}"
        else:
            date_range = 'All dates'

        records = [
            {
                'timestamp': log.created_at.strftime('%Y-%m-%d %H:%M'),
                'actor': log.actor_name or 'System',
                'role': (log.actor_role or '').upper(),
                'action_label': format_report_label(log.action),
                'description': log.description,
                'reference': _format_audit_reference(log),
            }
            for log in logs
        ]

        pdf_bytes = build_audit_report_pdf(
            organization_name=org_name,
            generated_by=f"{request.user.full_name} ({request.user.email})",
            generated_at=timezone.now().strftime('%Y-%m-%d %H:%M UTC'),
            filters_summary={
                'action': filter_meta['action'],
                'role': filter_meta['role'],
                'search': filter_meta['search'],
                'date_range': date_range,
            },
            records=records,
        )

        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="wapol_audit_report_{date_stamp}.pdf"'
        return response
