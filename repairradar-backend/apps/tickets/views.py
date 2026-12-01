from rest_framework import status, viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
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
        if self.action in ['create', 'assign', 'reassign', 'close_ticket']:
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
            return Response({
                'success': True,
                'message': f'Work order {ticket.ticket_number} has been closed.',
                'data': TicketDetailSerializer(ticket).data
            }, status=status.HTTP_200_OK)
        except InvalidTransitionError as e:
            return Response({'success': False, 'message': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({'success': False, 'message': str(e)}, status=status.HTTP_400_BAD_REQUEST)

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
