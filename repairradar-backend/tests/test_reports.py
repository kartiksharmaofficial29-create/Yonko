import io
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken
from apps.reports.models import FaultReport, FaultReportStatus, MaintenanceCategory, PriorityLevel
from tests.factories import create_organization, create_supervisor, create_machine, create_fault_report

def generate_test_image(filename="evidence.jpg", size=(100, 100), color=(255, 0, 0)):
    buf = io.BytesIO()
    img = Image.new('RGB', size, color=color)
    img.save(buf, format='JPEG')
    buf.seek(0)
    return SimpleUploadedFile(filename, buf.read(), content_type='image/jpeg')

class FaultReportTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.supervisor = create_supervisor(email="supervisor@test.com", org=self.org)
        self.token = RefreshToken.for_user(self.supervisor).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token}')
        self.sample_machine = create_machine(org=self.org, user=self.supervisor)

    def test_create_fault_report(self):
        url = '/api/v1/fault-reports/'
        payload = {
            'machine': self.sample_machine.id,
            'raw_text': 'CNC Machine #1 spindle is overheating with abnormal vibration. Production stopped.',
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['success'] is True
        report_data = response.data['data']
        assert report_data['machine'] == self.sample_machine.id
        assert report_data['status'] in [FaultReportStatus.DRAFT, FaultReportStatus.ANALYZED]

    def test_upload_evidence_image(self):
        url = '/api/v1/fault-reports/'
        img = generate_test_image()
        payload = {
            'machine': self.sample_machine.id,
            'raw_text': 'Oil puddle noticed under stamping cylinder manifold.',
            'images': [img],
        }
        response = self.client.post(url, payload, format='multipart')
        assert response.status_code == status.HTTP_201_CREATED
        report_data = response.data['data']
        assert len(report_data['images']) == 1

    def test_reject_more_than_three_images(self):
        url = '/api/v1/fault-reports/'
        images = [generate_test_image(f"test_{i}.jpg") for i in range(4)]
        payload = {
            'machine': self.sample_machine.id,
            'raw_text': 'Testing image limit overflow.',
            'images': images,
        }
        response = self.client.post(url, payload, format='multipart')
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_supervisor_review_and_patch(self):
        report = create_fault_report(machine=self.sample_machine, user=self.supervisor)
        url = f'/api/v1/fault-reports/{report.id}/'
        payload = {
            'final_category': MaintenanceCategory.HYDRAULIC,
            'final_priority': PriorityLevel.URGENT,
            'supervisor_notes': 'Reviewed on floor; confirmed high pressure leak risk.',
        }
        response = self.client.patch(url, payload)
        assert response.status_code == status.HTTP_200_OK
        report.refresh_from_db()
        assert report.final_category == MaintenanceCategory.HYDRAULIC
        assert report.final_priority == PriorityLevel.URGENT

    def test_convert_fault_report_to_ticket(self):
        report = create_fault_report(machine=self.sample_machine, user=self.supervisor)
        url = f'/api/v1/fault-reports/{report.id}/convert-to-ticket/'
        response = self.client.post(url)
        assert response.status_code == status.HTTP_201_CREATED
        assert 'ticket_number' in response.data['data']

        report.refresh_from_db()
        assert report.status == FaultReportStatus.CONVERTED_TO_TICKET
        assert hasattr(report, 'ticket') and report.ticket is not None

        # Cannot convert twice
        dup_resp = self.client.post(url)
        assert dup_resp.status_code == status.HTTP_400_BAD_REQUEST
