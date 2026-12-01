import os
import random
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.utils import timezone
from django.db import transaction

from apps.organizations.models import Organization
from apps.accounts.models import UserRole
from apps.technicians.models import Skill, TechnicianProfile, AvailabilityStatus
from apps.machines.models import Machine, MachineCriticality, MachineStatus
from apps.knowledge_base.models import KnowledgeBaseItem
from apps.reports.models import FaultReport, FaultReportStatus, MaintenanceCategory, PriorityLevel
from apps.tickets.models import Ticket, TicketEvent, TicketStatus, TicketEventType
from apps.common.utils import generate_ticket_number

User = get_user_model()

DEFAULT_PASSWORD = "DemoPassword123!"

class Command(BaseCommand):
    help = "Seeds comprehensive demo data for RepairRadar."

    def handle(self, *args, **options):
        self.stdout.write(self.style.NOTICE("Ensuring database schema is migrated..."))
        from django.core.management import call_command
        call_command('migrate', interactive=False, verbosity=0)
        self.stdout.write(self.style.NOTICE("Seeding RepairRadar demo data..."))

        with transaction.atomic():
            # 1. Organization
            org, _ = Organization.objects.get_or_create(
                slug='demo-plant',
                defaults={'name': 'Demo Manufacturing Plant'}
            )
            self.stdout.write(self.style.SUCCESS(f"Organization: {org.name}"))

            # 2. Company Admin User (no Super Admin flags)
            admin_user, _ = User.objects.get_or_create(
                email='admin@repairradar.com',
                defaults={
                    'full_name': 'Plant System Administrator',
                    'role': UserRole.ADMIN,
                    'organization': org,
                    'is_staff': False,
                    'is_superuser': False,
                    'is_active': True,
                }
            )
            admin_user.set_password(DEFAULT_PASSWORD)
            admin_user.role = UserRole.ADMIN
            admin_user.is_staff = False
            admin_user.is_superuser = False
            admin_user.save()

            # 3. Supervisors
            supervisors = []
            sup_data = [
                ("Marcus Vance", "marcus.vance@repairradar.com", "+1-555-0101"),
                ("Elena Rostova", "elena.rostova@repairradar.com", "+1-555-0102"),
            ]
            for full_name, email, phone in sup_data:
                sup, _ = User.objects.get_or_create(
                    email=email,
                    defaults={
                        'full_name': full_name,
                        'role': UserRole.SUPERVISOR,
                        'organization': org,
                        'phone_number': phone,
                        'is_active': True,
                    }
                )
                sup.set_password(DEFAULT_PASSWORD)
                sup.save()
                supervisors.append(sup)
            self.stdout.write(self.style.SUCCESS(f"Created {len(supervisors)} Supervisors."))

            # 4. Skills
            skills_data = [
                ("CNC Machining", "cnc-machining", "Mechanical"),
                ("Spindle Maintenance", "spindle-maintenance", "Mechanical"),
                ("Gearbox & Transmission", "gearbox-transmission", "Mechanical"),
                ("Hydraulic Valves & Cylinders", "hydraulic-valves-cylinders", "Hydraulic"),
                ("Hydraulic Hoses & Lines", "hydraulic-hoses-lines", "Hydraulic"),
                ("Pneumatic Systems & Regulators", "pneumatic-systems-regulators", "Pneumatic"),
                ("PLC Programming & Diagnostics", "plc-programming-diagnostics", "Electrical"),
                ("Servo Drives & Motors", "servo-drives-motors", "Electrical"),
                ("Industrial Sensors & Instrumentation", "industrial-sensors-instrumentation", "Electrical"),
                ("Laser Alignment & Vibration Analysis", "laser-alignment-vibration", "Mechanical"),
            ]
            skills_dict = {}
            for name, slug, cat in skills_data:
                skill, _ = Skill.objects.get_or_create(slug=slug, defaults={'name': name, 'category': cat})
                skills_dict[slug] = skill

            # 5. Technicians
            tech_configs = [
                {
                    "name": "David Miller",
                    "email": "david.miller@repairradar.com",
                    "code": "TECH-001",
                    "area": "Machining Line 1",
                    "exp": 8,
                    "avail": AvailabilityStatus.AVAILABLE,
                    "skills": ["cnc-machining", "spindle-maintenance", "laser-alignment-vibration"],
                    "desc": "Expert in high-speed CNC milling and lathe spindle overhauls, dynamic vibration diagnostics, and precision shaft alignment.",
                },
                {
                    "name": "Sarah Chen",
                    "email": "sarah.chen@repairradar.com",
                    "code": "TECH-002",
                    "area": "Automation Bay B",
                    "exp": 6,
                    "avail": AvailabilityStatus.ON_JOB,
                    "skills": ["plc-programming-diagnostics", "servo-drives-motors", "industrial-sensors-instrumentation"],
                    "desc": "Specialist in Siemens & Allen-Bradley PLC debugging, servo drive fault codes, motor thermal overloads, and optical sensor calibration.",
                },
                {
                    "name": "Carlos Gomez",
                    "email": "carlos.gomez@repairradar.com",
                    "code": "TECH-003",
                    "area": "Stamping & Press Shop",
                    "exp": 10,
                    "avail": AvailabilityStatus.AVAILABLE,
                    "skills": ["hydraulic-valves-cylinders", "hydraulic-hoses-lines", "pneumatic-systems-regulators"],
                    "desc": "Over a decade servicing heavy hydraulic presses, proportional directional valves, high-pressure hose crimping, and fluid contamination.",
                },
                {
                    "name": "Arthur Pendelton",
                    "email": "arthur.pendelton@repairradar.com",
                    "code": "TECH-004",
                    "area": "Packaging & Conveyor Wing",
                    "exp": 5,
                    "avail": AvailabilityStatus.ON_JOB,
                    "skills": ["gearbox-transmission", "pneumatic-systems-regulators"],
                    "desc": "Focuses on automated conveyor roller drives, planetary gearboxes, pneumatic pick-and-place grippers, and air regulator manifolds.",
                },
                {
                    "name": "Nadia Kowalski",
                    "email": "nadia.kowalski@repairradar.com",
                    "code": "TECH-005",
                    "area": "Utilities & Compressors",
                    "exp": 7,
                    "avail": AvailabilityStatus.AVAILABLE,
                    "skills": ["pneumatic-systems-regulators", "industrial-sensors-instrumentation", "servo-drives-motors"],
                    "desc": "Experienced in plant utility air screw compressors, pressure vessel instrumentation, cooling loop sensors, and transducer calibration.",
                },
                {
                    "name": "Liam Murphy",
                    "email": "liam.murphy@repairradar.com",
                    "code": "TECH-006",
                    "area": "General Maintenance",
                    "exp": 4,
                    "avail": AvailabilityStatus.LEAVE,
                    "skills": ["cnc-machining", "gearbox-transmission"],
                    "desc": "General machine fitter experienced in mechanical preventative maintenance and roller bearing lubrication.",
                },
            ]

            technicians = []
            for t_cfg in tech_configs:
                u, _ = User.objects.get_or_create(
                    email=t_cfg["email"],
                    defaults={
                        'full_name': t_cfg["name"],
                        'role': UserRole.TECHNICIAN,
                        'organization': org,
                        'is_active': True,
                    }
                )
                u.set_password(DEFAULT_PASSWORD)
                u.save()

                p, _ = TechnicianProfile.objects.get_or_create(
                    user=u,
                    defaults={
                        'employee_code': t_cfg["code"],
                        'service_area': t_cfg["area"],
                        'years_of_experience': t_cfg["exp"],
                        'availability': t_cfg["avail"],
                        'expertise_description': t_cfg["desc"],
                    }
                )
                p.availability = t_cfg["avail"]
                p.expertise_description = t_cfg["desc"]
                p.save()
                p.skills.set([skills_dict[s] for s in t_cfg["skills"] if s in skills_dict])
                technicians.append(p)
            self.stdout.write(self.style.SUCCESS(f"Created {len(technicians)} Technicians."))

            # 6. Machines (12 machines)
            machines_data = [
                ("CNC Machining Center Alpha-1", "CNC machine", "CNC-5X-01", "Line 1 Bay A", MachineCriticality.CRITICAL),
                ("Vertical Lathe B-102", "lathe", "VL-200-02", "Line 1 Bay B", MachineCriticality.HIGH),
                ("Horizontal Milling Station H-4", "milling machine", "HM-400-04", "Line 2 Bay A", MachineCriticality.MEDIUM),
                ("Hydraulic Stamping Press 500T", "hydraulic press", "HP-500-01", "Press Section North", MachineCriticality.CRITICAL),
                ("Plastic Injection Molding IMM-8", "injection molding machine", "IMM-350-08", "Molding Wing South", MachineCriticality.HIGH),
                ("Main Logistics Conveyor System C-1", "conveyor", "CV-100-01", "Assembly Floor", MachineCriticality.HIGH),
                ("Rotary Screw Air Compressor K-2", "compressor", "CP-80-02", "Utility Room 1", MachineCriticality.CRITICAL),
                ("Industrial Steam Boiler Unit B-1", "boiler", "BL-120-01", "Boiler House", MachineCriticality.HIGH),
                ("High-Speed Cartoning Line PK-3", "packaging machine", "PK-300-03", "Packaging Wing", MachineCriticality.MEDIUM),
                ("Robotic Palletizing Arm R-6", "robotic arm", "RB-60-06", "End of Line Packaging", MachineCriticality.HIGH),
                ("Secondary Feed Conveyor C-2", "conveyor", "CV-100-02", "Feed Hopper", MachineCriticality.LOW),
                ("CNC Precision Grinder G-1", "CNC machine", "PG-150-01", "Tool Room", MachineCriticality.MEDIUM),
            ]

            machines = []
            for name, m_type, serial, loc, crit in machines_data:
                m, _ = Machine.objects.get_or_create(
                    name=name,
                    organization=org,
                    defaults={
                        'machine_type': m_type,
                        'serial_number': serial,
                        'model_number': f"MOD-{serial}",
                        'location': loc,
                        'criticality': crit,
                        'status': MachineStatus.OPERATIONAL,
                        'created_by': supervisors[0],
                    }
                )
                machines.append(m)
            self.stdout.write(self.style.SUCCESS(f"Created {len(machines)} Machines."))

            # 7. Knowledge Base Items
            kb_data = [
                (
                    MaintenanceCategory.MECHANICAL,
                    "Mechanical Inspection & Rotating Assembly Standard",
                    "Standard safety procedure for inspecting rotating spindles, shafts, bearings, and gearboxes. Ensure machinery is fully locked out before physical contact.",
                    [
                        "Apply plant LOTO (Lockout / Tagout) isolation procedure.",
                        "Inspect spindle and bearing housings for thermal discoloration or binding.",
                        "Measure shaft runout with dial gauge indicator.",
                        "Verify belt tension and check for tooth shear or cracks.",
                        "Examine lubrication level and greasing ports."
                    ]
                ),
                (
                    MaintenanceCategory.ELECTRICAL,
                    "Control Cabinet & Drive Fault Triage Procedure",
                    "Safety protocol for diagnosing electrical tripping, servo amplifier alarms, and PLC communication disconnects.",
                    [
                        "Ensure arc flash PPE is donned before opening high-voltage enclosures.",
                        "Measure input line voltage balance across 3-phase supply.",
                        "Review active alarm codes on operator panel / HMI.",
                        "Inspect terminal strips and contactors for loose screws or heat signs.",
                        "Verify servo drive DC bus voltage meets factory specifications."
                    ]
                ),
                (
                    MaintenanceCategory.HYDRAULIC,
                    "High-Pressure Hydraulic Systems Safety & Weep Protocol",
                    "Safety guidelines for inspecting pressurized fluid circuits, accumulator banks, and proportional valves.",
                    [
                        "De-energize pump and bleed system accumulator pressure to 0 bar.",
                        "Inspect flexible high-pressure hoses for blistering, kinks, or abrasion.",
                        "Check reservoir fluid level, temperature gauge, and filter differential indicator.",
                        "Inspect proportional directional valve solenoids for fluid weeping.",
                        "Wear safety goggles and impervious gloves to protect against high-pressure fluid injection."
                    ]
                ),
                (
                    MaintenanceCategory.PNEUMATIC,
                    "Compressed Air Line & Solenoid Valve Inspection",
                    "Guidelines for pneumatic manifold troubleshooting, filter regulator lubricator maintenance, and actuator stroke timing.",
                    [
                        "Close main air inlet ball valve and bleed residual receiver pressure.",
                        "Inspect tubing push-in fittings for audible air hissing.",
                        "Check air regulator gauge pressure and drain condensation trap bowl.",
                        "Test manual override buttons on pneumatic directional control valves.",
                        "Inspect cylinder piston rod seal for air blow-by during stroke."
                    ]
                ),
                (
                    MaintenanceCategory.UNKNOWN,
                    "Initial Floor Symptom Collection & Triage Checklist",
                    "Standard generic procedure for capturing raw machine observations without premature diagnosis.",
                    [
                        "Interview machine operator regarding onset time and operating conditions.",
                        "Document visible warning lights, error numbers, and buzzer alarms.",
                        "Visually check around machine base for fluid pooling or dropped components.",
                        "Capture up to 3 clear photographic evidence angles of the suspect area.",
                        "Submit fault report to Maintenance Supervisor for priority assessment."
                    ]
                ),
            ]

            for cat, title, content, checklist in kb_data:
                KnowledgeBaseItem.objects.get_or_create(
                    category=cat,
                    title=title,
                    organization=org,
                    defaults={
                        'content': content,
                        'checklist': checklist,
                        'created_by': admin_user,
                        'is_active': True,
                    }
                )
            self.stdout.write(self.style.SUCCESS("Created Knowledge Base Items."))

            # 8. Realistic Fault Reports & Tickets (24 items across different statuses)
            report_templates = [
                {
                    "text": "CNC Machining Center Alpha-1 main spindle is emitting a loud grinding noise and heavy vibration when exceeding 4000 RPM. Production stopped immediately to avoid catastrophic spindle seizure.",
                    "machine_idx": 0,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.URGENT,
                    "status": TicketStatus.IN_PROGRESS,
                    "tech_idx": 0,
                },
                {
                    "text": "Hydraulic Stamping Press 500T has a significant oil leakage originating from the high-pressure manifold valve block. Fluid pooling rapidly beneath the main ram. Line down.",
                    "machine_idx": 3,
                    "cat": MaintenanceCategory.HYDRAULIC,
                    "pri": PriorityLevel.URGENT,
                    "status": TicketStatus.ASSIGNED,
                    "tech_idx": 2,
                },
                {
                    "text": "Main Logistics Conveyor System C-1 drive motor tripped circuit breaker with fault code E-204 (overcurrent). Motor casing feels hot to touch. Assembly line is halted.",
                    "machine_idx": 5,
                    "cat": MaintenanceCategory.ELECTRICAL,
                    "pri": PriorityLevel.URGENT,
                    "status": TicketStatus.IN_PROGRESS,
                    "tech_idx": 1,
                },
                {
                    "text": "Plastic Injection Molding IMM-8 experiencing intermittent shutdown during the clamp close stroke. Sensor error code displayed on HMI panel.",
                    "machine_idx": 4,
                    "cat": MaintenanceCategory.ELECTRICAL,
                    "pri": PriorityLevel.HIGH,
                    "status": TicketStatus.ASSIGNED,
                    "tech_idx": 1,
                },
                {
                    "text": "Vertical Lathe B-102 secondary drive belt appears loose and slipping off alignment during heavy cuts, reducing part feed rate by 30%.",
                    "machine_idx": 1,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.MEDIUM,
                    "status": TicketStatus.UNDER_REVIEW,
                    "tech_idx": None,
                },
                {
                    "text": "Rotary Screw Air Compressor K-2 system pressure dropped below 5.5 bar. Audible air leakage near the main receiver regulator valve.",
                    "machine_idx": 6,
                    "cat": MaintenanceCategory.PNEUMATIC,
                    "pri": PriorityLevel.HIGH,
                    "status": TicketStatus.ASSIGNED,
                    "tech_idx": 4,
                },
                {
                    "text": "High-Speed Cartoning Line PK-3 pneumatic cylinder stroke is sluggish, causing carton misfeeds and occasional jams.",
                    "machine_idx": 8,
                    "cat": MaintenanceCategory.PNEUMATIC,
                    "pri": PriorityLevel.MEDIUM,
                    "status": TicketStatus.OPEN,
                    "tech_idx": None,
                },
                {
                    "text": "Industrial Steam Boiler Unit B-1 feedwater pump bearing exhibiting unusual clicking noise during cyclic operation. Temperature normal.",
                    "machine_idx": 7,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.MEDIUM,
                    "status": TicketStatus.ON_HOLD,
                    "tech_idx": 0,
                },
                {
                    "text": "Robotic Palletizing Arm R-6 joint 3 servo drive tripped on overtemperature alarm after continuous 12-hour shift. Line currently paused.",
                    "machine_idx": 9,
                    "cat": MaintenanceCategory.ELECTRICAL,
                    "pri": PriorityLevel.HIGH,
                    "status": TicketStatus.ASSIGNED,
                    "tech_idx": 1,
                },
                {
                    "text": "CNC Precision Grinder G-1 coolant pump hose showing micro-cracks and slight water leakage on tray. Machine running fine.",
                    "machine_idx": 11,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.LOW,
                    "status": TicketStatus.OPEN,
                    "tech_idx": None,
                },
                {
                    "text": "Secondary Feed Conveyor C-2 roller gearbox has a slight hum. Preventive inspection requested before next shift.",
                    "machine_idx": 10,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.LOW,
                    "status": TicketStatus.RESOLVED,
                    "tech_idx": 3,
                },
                {
                    "text": "Horizontal Milling Station H-4 coolant pump intermittent failure. Solenoid switch replaced last month, requires technician check.",
                    "machine_idx": 2,
                    "cat": MaintenanceCategory.ELECTRICAL,
                    "pri": PriorityLevel.MEDIUM,
                    "status": TicketStatus.RESOLVED,
                    "tech_idx": 1,
                },
                {
                    "text": "CNC Machining Center Alpha-1 tool changer arm misalignment resulted in dropped tool #14. Line stopped.",
                    "machine_idx": 0,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.HIGH,
                    "status": TicketStatus.RESOLVED,
                    "tech_idx": 0,
                },
                {
                    "text": "Plastic Injection Molding IMM-8 hydraulic hose coupling weeps oil at 140 bar clamp lockup.",
                    "machine_idx": 4,
                    "cat": MaintenanceCategory.HYDRAULIC,
                    "pri": PriorityLevel.HIGH,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 2,
                },
                {
                    "text": "Main Logistics Conveyor System C-1 emergency stop push-button on station 4 intermittent contact.",
                    "machine_idx": 5,
                    "cat": MaintenanceCategory.ELECTRICAL,
                    "pri": PriorityLevel.HIGH,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 1,
                },
                {
                    "text": "Rotary Screw Air Compressor K-2 moisture separator auto-drain valve stuck open, constantly discharging air.",
                    "machine_idx": 6,
                    "cat": MaintenanceCategory.PNEUMATIC,
                    "pri": PriorityLevel.MEDIUM,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 4,
                },
                {
                    "text": "Hydraulic Stamping Press 500T filter clogged indicator light active on console. Fluid pressure steady.",
                    "machine_idx": 3,
                    "cat": MaintenanceCategory.HYDRAULIC,
                    "pri": PriorityLevel.MEDIUM,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 2,
                },
                {
                    "text": "High-Speed Cartoning Line PK-3 vacuum cup suction loss on box feed magazine. Pack rate slowed.",
                    "machine_idx": 8,
                    "cat": MaintenanceCategory.PNEUMATIC,
                    "pri": PriorityLevel.LOW,
                    "status": TicketStatus.RESOLVED,
                    "tech_idx": 3,
                },
                {
                    "text": "Vertical Lathe B-102 chuck hydraulic pressure transducer intermittent signal drop on display.",
                    "machine_idx": 1,
                    "cat": MaintenanceCategory.ELECTRICAL,
                    "pri": PriorityLevel.MEDIUM,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 1,
                },
                {
                    "text": "Robotic Palletizing Arm R-6 safety light curtain sensor misaligned due to accidental forklift contact.",
                    "machine_idx": 9,
                    "cat": MaintenanceCategory.ELECTRICAL,
                    "pri": PriorityLevel.URGENT,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 1,
                },
                {
                    "text": "Industrial Steam Boiler Unit B-1 steam pressure safety relief valve annual certified test due.",
                    "machine_idx": 7,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.MEDIUM,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 0,
                },
                {
                    "text": "Secondary Feed Conveyor C-2 belt tracking off-center to left guide flange.",
                    "machine_idx": 10,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.LOW,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 3,
                },
                {
                    "text": "CNC Precision Grinder G-1 workhead motor drive belt squeal on cold morning startup.",
                    "machine_idx": 11,
                    "cat": MaintenanceCategory.MECHANICAL,
                    "pri": PriorityLevel.LOW,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 0,
                },
                {
                    "text": "Horizontal Milling Station H-4 axis limit switch stuck in tripped state following pallet shuttle cycle.",
                    "machine_idx": 2,
                    "cat": MaintenanceCategory.ELECTRICAL,
                    "pri": PriorityLevel.HIGH,
                    "status": TicketStatus.CLOSED,
                    "tech_idx": 1,
                },
            ]

            now = timezone.now()
            created_tickets_count = 0

            for i, tpl in enumerate(report_templates):
                mach = machines[tpl["machine_idx"]]
                assigned_tech = technicians[tpl["tech_idx"]] if tpl["tech_idx"] is not None else None
                created_time = now - timedelta(days=random.randint(1, 28), hours=random.randint(1, 12))

                # Create FaultReport
                report = FaultReport.objects.create(
                    organization=org,
                    machine=mach,
                    reported_by=supervisors[i % len(supervisors)],
                    raw_text=tpl["text"],
                    normalized_text=tpl["text"],
                    status=FaultReportStatus.CONVERTED_TO_TICKET if tpl["status"] != TicketStatus.OPEN else FaultReportStatus.ANALYZED,
                    final_category=tpl["cat"],
                    final_priority=tpl["pri"],
                    extraction_confidence=0.88,
                    created_at=created_time,
                )

                # If status is open or converted, create Ticket
                if tpl["status"] != TicketStatus.OPEN or True:
                    ticket_num = generate_ticket_number(sequence=i + 1)
                    title = f"{mach.name} - {tpl['cat'].capitalize()} Issue"

                    ticket = Ticket.objects.create(
                        organization=org,
                        ticket_number=ticket_num,
                        fault_report=report,
                        machine=mach,
                        created_by=supervisors[i % len(supervisors)],
                        assigned_technician=assigned_tech,
                        status=tpl["status"],
                        priority=tpl["pri"],
                        category=tpl["cat"],
                        title=title,
                        description=tpl["text"],
                        created_at=created_time,
                    )

                    # Update lifecycle timestamps based on status
                    if tpl["status"] in [TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS, TicketStatus.ON_HOLD, TicketStatus.RESOLVED, TicketStatus.CLOSED]:
                        ticket.assigned_at = created_time + timedelta(minutes=15)
                    if tpl["status"] in [TicketStatus.IN_PROGRESS, TicketStatus.ON_HOLD, TicketStatus.RESOLVED, TicketStatus.CLOSED]:
                        ticket.started_at = created_time + timedelta(minutes=45)
                    if tpl["status"] in [TicketStatus.RESOLVED, TicketStatus.CLOSED]:
                        ticket.resolved_at = created_time + timedelta(hours=3, minutes=20)
                        ticket.resolution_note = f"Technician inspected and replaced worn components; verified operational calibration according to factory checklist specifications."
                    if tpl["status"] == TicketStatus.CLOSED:
                        ticket.closed_at = created_time + timedelta(hours=5)

                    ticket.save()

                    # Audit event
                    TicketEvent.objects.create(
                        ticket=ticket,
                        actor=supervisors[i % len(supervisors)],
                        event_type=TicketEventType.CREATED,
                        to_status=TicketStatus.OPEN,
                        note="Seeded demo maintenance ticket",
                        created_at=created_time,
                    )
                    created_tickets_count += 1

            self.stdout.write(self.style.SUCCESS(f"Successfully seeded {created_tickets_count} realistic Tickets and Fault Reports!"))
            self.stdout.write(self.style.SUCCESS(f"Demo Credentials:"))
            self.stdout.write(f"  Admin:      admin@repairradar.com / {DEFAULT_PASSWORD}")
            self.stdout.write(f"  Supervisor: marcus.vance@repairradar.com / {DEFAULT_PASSWORD}")
            self.stdout.write(f"  Technician: david.miller@repairradar.com / {DEFAULT_PASSWORD}")
