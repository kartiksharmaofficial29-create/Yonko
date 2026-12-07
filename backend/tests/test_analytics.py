from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken
from apps.tickets.models import TicketStatus
from tests.factories import create_organization, create_supervisor, create_machine, create_ticket

class AnalyticsTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.supervisor = create_supervisor(email="supervisor@test.com", org=self.org)
        self.token = RefreshToken.for_user(self.supervisor).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token}')
        self.sample_machine = create_machine(org=self.org, user=self.supervisor)

    def test_dashboard_summary_metrics(self):
        create_ticket(machine=self.sample_machine, status=TicketStatus.OPEN)
        create_ticket(machine=self.sample_machine, status=TicketStatus.RESOLVED)

        url = '/api/v1/dashboard/summary/'
        response = self.client.get(url)
        assert response.status_code == status.HTTP_200_OK
        data = response.data['data']
        assert data['total_tickets'] >= 2
        assert data['open_tickets'] >= 1
        assert data['resolved_tickets'] >= 1
        assert 'active_technicians_count' in data
        assert 'operational_machines_count' in data

    def test_analytics_overview_distributions(self):
        url = '/api/v1/analytics/overview/?days=30'
        response = self.client.get(url)
        assert response.status_code == status.HTTP_200_OK
        data = response.data['data']
        assert 'tickets_by_category' in data
        assert 'tickets_by_priority' in data
        assert 'tickets_by_status' in data
        assert 'tickets_trend_daily' in data
        assert 'avg_resolution_time_hours' in data

    def test_nlp_performance_metrics(self):
        url = '/api/v1/analytics/nlp-performance/'
        response = self.client.get(url)
        assert response.status_code == status.HTTP_200_OK
        data = response.data['data']
        assert 'success_rate_percent' in data
        assert 'avg_latency_ms' in data
        assert 'gemini_utilization_percent' in data

    def test_analytics_export_csv_and_json(self):
        # JSON export
        resp_json = self.client.get('/api/v1/analytics/export/?format=json')
        assert resp_json.status_code == status.HTTP_200_OK
        assert resp_json.data['success'] is True

        # CSV export
        resp_csv = self.client.get('/api/v1/analytics/export/?format=csv')
        assert resp_csv.status_code == status.HTTP_200_OK
        assert resp_csv['Content-Type'].startswith('text/csv')
        assert b'Total Work Orders' in resp_csv.content

        # Formatted Excel (.xlsx) export
        import io
        from openpyxl import load_workbook
        resp_xlsx = self.client.get('/api/v1/analytics/export/?export_format=xlsx')
        assert resp_xlsx.status_code == status.HTTP_200_OK
        assert resp_xlsx['Content-Type'] == 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        wb = load_workbook(io.BytesIO(resp_xlsx.content))
        assert 'Executive Summary' in wb.sheetnames
        assert 'Work Orders' in wb.sheetnames
        assert 'Technician Roster' in wb.sheetnames

    def test_supervisor_activity_log_permissions_and_listing(self):
        from apps.analytics.models import ActivityLog
        from tests.factories import create_admin
        ActivityLog.objects.create(
            organization=self.org,
            actor=self.supervisor,
            actor_name=self.supervisor.full_name,
            actor_role="supervisor",
            action="report_created",
            description="Created report #1"
        )
        url = '/api/v1/analytics/supervisor-activity/'
        
        # Supervisors cannot access admin-only activity audit log
        resp_sup = self.client.get(url)
        assert resp_sup.status_code == status.HTTP_403_FORBIDDEN

        # Admins can access
        admin = create_admin(email="auditadmin@test.com", org=self.org)
        admin_token = RefreshToken.for_user(admin).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_token}')
        resp_admin = self.client.get(url)
        assert resp_admin.status_code == status.HTTP_200_OK
        assert len(resp_admin.data['results']) >= 1
