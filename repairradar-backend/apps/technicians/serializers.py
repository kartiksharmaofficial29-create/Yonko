from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers
from apps.accounts.models import UserRole
from .models import TechnicianProfile, Skill, AvailabilityStatus

User = get_user_model()

class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = ('id', 'name', 'slug', 'category')


class TechnicianProfileSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='user.full_name', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    phone_number = serializers.CharField(source='user.phone_number', read_only=True)
    skills = SkillSerializer(many=True, read_only=True)
    skill_ids = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(),
        many=True,
        write_only=True,
        source='skills',
        required=False
    )
    active_tickets_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = TechnicianProfile
        fields = (
            'id',
            'user',
            'name',
            'email',
            'phone_number',
            'employee_code',
            'skills',
            'skill_ids',
            'expertise_description',
            'service_area',
            'availability',
            'years_of_experience',
            'active_tickets_count',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'user', 'name', 'email', 'phone_number', 'active_tickets_count', 'created_at', 'updated_at')


class CreateTechnicianSerializer(serializers.Serializer):
    """
    Admin-only serializer to provision a new Technician User + TechnicianProfile in a single transaction.
    """
    email = serializers.EmailField()
    full_name = serializers.CharField(max_length=255)
    password = serializers.CharField(write_only=True, min_length=8)
    phone_number = serializers.CharField(max_length=32, required=False, allow_blank=True)
    employee_code = serializers.CharField(max_length=50, required=False, allow_blank=True)
    skill_ids = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(),
        many=True,
        required=False
    )
    expertise_description = serializers.CharField(required=False, allow_blank=True)
    service_area = serializers.CharField(max_length=150, required=False, allow_blank=True)
    years_of_experience = serializers.IntegerField(default=0, required=False)

    def validate_email(self, value):
        email = value.lower().strip()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return email

    def create(self, validated_data):
        skills = validated_data.pop('skill_ids', [])
        password = validated_data.pop('password')
        employee_code = validated_data.pop('employee_code', None)
        expertise_description = validated_data.pop('expertise_description', '')
        service_area = validated_data.pop('service_area', '')
        years_of_experience = validated_data.pop('years_of_experience', 0)

        request = self.context.get('request')
        org = getattr(request.user, 'organization', None) if request and request.user else None
        if not org:
            raise serializers.ValidationError("Admin user must belong to an active company workspace.")

        with transaction.atomic():
            user = User(
                email=validated_data['email'].lower().strip(),
                full_name=validated_data['full_name'],
                phone_number=validated_data.get('phone_number'),
                role=UserRole.TECHNICIAN,
                organization=org,
                is_active=True,
                is_staff=False,
                is_superuser=False,
            )
            user.set_password(password)
            user.save()

            profile = TechnicianProfile.objects.create(
                user=user,
                employee_code=employee_code or f"TECH-{user.id:04d}",
                expertise_description=expertise_description,
                service_area=service_area,
                availability=AvailabilityStatus.AVAILABLE,
                years_of_experience=years_of_experience,
            )
            if skills:
                profile.skills.set(skills)

        return profile


class TechnicianWorkloadSerializer(serializers.Serializer):
    technician_id = serializers.IntegerField()
    name = serializers.CharField()
    availability = serializers.CharField()
    active_tickets_count = serializers.IntegerField()
    assigned_tickets = serializers.ListField(child=serializers.DictField())
