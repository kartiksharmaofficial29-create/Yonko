from rest_framework import serializers
from apps.common.utils import get_active_organization
from .models import KnowledgeBaseItem

class KnowledgeBaseItemSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)
    organization_name = serializers.CharField(source='organization.name', read_only=True)

    class Meta:
        model = KnowledgeBaseItem
        fields = (
            'id',
            'organization',
            'organization_name',
            'category',
            'title',
            'content',
            'checklist',
            'is_active',
            'created_by',
            'created_by_name',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'organization', 'organization_name', 'created_by', 'created_by_name', 'created_at', 'updated_at')

    def create(self, validated_data):
        request = self.context.get('request')
        validated_data['organization'] = get_active_organization()
        if request and request.user and request.user.is_authenticated:
            validated_data['created_by'] = request.user
        return super().create(validated_data)
