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

    def test_google_oauth_login_validates_existing_company_admin_only(self):
        from unittest.mock import patch
        from django.test import override_settings

        # Rejects when GOOGLE_OAUTH_CLIENT_ID is unconfigured
        with override_settings(GOOGLE_OAUTH_CLIENT_ID='', GOOGLE_OAUTH_CLIENT_SECRET=''):
            unconf = self.client.post('/api/v1/auth/google/', {'id_token': 'tok', 'mode': 'login'})
            assert unconf.status_code == status.HTTP_503_SERVICE_UNAVAILABLE

        with override_settings(GOOGLE_OAUTH_CLIENT_ID='test-client.apps.googleusercontent.com', GOOGLE_OAUTH_CLIENT_SECRET='sec'):
            # Field app blocked
            field_resp = self.client.post(
                '/api/v1/auth/google/',
                {'id_token': 'tok', 'mode': 'login'},
                HTTP_X_REPAIRRADAR_APP=APP_FIELD,
            )
            assert field_resp.status_code == status.HTTP_403_FORBIDDEN

            # Unregistered Google email must be rejected (no auto account creation on login)
            with patch('apps.accounts.views.google_id_token.verify_oauth2_token') as mock_verify:
                mock_verify.return_value = {
                    'iss': 'https://accounts.google.com',
                    'email_verified': True,
                    'email': 'stranger@gmail.com',
                    'sub': 'sub-stranger',
                }
                missing = self.client.post('/api/v1/auth/google/', {'id_token': 'tok', 'mode': 'login'})
                assert missing.status_code == status.HTTP_403_FORBIDDEN

                # Supervisor cannot use Admin Google OAuth
                mock_verify.return_value['email'] = self.supervisor_user.email
                sup_denied = self.client.post('/api/v1/auth/google/', {'id_token': 'tok', 'mode': 'login'})
                assert sup_denied.status_code == status.HTTP_403_FORBIDDEN

                # Existing Company Admin succeeds cleanly
                mock_verify.return_value['email'] = self.admin_user.email
                ok_resp = self.client.post('/api/v1/auth/google/', {'id_token': 'tok', 'mode': 'login'})
                assert ok_resp.status_code == status.HTTP_200_OK
                assert ok_resp.data['requires_name_completion'] is False
                assert ok_resp.data['app_scope'] == APP_ADMIN
                assert ok_resp.data['user']['email'] == self.admin_user.email
                assert 'access' in ok_resp.data['tokens']

    def test_google_oauth_admin_onboarding_requires_company_and_name_entry(self):
        from unittest.mock import patch
        from django.test import override_settings

        # Register company first (Step 1)
        reg_resp = self.client.post(
            '/api/v1/auth/admin/register-company/',
            {'name': 'Google OAuth Plant', 'industry': 'CNC'},
        )
        assert reg_resp.status_code == status.HTTP_201_CREATED
        onboarding_token = reg_resp.data['onboarding_token']

        with override_settings(GOOGLE_OAUTH_CLIENT_ID='test-client.apps.googleusercontent.com', GOOGLE_OAUTH_CLIENT_SECRET='sec'):
            with patch('apps.accounts.views.http_requests.post') as mock_token_post, \
                 patch('apps.accounts.views.google_id_token.verify_oauth2_token') as mock_verify:
                mock_token_post.return_value.status_code = 200
                mock_token_post.return_value.json.return_value = {'id_token': 'exchanged-id-token'}
                mock_verify.return_value = {
                    'iss': 'https://accounts.google.com',
                    'email_verified': True,
                    'email': 'kartik.admin@gmail.com',
                    'sub': 'sub-kartik',
                }

                # Signup requires valid onboarding token after company registration
                missing_tok = self.client.post(
                    '/api/v1/auth/google/',
                    {'code': 'auth-code', 'redirect_uri': 'http://localhost:5174/auth/google/callback', 'mode': 'signup'},
                )
                assert missing_tok.status_code == status.HTTP_400_BAD_REQUEST

                # Valid onboarding token + Google code returns profile-completion token WITHOUT creating user with email-as-name
                step2_resp = self.client.post(
                    '/api/v1/auth/google/',
                    {
                        'code': 'auth-code',
                        'redirect_uri': 'http://localhost:5174/auth/google/callback',
                        'mode': 'signup',
                        'onboarding_token': onboarding_token,
                    },
                )
                assert step2_resp.status_code == status.HTTP_200_OK
                assert step2_resp.data['requires_name_completion'] is True
                google_signup_token = step2_resp.data['google_signup_token']
                assert not User.objects.filter(email='kartik.admin@gmail.com').exists()

                # Rejects email-as-name on complete-profile
                bad_name = self.client.post(
                    '/api/v1/auth/google/complete-profile/',
                    {'google_signup_token': google_signup_token, 'full_name': 'kartik.admin@gmail.com'},
                )
                assert bad_name.status_code == status.HTTP_400_BAD_REQUEST

                # Untrusted redirect URI path / non-https origin must be rejected
                bad_redirect = self.client.post(
                    '/api/v1/auth/google/',
                    {
                        'code': 'auth-code',
                        'redirect_uri': 'http://localhost:5174/evil-path',
                        'mode': 'signup',
                        'onboarding_token': onboarding_token,
                    },
                )
                assert bad_redirect.status_code == status.HTTP_400_BAD_REQUEST

                # Field app cannot submit profile completion
                field_complete = self.client.post(
                    '/api/v1/auth/google/complete-profile/',
                    {'google_signup_token': google_signup_token, 'full_name': 'Kartik Sharma'},
                    HTTP_X_REPAIRRADAR_APP=APP_FIELD,
                )
                assert field_complete.status_code == status.HTTP_403_FORBIDDEN

                # Accepts real full name and creates Company Admin with that full name
                done_resp = self.client.post(
                    '/api/v1/auth/google/complete-profile/',
                    {'google_signup_token': google_signup_token, 'full_name': 'Kartik Sharma'},
                )
                assert done_resp.status_code == status.HTTP_201_CREATED
                assert done_resp.data['user']['full_name'] == 'Kartik Sharma'
                assert done_resp.data['user']['email'] == 'kartik.admin@gmail.com'
                assert done_resp.data['user']['role'] == UserRole.ADMIN
                assert done_resp.data['organization']['name'] == 'Google OAuth Plant'
                assert 'access' in done_resp.data['tokens']

                # Single-use replay of the same google_signup_token is rejected
                replay_resp = self.client.post(
                    '/api/v1/auth/google/complete-profile/',
                    {'google_signup_token': google_signup_token, 'full_name': 'Hijacked Name'},
                )
                assert replay_resp.status_code == status.HTTP_400_BAD_REQUEST
