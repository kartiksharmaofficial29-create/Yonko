import django_filters
from .models import Machine

class MachineFilter(django_filters.FilterSet):
    name = django_filters.CharFilter(lookup_expr='icontains')
    machine_type = django_filters.CharFilter(lookup_expr='icontains')
    location = django_filters.CharFilter(lookup_expr='icontains')
    criticality = django_filters.ChoiceFilter(choices=Machine.criticality.field.choices)
    status = django_filters.ChoiceFilter(choices=Machine.status.field.choices)

    class Meta:
        model = Machine
        fields = ['machine_type', 'criticality', 'status', 'location', 'name']
