import re
import secrets
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import IntegrityError, transaction
from django.utils.text import slugify
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from apps.organizations.models import Organization
from .authentication import (
    ALLOWED_ROLES_BY_APP,
    APP_ADMIN,
    APP_FIELD,
    issue_scoped_tokens,
    resolve_app_scope_for_role,
)
from .models import UserRole

User = get_user_model()
ONBOARDING_SIGNER_SALT = 'repairradar-company-onboarding'
GOOGLE_SIGNUP_SIGNER_SALT = 'wapol-google-admin-signup'


def generate_unique_org_slug(name: str) -> str:
    base = slugify(name) or 'company'
    base = base[:85]
    candidate = base
    counter = 2
    while Organization.objects.filter(slug=candidate).exists():
        candidate = f"{base}-{counter}"
        counter += 1
    return candidate


class CompanyRegistrationSerializer(serializers.Serializer):
    """Step 1 of Admin App onboarding: creates a new company tenant."""
    name = serializers.CharField(max_length=255, required=False, allow_blank=False)
    company_name = serializers.CharField(max_length=255, required=False, write_only=True)
    organization_name = serializers.CharField(max_length=255, required=False, write_only=True)
    industry = serializers.CharField(max_length=120, required=False, allow_blank=True, default='')
    location = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')
    contact_email = serializers.EmailField(required=False, allow_blank=True, default='')

    def validate(self, attrs):
        resolved_name = (
            attrs.get('name')
            or attrs.get('company_name')
            or attrs.get('organization_name')
            or ''
        ).strip()
        if len(resolved_name) < 2:
            raise serializers.ValidationError({'name': 'Company name must be at least 2 characters.'})
        if Organization.objects.filter(name__iexact=resolved_name).exists():
            raise serializers.ValidationError({
                'name': 'Company name not available. Please choose another company name.'
            })
        attrs['name'] = resolved_name
        return attrs

    def create(self, validated_data):
        slug = generate_unique_org_slug(validated_data['name'])
        org = Organization.objects.create(
            name=validated_data['name'],
            slug=slug,
            industry=validated_data.get('industry', '').strip(),
            location=validated_data.get('location', '').strip(),
            contact_email=validated_data.get('contact_email', '').strip().lower(),
        )
        signer = TimestampSigner(salt=ONBOARDING_SIGNER_SALT)
        onboarding_token = signer.sign(str(org.id))
        return org, onboarding_token


class AdminResumeOnboardingSerializer(serializers.Serializer):
    """Verifies Company Name + assigned Company ID for an existing company without an Admin owner."""
    name = serializers.CharField(max_length=255, required=False, allow_blank=False)
    company_name = serializers.CharField(max_length=255, required=False, write_only=True)
    organization_name = serializers.CharField(max_length=255, required=False, write_only=True)
    company_id = serializers.CharField(max_length=32, required=False, allow_blank=True)
    company_code = serializers.CharField(max_length=32, required=False, write_only=True, allow_blank=True)

    def validate(self, attrs):
        resolved_name = (
            attrs.get('name')
            or attrs.get('company_name')
            or attrs.get('organization_name')
            or ''
        ).strip()
        provided_id = (
            attrs.get('company_id')
            or attrs.get('company_code')
            or ''
        ).strip().upper()

        if len(resolved_name) < 2:
            raise serializers.ValidationError({'name': 'Enter your registered company name (at least 2 characters).'})
        if not provided_id:
            raise serializers.ValidationError({'company_id': 'Enter the Company ID assigned during company registration.'})

        matches = list(Organization.objects.filter(name__iexact=resolved_name).order_by('-id'))
        pending_orgs = [
            org for org in matches if not User.objects.filter(organization=org, role=UserRole.ADMIN).exists()
        ]
        if matches and not pending_orgs:
            raise serializers.ValidationError({
                'name': 'This company already has a registered Admin account. Please sign in instead.'
            })

        verified_org = next(
            (
                org
                for org in pending_orgs
                if org.company_code and secrets.compare_digest(provided_id, org.company_code.upper())
            ),
            None,
        )
        if not verified_org:
            raise serializers.ValidationError({
                'company_id': 'Invalid company name or Company ID. Check your registration details.'
            })

        signer = TimestampSigner(salt=ONBOARDING_SIGNER_SALT)
        onboarding_token = signer.sign(str(verified_org.id))
        return {
            'organization': verified_org,
            'onboarding_token': onboarding_token,
        }


