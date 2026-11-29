from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from apps.accounts.models import UserRole
from tests.factories import create_organization, create_supervisor

User = get_user_model()

class AuthenticationTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.supervisor_user = create_supervisor(email="supervisor@test.com", org=self.org)

    def test_public_registration_creates_supervisor_only(self):
        url = '/api/v1/auth/register/'
        payload = {
            'email': 'newsupervisor@repairradar.com',
            'full_name': 'New Supervisor',
            'phone_number': '+1-555-1234',
            'password': 'StrongPassword123!',
            'password_confirm': 'StrongPassword123!',
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['success'] is True
        assert 'tokens' in response.data
        assert 'access' in response.data['tokens']
        assert response.data['user']['role'] == UserRole.SUPERVISOR

        user = User.objects.get(email='newsupervisor@repairradar.com')
        assert user.role == UserRole.SUPERVISOR
        assert user.is_staff is False
        assert user.is_superuser is False

    def test_public_registration_ignores_role_tampering(self):
        """Even if role: admin or technician is passed in registration, backend forces supervisor."""
        url = '/api/v1/auth/register/'
        payload = {
            'email': 'hacker@repairradar.com',
            'full_name': 'Malicious User',
            'role': 'admin',
            'password': 'StrongPassword123!',
            'password_confirm': 'StrongPassword123!',
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_201_CREATED
        user = User.objects.get(email='hacker@repairradar.com')
        assert user.role == UserRole.SUPERVISOR
        assert not user.is_staff

    def test_login_successful(self):
        url = '/api/v1/auth/login/'
        payload = {
            'email': self.supervisor_user.email,
            'password': 'Password123!',
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_200_OK
        assert response.data['success'] is True
        assert 'tokens' in response.data
        assert 'access' in response.data['tokens']
        assert 'refresh' in response.data['tokens']
        assert response.data['user']['email'] == self.supervisor_user.email

    def test_login_invalid_credentials(self):
        url = '/api/v1/auth/login/'
        payload = {
            'email': self.supervisor_user.email,
            'password': 'WrongPassword!',
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_token_refresh(self):
        from rest_framework_simplejwt.tokens import RefreshToken
        refresh = RefreshToken.for_user(self.supervisor_user)

        url = '/api/v1/auth/token/refresh/'
        response = self.client.post(url, {'refresh': str(refresh)})
        assert response.status_code == status.HTTP_200_OK
        assert 'access' in response.data

    def test_user_me_profile_and_patch(self):
        from rest_framework_simplejwt.tokens import RefreshToken
        token = RefreshToken.for_user(self.supervisor_user).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        url = '/api/v1/auth/me/'
        response = self.client.get(url)
        assert response.status_code == status.HTTP_200_OK
        assert response.data['data']['email'] == self.supervisor_user.email
        assert response.data['data']['role'] == UserRole.SUPERVISOR

        # Patch profile
        patch_resp = self.client.patch(url, {'full_name': 'Updated Name', 'phone_number': '+1-999-9999'})
        assert patch_resp.status_code == status.HTTP_200_OK
        self.supervisor_user.refresh_from_db()
        assert self.supervisor_user.full_name == 'Updated Name'

    def test_change_password(self):
        from rest_framework_simplejwt.tokens import RefreshToken
        token = RefreshToken.for_user(self.supervisor_user).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        url = '/api/v1/auth/password/change/'
        payload = {
            'old_password': 'Password123!',
            'new_password': 'NewStrongPassword123!',
            'new_password_confirm': 'NewStrongPassword123!',
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_200_OK
        self.supervisor_user.refresh_from_db()
        assert self.supervisor_user.check_password('NewStrongPassword123!')

    def test_password_reset_request_does_not_reveal_existence(self):
        url = '/api/v1/auth/password/reset/'
        response = self.client.post(url, {'email': 'nonexistent@example.com'})
        assert response.status_code == status.HTTP_200_OK
        assert response.data['success'] is True

    def test_admin_user_provisioning(self):
        from rest_framework_simplejwt.tokens import RefreshToken
        from tests.factories import create_admin
        url = '/api/v1/auth/users/'

        # Supervisors cannot provision users
        token_sup = RefreshToken.for_user(self.supervisor_user).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token_sup}')
        resp_sup = self.client.get(url)
        assert resp_sup.status_code == status.HTTP_403_FORBIDDEN

        # Admins can list and provision users
        admin = create_admin(email="provadmin@test.com", org=self.org)
        token_adm = RefreshToken.for_user(admin).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token_adm}')

        resp_list = self.client.get(url)
        assert resp_list.status_code == status.HTTP_200_OK

        # Provision a new supervisor
        payload = {
            'email': 'provisioned.sup@test.com',
            'full_name': 'Provisioned Supervisor',
            'role': 'supervisor',
            'password': 'StrongPassword123!',
            'password_confirm': 'StrongPassword123!',
        }
        resp_create = self.client.post(url, payload)
        assert resp_create.status_code == status.HTTP_201_CREATED
        assert resp_create.data['data']['email'] == 'provisioned.sup@test.com'
        assert resp_create.data['data']['role'] == 'supervisor'
