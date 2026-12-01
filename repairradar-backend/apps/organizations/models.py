from django.db import models

class Organization(models.Model):
    name = models.CharField(max_length=255, help_text="Factory or company plant name")
    slug = models.SlugField(max_length=100, unique=True, help_text="Unique slug for company tenant")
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

    def __str__(self):
        return self.name
