import logging
import secrets
from urllib.parse import urlparse
import requests as http_requests
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import IntegrityError
from django.db.models import Q
from google.auth.transport import requests as google_auth_requests
from google.oauth2 import id_token as google_id_token
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from drf_spectacular.utils import extend_schema, OpenApiResponse

from apps.common.exceptions import build_error_response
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
    GoogleCompleteProfileSerializer,
    GOOGLE_SIGNUP_SIGNER_SALT,
    LoginSerializer,
    ONBOARDING_SIGNER_SALT,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    UserProfileSerializer,
    UserProfileUpdateSerializer,
)
from apps.organizations.models import Organization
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
            token_org_id = old_token.get('organization_id')
            if token_org_id is not None and token_org_id != user.organization_id:
                return Response(
                    {'success': False, 'detail': 'Refresh token organization scope mismatch.'},
                    status=status.HTTP_401_UNAUTHORIZED,
                )
            if effective_scope and user.role not in ALLOWED_ROLES_BY_APP.get(effective_scope, set()):
                return Response(
                    {'success': False, 'detail': 'User role is not permitted for this application.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

            tokens = issue_scoped_tokens(user, effective_scope or APP_FIELD)
            old_token.blacklist()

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
    permission_classes = (AllowAny,)
    app_scope = None

    def post(self, request, *args, **kwargs):
        scope = self.app_scope
        if not scope:
            header_scope = (request.headers.get('X-RepairRadar-App') or '').strip().lower()
            scope = header_scope if header_scope in (APP_ADMIN, APP_FIELD) else None

        refresh_token = request.data.get('refresh')
        cookie_refresh = scope and request.COOKIES.get(APP_COOKIES[scope]['refresh'])
        cookie_access = scope and request.COOKIES.get(APP_COOKIES[scope]['access'])
        if cookie_refresh or cookie_access:
            enforce_cookie_csrf(request)
        if not refresh_token and cookie_refresh:
            refresh_token = cookie_refresh

        if not refresh_token and not (request.user and request.user.is_authenticated) and not (cookie_refresh or cookie_access):
            return Response(
                {'success': False, 'detail': 'Authentication credentials were not provided.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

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


def _reject_field_app_scope(request):
    header_scope = (request.headers.get('X-RepairRadar-App') or '').strip().lower()
    if header_scope == APP_FIELD:
        return Response(
            {
                'success': False,
                'message': 'Google OAuth is available exclusively on the Admin Console.',
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    return None


def _is_trusted_oauth_redirect_uri(redirect_uri: str, request) -> bool:
    try:
        parsed = urlparse(redirect_uri)
    except Exception:
        return False
    if parsed.scheme not in ('http', 'https') or not parsed.netloc:
        return False
    if parsed.path.rstrip('/') != '/auth/google/callback' or parsed.query or parsed.fragment:
        return False
    allowed_origins = set(getattr(settings, 'CORS_ALLOWED_ORIGINS', []) or [])
    normalized_origins = {str(o).lower().rstrip('/') for o in allowed_origins}
    origin = f"{parsed.scheme}://{parsed.netloc}".lower()
    hostname = (parsed.hostname or '').lower()
    is_local = hostname in ('localhost', '127.0.0.1') or hostname.endswith('.localhost')
    if is_local:
        return bool(getattr(settings, 'DEBUG', False)) or origin in normalized_origins
    if parsed.scheme != 'https':
        return False
    if origin in normalized_origins:
        return True
    frontend_url = (getattr(settings, 'FRONTEND_URL', '') or '').strip().lower().rstrip('/')
    if frontend_url and origin == frontend_url:
        return True
    return False


logger = logging.getLogger(__name__)


class GoogleOAuthError(Exception):
    def __init__(self, code: str, message: str, *, hint: str | None = None, http_status: int = status.HTTP_400_BAD_REQUEST):
        super().__init__(message)
        self.code = code
        self.message = message
        self.hint = hint
        self.http_status = http_status


def _verify_google_oauth_identity(*, id_token_str: str = '', code: str = '', redirect_uri: str = '', request=None) -> dict:
    client_id = (getattr(settings, 'GOOGLE_OAUTH_CLIENT_ID', '') or '').strip()
    client_secret = (getattr(settings, 'GOOGLE_OAUTH_CLIENT_SECRET', '') or '').strip()
    if not client_id or 'your-google' in client_id:
        logger.warning("Google OAuth attempted without server GOOGLE_OAUTH_CLIENT_ID configured.")
        raise GoogleOAuthError(
            'google_config_unavailable',
            'Google Sign-In is currently unavailable for this workspace.',
            hint='Sign in with your work email and password or contact your workspace administrator.',
            http_status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    raw_id_token = (id_token_str or '').strip()
    if not raw_id_token and code:
        if not client_secret or 'your-google' in client_secret:
            logger.warning("Google OAuth code exchange attempted without server GOOGLE_OAUTH_CLIENT_SECRET configured.")
            raise GoogleOAuthError(
                'google_config_unavailable',
                'Google Sign-In is currently unavailable for this workspace.',
                hint='Sign in with your work email and password or contact your workspace administrator.',
                http_status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if not _is_trusted_oauth_redirect_uri(redirect_uri, request):
            logger.warning("Rejected untrusted Google OAuth redirect URI: %s", redirect_uri)
            raise GoogleOAuthError(
                'google_verification_failed',
                'Your Google sign-in attempt could not be verified.',
                hint='Return to the sign-in or onboarding page and select Continue with Google again.',
            )
        try:
            token_resp = http_requests.post(
                'https://oauth2.googleapis.com/token',
                data={
                    'code': code,
                    'client_id': client_id,
                    'client_secret': client_secret,
                    'redirect_uri': redirect_uri,
                    'grant_type': 'authorization_code',
                },
                timeout=15,
            )
        except http_requests.RequestException as exc:
            logger.warning("Google token endpoint request failed: %s", exc)
            raise GoogleOAuthError(
                'google_service_unreachable',
                'Unable to reach Google sign-in services right now.',
                hint='Check your internet connection and try signing in with Google again.',
                http_status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if token_resp.status_code != 200:
            google_err = ''
            try:
                google_err = str(token_resp.json().get('error') or '')
            except Exception:
                google_err = f'status_{token_resp.status_code}'
            logger.warning("Google OAuth token exchange rejected (%s).", google_err)
            raise GoogleOAuthError(
                'google_verification_failed',
                'Your Google sign-in attempt expired or could not be verified.',
                hint='Return and select Continue with Google again to start a fresh session.',
            )
        token_json = token_resp.json()
        raw_id_token = (token_json.get('id_token') or '').strip()
        if not raw_id_token:
            logger.warning("Google OAuth token response omitted id_token.")
            raise GoogleOAuthError(
                'google_verification_failed',
                'Google did not complete account verification.',
                hint='Return and try signing in with Google again.',
            )

    try:
        idinfo = google_id_token.verify_oauth2_token(
            raw_id_token,
            google_auth_requests.Request(),
            client_id,
            clock_skew_in_seconds=120,
        )
    except ValueError as exc:
        err_text = str(exc).lower()
        logger.warning("Google ID token validation failed: %s", exc)
        if 'too early' in err_text or 'expired' in err_text or 'clock' in err_text:
            raise GoogleOAuthError(
                'google_clock_skew',
                'Google sign-in could not be verified due to a device clock mismatch.',
                hint='Check that your device date & time are set automatically, then try signing in with Google again.',
            )
        raise GoogleOAuthError(
            'google_verification_failed',
            'Your Google credentials expired or could not be verified.',
            hint='Return and click Continue with Google to restart verification.',
            http_status=status.HTTP_401_UNAUTHORIZED,
        )

    if idinfo.get('iss') not in ('accounts.google.com', 'https://accounts.google.com'):
        logger.warning("Google ID token had invalid issuer: %s", idinfo.get('iss'))
        raise GoogleOAuthError(
            'google_verification_failed',
            'Your Google account verification could not be confirmed.',
            hint='Return and try signing in with Google again.',
            http_status=status.HTTP_401_UNAUTHORIZED,
        )
    if not idinfo.get('email_verified'):
        raise GoogleOAuthError(
            'google_email_unverified',
            'Your Google account email address is not verified.',
            hint='Verify your email address in your Google Account settings, then try again.',
        )

    email = (idinfo.get('email') or '').lower().strip()
    if not email:
        raise GoogleOAuthError(
            'google_verification_failed',
            'Google did not share a verified email address for this account.',
            hint='Choose a Google account with an email address or sign in with your work email.',
        )
    return {
        'email': email,
        'sub': str(idinfo.get('sub') or ''),
    }


def _needs_profile_name_completion(user) -> bool:
    name = (getattr(user, 'full_name', '') or '').strip()
    email = (getattr(user, 'email', '') or '').strip().lower()
    return len(name) < 2 or name.lower() == email or '@' in name


class GoogleAuthView(APIView):
    """
    Google OAuth 2.0 endpoint strictly scoped to the Admin Portal:
    - mode='login': Validates existing Admin accounts linked to a registered company.
    - mode='signup': Validates Step 1 company onboarding token and issues a short-lived
      profile-completion token so the Admin explicitly enters their display name next.
    """
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_login'

    @extend_schema(
        summary="Google OAuth 2.0 Sign In / Admin Onboarding",
        request=GoogleAuthSerializer,
        responses={200: OpenApiResponse(description="Google authentication processed")},
    )
    def post(self, request, *args, **kwargs):
        denied = _reject_field_app_scope(request)
        if denied is not None:
            return denied

        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            identity = _verify_google_oauth_identity(
                id_token_str=data['id_token'],
                code=data['code'],
                redirect_uri=data['redirect_uri'],
                request=request,
            )
        except GoogleOAuthError as exc:
            return build_error_response(
                exc.message,
                code=exc.code,
                status_code=exc.http_status,
                hint=exc.hint,
            )
        except Exception as exc:
            logger.exception("Unexpected error during Google OAuth verification: %s", exc)
            return build_error_response(
                'Your Google credentials could not be verified right now.',
                code='google_verification_failed',
                status_code=status.HTTP_401_UNAUTHORIZED,
                hint='Return and try signing in with Google again.',
            )

        email = identity['email']
        mode = data['mode']

        if mode == 'signup':
            signer = TimestampSigner(salt=ONBOARDING_SIGNER_SALT)
            try:
                org_id = int(signer.unsign(data['onboarding_token'], max_age=3600))
            except SignatureExpired:
                return build_error_response(
                    'Company registration session expired.',
                    code='google_onboarding_expired',
                    status_code=status.HTTP_400_BAD_REQUEST,
                    hint='Please register your company again or resume setup with your Company ID.',
                )
            except (BadSignature, ValueError):
                return build_error_response(
                    'Invalid company onboarding session.',
                    code='google_onboarding_invalid',
                    status_code=status.HTTP_400_BAD_REQUEST,
                    hint='Complete company registration before signing up with Google.',
                )

            org = Organization.objects.filter(id=org_id).first()
            if not org:
                return build_error_response(
                    'Registered company workspace was not found.',
                    code='workspace_not_found',
                    status_code=status.HTTP_404_NOT_FOUND,
                    hint='Register your company workspace before creating an Admin account.',
                )
            if User.objects.filter(organization=org, role=UserRole.ADMIN).exists():
                return build_error_response(
                    'This company already has a registered Admin account.',
                    code='google_company_claimed',
                    status_code=status.HTTP_400_BAD_REQUEST,
                    hint='Return to Admin Sign In to access your existing company workspace.',
                )
            if User.objects.filter(email__iexact=email).exists():
                return build_error_response(
                    'An account with this Google email already exists.',
                    code='google_email_exists',
                    status_code=status.HTTP_400_BAD_REQUEST,
                    hint='Use Admin Sign In instead of registering a new company.',
                )

            signup_token = signing.dumps(
                {
                    'mode': 'signup',
                    'org_id': org.id,
                    'email': email,
                    'sub': identity['sub'],
                    'jti': secrets.token_urlsafe(16),
                },
                salt=GOOGLE_SIGNUP_SIGNER_SALT,
            )
            return Response(
                {
                    'success': True,
                    'requires_name_completion': True,
                    'google_signup_token': signup_token,
                    'email': email,
                    'organization': OrganizationSerializer(org).data,
                },
                status=status.HTTP_200_OK,
            )

        # mode == 'login': ONLY allow if account is already created with a company and is Admin
        user = User.objects.select_related('organization').filter(email__iexact=email).first()
        if not user:
            return build_error_response(
                'No Admin account is linked to this Google email.',
                code='google_account_not_found',
                status_code=status.HTTP_403_FORBIDDEN,
                hint='Register your company first or sign in with your company Admin Google account.',
            )
        if not user.is_active:
            return build_error_response(
                'This user account has been deactivated.',
                code='google_account_inactive',
                status_code=status.HTTP_400_BAD_REQUEST,
                hint='Contact your company administrator to reactivate access.',
            )
        if not user.organization_id:
            return build_error_response(
                'This account is not linked to a company workspace.',
                code='workspace_not_found',
                status_code=status.HTTP_403_FORBIDDEN,
                hint='Complete company registration before signing in.',
            )
        if user.role != UserRole.ADMIN:
            return build_error_response(
                'Google Sign-In is restricted to Company Admin accounts.',
                code='google_role_restricted',
                status_code=status.HTTP_403_FORBIDDEN,
                hint='Supervisors and Technicians must sign in on the Field App using email and password.',
            )

        if _needs_profile_name_completion(user):
            complete_token = signing.dumps(
                {
                    'mode': 'complete_existing',
                    'user_id': user.id,
                    'org_id': user.organization_id,
                    'email': user.email,
                    'sub': identity['sub'],
                    'jti': secrets.token_urlsafe(16),
                },
                salt=GOOGLE_SIGNUP_SIGNER_SALT,
            )
            return Response(
                {
                    'success': True,
                    'requires_name_completion': True,
                    'google_signup_token': complete_token,
                    'email': user.email,
                    'organization': OrganizationSerializer(user.organization).data,
                },
                status=status.HTTP_200_OK,
            )

        tokens = issue_scoped_tokens(user, APP_ADMIN)
        response = Response(
            {
                'success': True,
                'requires_name_completion': False,
                'message': 'Authentication successful.',
                'app_scope': APP_ADMIN,
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            },
            status=status.HTTP_200_OK,
        )
        set_auth_cookies(response, APP_ADMIN, tokens)
        return response


class GoogleCompleteProfileView(APIView):
    """
    Completes Google OAuth Admin onboarding (or missing display name) once the Admin enters their name.
    Guarantees the profile button and headers show a real name rather than an email address.
    """
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_scope = 'auth_onboarding'

    @extend_schema(
        summary="Complete Google OAuth Admin Profile Name",
        request=GoogleCompleteProfileSerializer,
        responses={200: OpenApiResponse(description="Admin profile completed and authenticated")},
    )
    def post(self, request, *args, **kwargs):
        denied = _reject_field_app_scope(request)
        if denied is not None:
            return denied

        serializer = GoogleCompleteProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user, created = serializer.save()
        except IntegrityError:
            return Response(
                {'success': False, 'message': 'An account for this company or email already exists. Please sign in.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=user.organization,
                actor=user,
                action='admin_registered' if created else 'profile_updated',
                description=f"Admin {user.full_name} ({user.email}) completed Google OAuth setup.",
                target_type='user',
                target_id=str(user.id),
                metadata={'oauth_provider': 'google'},
            )
        except Exception:
            pass

        tokens = issue_scoped_tokens(user, APP_ADMIN)
        response = Response(
            {
                'success': True,
                'message': f'Welcome, {user.full_name}.',
                'app_scope': APP_ADMIN,
                'user': UserProfileSerializer(user).data,
                'organization': OrganizationSerializer(user.organization).data,
                'tokens': tokens,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )
        set_auth_cookies(response, APP_ADMIN, tokens)
        return response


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
