from rest_framework import serializers
from .models import Machine


class MachineSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)
    organization_name = serializers.CharField(source='organization.name', read_only=True)

    class Meta:
        model = Machine
        fields = (
            'id',
            'organization',
            'organization_name',
            'name',
            'machine_type',
            'model_number',
            'serial_number',
            'location',
            'criticality',
            'status',
            'notes',
            'created_by',
            'created_by_name',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'organization', 'organization_name', 'created_by', 'created_by_name', 'created_at', 'updated_at')

    def create(self, validated_data):
        request = self.context.get('request')
        user = request.user if (request and request.user and request.user.is_authenticated) else None
        if not user or not getattr(user, 'organization', None):
            raise serializers.ValidationError("User must belong to an active company workspace.")
        validated_data['organization'] = user.organization
        validated_data['created_by'] = user
        return super().create(validated_data)
