from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken
from apps.technicians.models import Skill, TechnicianProfile, AvailabilityStatus
from apps.technicians.services import TechnicianMatchingService
from tests.factories import create_organization, create_admin, create_supervisor, create_technician

class TechnicianTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.admin = create_admin(email="admin@test.com", org=self.org)
        self.supervisor = create_supervisor(email="supervisor@test.com", org=self.org)
        self.technician_profile = create_technician(email="tech@test.com", org=self.org)

    def test_admin_can_provision_technician(self):
        token = RefreshToken.for_user(self.admin).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        skill = Skill.objects.create(name='Pneumatic Control', slug='pneumatic-control', category='Pneumatic')
        url = '/api/v1/technicians/'
        payload = {
            'email': 'newtechnician@repairradar.com',
            'full_name': 'Robert Taylor',
            'password': 'TechPassword123!',
            'employee_code': 'TECH-999',
            'skill_ids': [skill.id],
            'expertise_description': 'Pneumatic air lines, regulators, and actuators.',
            'service_area': 'Utility Sector',
            'years_of_experience': 6,
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['data']['name'] == 'Robert Taylor'
        assert response.data['data']['employee_code'] == 'TECH-999'

    def test_technician_workload_endpoint(self):
        token = RefreshToken.for_user(self.supervisor).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        url = f'/api/v1/technicians/{self.technician_profile.id}/workload/'
        response = self.client.get(url)
        assert response.status_code == status.HTTP_200_OK
        assert response.data['data']['technician_id'] == self.technician_profile.id
        assert 'active_tickets_count' in response.data['data']

    def test_explainable_technician_matching_algorithm(self):
        tech_good = create_technician(
            email='good_tech@example.com',
            full_name='Alice Spindle Specialist',
            availability=AvailabilityStatus.AVAILABLE,
            org=self.org
        )
        skill = Skill.objects.create(name='Spindle Maintenance', slug='spindle-maintenance', category='Mechanical')
        tech_good.skills.add(skill)

        tech_busy = create_technician(
            email='busy_tech@example.com',
            full_name='Bob General Worker',
            availability=AvailabilityStatus.LEAVE,
            org=self.org
        )

        matcher = TechnicianMatchingService()
        ranked = matcher.match_technicians(
            category='mechanical',
            machine_type='CNC machine',
            component='spindle',
            report_text='CNC spindle grinding noise and vibration',
            top_k=2
        )

        assert len(ranked) >= 2
        top = ranked[0]
        assert top['technician_id'] == tech_good.id
        assert top['rank'] == 1
        assert top['match_score'] > ranked[1]['match_score']
        assert len(top['reasons']) > 0
