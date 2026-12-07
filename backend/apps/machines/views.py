from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
from apps.common.permissions import IsSupervisorOrAdmin
from .models import Machine
from .serializers import MachineSerializer
from .filters import MachineFilter

class MachineViewSet(viewsets.ModelViewSet):
    """
    CRUD API for Machines strictly scoped to the authenticated user's company.
    Only Supervisors and Admins have access.
    """
    serializer_class = MachineSerializer
    permission_classes = (IsSupervisorOrAdmin,)
    filter_backends = (DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter)
    filterset_class = MachineFilter
    search_fields = ('name', 'machine_type', 'model_number', 'serial_number', 'location')
    ordering_fields = ('name', 'criticality', 'status', 'created_at')

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated or not getattr(user, 'organization_id', None):
            return Machine.objects.none()
        return (
            Machine.objects.filter(organization_id=user.organization_id)
            .select_related('organization', 'created_by')
            .order_by('name')
        )
