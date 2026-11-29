import uuid
import re
from django.conf import settings

def get_active_organization():
    """
    Resolves the single active Organization for the deployment.
    Creates or retrieves the singleton record based on settings.
    """
    from apps.organizations.models import Organization
    name = getattr(settings, 'DEFAULT_ORGANIZATION_NAME', 'Demo Manufacturing Plant')
    slug = getattr(settings, 'DEFAULT_ORGANIZATION_SLUG', 'demo-plant')
    org, _ = Organization.objects.get_or_create(
        slug=slug,
        defaults={'name': name}
    )
    return org

def generate_ticket_number(year: int = None, sequence: int = 1) -> str:
    """
    Generates human-readable ticket number, e.g. RR-2026-000123.
    """
    import datetime
    if not year:
        year = datetime.datetime.now().year
    return f"RR-{year}-{sequence:06d}"
