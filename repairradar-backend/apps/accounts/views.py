from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from drf_spectacular.utils import extend_schema, OpenApiResponse

from apps.organizations.serializers import OrganizationSerializer
from .models import UserRole
from .authentication import (
    ALLOWED_ROLES_BY_APP,
    APP_ADMIN,
    APP_COOKIES,
    APP_FIELD,
    clear_auth_cookies,
    enforce_cookie_csrf,
    issue_scoped_tokens,
    set_auth_cookies,
)
from .serializers import (
    AdminCreateUserSerializer,
    AdminResumeOnboardingSerializer,
    AdminSignupSerializer,
    AdminUpdateUserSerializer,
    ChangePasswordSerializer,
    CompanyRegistrationSerializer,
    GoogleAuthSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    UserProfileSerializer,
    UserProfileUpdateSerializer,
)
from .services import reset_password, send_password_reset_email

User = get_user_model()


class RegisterView(APIView):
    """Public self-registration is disabled in the two-app multi-tenant architecture."""
    authentication_classes = ()
    permission_classes = (AllowAny,)

    def post(self, request, *args, **kwargs):
        return Response(
            {
                'success': False,
                'message': (
                    'Public self-registration is disabled. Company owners register a company on the Admin App; '
                    'Supervisors and Technicians are created by their Company Admin.'
                ),
            },
            status=status.HTTP_403_FORBIDDEN,
        )


