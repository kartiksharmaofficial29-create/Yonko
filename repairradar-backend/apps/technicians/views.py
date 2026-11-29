from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from apps.common.permissions import IsAdmin, IsSupervisorOrAdmin
from .models import TechnicianProfile, Skill
from .serializers import (
    TechnicianProfileSerializer,
    CreateTechnicianSerializer,
    SkillSerializer,
)

class TechnicianViewSet(viewsets.ModelViewSet):
    """
    Technician Management API.
    - List/Retrieve: Supervisors and Admins
    - Create/Delete: Admins only (Technicians cannot self-register)
    """
    queryset = TechnicianProfile.objects.select_related('user').prefetch_related('skills').all().order_by('user__full_name')
    serializer_class = TechnicianProfileSerializer

    def get_permissions(self):
        if self.action in ['create', 'destroy']:
            return [IsAdmin()]
        return [IsSupervisorOrAdmin()]

    def create(self, request, *args, **kwargs):
        serializer = CreateTechnicianSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response({
            'success': True,
            'message': 'Technician provisioned successfully.',
            'data': TechnicianProfileSerializer(profile).data
        }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'], url_path='workload')
    def workload(self, request, pk=None):
        profile = self.get_object()
        active_tickets = profile.assigned_tickets.filter(
            status__in=['assigned', 'in_progress', 'on_hold']
        ).values('id', 'ticket_number', 'title', 'status', 'priority', 'created_at')

        return Response({
            'success': True,
            'data': {
                'technician_id': profile.id,
                'name': profile.user.full_name,
                'availability': profile.availability,
                'active_tickets_count': len(active_tickets),
                'active_tickets': list(active_tickets),
            }
        }, status=status.HTTP_200_OK)


class SkillViewSet(viewsets.ModelViewSet):
    queryset = Skill.objects.all().order_by('name')
    serializer_class = SkillSerializer
    permission_classes = (IsSupervisorOrAdmin,)