class AdminSignupSerializer(serializers.Serializer):
    """Step 2 of Admin App onboarding: creates the initial Company Admin linked to Step 1 company."""
    onboarding_token = serializers.CharField(write_only=True, required=True)
    full_name = serializers.CharField(max_length=255, required=True)
    email = serializers.EmailField(required=True)
    phone_number = serializers.CharField(max_length=32, required=False, allow_blank=True, default='')
    password = serializers.CharField(write_only=True, required=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, required=True)

    def validate_email(self, value):
        email = value.lower().strip()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_onboarding_token(self, value):
        signer = TimestampSigner(salt=ONBOARDING_SIGNER_SALT)
        try:
            org_id = int(signer.unsign(value, max_age=3600))
        except SignatureExpired:
            raise serializers.ValidationError("Company registration session has expired. Please register the company again.")
        except (BadSignature, ValueError):
            raise serializers.ValidationError("Invalid company onboarding token.")

        try:
            org = Organization.objects.get(id=org_id)
        except Organization.DoesNotExist:
            raise serializers.ValidationError("Company workspace was not found.")

        if User.objects.filter(organization=org, role=UserRole.ADMIN).exists():
            raise serializers.ValidationError("This company already has a registered Admin account.")
        return org

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        try:
            validate_password(attrs['password'])
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        org = validated_data['onboarding_token']
        password = validated_data['password']
        full_name = validated_data['full_name'].strip()
        if len(full_name) < 2:
            raise serializers.ValidationError({"full_name": "Full name must be at least 2 characters."})

        with transaction.atomic():
            locked_org = Organization.objects.select_for_update().get(pk=org.pk)
            if User.objects.filter(organization=locked_org, role=UserRole.ADMIN).exists():
                raise serializers.ValidationError("This company already has a registered Admin account.")
            user = User(
                email=validated_data['email'],
                full_name=full_name,
                phone_number=validated_data.get('phone_number') or None,
                role=UserRole.ADMIN,
                organization=locked_org,
                is_active=True,
                is_staff=False,
                is_superuser=False,
            )
            user.set_password(password)
            user.save()
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs.get('email', '').lower().strip()
        password = attrs.get('password') or ''
        request = self.context.get('request')
        expected_app = self.context.get('app_scope')

        user = authenticate(request=request, email=email, password=password)
        if not user:
            user = authenticate(request=request, username=email, password=password)

        if not user:
            raise serializers.ValidationError("Invalid email or password.")

        if not user.is_active:
            raise serializers.ValidationError("User account is inactive. Please contact your company administrator.")
        if not getattr(user, 'organization_id', None):
            raise serializers.ValidationError("User account is not linked to any company workspace.")

        if expected_app == APP_ADMIN and user.role not in ALLOWED_ROLES_BY_APP[APP_ADMIN]:
            raise PermissionDenied(
                "Staff credentials cannot sign in to the Admin App. Please use the Field App URL."
            )
        if expected_app == APP_FIELD and user.role not in ALLOWED_ROLES_BY_APP[APP_FIELD]:
            raise PermissionDenied(
                "Admin credentials cannot sign in to the Field App. Please use the Admin App URL."
            )

        target_scope = expected_app or resolve_app_scope_for_role(user.role)
        tokens = issue_scoped_tokens(user, target_scope)
        return {
            'user': user,
            'app_scope': target_scope,
            'tokens': tokens,
        }


class UserProfileSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source='organization.name', read_only=True)
    organization_slug = serializers.CharField(source='organization.slug', read_only=True)
    technician_profile_id = serializers.SerializerMethodField()
    technician_availability = serializers.SerializerMethodField()
    technician_status_note = serializers.SerializerMethodField()
    technician_status_updated_at = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'full_name',
            'role',
            'organization',
            'organization_name',
            'organization_slug',
            'phone_number',
            'technician_profile_id',
            'technician_availability',
            'technician_status_note',
            'technician_status_updated_at',
            'is_active',
            'date_joined',
        )
        read_only_fields = (
            'id',
            'email',
            'role',
            'organization',
            'organization_name',
            'organization_slug',
            'is_active',
            'date_joined',
        )

    def get_technician_profile_id(self, obj):
        if hasattr(obj, 'technician_profile') and obj.technician_profile:
            return obj.technician_profile.id
        return None

    def get_technician_availability(self, obj):
        if hasattr(obj, 'technician_profile') and obj.technician_profile:
            return obj.technician_profile.availability
        return None

    def get_technician_status_note(self, obj):
        if hasattr(obj, 'technician_profile') and obj.technician_profile:
            return obj.technician_profile.status_note
        return ''

    def get_technician_status_updated_at(self, obj):
        if hasattr(obj, 'technician_profile') and obj.technician_profile and obj.technician_profile.status_updated_at:
            return obj.technician_profile.status_updated_at.isoformat()
        return None


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('full_name', 'phone_number')


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, required=True)
    new_password = serializers.CharField(write_only=True, required=True, min_length=8)
    new_password_confirm = serializers.CharField(write_only=True, required=True)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password does not match.")
        return value

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({"new_password_confirm": "New passwords do not match."})
        try:
            validate_password(attrs['new_password'])
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8)
    new_password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({"new_password_confirm": "New passwords do not match."})
        try:
            validate_password(attrs['new_password'])
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})
        return attrs


class GoogleAuthSerializer(serializers.Serializer):
    id_token = serializers.CharField(required=False, allow_blank=True)
    code = serializers.CharField(required=False, allow_blank=True)
    redirect_uri = serializers.CharField(required=False, allow_blank=True)
    mode = serializers.ChoiceField(
        choices=[('login', 'Login'), ('signup', 'Signup')],
        default='login',
        required=False,
    )
    onboarding_token = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        raw_id_token = (attrs.get('id_token') or '').strip()
        code = (attrs.get('code') or '').strip()
        redirect_uri = (attrs.get('redirect_uri') or '').strip()
        mode = attrs.get('mode') or 'login'
        onboarding_token = (attrs.get('onboarding_token') or '').strip()

        if not raw_id_token and not code:
            raise serializers.ValidationError("Your Google sign-in attempt could not be verified. Please start Google Sign-In again.")
        if code and not redirect_uri:
            raise serializers.ValidationError({'redirect_uri': 'Google sign-in verification details were incomplete. Please try again.'})
        if mode == 'signup' and not onboarding_token:
            raise serializers.ValidationError({'onboarding_token': 'Complete company registration before signing up with Google.'})
        attrs['id_token'] = raw_id_token
        attrs['code'] = code
        attrs['redirect_uri'] = redirect_uri
        attrs['mode'] = mode
        attrs['onboarding_token'] = onboarding_token
        return attrs