class AdminCompanyRegisterView(APIView):
    """Step 1 of Admin App onboarding: creates a new company tenant."""
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_onboarding'

    @extend_schema(
        summary="Step 1: Register Company (Admin App)",
        request=CompanyRegistrationSerializer,
        responses={201: OpenApiResponse(description="Company created and onboarding token issued")},
    )
    def post(self, request, *args, **kwargs):
        serializer = CompanyRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        org, onboarding_token = serializer.save()

        return Response(
            {
                'success': True,
                'message': f'Company "{org.name}" registered. Save your Company ID ({org.company_code}) and proceed to Admin account setup.',
                'organization': OrganizationSerializer(org).data,
                'company_id': org.company_code,
                'onboarding_token': onboarding_token,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminResumeOnboardingView(APIView):
    """Resume Step 2 Admin signup for an existing company without an Admin account."""
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_onboarding'

    @extend_schema(
        summary="Resume Admin Signup by Company Name (Admin App)",
        request=AdminResumeOnboardingSerializer,
        responses={200: OpenApiResponse(description="Onboarding token issued for existing company")},
    )
    def post(self, request, *args, **kwargs):
        serializer = AdminResumeOnboardingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        org = serializer.validated_data['organization']
        onboarding_token = serializer.validated_data['onboarding_token']
        return Response(
            {
                'success': True,
                'message': f'Resuming Admin signup for "{org.name}".',
                'organization': OrganizationSerializer(org).data,
                'company_id': org.company_code,
                'onboarding_token': onboarding_token,
            },
            status=status.HTTP_200_OK,
        )


class AdminSignupView(APIView):
    """Step 2 of Admin App onboarding: creates Company Admin linked to newly created company."""
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_onboarding'

    @extend_schema(
        summary="Step 2: Admin Account Signup (Admin App)",
        request=AdminSignupSerializer,
        responses={201: UserProfileSerializer},
    )
    def post(self, request, *args, **kwargs):
        serializer = AdminSignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        return Response(
            {
                'success': True,
                'message': f'Admin account created for {user.organization.name}. Please log in to continue.',
                'requires_login': True,
                'user': UserProfileSerializer(user).data,
                'organization': OrganizationSerializer(user.organization).data,
            },
            status=status.HTTP_201_CREATED,
        )


class BaseScopedLoginView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_login'
    app_scope = None

    def post(self, request, *args, **kwargs):
        scope = self.app_scope
        if not scope:
            header_scope = (request.headers.get('X-RepairRadar-App') or '').strip().lower()
            if header_scope in (APP_ADMIN, APP_FIELD):
                scope = header_scope

        serializer = LoginSerializer(
            data=request.data,
            context={'request': request, 'app_scope': scope},
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = data['user']
        resolved_scope = data['app_scope']
        tokens = data['tokens']

        response = Response(
            {
                'success': True,
                'message': 'Authentication successful.',
                'app_scope': resolved_scope,
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            },
            status=status.HTTP_200_OK,
        )
        set_auth_cookies(response, resolved_scope, tokens)
        return response


class AdminLoginView(BaseScopedLoginView):
    app_scope = APP_ADMIN

    @extend_schema(
        summary="Admin App Login (Company Admin Only)",
        request=LoginSerializer,
        responses={200: OpenApiResponse(description="Admin authentication successful")},
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class FieldLoginView(BaseScopedLoginView):
    app_scope = APP_FIELD

    @extend_schema(
        summary="Field App Login (Supervisor & Technician Only)",
        request=LoginSerializer,
        responses={200: OpenApiResponse(description="Field staff authentication successful")},
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class LoginView(BaseScopedLoginView):
    """Scope-aware login endpoint honoring X-RepairRadar-App if present."""
    app_scope = None


class ScopedTokenRefreshView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_login'
    app_scope = None

    def post(self, request, *args, **kwargs):
        scope = self.app_scope
        if not scope:
            header_scope = (request.headers.get('X-RepairRadar-App') or '').strip().lower()
            scope = header_scope if header_scope in (APP_ADMIN, APP_FIELD) else None

        raw_refresh = request.data.get('refresh')
        if not raw_refresh and scope:
            raw_refresh = request.COOKIES.get(APP_COOKIES[scope]['refresh'])
            if raw_refresh:
                enforce_cookie_csrf(request)

        if not raw_refresh:
            return Response(
                {'success': False, 'detail': 'Refresh token is required.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            old_token = RefreshToken(raw_refresh)
            token_scope = old_token.get('app_scope')
            effective_scope = scope or token_scope
            if scope and token_scope and token_scope != scope:
                return Response(
                    {'success': False, 'detail': 'Refresh token is not valid for this application.'},
                    status=status.HTTP_401_UNAUTHORIZED,
                )

            user_id = old_token.get('user_id')
            user = User.objects.select_related('organization').get(id=user_id, is_active=True)
            if effective_scope and user.role not in ALLOWED_ROLES_BY_APP.get(effective_scope, set()):
                return Response(
                    {'success': False, 'detail': 'User role is not permitted for this application.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

            tokens = issue_scoped_tokens(user, effective_scope or APP_FIELD)
            try:
                old_token.blacklist()
            except Exception:
                pass

            response = Response(
                {
                    'access': tokens['access'],
                    'refresh': tokens['refresh'],
                },
                status=status.HTTP_200_OK,
            )
            if effective_scope in (APP_ADMIN, APP_FIELD):
                set_auth_cookies(response, effective_scope, tokens)
            return response
        except (TokenError, User.DoesNotExist, KeyError, ValueError):
            return Response(
                {'success': False, 'detail': 'Token is invalid or expired.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )


class AdminTokenRefreshView(ScopedTokenRefreshView):
    app_scope = APP_ADMIN


class FieldTokenRefreshView(ScopedTokenRefreshView):
    app_scope = APP_FIELD


class ScopedLogoutView(APIView):
    permission_classes = (IsAuthenticated,)
    app_scope = None

    def post(self, request, *args, **kwargs):
        scope = self.app_scope
        if not scope:
            header_scope = (request.headers.get('X-RepairRadar-App') or '').strip().lower()
            scope = header_scope if header_scope in (APP_ADMIN, APP_FIELD) else None

        refresh_token = request.data.get('refresh')
        if not refresh_token and scope:
            refresh_token = request.COOKIES.get(APP_COOKIES[scope]['refresh'])

        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass

        response = Response(
            {'success': True, 'message': 'Successfully logged out.'},
            status=status.HTTP_200_OK,
        )
        if scope in (APP_ADMIN, APP_FIELD):
            clear_auth_cookies(response, scope)
        return response


class AdminLogoutView(ScopedLogoutView):
    app_scope = APP_ADMIN


class FieldLogoutView(ScopedLogoutView):
    app_scope = APP_FIELD


class LogoutView(ScopedLogoutView):
    app_scope = None


class UserProfileView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(
        summary="Get Current User Profile",
        responses={200: UserProfileSerializer},
    )
    def get(self, request, *args, **kwargs):
        serializer = UserProfileSerializer(request.user)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)

    @extend_schema(
        summary="Update Current User Profile",
        request=UserProfileUpdateSerializer,
        responses={200: UserProfileSerializer},
    )
    def patch(self, request, *args, **kwargs):
        serializer = UserProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {
                'success': True,
                'message': 'Profile updated successfully.',
                'data': UserProfileSerializer(request.user).data,
            },
            status=status.HTTP_200_OK,
        )


class ChangePasswordView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(
        summary="Change Password",
        request=ChangePasswordSerializer,
        responses={200: OpenApiResponse(description="Password changed successfully")},
    )
    def post(self, request, *args, **kwargs):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        return Response(
            {'success': True, 'message': 'Password has been updated successfully.'},
            status=status.HTTP_200_OK,
        )


class PasswordResetRequestView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_password_reset'

    @extend_schema(
        summary="Request Password Reset",
        request=PasswordResetRequestSerializer,
        responses={200: OpenApiResponse(description="Reset email sent if email exists")},
    )
    def post(self, request, *args, **kwargs):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        send_password_reset_email(email)
        return Response(
            {
                'success': True,
                'message': 'If an account exists with this email, password reset instructions have been sent.',
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_password_reset'

    @extend_schema(
        summary="Confirm Password Reset",
        request=PasswordResetConfirmSerializer,
        responses={200: OpenApiResponse(description="Password reset successfully")},
    )
    def post(self, request, *args, **kwargs):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        success = reset_password(
            serializer.validated_data['uid'],
            serializer.validated_data['token'],
            serializer.validated_data['new_password'],
        )
        if not success:
            return Response(
                {'success': False, 'message': 'Password reset token is invalid or has expired.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            {
                'success': True,
                'message': 'Password has been reset successfully. You may now log in.',
            },
            status=status.HTTP_200_OK,
        )


class GoogleAuthView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)

    @extend_schema(
        summary="Google OAuth 2.0 Sign In (Optional Extension)",
        request=GoogleAuthSerializer,
        responses={200: OpenApiResponse(description="Google authentication successful")},
    )
    def post(self, request, *args, **kwargs):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(
            {
                'success': False,
                'message': 'Google authentication backend is configured as an extension point. Please use standard email/password authentication.',
            },
            status=status.HTTP_501_NOT_IMPLEMENTED,
        )


class AdminUserManagementView(APIView):
    """
    Company Admin endpoint for listing all staff in their company and provisioning
    Supervisor or Technician accounts scoped strictly to the Admin's company.
    """
    permission_classes = (IsAuthenticated,)

    def get_permissions(self):
        from apps.common.permissions import IsAdmin
        return [IsAdmin()]

    def get(self, request, *args, **kwargs):
        role_filter = request.query_params.get('role')
        search = (request.query_params.get('search') or '').strip()
        queryset = (
            User.objects.filter(organization=request.user.organization)
            .exclude(role=UserRole.ADMIN)
            .select_related('organization', 'technician_profile')
            .order_by('-date_joined')
        )
        if role_filter and role_filter != 'all':
            queryset = queryset.filter(role=role_filter)
        if search:
            queryset = queryset.filter(Q(full_name__icontains=search) | Q(email__icontains=search))
        serializer = UserProfileSerializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)

    def post(self, request, *args, **kwargs):
        serializer = AdminCreateUserSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        try:
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=user.organization,
                actor=request.user,
                action='user_provisioned',
                description=f"Admin {request.user.email} provisioned new {user.role} user: {user.email} ({user.full_name}).",
                target_type='user',
                target_id=str(user.id),
                metadata={'role': user.role, 'email': user.email},
            )
        except Exception:
            pass

        return Response(
            {
                'success': True,
                'message': f'{user.role.capitalize()} account created successfully.',
                'data': UserProfileSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminUserDetailView(APIView):
    """Company Admin endpoint to update or activate/deactivate staff within their company."""
    permission_classes = (IsAuthenticated,)

    def get_permissions(self):
        from apps.common.permissions import IsAdmin
        return [IsAdmin()]

    def patch(self, request, user_id, *args, **kwargs):
        try:
            target = User.objects.get(id=user_id, organization=request.user.organization)
        except User.DoesNotExist:
            return Response(
                {'success': False, 'message': 'Staff member not found in your company.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if target.id == request.user.id and request.data.get('is_active') is False:
            return Response(
                {'success': False, 'message': 'You cannot deactivate your own Admin account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AdminUpdateUserSerializer(target, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {
                'success': True,
                'message': 'Staff member updated.',
                'data': UserProfileSerializer(target).data,
            },
            status=status.HTTP_200_OK,
        )
