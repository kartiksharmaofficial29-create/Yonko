import django_filters
from .models import Ticket

class TicketFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=Ticket.status.field.choices)
    priority = django_filters.ChoiceFilter(choices=Ticket.priority.field.choices)
    category = django_filters.ChoiceFilter(choices=Ticket.category.field.choices)
    machine = django_filters.NumberFilter(field_name='machine_id')
    assigned_technician = django_filters.NumberFilter(field_name='assigned_technician_id')
    created_at_after = django_filters.DateTimeFilter(field_name='created_at', lookup_expr='gte')
    created_at_before = django_filters.DateTimeFilter(field_name='created_at', lookup_expr='lte')

    class Meta:
        model = Ticket
        fields = ['status', 'priority', 'category', 'machine', 'assigned_technician']
