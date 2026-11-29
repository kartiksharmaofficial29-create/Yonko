from django.contrib import admin
from .models import Skill, TechnicianProfile

@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'category')
    search_fields = ('name', 'category')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(TechnicianProfile)
class TechnicianProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'employee_code', 'availability', 'years_of_experience', 'service_area', 'created_at')
    list_filter = ('availability',)
    search_fields = ('user__full_name', 'user__email', 'employee_code', 'service_area')
