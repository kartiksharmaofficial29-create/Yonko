"""
CLI helper to create or update an Admin user.
"""
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
sys.path.insert(0, str(BASE_DIR / 'apps' / 'common' / 'vendor'))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.development')
import django
django.setup()

from django.contrib.auth import get_user_model
from apps.common.utils import get_active_organization
from apps.accounts.models import UserRole

User = get_user_model()

def create_admin(email="admin@repairradar.com", password="AdminPassword123!", full_name="Plant System Administrator"):
    org = get_active_organization()
    user, created = User.objects.get_or_create(
        email=email.lower().strip(),
        defaults={
            'full_name': full_name,
            'role': UserRole.ADMIN,
            'organization': org,
            'is_staff': True,
            'is_superuser': True,
            'is_active': True,
        }
    )
    user.set_password(password)
    user.role = UserRole.ADMIN
    user.is_staff = True
    user.is_superuser = True
    user.organization = org
    user.save()

    status_str = "Created" if created else "Updated"
    print(f"[OK] {status_str} Admin: {user.email} (Password: {password})")
    return user

if __name__ == '__main__':
    create_admin()
