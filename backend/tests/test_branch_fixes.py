import zlib
from datetime import timedelta
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.analytics.models import ActivityLog, Notification
from apps.technicians.models import AvailabilityStatus, Skill, TechnicianProfile
from apps.technicians.services import TechnicianMatchingService
from apps.tickets.models import TicketStatus
from apps.tickets.services import TicketService
from tests.factories import (
    create_admin,
    create_machine,
    create_organization,
    create_supervisor,
    create_technician,
    create_ticket,
)


def _extract_pdf_text_bytes(pdf_bytes: bytes) -> bytes:
    chunks = [pdf_bytes]
    start = 0
    while True:
        idx = pdf_bytes.find(b"stream\n", start)
        if idx == -1:
            break
        end = pdf_bytes.find(b"\nendstream", idx)
        if end == -1:
            break
        raw = pdf_bytes[idx + len(b"stream\n"):end]
        try:
            chunks.append(zlib.decompress(raw))
        except Exception:
            chunks.append(raw)
        start = end + len(b"\nendstream")
    return b"\n".join(chunks)


class AuditReportDownloadTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.admin = create_admin(email="audit_dl_admin@test.com", org=self.org)
        self.supervisor = create_supervisor(email="audit_dl_sup@test.com", org=self.org)

        # Create 25 matching records across >1 page (PAGE_SIZE=20) to verify cross-page export
        for i in range(25):
            ActivityLog.objects.create(
                organization=self.org,
                actor=self.supervisor,
                actor_name=self.supervisor.full_name,
                actor_role="supervisor",
                action="ticket_converted",
                description=f"Converted report #{i + 1} into WO-{2000 + i}",
                target_type="ticket",
                target_id=str(2000 + i),
            )

        self.old_log = ActivityLog.objects.create(
            organization=self.org,
            actor=self.admin,
            actor_name=self.admin.full_name,
            actor_role="admin",
            action="user_provisioned",
            description="Provisioned legacy technician",
            target_type="user",
            target_id="900",
        )
        ActivityLog.objects.filter(pk=self.old_log.pk).update(
            created_at=timezone.now() - timedelta(days=20)
        )

    def test_audit_export_permissions(self):
        unauth = self.client.get("/api/v1/analytics/supervisor-activity/export/?export_format=pdf")
        assert unauth.status_code == status.HTTP_401_UNAUTHORIZED

        sup_token = RefreshToken.for_user(self.supervisor).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sup_token}")
        sup_resp = self.client.get("/api/v1/analytics/supervisor-activity/export/?export_format=pdf")
        assert sup_resp.status_code == status.HTTP_403_FORBIDDEN

    def test_audit_pdf_and_csv_export_all_pages_and_respect_filters(self):
        admin_token = RefreshToken.for_user(self.admin).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_token}")

        today = timezone.now().date().isoformat()
        pdf_resp = self.client.get(
            f"/api/v1/analytics/supervisor-activity/export/?export_format=pdf&action=ticket_converted&date_from={today}&date_to={today}"
        )
        assert pdf_resp.status_code == status.HTTP_200_OK
        assert pdf_resp["Content-Type"] == "application/pdf"
        assert pdf_resp.content.startswith(b"%PDF-1.4")
        assert b"%%EOF" in pdf_resp.content

        extracted = _extract_pdf_text_bytes(pdf_resp.content)
        assert b"WAPOL" in extracted
        assert b"Converted report #1 into WO-2000" in extracted
        assert b"Converted report #25 into WO-2024" in extracted
        assert b"Provisioned legacy technician" not in extracted

        csv_resp = self.client.get(
            f"/api/v1/analytics/supervisor-activity/export/?export_format=csv&action=ticket_converted&date_from={today}&date_to={today}"
        )
        assert csv_resp.status_code == status.HTTP_200_OK
        csv_text = csv_resp.content.decode("utf-8")
        assert "Converted report #1 into WO-2000" in csv_text
        assert "Converted report #25 into WO-2024" in csv_text
        assert "Provisioned legacy technician" not in csv_text


class TechnicianStrictMatchingHierarchyTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.machine = create_machine(org=self.org)
        self.hydraulics = Skill.objects.create(
            name="Hydraulic Valves", slug="hydraulic-valves", category="Hydraulic"
        )
        self.electrical = Skill.objects.create(
            name="PLC Diagnostics", slug="plc-diagnostics", category="Electrical"
        )

    def test_strict_hierarchy_availability_then_skills_then_experience_then_workload(self):
        # 1. Unavailable tech with matching skill AND 15 years experience MUST lose to available tech with no skills
        tech_unavail_expert = create_technician(
            email="unavail_expert@test.com",
            full_name="Unavailable Expert",
            availability=AvailabilityStatus.UNAVAILABLE,
            org=self.org,
        )
        tech_unavail_expert.years_of_experience = 15
        tech_unavail_expert.save(update_fields=["years_of_experience"])
        tech_unavail_expert.skills.add(self.hydraulics)

        # 2. On-job tech with matching skill & 10 yrs experience MUST rank below available tech
        tech_onjob_expert = create_technician(
            email="onjob_expert@test.com",
            full_name="OnJob Expert",
            availability=AvailabilityStatus.ON_JOB,
            org=self.org,
        )
        tech_onjob_expert.years_of_experience = 10
        tech_onjob_expert.save(update_fields=["years_of_experience"])
        tech_onjob_expert.skills.add(self.hydraulics)

        # 3. Available tech with NO matching skill and 20 years experience
        tech_avail_senior_unskilled = create_technician(
            email="avail_senior@test.com",
            full_name="Available Senior Unskilled",
            availability=AvailabilityStatus.AVAILABLE,
            org=self.org,
        )
        tech_avail_senior_unskilled.years_of_experience = 20
        tech_avail_senior_unskilled.save(update_fields=["years_of_experience"])
        tech_avail_senior_unskilled.skills.add(self.electrical)

        # 4. Available tech WITH matching skill, 2 years experience, 1 active ticket
        tech_avail_skilled_busy = create_technician(
            email="avail_skilled_busy@test.com",
            full_name="Available Skilled Busy",
            availability=AvailabilityStatus.AVAILABLE,
            org=self.org,
        )
        tech_avail_skilled_busy.years_of_experience = 2
        tech_avail_skilled_busy.save(update_fields=["years_of_experience"])
        tech_avail_skilled_busy.skills.add(self.hydraulics)
        create_ticket(
            machine=self.machine,
            status=TicketStatus.IN_PROGRESS,
            technician=tech_avail_skilled_busy,
        )

        # 5. Available tech WITH matching skill, 7 years experience (wins on experience over #4)
        tech_avail_skilled_exp = create_technician(
            email="avail_skilled_exp@test.com",
            full_name="Available Skilled Experienced",
            availability=AvailabilityStatus.AVAILABLE,
            org=self.org,
        )
        tech_avail_skilled_exp.years_of_experience = 7
        tech_avail_skilled_exp.save(update_fields=["years_of_experience"])
        tech_avail_skilled_exp.skills.add(self.hydraulics)

        # 6. Available tech WITH matching skill, 2 years experience, 0 active tickets (wins workload tie-break over #4)
        tech_avail_skilled_free = create_technician(
            email="avail_skilled_free@test.com",
            full_name="Available Skilled Free",
            availability=AvailabilityStatus.AVAILABLE,
            org=self.org,
        )
        tech_avail_skilled_free.years_of_experience = 2
        tech_avail_skilled_free.save(update_fields=["years_of_experience"])
        tech_avail_skilled_free.skills.add(self.hydraulics)

        matcher = TechnicianMatchingService()
        ranked = matcher.match_technicians(
            category="hydraulic",
            machine_type="Hydraulic Press",
            component="valve",
            report_text="Hydraulic valve pressure leak",
            top_k=10,
            organization=self.org,
        )

        ordered_names = [r["name"] for r in ranked]
        assert ordered_names == [
            "Available Skilled Experienced",
            "Available Skilled Free",
            "Available Skilled Busy",
            "Available Senior Unskilled",
            "OnJob Expert",
            "Unavailable Expert",
        ]
        assert ranked[0]["recommended"] is True
        assert any("available" in reason.lower() for reason in ranked[0]["reasons"])
        assert any("Hydraulic Valves" in reason for reason in ranked[0]["reasons"])
        assert any("7 year" in reason for reason in ranked[0]["reasons"])


