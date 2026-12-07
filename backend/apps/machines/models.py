from django.db import models
from django.conf import settings

class MachineCriticality(models.TextChoices):
    LOW = 'low', 'Low'
    MEDIUM = 'medium', 'Medium'
    HIGH = 'high', 'High'
    CRITICAL = 'critical', 'Critical'


class MachineStatus(models.TextChoices):
    OPERATIONAL = 'operational', 'Operational'
    UNDER_MAINTENANCE = 'under_maintenance', 'Under Maintenance'
    DECOMMISSIONED = 'decommissioned', 'Decommissioned'


class Machine(models.Model):
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='machines'
    )
    name = models.CharField(max_length=200, db_index=True)
    machine_type = models.CharField(max_length=120, db_index=True)
    model_number = models.CharField(max_length=100, blank=True, null=True)
    serial_number = models.CharField(max_length=100, blank=True, null=True)
    location = models.CharField(max_length=200)
    criticality = models.CharField(
        max_length=20,
        choices=MachineCriticality.choices,
        default=MachineCriticality.MEDIUM,
        db_index=True
    )
    status = models.CharField(
        max_length=30,
        choices=MachineStatus.choices,
        default=MachineStatus.OPERATIONAL,
        db_index=True
    )
    notes = models.TextField(blank=True, null=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_machines'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'machines'
        verbose_name = 'Machine'
        verbose_name_plural = 'Machines'
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.machine_type}) - {self.location}"
