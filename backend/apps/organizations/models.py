import secrets
from django.db import models

_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'


def generate_company_code() -> str:
    part1 = ''.join(secrets.choice(_CODE_ALPHABET) for _ in range(4))
    part2 = ''.join(secrets.choice(_CODE_ALPHABET) for _ in range(4))
    return f'CMP-{part1}-{part2}'


class Organization(models.Model):
    name = models.CharField(max_length=255, help_text="Factory or company plant name")
    slug = models.SlugField(max_length=100, unique=True, help_text="Unique slug for company tenant")
    company_code = models.CharField(
        max_length=32,
        unique=True,
        blank=True,
        default='',
        help_text="Unique verification Company ID assigned during registration",
    )
    industry = models.CharField(max_length=120, blank=True, default='', help_text="Optional industrial sector")
    location = models.CharField(max_length=255, blank=True, default='', help_text="Primary plant or headquarters location")
    contact_email = models.EmailField(blank=True, default='', help_text="Company operations contact email")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'organizations'
        verbose_name = 'Organization'
        verbose_name_plural = 'Organizations'
        ordering = ['name']

    def save(self, *args, **kwargs):
        if not self.company_code:
            candidate = generate_company_code()
            while Organization.objects.filter(company_code=candidate).exists():
                candidate = generate_company_code()
            self.company_code = candidate
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name
