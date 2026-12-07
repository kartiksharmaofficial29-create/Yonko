from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django.utils.text import slugify
from rest_framework import serializers
from apps.accounts.models import UserRole
from .models import TechnicianProfile, Skill, AvailabilityStatus

User = get_user_model()


def _filter_allowed_skills_for_user(skills, request):
    user = getattr(request, 'user', None) if request else None
    org_id = getattr(user, 'organization_id', None)
    if not org_id:
        raise serializers.ValidationError("Authenticated user must belong to an active company workspace.")
    for skill in skills:
        if skill.organization_id is not None and skill.organization_id != org_id:
            raise serializers.ValidationError(f"Skill '{skill.name}' does not belong to your company.")
    return skills


class SkillSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=120)
    is_custom = serializers.SerializerMethodField()

    class Meta:
        model = Skill
        fields = ('id', 'name', 'slug', 'category', 'organization', 'is_custom')
        read_only_fields = ('id', 'organization', 'is_custom')
        validators = []

    def get_is_custom(self, obj):
        return obj.organization_id is not None

    def validate_name(self, value):
        cleaned = (value or '').strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("Skill name must be at least 2 characters.")
        return cleaned

    def validate(self, attrs):
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        org = getattr(user, 'organization', None)
        name = attrs.get('name', getattr(self.instance, 'name', '')).strip()
        raw_slug = attrs.get('slug') or name
        slug = slugify(raw_slug)[:120]
        if not slug:
            raise serializers.ValidationError({'name': 'Enter a valid skill name with alphanumeric characters.'})
        attrs['slug'] = slug

        conflict_qs = Skill.objects.filter(
            (Q(name__iexact=name) | Q(slug=slug)) & (Q(organization=org) | Q(organization__isnull=True))
        )
        if self.instance is not None:
            conflict_qs = conflict_qs.exclude(pk=self.instance.pk)
        if conflict_qs.exists():
            raise serializers.ValidationError({'name': f'Skill "{name}" already exists for your workspace.'})
        return attrs


class TechnicianProfileSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='user.full_name', read_only=True)
    email = serializers.EmailField(source='user.email', required=False)
    phone_number = serializers.CharField(source='user.phone_number', required=False, allow_blank=True, allow_null=True)
    full_name = serializers.CharField(write_only=True, required=False, max_length=255)
    password = serializers.CharField(write_only=True, required=False, allow_blank=True, min_length=8)
    skills = SkillSerializer(many=True, read_only=True)
    skill_ids = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(),
        many=True,
        write_only=True,
        source='skills',
        required=False
    )
    years_of_experience = serializers.IntegerField(min_value=0, max_value=80, required=False)
    active_tickets_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = TechnicianProfile
        fields = (
            'id',
            'user',
            'name',
            'full_name',
            'email',
            'phone_number',
            'password',
            'employee_code',
            'skills',
            'skill_ids',
            'expertise_description',
            'service_area',
            'availability',
            'status_note',
            'status_updated_at',
            'years_of_experience',
            'active_tickets_count',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'user',
            'name',
            'active_tickets_count',
            'status_updated_at',
            'created_at',
            'updated_at',
        )

    def validate_skill_ids(self, value):
        request = self.context.get('request')
        if request:
            return _filter_allowed_skills_for_user(value, request)
        return value

    def validate_availability(self, value):
        normalized = (value or '').strip().lower()
        if normalized == 'active':
            normalized = AvailabilityStatus.AVAILABLE
        if normalized not in AvailabilityStatus.values:
            raise serializers.ValidationError(
                f"Invalid availability status. Allowed values: {', '.join(AvailabilityStatus.values)}."
            )
        return normalized

    def validate_email(self, value):
        email = (value or '').lower().strip()
        if not email:
            raise serializers.ValidationError("Email cannot be empty.")
        qs = User.objects.filter(email=email)
        if self.instance is not None:
            qs = qs.exclude(id=self.instance.user_id)
        if qs.exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return email

    def validate_password(self, value):
        if value and value.strip():
            try:
                validate_password(value.strip())
            except DjangoValidationError as exc:
                raise serializers.ValidationError(list(exc.messages))
        return value

    def update(self, instance, validated_data):
        user_updates = validated_data.pop('user', {})
        full_name = validated_data.pop('full_name', None)
        password = validated_data.pop('password', None)

        with transaction.atomic():
            user = instance.user
            user_changed = False
            if full_name is not None and full_name.strip():
                user.full_name = full_name.strip()
                user_changed = True
            if 'email' in user_updates and user_updates['email']:
                user.email = user_updates['email'].lower().strip()
                user_changed = True
            if 'phone_number' in user_updates:
                user.phone_number = user_updates['phone_number'] or None
                user_changed = True
            if password and password.strip():
                user.set_password(password.strip())
                user_changed = True
            if user_changed:
                user.save()

            return super().update(instance, validated_data)


class TechnicianSelfAvailabilitySerializer(serializers.Serializer):
    """
    Allows an authenticated technician in the Field App to update daily work availability.
    """
    availability = serializers.CharField(required=True)
    status_note = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')

    def validate_skill_ids(self, value):
        request = self.context.get('request')
        if request:
            return _filter_allowed_skills_for_user(value, request)
        return value

    def validate_availability(self, value):
        normalized = (value or '').strip().lower()
        if normalized == 'active':
            normalized = AvailabilityStatus.AVAILABLE
        if normalized not in AvailabilityStatus.values:
            raise serializers.ValidationError(
                "Choose a valid status: available (active), inactive, unavailable, on_job, or leave."
            )
        return normalized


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
    years_of_experience = serializers.IntegerField(default=0, min_value=0, max_value=80, required=False)
    availability = serializers.CharField(required=False, default=AvailabilityStatus.AVAILABLE)

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value

    def validate_availability(self, value):
        normalized = (value or AvailabilityStatus.AVAILABLE).strip().lower()
        if normalized == 'active':
            normalized = AvailabilityStatus.AVAILABLE
        if normalized not in AvailabilityStatus.values:
            raise serializers.ValidationError(
                f"Invalid availability status. Allowed values: {', '.join(AvailabilityStatus.values)}."
            )
        return normalized

    def validate_skill_ids(self, value):
        request = self.context.get('request')
        if request:
            return _filter_allowed_skills_for_user(value, request)
        return value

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
        availability = validated_data.pop('availability', AvailabilityStatus.AVAILABLE)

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
                availability=availability,
                years_of_experience=years_of_experience,
            )
            if skills:
                profile.skills.set(skills)

        return profile


class TechnicianSkillsUpdateSerializer(serializers.Serializer):
    skill_ids = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(),
        many=True,
        required=True,
    )
    expertise_description = serializers.CharField(required=False, allow_blank=True)

    def validate_skill_ids(self, value):
        request = self.context.get('request')
        if request:
            return _filter_allowed_skills_for_user(value, request)
        return value


class TechnicianWorkloadSerializer(serializers.Serializer):
    technician_id = serializers.IntegerField()
    name = serializers.CharField()
    availability = serializers.CharField()
    active_tickets_count = serializers.IntegerField()
    assigned_tickets = serializers.ListField(child=serializers.DictField())
