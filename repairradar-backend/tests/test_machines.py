from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken
from apps.machines.models import Machine, MachineCriticality, MachineStatus
from tests.factories import create_organization, create_supervisor, create_machine

class MachineTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.supervisor = create_supervisor(email="supervisor@test.com", org=self.org)
        self.token = RefreshToken.for_user(self.supervisor).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token}')
        self.sample_machine = create_machine(org=self.org, user=self.supervisor)

    def test_create_machine_by_supervisor(self):
        url = '/api/v1/machines/'
        payload = {
            'name': 'Precision Lathe P-5',
            'machine_type': 'lathe',
            'model_number': 'PL-500',
            'serial_number': 'SN-PL-5001',
            'location': 'Workshop Floor B',
            'criticality': MachineCriticality.HIGH,
            'status': MachineStatus.OPERATIONAL,
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['name'] == 'Precision Lathe P-5'
        assert response.data['organization'] == self.org.id

    def test_filter_machines(self):
        url = f'/api/v1/machines/?machine_type={self.sample_machine.machine_type}'
        response = self.client.get(url)
        assert response.status_code == status.HTTP_200_OK
        results = response.data.get('results', response.data)
        assert len(results) >= 1

    def test_patch_machine(self):
        url = f'/api/v1/machines/{self.sample_machine.id}/'
        response = self.client.patch(url, {'status': MachineStatus.UNDER_MAINTENANCE})
        assert response.status_code == status.HTTP_200_OK
        self.sample_machine.refresh_from_db()
        assert self.sample_machine.status == MachineStatus.UNDER_MAINTENANCE
