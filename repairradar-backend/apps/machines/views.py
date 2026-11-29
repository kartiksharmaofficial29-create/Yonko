from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
from apps.common.permissions import IsSupervisorOrAdmin
from .models import Machine
from .serializers import MachineSerializer
from .filters import MachineFilter

class MachineViewSet(viewsets.ModelViewSet):
    """
    CRUD API for Machines within the single organization.
    Only Supervisors and Admins have access.
    """
    queryset = Machine.objects.all().select_related('organization', 'created_by').order_by('name')
    serializer_class = MachineSerializer
    permission_classes = (IsSupervisorOrAdmin,)
    filter_backends = (DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter)
    filterset_class = MachineFilter
    search_fields = ('name', 'machine_type', 'model_number', 'serial_number', 'location')
    ordering_fields = ('name', 'criticality', 'status', 'created_at')