class SkillDuplicateAndNotificationPersistenceTests(APITestCase):
    def setUp(self):
        self.org = create_organization()
        self.admin = create_admin(email="notif_adm@test.com", org=self.org)
        self.sup = create_supervisor(email="notif_sup2@test.com", org=self.org)
        self.tech = create_technician(email="notif_tech2@test.com", org=self.org)
        self.machine = create_machine(org=self.org, user=self.sup)
        self.ticket = create_ticket(machine=self.machine, status=TicketStatus.OPEN)

    def test_case_insensitive_duplicate_skill_rejected(self):
        token = RefreshToken.for_user(self.admin).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

        r1 = self.client.post(
            "/api/v1/technicians/skills/",
            {"name": "Thermal Imaging", "category": "Electrical"},
            format="json",
        )
        assert r1.status_code == status.HTTP_201_CREATED

        r2 = self.client.post(
            "/api/v1/technicians/skills/",
            {"name": "thermal imaging", "category": "Electrical"},
            format="json",
        )
        assert r2.status_code == status.HTTP_400_BAD_REQUEST

        r3 = self.client.post(
            "/api/v1/technicians/skills/",
            {"name": "   ", "category": "General"},
            format="json",
        )
        assert r3.status_code == status.HTTP_400_BAD_REQUEST

    def test_notification_read_persists_per_user_and_mark_all_works(self):
        TicketService.assign_technician(self.ticket, self.tech, self.sup)

        tech_notif = Notification.objects.filter(recipient=self.tech.user).first()
        admin_notif = Notification.objects.filter(recipient=self.admin).first()
        assert tech_notif is not None and admin_notif is not None
        assert tech_notif.is_read is False and admin_notif.is_read is False

        tech_token = RefreshToken.for_user(self.tech.user).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tech_token}")

        # IDOR: tech cannot mark admin's notification
        idor = self.client.post(
            "/api/v1/analytics/notifications/read/",
            {"notification_id": admin_notif.id},
            format="json",
        )
        assert idor.status_code == status.HTTP_404_NOT_FOUND

        # Tech marks own notification read
        read_resp = self.client.post(
            "/api/v1/analytics/notifications/read/",
            {"notification_id": tech_notif.id},
            format="json",
        )
        assert read_resp.status_code == status.HTTP_200_OK
        assert read_resp.data["unread_count"] == 0

        tech_notif.refresh_from_db()
        admin_notif.refresh_from_db()
        assert tech_notif.is_read is True
        assert admin_notif.is_read is False

        unread_only = self.client.get("/api/v1/analytics/notifications/?status=unread")
        assert unread_only.status_code == status.HTTP_200_OK
        assert unread_only.data["unread_count"] == 0
        assert len(unread_only.data["results"]) == 0

        # Admin marks all read independently
        admin_token = RefreshToken.for_user(self.admin).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_token}")
        mark_all = self.client.post(
            "/api/v1/analytics/notifications/read/",
            {"mark_all": True},
            format="json",
        )
        assert mark_all.status_code == status.HTTP_200_OK
        assert mark_all.data["unread_count"] == 0
        admin_notif.refresh_from_db()
        assert admin_notif.is_read is True

    def test_ticket_and_operations_pdf_exports_return_real_pdf(self):
        TicketService.assign_technician(self.ticket, self.tech, self.sup)
        admin_token = RefreshToken.for_user(self.admin).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_token}")

        ticket_pdf = self.client.get(
            f"/api/v1/tickets/{self.ticket.id}/audit-report/?export_format=pdf"
        )
        assert ticket_pdf.status_code == status.HTTP_200_OK
        assert ticket_pdf["Content-Type"].startswith("application/pdf")
        assert ticket_pdf["Content-Disposition"].endswith('_audit_report.pdf"')
        assert ticket_pdf.content.startswith(b"%PDF-1.4")
        ticket_pdf_text = _extract_pdf_text_bytes(ticket_pdf.content)
        assert b"WAPOL" in ticket_pdf_text
        assert self.ticket.ticket_number.encode("latin-1") in ticket_pdf_text

        ops_pdf = self.client.get("/api/v1/analytics/export/?export_format=pdf&days=30")
        assert ops_pdf.status_code == status.HTTP_200_OK
        assert ops_pdf["Content-Type"].startswith("application/pdf")
        assert ops_pdf["Content-Disposition"].endswith('_operations_report.pdf"')
        assert ops_pdf.content.startswith(b"%PDF-1.4")
        ops_pdf_text = _extract_pdf_text_bytes(ops_pdf.content)
        assert b"WAPOL" in ops_pdf_text
        assert b"OPERATIONS REPORT" in ops_pdf_text
