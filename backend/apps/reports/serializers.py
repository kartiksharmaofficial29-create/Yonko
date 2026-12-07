from rest_framework import serializers
from apps.common.validators import validate_evidence_image_file
from apps.machines.models import Machine
from .models import FaultReport, EvidenceImage, NLPAnalysisLog, FaultReportStatus, MaintenanceCategory, PriorityLevel

class EvidenceImageSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(source='uploaded_by.full_name', read_only=True)

    class Meta:
        model = EvidenceImage
        fields = ('id', 'image', 'original_filename', 'uploaded_by', 'uploaded_by_name', 'uploaded_at')
        read_only_fields = ('id', 'uploaded_by', 'uploaded_by_name', 'uploaded_at')


class FaultReportCreateSerializer(serializers.ModelSerializer):
    raw_text = serializers.CharField(max_length=4000)
    images = serializers.ListField(
        child=serializers.ImageField(),
        required=False,
        write_only=True,
        max_length=3,
        help_text="Up to 3 evidence images, max 5 MB each"
    )

    class Meta:
        model = FaultReport
        fields = (
            'id',
            'machine',
            'raw_text',
            'images',
        )

    def to_internal_value(self, data):
        # Collect multi-value 'images' or fallback 'image*' keys so all uploads are validated
        if hasattr(data, 'getlist'):
            images = list(data.getlist('images'))
            if not images:
                images = [
                    f
                    for k in data.keys()
                    if str(k).startswith('image')
                    for f in data.getlist(k)
                    if f
                ]
            if images:
                mutable_data = data.copy()
                mutable_data.setlist('images', images)
                data = mutable_data
        return super().to_internal_value(data)

    def validate_machine(self, machine):
        request = self.context.get('request')
        user = request.user if request and request.user.is_authenticated else None
        if user and getattr(user, 'organization_id', None) and machine.organization_id != user.organization_id:
            raise serializers.ValidationError("Selected machine does not belong to your company.")
        return machine

    def validate_status(self, next_status):
        if self.instance is not None:
            current = self.instance.status
            if current in (FaultReportStatus.CONVERTED_TO_TICKET, FaultReportStatus.DISCARDED) and next_status != current:
                raise serializers.ValidationError(
                    f"Cannot change report status from '{current}' back to '{next_status}'."
                )
        return next_status

    def validate_images(self, images):
        if len(images) > 3:
            raise serializers.ValidationError("A maximum of 3 evidence images is allowed per fault report.")
        for img in images:
            try:
                validate_evidence_image_file(img)
            except Exception as exc:
                msg = getattr(exc, 'message', str(exc))
                raise serializers.ValidationError(msg)
        return images


class FaultReportReviewSerializer(serializers.ModelSerializer):
    category = serializers.CharField(write_only=True, required=False)
    priority = serializers.CharField(write_only=True, required=False)
    is_reviewed = serializers.BooleanField(write_only=True, required=False)

    class Meta:
        model = FaultReport
        fields = (
            'machine',
            'final_category',
            'final_priority',
            'supervisor_notes',
            'status',
            'category',
            'priority',
            'is_reviewed',
        )

    def to_internal_value(self, data):
        if hasattr(data, 'copy'):
            data = data.copy()
        else:
            data = dict(data)

        # Support alias field names
        if 'category' in data and 'final_category' not in data:
            data['final_category'] = data['category']
        if 'priority' in data and 'final_priority' not in data:
            data['final_priority'] = data['priority']

        # Normalize priority: both 'critical' and 'urgent' are valid
        if data.get('final_priority'):
            val = str(data['final_priority']).lower().strip()
            data['final_priority'] = val

        # Normalize category
        if data.get('final_category'):
            data['final_category'] = str(data['final_category']).lower().strip()

        if data.get('is_reviewed') and not data.get('status'):
            data['status'] = FaultReportStatus.UNDER_REVIEW

        return super().to_internal_value(data)

    def validate_machine(self, machine):
        request = self.context.get('request')
        user = request.user if request and request.user.is_authenticated else None
        user_org_id = getattr(user, 'organization_id', None) if user else None
        instance_org_id = getattr(self.instance, 'organization_id', None) if self.instance else None
        expected_org_id = user_org_id or instance_org_id

        if expected_org_id and machine.organization_id != expected_org_id:
            raise serializers.ValidationError("Selected machine does not belong to your company.")
        if (
            self.instance is not None
            and self.instance.status == FaultReportStatus.CONVERTED_TO_TICKET
            and machine.id != self.instance.machine_id
        ):
            raise serializers.ValidationError("Cannot reassign machine after work order conversion.")
        return machine

    def validate_status(self, next_status):
        if self.instance is not None:
            current = self.instance.status
            if current in (FaultReportStatus.CONVERTED_TO_TICKET, FaultReportStatus.DISCARDED) and next_status != current:
                raise serializers.ValidationError(
                    f"Cannot change report status from '{current}' back to '{next_status}'."
                )
        return next_status


class FaultReportDetailSerializer(serializers.ModelSerializer):
    machine_name = serializers.CharField(source='machine.name', read_only=True)
    machine_type = serializers.CharField(source='machine.machine_type', read_only=True)
    machine_location = serializers.CharField(source='machine.location', read_only=True)
    reported_by_name = serializers.CharField(source='reported_by.full_name', read_only=True)
    images = EvidenceImageSerializer(many=True, read_only=True)
    ticket_id = serializers.SerializerMethodField()
    ticket_number = serializers.SerializerMethodField()

    class Meta:
        model = FaultReport
        fields = (
            'id',
            'organization',
            'machine',
            'machine_name',
            'machine_type',
            'machine_location',
            'reported_by',
            'reported_by_name',
            'raw_text',
            'normalized_text',
            'status',
            'nlp_result',
            'extraction_confidence',
            'final_category',
            'final_priority',
            'supervisor_notes',
            'images',
            'ticket_id',
            'ticket_number',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'organization',
            'machine',
            'reported_by',
            'raw_text',
            'normalized_text',
            'status',
            'nlp_result',
            'extraction_confidence',
            'created_at',
            'updated_at',
        )

    def get_ticket_id(self, obj):
        return obj.ticket.id if hasattr(obj, 'ticket') and obj.ticket else None

    def get_ticket_number(self, obj):
        return obj.ticket.ticket_number if hasattr(obj, 'ticket') and obj.ticket else None
