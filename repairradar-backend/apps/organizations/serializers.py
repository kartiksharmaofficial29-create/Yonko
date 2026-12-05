from rest_framework import serializers
from .models import Organization


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = (
            'id',
            'name',
            'slug',
            'company_code',
            'industry',
            'location',
            'contact_email',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'slug', 'company_code', 'created_at', 'updated_at')

    def validate_name(self, value):
        cleaned = (value or '').strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Company name must be at least 2 characters.')
        qs = Organization.objects.filter(name__iexact=cleaned)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError(
                'Company name not available. Please choose another company name.'
            )
        return cleaned
