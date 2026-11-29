"""
Management command to clear demo data and reset operational state.
"""
from django.core.management.base import BaseCommand
from django.db import transaction
from django.contrib.auth import get_user_model
from apps.machines.models import Machine
from apps.technicians.models import TechnicianProfile, Skill
from apps.reports.models import FaultReport, EvidenceImage, NLPAnalysisLog
from apps.tickets.models import Ticket, TicketEvent
from apps.knowledge_base.models import KnowledgeBaseItem
from apps.analytics.models import ActivityLog

User = get_user_model()

class Command(BaseCommand):
    help = "Clears all tickets, fault reports, machines, and demo records."

    def add_arguments(self, parser):
        parser.add_argument(
            '--include-users',
            action='store_true',
            help='Also deletes seeded demo users (admin@repairradar.com, demo supervisors, technicians)',
        )

    def handle(self, *args, **options):
        include_users = options.get('include_users', False)

        self.stdout.write(self.style.WARNING("Clearing RepairRadar operational and demo data..."))

        with transaction.atomic():
            events_count = TicketEvent.objects.all().delete()[0]
            tickets_count = Ticket.objects.all().delete()[0]
            images_count = EvidenceImage.objects.all().delete()[0]
            nlp_logs_count = NLPAnalysisLog.objects.all().delete()[0]
            reports_count = FaultReport.objects.all().delete()[0]
            kb_count = KnowledgeBaseItem.objects.all().delete()[0]
            machines_count = Machine.objects.all().delete()[0]
            tech_count = TechnicianProfile.objects.all().delete()[0]
            skills_count = Skill.objects.all().delete()[0]
            logs_count = ActivityLog.objects.all().delete()[0]

            users_count = 0
            if include_users:
                # Remove seeded demo accounts
                demo_emails = [
                    'admin@repairradar.com',
                    'supervisor@example.com',
                    'marcus.vance@repairradar.com',
                    'elena.rostova@repairradar.com',
                    'alex@repairradar.com',
                    'david.miller@repairradar.com',
                    'sarah.chen@repairradar.com',
                    'carlos.ramos@repairradar.com',
                    'james.wilson@repairradar.com',
                    'aisha.patel@repairradar.com',
                ]
                users_count = User.objects.filter(email__in=demo_emails).delete()[0]

        self.stdout.write(self.style.SUCCESS(
            f"Successfully cleared:\n"
            f"  - {tickets_count} Tickets\n"
            f"  - {events_count} Ticket Events\n"
            f"  - {reports_count} Fault Reports\n"
            f"  - {images_count} Evidence Images\n"
            f"  - {nlp_logs_count} NLP Logs\n"
            f"  - {machines_count} Machines\n"
            f"  - {tech_count} Technicians\n"
            f"  - {skills_count} Skills\n"
            f"  - {kb_count} Knowledge Base Items\n"
            f"  - {logs_count} Activity Audit Logs"
            + (f"\n  - {users_count} Seed Users" if include_users else "")
        ))
