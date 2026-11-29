from django.contrib.auth.models import AbstractUser
from django.db import models
from .managers import UserManager

class UserRole(models.TextChoices):
    SUPERVISOR = 'supervisor', 'Supervisor'
    TECHNICIAN = 'technician', 'Technician'
    ADMIN = 'admin', 'Admin'


class User(AbstractUser):
    username = None  # Remove username field
    email = models.EmailField('email address', unique=True, db_index=True)
    full_name = models.CharField(max_length=255)
    role = models.CharField(
        max_length=20,
        choices=UserRole.choices,
        default=UserRole.SUPERVISOR,
        db_index=True
    )
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='users',
        null=True,
        blank=True
    )
    phone_number = models.CharField(max_length=32, blank=True, null=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name']

    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
        ordering = ['-date_joined']

    def __str__(self):
        return f"{self.full_name} ({self.email}) - {self.get_role_display()}"

    @property
    def is_supervisor(self):
        return self.role == UserRole.SUPERVISOR

    @property
    def is_technician(self):
        return self.role == UserRole.TECHNICIAN

    @property
    def is_admin_role(self):
        return self.role == UserRole.ADMIN or self.is_staff or self.is_superuser
