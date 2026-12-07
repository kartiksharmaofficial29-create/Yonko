from django.contrib import admin
from .models import User

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ('email', 'full_name', 'role', 'organization', 'is_active', 'date_joined')
    list_filter = ('role', 'is_active', 'organization')
    search_fields = ('email', 'full_name')
    ordering = ('-date_joined',)
