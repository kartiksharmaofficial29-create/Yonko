from django.contrib import admin
from .models import Machine

@admin.register(Machine)
class MachineAdmin(admin.ModelAdmin):
    list_display = ('name', 'machine_type', 'location', 'criticality', 'status', 'created_at')
    list_filter = ('criticality', 'status', 'machine_type')
    search_fields = ('name', 'machine_type', 'model_number', 'serial_number', 'location')
    ordering = ('name',)
