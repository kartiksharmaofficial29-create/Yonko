from django.db import models
from django.conf import settings

class Skill(models.Model):
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='custom_skills',
        help_text="Null for shared plant-standard skills; set for organization-specific manual skills."
    )
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120)
    category = models.CharField(max_length=100, blank=True, null=True, help_text="e.g. Mechanical, Electrical, Automation")

    class Meta:
        db_table = 'skills'
        verbose_name = 'Skill'
        verbose_name_plural = 'Skills'
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(
                fields=['organization', 'slug'],
                condition=models.Q(organization__isnull=False),
                name='uniq_org_skill_slug',
            ),
            models.UniqueConstraint(
                fields=['slug'],
                condition=models.Q(organization__isnull=True),
                name='uniq_global_skill_slug',
            ),
        ]

    def __str__(self):
        return self.name


class AvailabilityStatus(models.TextChoices):
    AVAILABLE = 'available', 'Available'
    ON_JOB = 'on_job', 'On Job'
    LEAVE = 'leave', 'On Leave'
    UNAVAILABLE = 'unavailable', 'Unavailable'
    INACTIVE = 'inactive', 'Inactive'


class TechnicianProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='technician_profile',
        limit_choices_to={'role': 'technician'}
    )
    employee_code = models.CharField(max_length=50, unique=True, null=True, blank=True)
    skills = models.ManyToManyField(Skill, related_name='technicians', blank=True)
    expertise_description = models.TextField(
        blank=True,
        help_text="Detailed textual description of technician domain skills, tools, and background for semantic matching."
    )
    service_area = models.CharField(max_length=150, blank=True, help_text="e.g. Workshop Line A, Cleanroom B")
    availability = models.CharField(
        max_length=20,
        choices=AvailabilityStatus.choices,
        default=AvailabilityStatus.AVAILABLE,
        db_index=True
    )
    status_note = models.CharField(
        max_length=255,
        blank=True,
        default='',
        help_text="Optional daily status reason entered by technician or admin."
    )
    status_updated_at = models.DateTimeField(null=True, blank=True)
    years_of_experience = models.PositiveIntegerField(default=0, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'technician_profiles'
        verbose_name = 'Technician Profile'
        verbose_name_plural = 'Technician Profiles'
        ordering = ['user__full_name']

    def __str__(self):
        return f"{self.user.full_name} ({self.get_availability_display()})"

    @property
    def active_tickets_count(self) -> int:
        return self.assigned_tickets.filter(
            status__in=['assigned', 'in_progress', 'on_hold']
        ).count()
