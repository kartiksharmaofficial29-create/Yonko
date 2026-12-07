from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from apps.common.permissions import IsSupervisorOrAdmin
from .models import FaultReport, FaultReportStatus
from .serializers import (
    FaultReportCreateSerializer,
    FaultReportDetailSerializer,
    FaultReportReviewSerializer,
)
from .services import ReportService

class FaultReportViewSet(viewsets.ModelViewSet):
    """
    Fault Report Management & Triage API strictly scoped to user's company.
    Only Supervisors and Admins can create, review, analyze, and convert reports.
    """
    serializer_class = FaultReportDetailSerializer
    permission_classes = (IsSupervisorOrAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)
    filter_backends = (DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter)
    filterset_fields = ('status', 'final_category', 'final_priority', 'machine')
    search_fields = ('raw_text', 'normalized_text', 'machine__name', 'machine__location', 'ticket__ticket_number')
    ordering_fields = ('created_at', 'updated_at', 'status', 'final_priority')
    ordering = ('-created_at',)

    def get_throttles(self):
        if self.action in ('create', 'analyze'):
            self.throttle_scope = 'nlp_analyze'
        return super().get_throttles()

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated or not getattr(user, 'organization_id', None):
            return FaultReport.objects.none()
        return (
            FaultReport.objects.filter(organization_id=user.organization_id)
            .select_related('machine', 'reported_by', 'organization', 'ticket')
            .prefetch_related('images')
            .order_by('-created_at')
        )

    def create(self, request, *args, **kwargs):
        serializer = FaultReportCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        
        machine = serializer.validated_data['machine']
        raw_text = serializer.validated_data['raw_text']
        
        image_files = serializer.validated_data.get('images') or []

        report_service = ReportService()
        report = report_service.create_report(
            machine=machine,
            reported_by=request.user,
            raw_text=raw_text,
            image_files=image_files,
        )

        # Run synchronous NLP analysis on creation for instant supervisor triage feedback
        try:
            report_service.analyze_report(report)
        except Exception as e:
            pass  # Non-fatal if NLP encounters an issue; supervisor can re-run

        return Response({
            'success': True,
            'message': 'Fault report submitted successfully.',
            'data': FaultReportDetailSerializer(report).data
        }, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        return self.partial_update(request, partial=False, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        report = self.get_object()
        partial = kwargs.pop('partial', True)
        serializer = FaultReportReviewSerializer(
            report,
            data=request.data,
            partial=partial,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        try:
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=report.organization,
                actor=request.user,
                action='report_reviewed',
                description=f"Supervisor reviewed fault report #{report.id}: confirmed category '{report.final_category}', priority '{report.final_priority}'.",
                target_type='fault_report',
                target_id=str(report.id),
                metadata={'category': report.final_category, 'priority': report.final_priority}
            )
        except Exception:
            pass

        return Response({
            'success': True,
            'message': 'Fault report review updated.',
            'data': FaultReportDetailSerializer(report).data
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='analyze')
    def analyze(self, request, pk=None):
        report = self.get_object()
        force_gemini = request.data.get('force_gemini', False)
        report_service = ReportService()
        analysis_result = report_service.analyze_report(report, force_gemini=force_gemini)
        return Response({
            'success': True,
            'message': 'NLP analysis completed successfully.',
            'data': analysis_result
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='convert-to-ticket')
    def convert_to_ticket(self, request, pk=None):
        report = self.get_object()
        report_service = ReportService()
        try:
            ticket = report_service.convert_to_ticket(report, created_by=request.user)
            from apps.tickets.serializers import TicketDetailSerializer
            return Response({
                'success': True,
                'message': f'Ticket {ticket.ticket_number} created successfully.',
                'data': TicketDetailSerializer(ticket).data
            }, status=status.HTTP_201_CREATED)
        except ValueError as e:
            return Response({'success': False, 'message': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception:
            return Response({'success': False, 'message': 'Unable to convert fault report into a work order. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)

    def destroy(self, request, *args, **kwargs):
        report = self.get_object()
        report.status = FaultReportStatus.DISCARDED
        report.save()
        return Response({
            'success': True,
            'message': f'Fault report #{report.id} marked as discarded.'
        }, status=status.HTTP_200_OK)