class GoogleCompleteProfileSerializer(serializers.Serializer):
    google_signup_token = serializers.CharField(write_only=True, required=True)
    full_name = serializers.CharField(max_length=255, required=True)
    phone_number = serializers.CharField(max_length=32, required=False, allow_blank=True, default='')

    def validate_google_signup_token(self, value):
        try:
            payload = signing.loads(value, salt=GOOGLE_SIGNUP_SIGNER_SALT, max_age=1800)
        except signing.SignatureExpired:
            raise serializers.ValidationError("Google verification session expired. Please authenticate with Google again.")
        except signing.BadSignature:
            raise serializers.ValidationError("Invalid Google verification token.")
        if not isinstance(payload, dict) or not payload.get('email'):
            raise serializers.ValidationError("Malformed Google verification token.")
        return payload

    def validate(self, attrs):
        payload = attrs['google_signup_token']
        email = (payload.get('email') or '').lower().strip()
        full_name = re.sub(r'[\x00-\x1f\x7f]', '', (attrs.get('full_name') or '')).strip()
        if len(full_name) < 2 or not any(ch.isalnum() for ch in full_name):
            raise serializers.ValidationError({'full_name': 'Enter your full name (at least 2 characters).'})
        if '@' in full_name or full_name.lower() == email or '<' in full_name or '>' in full_name:
            raise serializers.ValidationError({'full_name': 'Enter your valid display name rather than an email address.'})
        attrs['full_name'] = full_name
        attrs['phone_number'] = (attrs.get('phone_number') or '').strip()
        return attrs

    def save(self, **kwargs):
        payload = self.validated_data['google_signup_token']
        jti = (payload.get('jti') or '').strip()
        if jti:
            consumed = not cache.add(f'wapol:gsignup:{jti}', 1, timeout=1800)
            if consumed:
                raise serializers.ValidationError("This Google verification link has already been used. Please sign in.")

        mode = payload.get('mode') or 'signup'
        email = (payload.get('email') or '').lower().strip()
        full_name = self.validated_data['full_name']
        phone_number = self.validated_data['phone_number'] or None

        if mode == 'complete_existing':
            user_id = payload.get('user_id')
            user = User.objects.select_related('organization').filter(
                id=user_id, email__iexact=email, role=UserRole.ADMIN, is_active=True
            ).first()
            if not user or not user.organization_id:
                raise serializers.ValidationError("Admin account was not found or is inactive.")
            existing_name = (user.full_name or '').strip()
            if len(existing_name) >= 2 and '@' not in existing_name and existing_name.lower() != email:
                raise serializers.ValidationError("This Admin profile is already completed. Please sign in normally.")
            user.full_name = full_name
            if phone_number is not None:
                user.phone_number = phone_number
            user.save(update_fields=['full_name', 'phone_number'] if phone_number is not None else ['full_name'])
            return user, False

        org_id = payload.get('org_id')
        try:
            with transaction.atomic():
                org = Organization.objects.select_for_update().filter(id=org_id).first()
                if not org:
                    raise serializers.ValidationError("Registered company workspace was not found.")
                if User.objects.filter(organization=org, role=UserRole.ADMIN).exists():
                    raise serializers.ValidationError("This company already has a registered Admin account. Please sign in instead.")
                if User.objects.filter(email__iexact=email).exists():
                    raise serializers.ValidationError("An account with this email already exists. Please use Admin Sign In instead.")
                user = User(
                    email=email,
                    full_name=full_name,
                    phone_number=phone_number,
                    role=UserRole.ADMIN,
                    organization=org,
                    is_active=True,
                    is_staff=False,
                    is_superuser=False,
                )
                user.set_unusable_password()
                user.save()
        except IntegrityError:
            raise serializers.ValidationError("An account for this company or email already exists.")
        return user, True


class AdminCreateUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, required=True)
    role = serializers.ChoiceField(
        choices=[
            (UserRole.SUPERVISOR, 'Supervisor'),
            (UserRole.TECHNICIAN, 'Technician'),
        ],
        default=UserRole.SUPERVISOR,
    )

    class Meta:
        model = User
        fields = ('id', 'email', 'full_name', 'phone_number', 'password', 'password_confirm', 'role')

    def validate_email(self, value):
        email = value.lower().strip()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        try:
            validate_password(attrs['password'])
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm', None)
        password = validated_data.pop('password')
        role = validated_data['role']
        request = self.context.get('request')
        org = getattr(request.user, 'organization', None) if request and request.user else None
        if not org:
            raise serializers.ValidationError("Admin user must belong to an active company workspace.")

        with transaction.atomic():
            user = User(
                email=validated_data['email'],
                full_name=validated_data['full_name'].strip(),
                phone_number=validated_data.get('phone_number') or None,
                role=role,
                organization=org,
                is_active=True,
                is_staff=False,
                is_superuser=False,
            )
            user.set_password(password)
            user.save()

            if role == UserRole.TECHNICIAN:
                from apps.technicians.models import TechnicianProfile, AvailabilityStatus
                TechnicianProfile.objects.get_or_create(
                    user=user,
                    defaults={
                        'employee_code': f"TECH-{user.id:04d}",
                        'availability': AvailabilityStatus.AVAILABLE,
                        'service_area': 'Plant Floor',
                        'years_of_experience': 0,
                    },
                )
        return user


class AdminUpdateUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('full_name', 'phone_number', 'is_active')
