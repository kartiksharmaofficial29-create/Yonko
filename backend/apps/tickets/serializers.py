from rest_framework import serializers
from django.utils import timezone
from apps.reports.models import FaultReport, FaultReportStatus
from apps.machines.models import Machine
from apps.technicians.models import TechnicianProfile
from apps.reports.serializers import EvidenceImageSerializer
from apps.technicians.serializers import TechnicianProfileSerializer
from .models import Ticket, TicketEvent, TicketStatus, TicketEventType

class TicketCreateSerializer(serializers.ModelSerializer):
    fault_report = serializers.PrimaryKeyRelatedField(
        queryset=FaultReport.objects.all(),
        required=True
    )
    machine = serializers.PrimaryKeyRelatedField(
        queryset=Machine.objects.all(),
        required=False
    )
    assigned_technician = serializers.PrimaryKeyRelatedField(
        queryset=TechnicianProfile.objects.all(),
        required=False,
        allow_null=True
    )

    class Meta:
        model = Ticket
        fields = (
            'id',
            'ticket_number',
            'fault_report',
            'machine',
            'assigned_technician',
            'status',
            'priority',
            'category',
            'title',
            'description',
        )
        read_only_fields = ('id', 'ticket_number', 'status')

    def to_internal_value(self, data):
        if hasattr(data, 'copy'):
            data = data.copy()
        else:
            data = dict(data)
        if data.get('priority'):
            val = str(data['priority']).lower().strip()
            data['priority'] = val
        if data.get('category'):
            data['category'] = str(data['category']).lower().strip()
        return super().to_internal_value(data)

    def validate_fault_report(self, value):
        if hasattr(value, 'ticket'):
            try:
                if value.ticket:
                    raise serializers.ValidationError(
                        f"Fault report #{value.id} has already been converted to ticket {value.ticket.ticket_number}."
                    )
            except Exception:
                pass
        return value

    def validate(self, attrs):
        request = self.context.get('request')
        user = request.user if request and request.user.is_authenticated else None
        org_id = getattr(user, 'organization_id', None) if user else None

        report = attrs.get('fault_report')
        machine = attrs.get('machine')
        tech = attrs.get('assigned_technician')

        if org_id:
            if report and report.organization_id != org_id:
                raise serializers.ValidationError({'fault_report': 'Fault report does not belong to your company.'})
            if machine and machine.organization_id != org_id:
                raise serializers.ValidationError({'machine': 'Machine does not belong to your company.'})
            if tech and tech.user.organization_id != org_id:
                raise serializers.ValidationError({'assigned_technician': 'Technician does not belong to your company.'})
        return attrs

    def create(self, validated_data):
        from apps.common.utils import generate_ticket_number

        request = self.context.get('request')
        created_by = request.user if request and request.user.is_authenticated else None
        report = validated_data['fault_report']
        org = (created_by.organization if (created_by and created_by.organization) else None) or report.organization
        machine = validated_data.get('machine') or report.machine
        category = validated_data.get('category') or report.final_category
        priority = validated_data.get('priority') or report.final_priority
        title = validated_data.get('title') or f"{machine.name}: {category.capitalize()} Issue"
        description = validated_data.get('description') or report.normalized_text or report.raw_text
        assigned_tech = validated_data.get('assigned_technician')

        ticket_seq = Ticket.objects.count() + 1
        ticket_number = generate_ticket_number(sequence=ticket_seq)
        while Ticket.objects.filter(ticket_number=ticket_number).exists():
            ticket_seq += 1
            ticket_number = generate_ticket_number(sequence=ticket_seq)

        ticket = Ticket.objects.create(
            organization=org,
            ticket_number=ticket_number,
            fault_report=report,
            machine=machine,
            created_by=created_by,
            assigned_technician=assigned_tech,
            status=TicketStatus.ASSIGNED if assigned_tech else TicketStatus.OPEN,
            priority=priority,
            category=category,
            title=title,
            description=description,
            assigned_at=timezone.now() if assigned_tech else None,
        )

        TicketEvent.objects.create(
            ticket=ticket,
            actor=created_by,
            event_type=TicketEventType.CREATED,
            to_status=ticket.status,
            note="Ticket created.",
            metadata={"report_id": report.id, "confidence": report.extraction_confidence}
        )

        if assigned_tech:
            TicketEvent.objects.create(
                ticket=ticket,
                actor=created_by,
                event_type=TicketEventType.ASSIGNED,
                to_status=ticket.status,
                note=f"Assigned to {assigned_tech.user.full_name} upon creation.",
                metadata={"technician_id": assigned_tech.id}
            )

        report.status = FaultReportStatus.CONVERTED_TO_TICKET
        report.save()

        return ticket

class TicketEventSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source='actor.full_name', read_only=True)
    actor_role = serializers.CharField(source='actor.role', read_only=True)

    class Meta:
        model = TicketEvent
        fields = (
            'id',
            'ticket',
            'actor',
            'actor_name',
            'actor_role',
            'event_type',
            'from_status',
            'to_status',
            'note',
            'metadata',
            'created_at',
        )
        read_only_fields = fields


class TicketListSerializer(serializers.ModelSerializer):
    machine_name = serializers.CharField(source='machine.name', read_only=True)
    machine_location = serializers.CharField(source='machine.location', read_only=True)
    assigned_technician_name = serializers.CharField(source='assigned_technician.user.full_name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)

    class Meta:
        model = Ticket
        fields = (
            'id',
            'ticket_number',
            'title',
            'machine',
            'machine_name',
            'machine_location',
            'category',
            'priority',
            'status',
            'assigned_technician',
            'assigned_technician_name',
            'created_by_name',
            'created_at',
            'updated_at',
        )


class TicketDetailSerializer(serializers.ModelSerializer):
    machine_name = serializers.CharField(source='machine.name', read_only=True)
    machine_type = serializers.CharField(source='machine.machine_type', read_only=True)
    machine_location = serializers.CharField(source='machine.location', read_only=True)
    machine_criticality = serializers.CharField(source='machine.criticality', read_only=True)
    assigned_technician_name = serializers.CharField(source='assigned_technician.user.full_name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)
    evidence_images = EvidenceImageSerializer(source='fault_report.images', many=True, read_only=True)
    events = TicketEventSerializer(many=True, read_only=True)
    recommended_checklist = serializers.SerializerMethodField()

    class Meta:
        model = Ticket
        fields = (
            'id',
            'ticket_number',
            'fault_report',
            'machine',
            'machine_name',
            'machine_type',
            'machine_location',
            'machine_criticality',
            'created_by',
            'created_by_name',
            'assigned_technician',
            'assigned_technician_name',
            'status',
            'priority',
            'category',
            'title',
            'description',
            'assigned_at',
            'started_at',
            'resolved_at',
            'closed_at',
            'resolution_note',
            'evidence_images',
            'recommended_checklist',
            'events',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'ticket_number',
            'fault_report',
            'machine',
            'created_by',
            'assigned_technician',
            'status',
            'assigned_at',
            'started_at',
            'resolved_at',
            'closed_at',
            'resolution_note',
            'created_at',
            'updated_at',
        )

    def get_recommended_checklist(self, obj):
        if hasattr(obj, 'fault_report') and obj.fault_report and obj.fault_report.nlp_result:
            return obj.fault_report.nlp_result.get('recommended_checklist', [])
        return []


class TechnicianTicketDetailSerializer(serializers.ModelSerializer):
    """
    Operational work order view for assigned Technicians (excludes admin internal analytics).
    Includes ticket timeline events and assignment metadata so work notes display immediately.
    """
    machine_name = serializers.CharField(source='machine.name', read_only=True)
    machine_type = serializers.CharField(source='machine.machine_type', read_only=True)
    machine_location = serializers.CharField(source='machine.location', read_only=True)
    assigned_technician_name = serializers.CharField(source='assigned_technician.user.full_name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)
    evidence_images = EvidenceImageSerializer(source='fault_report.images', many=True, read_only=True)
    events = TicketEventSerializer(many=True, read_only=True)
    recommended_checklist = serializers.SerializerMethodField()

    class Meta:
        model = Ticket
        fields = (
            'id',
            'ticket_number',
            'title',
            'description',
            'category',
            'priority',
            'status',
            'machine_name',
            'machine_type',
            'machine_location',
            'assigned_technician_name',
            'created_by_name',
            'assigned_at',
            'started_at',
            'resolved_at',
            'closed_at',
            'resolution_note',
            'evidence_images',
            'recommended_checklist',
            'events',
            'created_at',
        )
        read_only_fields = fields

    def get_recommended_checklist(self, obj):
        if hasattr(obj, 'fault_report') and obj.fault_report and obj.fault_report.nlp_result:
            return obj.fault_report.nlp_result.get('recommended_checklist', [])
        return []


class TicketUpdateSerializer(serializers.ModelSerializer):
    """Restricted direct update serializer: workflow status, technician assignment, machine, and SLA timestamps must use dedicated endpoints."""
    class Meta:
        model = Ticket
        fields = ('title', 'description', 'priority', 'category')


class TicketAssignSerializer(serializers.Serializer):
    technician_id = serializers.IntegerField(required=True)
    note = serializers.CharField(required=False, allow_blank=True)


class TicketStatusChangeSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=TicketStatus.choices)
    resolution_note = serializers.CharField(required=False, allow_blank=True)
    note = serializers.CharField(required=False, allow_blank=True)


class TicketNoteSerializer(serializers.Serializer):
    note = serializers.CharField(required=True)
