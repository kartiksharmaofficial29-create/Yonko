from django.contrib.auth import get_user_model
from apps.organizations.models import Organization
from apps.accounts.models import UserRole
from apps.technicians.models import Skill, TechnicianProfile, AvailabilityStatus
from apps.machines.models import Machine, MachineCriticality, MachineStatus
from apps.reports.models import FaultReport, FaultReportStatus, MaintenanceCategory, PriorityLevel
from apps.tickets.models import Ticket, TicketStatus
from apps.common.utils import get_active_organization, generate_ticket_number

User = get_user_model()

def create_organization(name="Demo Manufacturing Plant", slug="demo-plant"):
    org, _ = Organization.objects.get_or_create(slug=slug, defaults={'name': name})
    return org

def create_user(email, role=UserRole.SUPERVISOR, full_name="Test User", password="Password123!", org=None):
    if org is None:
        org = create_organization()
    user, _ = User.objects.get_or_create(
        email=email.lower().strip(),
        defaults={
            'full_name': full_name,
            'role': role,
            'organization': org,
            'is_staff': False,
            'is_superuser': False,
            'is_active': True,
        }
    )
    user.set_password(password)
    user.role = role
    user.organization = org
    user.is_staff = False
    user.is_superuser = False
    user.save()
    return user

def create_supervisor(email="sup@example.com", full_name="Supervisor One", org=None):
    return create_user(email, role=UserRole.SUPERVISOR, full_name=full_name, org=org)

def create_admin(email="adm@example.com", full_name="Admin One", org=None):
    return create_user(email, role=UserRole.ADMIN, full_name=full_name, org=org)

def create_technician(email="tech@example.com", full_name="Tech One", availability=AvailabilityStatus.AVAILABLE, org=None):
    user = create_user(email, role=UserRole.TECHNICIAN, full_name=full_name, org=org)
    profile, _ = TechnicianProfile.objects.get_or_create(
        user=user,
        defaults={
            'employee_code': f"EMP-{user.id:04d}",
            'availability': availability,
            'service_area': 'Main Workshop',
            'years_of_experience': 5,
            'expertise_description': 'Mechanical spindle overhauls, CNC machine alignment, vibration diagnosis.',
        }
    )
    return profile

def create_machine(name="CNC Machine #1", machine_type="CNC machine", criticality=MachineCriticality.HIGH, org=None, user=None):
    if org is None:
        org = create_organization()
    machine, _ = Machine.objects.get_or_create(
        name=name,
        organization=org,
        defaults={
            'machine_type': machine_type,
            'location': 'Line A Bay 1',
            'criticality': criticality,
            'status': MachineStatus.OPERATIONAL,
            'created_by': user,
        }
    )
    return machine

def create_fault_report(machine=None, user=None, raw_text="Spindle grinding noise and vibration", status=FaultReportStatus.DRAFT):
    if machine is None:
        machine = create_machine()
    if user is None:
        user = create_supervisor()
    report = FaultReport.objects.create(
        organization=machine.organization,
        machine=machine,
        reported_by=user,
        raw_text=raw_text,
        normalized_text=raw_text,
        status=status,
        final_category=MaintenanceCategory.MECHANICAL,
        final_priority=PriorityLevel.HIGH,
        extraction_confidence=0.85,
    )
    return report

def create_ticket(report=None, machine=None, technician=None, user=None, status=TicketStatus.OPEN):
    if report is None:
        report = create_fault_report(machine=machine, user=user)
    if user is None:
        user = report.reported_by
    ticket_seq = Ticket.objects.count() + 1
    ticket = Ticket.objects.create(
        organization=report.organization,
        ticket_number=generate_ticket_number(sequence=ticket_seq),
        fault_report=report,
        machine=report.machine,
        created_by=user,
        assigned_technician=technician,
        status=status,
        priority=report.final_priority,
        category=report.final_category,
        title=f"Test Ticket for {report.machine.name}",
        description=report.raw_text,
    )
    return ticket
