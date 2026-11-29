import os
import sys
from pathlib import Path

# Configure Django and vendor path before importing any DRF components
BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))
vendor_dir = BASE_DIR / 'apps' / 'common' / 'vendor'
if str(vendor_dir) not in sys.path:
    sys.path.insert(0, str(vendor_dir))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.test')
import django
django.setup()

import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
from tests.factories import (
    create_organization,
    create_supervisor,
    create_admin,
    create_technician,
    create_machine,
)

@pytest.fixture
def api_client():
    return APIClient()

@pytest.fixture
def org(db):
    return create_organization()

@pytest.fixture
def supervisor_user(db, org):
    return create_supervisor(email="supervisor@test.com", org=org)

@pytest.fixture
def admin_user(db, org):
    return create_admin(email="admin@test.com", org=org)

@pytest.fixture
def technician_profile(db, org):
    return create_technician(email="technician1@test.com", org=org)

@pytest.fixture
def technician2_profile(db, org):
    return create_technician(email="technician2@test.com", full_name="Tech Two", org=org)

@pytest.fixture
def supervisor_client(api_client, supervisor_user):
    token = RefreshToken.for_user(supervisor_user).access_token
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
    api_client.user = supervisor_user
    return api_client

@pytest.fixture
def admin_client(api_client, admin_user):
    token = RefreshToken.for_user(admin_user).access_token
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
    api_client.user = admin_user
    return api_client

@pytest.fixture
def technician_client(api_client, technician_profile):
    token = RefreshToken.for_user(technician_profile.user).access_token
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
    api_client.user = technician_profile.user
    api_client.profile = technician_profile
    return api_client

@pytest.fixture
def sample_machine(db, org, supervisor_user):
    return create_machine(org=org, user=supervisor_user)
