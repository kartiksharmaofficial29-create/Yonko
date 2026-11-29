from django.db import models

class Organization(models.Model):
    name = models.CharField(max_length=255, help_text="Factory or company plant name")
    slug = models.SlugField(max_length=100, unique=True, help_text="Unique slug for singleton organization")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'organizations'
        verbose_name = 'Organization'
        verbose_name_plural = 'Organizations'
        ordering = ['name']

    def __str__(self):
        return self.name
