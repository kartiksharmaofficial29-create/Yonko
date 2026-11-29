from django.contrib import admin
from .models import Ticket, TicketEvent

class TicketEventInline(admin.TabularInline):
    model = TicketEvent
    extra = 0
    readonly_fields = ('actor', 'event_type', 'from_status', 'to_status', 'note', 'created_at')


@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = ('ticket_number', 'title', 'machine', 'category', 'priority', 'status', 'assigned_technician', 'created_at')
    list_filter = ('status', 'priority', 'category')
    search_fields = ('ticket_number', 'title', 'description', 'machine__name')
    inlines = [TicketEventInline]


@admin.register(TicketEvent)
class TicketEventAdmin(admin.ModelAdmin):
    list_display = ('ticket', 'actor', 'event_type', 'from_status', 'to_status', 'created_at')
    list_filter = ('event_type',)
    search_fields = ('ticket__ticket_number', 'note', 'actor__full_name')
