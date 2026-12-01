from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from apps.accounts.authentication import APP_ADMIN, APP_COOKIES, APP_FIELD, issue_scoped_tokens
from apps.accounts.models import UserRole
from tests.factories import (
    create_admin,
    create_machine,
    create_organization,
    create_supervisor,
    create_technician,
)

User = get_user_model()


class AuthenticationTests(APITestCase):
    def setUp(self):
        self.org = create_organization(name="Alpha Plant", slug="alpha-plant")
        self.admin_user = create_admin(email="admin@alpha.com", org=self.org)
        self.supervisor_user = create_supervisor(email="supervisor@alpha.com", org=self.org)
        self.tech_profile = create_technician(email="tech@alpha.com", org=self.org)

    def test_public_self_registration_is_disabled(self):
        url = '/api/v1/auth/register/'
        payload = {
            'email': 'newsupervisor@repairradar.com',
            'full_name': 'New Supervisor',
            'password': 'StrongPassword123!',
            'password_confirm': 'StrongPassword123!',
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_company_first_admin_onboarding_flow(self):
        # Step 1: Register company
        step1_resp = self.client.post(
            '/api/v1/auth/admin/register-company/',
            {
                'name': 'Beta Precision Works',
                'industry': 'Robotics',
                'location': 'Austin, TX',
                'contact_email': 'ops@betaworks.io',
            },
        )
        assert step1_resp.status_code == status.HTTP_201_CREATED
        assert step1_resp.data['organization']['name'] == 'Beta Precision Works'
        onboarding_token = step1_resp.data['onboarding_token']

        # Step 2: Admin signup linked to newly created company
        step2_resp = self.client.post(
            '/api/v1/auth/admin/signup/',
            {
                'onboarding_token': onboarding_token,
                'full_name': 'Beta Owner',
                'email': 'owner@betaworks.io',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
            },
        )
        assert step2_resp.status_code == status.HTTP_201_CREATED
        assert step2_resp.data['requires_login'] is True
        assert step2_resp.data['user']['role'] == UserRole.ADMIN
        assert step2_resp.data['user']['organization_name'] == 'Beta Precision Works'

        # Reusing token after Admin exists must fail
        reuse_resp = self.client.post(
            '/api/v1/auth/admin/signup/',
            {
                'onboarding_token': onboarding_token,
                'full_name': 'Duplicate Owner',
                'email': 'dup@betaworks.io',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
            },
        )
        assert reuse_resp.status_code == status.HTTP_400_BAD_REQUEST

        # Step 3: Admin logs in on Admin App
        login_resp = self.client.post(
            '/api/v1/auth/admin/login/',
            {'email': 'owner@betaworks.io', 'password': 'StrongPassword123!'},
        )
        assert login_resp.status_code == status.HTTP_200_OK
        assert login_resp.data['app_scope'] == APP_ADMIN
        assert APP_COOKIES[APP_ADMIN]['access'] in login_resp.cookies
        assert APP_COOKIES[APP_FIELD]['access'] not in login_resp.cookies

        # Cannot log in as Admin on Field App
        field_reject = self.client.post(
            '/api/v1/auth/field/login/',
            {'email': 'owner@betaworks.io', 'password': 'StrongPassword123!'},
        )
        assert field_reject.status_code == status.HTTP_403_FORBIDDEN

    def test_field_login_accepts_staff_and_rejects_admin(self):
        # Supervisor logs in on Field App
        sup_resp = self.client.post(
            '/api/v1/auth/field/login/',
            {'email': self.supervisor_user.email, 'password': 'Password123!'},
        )
        assert sup_resp.status_code == status.HTTP_200_OK
        assert sup_resp.data['app_scope'] == APP_FIELD
        assert sup_resp.data['user']['organization_name'] == 'Alpha Plant'
        assert APP_COOKIES[APP_FIELD]['access'] in sup_resp.cookies
        assert APP_COOKIES[APP_ADMIN]['access'] not in sup_resp.cookies

        # Technician logs in on Field App
        tech_resp = self.client.post(
            '/api/v1/auth/field/login/',
            {'email': self.tech_profile.user.email, 'password': 'Password123!'},
        )
        assert tech_resp.status_code == status.HTTP_200_OK
        assert tech_resp.data['user']['role'] == UserRole.TECHNICIAN

        # Staff cannot log in on Admin App
        admin_reject_sup = self.client.post(
            '/api/v1/auth/admin/login/',
            {'email': self.supervisor_user.email, 'password': 'Password123!'},
        )
        assert admin_reject_sup.status_code == status.HTTP_403_FORBIDDEN

        admin_reject_tech = self.client.post(
            '/api/v1/auth/admin/login/',
            {'email': self.tech_profile.user.email, 'password': 'Password123!'},
        )
        assert admin_reject_tech.status_code == status.HTTP_403_FORBIDDEN

    def test_cross_app_token_scope_is_rejected(self):
        admin_tokens = issue_scoped_tokens(self.admin_user, APP_ADMIN)
        field_tokens = issue_scoped_tokens(self.supervisor_user, APP_FIELD)

        # Admin token rejected on Field App requests
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {admin_tokens['access']}",
            HTTP_X_REPAIRRADAR_APP=APP_FIELD,
        )
        resp_admin_in_field = self.client.get('/api/v1/auth/me/')
        assert resp_admin_in_field.status_code == status.HTTP_401_UNAUTHORIZED

        # Field token rejected on Admin App requests
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {field_tokens['access']}",
            HTTP_X_REPAIRRADAR_APP=APP_ADMIN,
        )
        resp_field_in_admin = self.client.get('/api/v1/auth/me/')
        assert resp_field_in_admin.status_code == status.HTTP_401_UNAUTHORIZED

    def test_login_invalid_credentials(self):
        response = self.client.post(
            '/api/v1/auth/field/login/',
            {'email': self.supervisor_user.email, 'password': 'WrongPassword!'},
        )
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_scoped_token_refresh(self):
        tokens = issue_scoped_tokens(self.supervisor_user, APP_FIELD)
        response = self.client.post(
            '/api/v1/auth/field/token/refresh/',
            {'refresh': tokens['refresh']},
        )
        assert response.status_code == status.HTTP_200_OK
        assert 'access' in response.data

        # Field refresh token rejected at Admin refresh endpoint
        wrong_refresh = self.client.post(
            '/api/v1/auth/admin/token/refresh/',
            {'refresh': tokens['refresh']},
        )
        assert wrong_refresh.status_code == status.HTTP_401_UNAUTHORIZED

    def test_user_me_profile_and_patch(self):
        tokens = issue_scoped_tokens(self.supervisor_user, APP_FIELD)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {tokens['access']}",
            HTTP_X_REPAIRRADAR_APP=APP_FIELD,
        )

        url = '/api/v1/auth/me/'
        response = self.client.get(url)
        assert response.status_code == status.HTTP_200_OK
        assert response.data['data']['email'] == self.supervisor_user.email
        assert response.data['data']['organization_name'] == 'Alpha Plant'

        patch_resp = self.client.patch(url, {'full_name': 'Updated Name', 'phone_number': '+1-999-9999'})
        assert patch_resp.status_code == status.HTTP_200_OK
        self.supervisor_user.refresh_from_db()
        assert self.supervisor_user.full_name == 'Updated Name'

    def test_change_password(self):
        tokens = issue_scoped_tokens(self.supervisor_user, APP_FIELD)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")

        response = self.client.post(
            '/api/v1/auth/password/change/',
            {
                'old_password': 'Password123!',
                'new_password': 'NewStrongPassword123!',
                'new_password_confirm': 'NewStrongPassword123!',
            },
        )
        assert response.status_code == status.HTTP_200_OK
        self.supervisor_user.refresh_from_db()
        assert self.supervisor_user.check_password('NewStrongPassword123!')

    def test_password_reset_request_does_not_reveal_existence(self):
        response = self.client.post('/api/v1/auth/password/reset/', {'email': 'nonexistent@example.com'})
        assert response.status_code == status.HTTP_200_OK
        assert response.data['success'] is True

    def test_admin_staff_provisioning_and_multi_tenant_isolation(self):
        org_b = create_organization(name="Beta Plant", slug="beta-plant")
        beta_admin = create_admin(email="admin@beta.com", org=org_b)
        create_machine(name="Beta Lathe", org=org_b, user=beta_admin)
        create_machine(name="Alpha Press", org=self.org, user=self.admin_user)

        # Supervisors cannot access Admin user management
        sup_tokens = issue_scoped_tokens(self.supervisor_user, APP_FIELD)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sup_tokens['access']}")
        assert self.client.get('/api/v1/auth/users/').status_code == status.HTTP_403_FORBIDDEN

        # Alpha Admin lists & provisions only within Alpha Plant
        adm_tokens = issue_scoped_tokens(self.admin_user, APP_ADMIN)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {adm_tokens['access']}",
            HTTP_X_REPAIRRADAR_APP=APP_ADMIN,
        )
        resp_create = self.client.post(
            '/api/v1/auth/users/',
            {
                'email': 'sup2@alpha.com',
                'full_name': 'Alpha Supervisor 2',
                'role': 'supervisor',
                'password': 'StrongPassword123!',
                'password_confirm': 'StrongPassword123!',
            },
        )
        assert resp_create.status_code == status.HTTP_201_CREATED
        assert resp_create.data['data']['organization'] == self.org.id

        # Alpha Admin only sees Alpha users & Alpha machines
        users_resp = self.client.get('/api/v1/auth/users/')
        emails = {u['email'] for u in users_resp.data['data']}
        assert 'sup2@alpha.com' in emails
        assert 'admin@beta.com' not in emails

        machines_resp = self.client.get('/api/v1/machines/')
        machine_names = {m['name'] for m in machines_resp.data['results']}
        assert 'Alpha Press' in machine_names
        assert 'Beta Lathe' not in machine_names

    def test_no_super_admin_bypass(self):
        """Even if is_superuser/is_staff flags exist on a non-admin role, IsAdmin must deny."""
        self.supervisor_user.is_staff = True
        self.supervisor_user.is_superuser = True
        self.supervisor_user.save()

        sup_tokens = issue_scoped_tokens(self.supervisor_user, APP_FIELD)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sup_tokens['access']}")
        resp = self.client.get('/api/v1/auth/users/')
        assert resp.status_code == status.HTTP_403_FORBIDDEN
