import csv
import io
from django.http import HttpResponse
from rest_framework import status, viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from apps.common.excel_export import (
    build_ticket_audit_xlsx,
    format_report_label,
    format_report_timestamp,
    sanitize_csv_cell,
)
from apps.analytics.pdf_export import build_ticket_audit_pdf
from apps.common.permissions import (
    IsSupervisorOrAdmin,
    IsAssignedTechnicianOrSupervisorOrAdmin,
)
from apps.technicians.models import TechnicianProfile
from .models import Ticket, TicketEvent
from .serializers import (
    TicketCreateSerializer,
    TicketListSerializer,
    TicketDetailSerializer,
    TicketUpdateSerializer,
    TechnicianTicketDetailSerializer,
    TicketAssignSerializer,
    TicketStatusChangeSerializer,
    TicketNoteSerializer,
    TicketEventSerializer,
)
from .filters import TicketFilter
from .services import TicketService
from .state_machine import InvalidTransitionError

class TicketViewSet(viewsets.ModelViewSet):
    """
    Ticket Management API.
    - Technicians: can view only tickets assigned to them; can update status & add notes.
    - Supervisors/Admins: full access to manage, assign, close, and inspect all tickets.
    """
    filter_backends = (DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter)
    filterset_class = TicketFilter
    search_fields = ('ticket_number', 'title', 'description', 'machine__name')
    ordering_fields = ('created_at', 'priority', 'status', 'assigned_at')
    ordering = ('-created_at',)

    def get_permissions(self):
        if self.action in [
            'create',
            'update',
            'partial_update',
            'destroy',
            'assign',
            'reassign',
            'close_ticket',
            'technician_matches',
        ]:
            return [IsSupervisorOrAdmin()]
        return [IsAssignedTechnicianOrSupervisorOrAdmin()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated or not getattr(user, 'organization_id', None):
            return Ticket.objects.none()

        base_qs = Ticket.objects.filter(organization_id=user.organization_id).select_related(
            'machine', 'assigned_technician__user', 'created_by', 'fault_report'
        ).prefetch_related('events__actor', 'fault_report__images')

        # IDOR PREVENTION: Technicians see only tickets assigned to them
        if user.role == 'technician':
            return base_qs.filter(assigned_technician__user=user)

        # Supervisors and Admins see all tickets in their company
        return base_qs

    def get_serializer_class(self):
        if self.action == 'create':
            return TicketCreateSerializer
        if self.action == 'list':
            return TicketListSerializer
        if self.action in ('update', 'partial_update'):
            return TicketUpdateSerializer
        if self.request.user.is_authenticated and self.request.user.role == 'technician':
            return TechnicianTicketDetailSerializer
        return TicketDetailSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        ticket = serializer.save()
        return Response({
            'success': True,
            'message': f'Ticket {ticket.ticket_number} created successfully.',
            'data': TicketDetailSerializer(ticket).data
        }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='close', permission_classes=[IsSupervisorOrAdmin])
    def close_ticket(self, request, pk=None):
        ticket = self.get_object()
        note = request.data.get('note') or request.data.get('closure_note')
        if not note or not str(note).strip():
            return Response({
                'success': False,
                'message': 'A closure note or termination reason is required when closing a ticket.'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            from .models import TicketStatus
            ticket = TicketService.transition_status(
                ticket=ticket,
                to_status=TicketStatus.CLOSED,
                actor=request.user,
                note=str(note).strip(),
            )
            ticket = self.get_queryset().get(pk=ticket.pk)
            return Response({
                'success': True,
                'message': f'Work order {ticket.ticket_number} has been closed.',
                'data': TicketDetailSerializer(ticket).data
            }, status=status.HTTP_200_OK)
        except InvalidTransitionError as e:
            return Response({'success': False, 'message': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception:
            return Response({'success': False, 'message': 'Unable to close the work order cleanly. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], url_path='assign')
    def assign(self, request, pk=None):
        ticket = self.get_object()
        serializer = TicketAssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        tech_id = serializer.validated_data['technician_id']
        note = serializer.validated_data.get('note', '')

        try:
            tech = TechnicianProfile.objects.select_related('user').get(
                id=tech_id,
                user__organization_id=ticket.organization_id,
            )
        except TechnicianProfile.DoesNotExist:
            return Response({'success': False, 'message': 'Technician profile not found in your company.'}, status=status.HTTP_404_NOT_FOUND)

        ticket = TicketService.assign_technician(ticket, tech, request.user, note=note)
        ticket = self.get_queryset().get(pk=ticket.pk)
        return Response({
            'success': True,
            'message': f'Ticket successfully assigned to {tech.user.full_name}.',
            'data': TicketDetailSerializer(ticket).data
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='reassign')
    def reassign(self, request, pk=None):
        return self.assign(request, pk=pk)

    @action(detail=True, methods=['patch'], url_path='status')
    def update_status(self, request, pk=None):
        ticket = self.get_object()
        serializer = TicketStatusChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        to_status = serializer.validated_data['status']
        resolution_note = serializer.validated_data.get('resolution_note')
        note = serializer.validated_data.get('note')

        try:
            ticket = TicketService.transition_status(
                ticket=ticket,
                to_status=to_status,
                actor=request.user,
                note=note,
                resolution_note=resolution_note,
            )
            ticket = self.get_queryset().get(pk=ticket.pk)
            return Response({
                'success': True,
                'message': f'Ticket status updated to {to_status}.',
                'data': self.get_serializer(ticket).data
            }, status=status.HTTP_200_OK)
        except InvalidTransitionError as e:
            return Response({'success': False, 'message': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], url_path='notes')
    def add_note(self, request, pk=None):
        ticket = self.get_object()
        serializer = TicketNoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        event = TicketService.add_work_note(
            ticket=ticket,
            actor=request.user,
            note=serializer.validated_data['note']
        )
        return Response({
            'success': True,
            'message': 'Work note recorded successfully.',
            'data': TicketEventSerializer(event).data
        }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'], url_path='events')
    def events(self, request, pk=None):
        ticket = self.get_object()
        events = ticket.events.select_related('actor').order_by('created_at')
        serializer = TicketEventSerializer(events, many=True)
        return Response({
            'success': True,
            'data': serializer.data
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'], url_path='similar')
    def similar(self, request, pk=None):
        ticket = self.get_object()
        similar_tickets = TicketService.get_similar_tickets(ticket)
        return Response({
            'success': True,
            'data': similar_tickets
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'], url_path='technician-matches')
    def technician_matches(self, request, pk=None):
        ticket = self.get_object()
        recommendations = TicketService.get_technician_recommendations(ticket)
        return Response({
            'success': True,
            'data': recommendations
        }, status=status.HTTP_200_OK)

    def perform_content_negotiation(self, request, force=False):
        fmt = (request.query_params.get('export_format') or '').lower()
        if self.action == 'audit_report':
            if fmt == 'pdf':
                return (self.get_renderers()[0], 'application/pdf')
            if fmt == 'csv':
                return (self.get_renderers()[0], 'text/csv')
            if fmt == 'xlsx':
                return (self.get_renderers()[0], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        return super().perform_content_negotiation(request, force=force)

    @action(detail=True, methods=['get'], url_path='audit-report')
    def audit_report(self, request, pk=None):
        """
        Exports the full chronological audit report for a work order (JSON, PDF, XLSX Excel workbook, or CSV download).
        Scoped strictly by company & technician assignment permissions.
        """
        ticket = self.get_object()
        bundle = TicketService.get_audit_report(ticket, requested_by=request.user)
        export_format = (request.query_params.get('export_format') or 'json').lower()
        t = bundle['ticket']
        safe_num = ''.join(c if c.isalnum() or c in '-_' else '_' for c in t['ticket_number'])

        if export_format == 'pdf':
            pdf_bytes = build_ticket_audit_pdf(bundle)
            response = HttpResponse(pdf_bytes, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{safe_num}_audit_report.pdf"'
            return response

        if export_format == 'xlsx':
            xlsx_bytes = build_ticket_audit_xlsx(bundle)
            response = HttpResponse(
                xlsx_bytes,
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            )
            response['Content-Disposition'] = f'attachment; filename="{safe_num}_audit_report.xlsx"'
            return response

        if export_format == 'csv':
            buffer = io.StringIO()
            buffer.write('\ufeff')
            writer = csv.writer(buffer)

            m = bundle['machine'] or {}
            metrics = bundle['metrics']
            fr = bundle['fault_report'] or {}

            writer.writerow(['WAPOL WORK ORDER AUDIT REPORT'])
            writer.writerow(['Organization', sanitize_csv_cell(bundle['organization_name'])])
            writer.writerow(['Ticket Number', sanitize_csv_cell(t['ticket_number'])])
            writer.writerow(['Generated At', format_report_timestamp(bundle['generated_at'])])
            writer.writerow(['Generated By', sanitize_csv_cell(f"{bundle['generated_by']['name']} ({bundle['generated_by']['role']})")])
            writer.writerow([])

            writer.writerow(['WORK ORDER SUMMARY', 'VALUE'])
            writer.writerow(['Title', sanitize_csv_cell(t['title'])])
            writer.writerow(['Status', format_report_label(t['status'])])
            writer.writerow(['Priority', format_report_label(t['priority'])])
            writer.writerow(['Category', format_report_label(t['category'])])
            writer.writerow(['Machine Asset', sanitize_csv_cell(m.get('name', '-'))])
            writer.writerow(['Machine Type / Location', sanitize_csv_cell(f"{m.get('machine_type', '-')} / {m.get('location', '-')}")])
            writer.writerow(['Created By', sanitize_csv_cell(t['created_by_name'])])
            writer.writerow(['Assigned Technician', sanitize_csv_cell(t['assigned_technician_name'] or 'Unassigned')])
            writer.writerow(['Created At', format_report_timestamp(t['created_at'])])
            writer.writerow(['Assigned At', format_report_timestamp(t['assigned_at'])])
            writer.writerow(['Started At', format_report_timestamp(t['started_at'])])
            writer.writerow(['Resolved At', format_report_timestamp(t['resolved_at'])])
            writer.writerow(['Closed At', format_report_timestamp(t['closed_at'])])
            writer.writerow(['Response Time (hrs)', metrics['response_time_hours'] if metrics['response_time_hours'] is not None else '-'])
            writer.writerow(['Active Work Time (hrs)', metrics['active_work_hours'] if metrics['active_work_hours'] is not None else '-'])
            writer.writerow(['Total Turnaround (hrs)', metrics['total_turnaround_hours'] if metrics['total_turnaround_hours'] is not None else '-'])
            writer.writerow(['Fault Description', sanitize_csv_cell(t['description'])])
            writer.writerow(['Resolution Summary', sanitize_csv_cell(t['resolution_note'] or '-')])
            if fr:
                writer.writerow(['Origin Fault Report', sanitize_csv_cell(f"FR-{fr.get('id', '')} by {fr.get('reported_by_name', '-')}")])
            writer.writerow([])

            writer.writerow(['TICKET TIMELINE EVENTS', 'Timestamp (UTC)', 'Actor', 'Role', 'From Status', 'To Status', 'Note'])
            for ev in bundle['events']:
                writer.writerow([
                    sanitize_csv_cell(ev['event_type_label']),
                    format_report_timestamp(ev['timestamp']),
                    sanitize_csv_cell(ev['actor_name']),
                    sanitize_csv_cell(format_report_label(ev['actor_role'])),
                    format_report_label(ev['from_status']),
                    format_report_label(ev['to_status']),
                    sanitize_csv_cell(ev['note'] or '-'),
                ])
            writer.writerow([])

            writer.writerow(['SYSTEM AUDIT LOGS', 'Timestamp (UTC)', 'Actor', 'Role', 'Target', 'Description'])
            for log in bundle['activity_logs']:
                writer.writerow([
                    sanitize_csv_cell(format_report_label(log['action'])),
                    format_report_timestamp(log['timestamp']),
                    sanitize_csv_cell(log['actor_name']),
                    sanitize_csv_cell(format_report_label(log['actor_role'])),
                    sanitize_csv_cell(f"{log['target_type'] or '-'}#{log['target_id'] or '-'}"),
                    sanitize_csv_cell(log['description']),
                ])

            response = HttpResponse(buffer.getvalue(), content_type='text/csv; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="{safe_num}_audit_report.csv"'
            return response

        return Response({'success': True, 'data': bundle}, status=status.HTTP_200_OK)
