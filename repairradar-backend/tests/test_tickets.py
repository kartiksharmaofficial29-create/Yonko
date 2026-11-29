from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken
from apps.tickets.models import TicketStatus, TicketEventType
from apps.reports.models import MaintenanceCategory
from tests.factories import (
    create_organization,
    create_supervisor,
    create_technician,
    create_machine,
    create_ticket,
)

class TicketTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.supervisor = create_supervisor(email="supervisor@test.com", org=self.org)
        self.tech_profile1 = create_technician(email="tech1@test.com", full_name="Tech One", org=self.org)
        self.tech_profile2 = create_technician(email="tech2@test.com", full_name="Tech Two", org=self.org)
        self.sample_machine = create_machine(org=self.org, user=self.supervisor)

        self.sup_token = RefreshToken.for_user(self.supervisor).access_token
        self.tech1_token = RefreshToken.for_user(self.tech_profile1.user).access_token

    def test_technician_can_only_access_assigned_ticket_idor(self):
        """
        Critical IDOR Security Test:
        Technician 1 must NOT access a ticket assigned to Technician 2.
        """
        ticket1 = create_ticket(machine=self.sample_machine, technician=self.tech_profile1)
        ticket2 = create_ticket(machine=self.sample_machine, technician=self.tech_profile2)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.tech1_token}')

        # Tech 1 requests ticket list
        resp = self.client.get('/api/v1/tickets/')
        assert resp.status_code == status.HTTP_200_OK
        ticket_ids = [t['id'] for t in (resp.data.get('results', resp.data))]
        assert ticket1.id in ticket_ids
        assert ticket2.id not in ticket_ids

        # Tech 1 attempts direct GET on Ticket 2
        resp_direct = self.client.get(f'/api/v1/tickets/{ticket2.id}/')
        assert resp_direct.status_code in [status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND]

    def test_technician_assignment_by_supervisor(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.sup_token}')
        ticket = create_ticket(machine=self.sample_machine, status=TicketStatus.OPEN)

        url = f'/api/v1/tickets/{ticket.id}/assign/'
        payload = {
            'technician_id': self.tech_profile1.id,
            'note': 'Please inspect ASAP.',
        }
        response = self.client.post(url, payload)
        assert response.status_code == status.HTTP_200_OK
        ticket.refresh_from_db()
        assert ticket.status == TicketStatus.ASSIGNED
        assert ticket.assigned_technician_id == self.tech_profile1.id
        assert ticket.assigned_at is not None

    def test_ticket_state_machine_valid_lifecycle(self):
        ticket = create_ticket(machine=self.sample_machine, technician=self.tech_profile1, status=TicketStatus.ASSIGNED)

        # 1. Tech moves to IN_PROGRESS
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.tech1_token}')
        url_status = f'/api/v1/tickets/{ticket.id}/status/'
        resp1 = self.client.patch(url_status, {'status': TicketStatus.IN_PROGRESS})
        assert resp1.status_code == status.HTTP_200_OK
        ticket.refresh_from_db()
        assert ticket.status == TicketStatus.IN_PROGRESS
        assert ticket.started_at is not None

        # 2. Tech resolves ticket - requires resolution_note
        resp2_fail = self.client.patch(url_status, {'status': TicketStatus.RESOLVED})
        assert resp2_fail.status_code == status.HTTP_400_BAD_REQUEST

        resp2_ok = self.client.patch(url_status, {
            'status': TicketStatus.RESOLVED,
            'resolution_note': 'Replaced hydraulic hose fitting and refilled oil reservoir.'
        })
        assert resp2_ok.status_code == status.HTTP_200_OK
        ticket.refresh_from_db()
        assert ticket.status == TicketStatus.RESOLVED
        assert ticket.resolved_at is not None
        assert 'Replaced hydraulic' in ticket.resolution_note

        # 3. Tech cannot close ticket
        resp3_tech_close = self.client.patch(url_status, {'status': TicketStatus.CLOSED})
        assert resp3_tech_close.status_code == status.HTTP_400_BAD_REQUEST

        # 4. Supervisor closes ticket
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.sup_token}')
        resp3_sup_close = self.client.patch(url_status, {'status': TicketStatus.CLOSED})
        assert resp3_sup_close.status_code == status.HTTP_200_OK
        ticket.refresh_from_db()
        assert ticket.status == TicketStatus.CLOSED
        assert ticket.closed_at is not None

    def test_invalid_state_machine_transition_returns_400(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.sup_token}')
        ticket = create_ticket(machine=self.sample_machine, status=TicketStatus.OPEN)
        url_status = f'/api/v1/tickets/{ticket.id}/status/'
        response = self.client.patch(url_status, {'status': TicketStatus.RESOLVED, 'resolution_note': 'Jump'})
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_add_work_note_and_inspect_events(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.sup_token}')
        ticket = create_ticket(machine=self.sample_machine, status=TicketStatus.OPEN)
        url_note = f'/api/v1/tickets/{ticket.id}/notes/'
        response = self.client.post(url_note, {'note': 'Waiting on replacement spare part from supplier.'})
        assert response.status_code == status.HTTP_201_CREATED

        url_events = f'/api/v1/tickets/{ticket.id}/events/'
        events_resp = self.client.get(url_events)
        assert events_resp.status_code == status.HTTP_200_OK
        events_list = events_resp.data['data']
        assert any('spare part' in e.get('note', '') for e in events_list)

    def test_close_ticket_endpoint(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.sup_token}')
        ticket = create_ticket(machine=self.sample_machine, status=TicketStatus.RESOLVED)
        url_close = f'/api/v1/tickets/{ticket.id}/close/'
        
        # Fails without closure note
        resp_no_note = self.client.post(url_close, {})
        assert resp_no_note.status_code == status.HTTP_400_BAD_REQUEST

        # Succeeds with closure note
        resp_closed = self.client.post(url_close, {'note': 'Verified in production and closed.'})
        assert resp_closed.status_code == status.HTTP_200_OK
        ticket.refresh_from_db()
        assert ticket.status == TicketStatus.CLOSED
        assert ticket.closed_at is not None
