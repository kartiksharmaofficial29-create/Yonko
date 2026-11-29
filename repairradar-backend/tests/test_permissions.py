from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken
from tests.factories import (
    create_organization,
    create_supervisor,
    create_admin,
    create_technician,
)

class RolePermissionTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.supervisor = create_supervisor(email="supervisor@test.com", org=self.org)
        self.admin = create_admin(email="admin@test.com", org=self.org)
        self.tech_profile = create_technician(email="technician@test.com", org=self.org)

        # Clients
        self.supervisor_token = RefreshToken.for_user(self.supervisor).access_token
        self.admin_token = RefreshToken.for_user(self.admin).access_token
        self.tech_token = RefreshToken.for_user(self.tech_profile.user).access_token

    def test_technician_cannot_access_machines(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.tech_token}')
        response = self.client.get('/api/v1/machines/')
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_technician_cannot_manage_technicians(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.tech_token}')
        response = self.client.get('/api/v1/technicians/')
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_technician_cannot_create_technician(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.tech_token}')
        response = self.client.post('/api/v1/technicians/', {
            'email': 'tech_new@example.com',
            'full_name': 'New Tech',
            'password': 'Password123!',
        })
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_technician_cannot_access_analytics(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.tech_token}')
        response = self.client.get('/api/v1/analytics/overview/')
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_supervisor_can_access_machines_and_analytics(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.supervisor_token}')
        m_resp = self.client.get('/api/v1/machines/')
        assert m_resp.status_code == status.HTTP_200_OK
        a_resp = self.client.get('/api/v1/analytics/overview/')
        assert a_resp.status_code == status.HTTP_200_OK

    def test_supervisor_cannot_create_technician(self):
        """Only Admin can provision Technician users."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.supervisor_token}')
        response = self.client.post('/api/v1/technicians/', {
            'email': 'tech_new@example.com',
            'full_name': 'New Tech',
            'password': 'Password123!',
        })
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_admin_can_access_all(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        assert self.client.get('/api/v1/machines/').status_code == status.HTTP_200_OK
        assert self.client.get('/api/v1/technicians/').status_code == status.HTTP_200_OK
        assert self.client.get('/api/v1/analytics/overview/').status_code == status.HTTP_200_OK
