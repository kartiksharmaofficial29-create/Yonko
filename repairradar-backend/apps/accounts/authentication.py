"""
App-scoped JWT authentication and cookie helpers for RepairRadar's two-app split:
- Admin App (`admin`): company owners (`role='admin'`)
- Field App (`field`): operational staff (`role in {'supervisor', 'technician'}`)
"""
from django.conf import settings
from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.tokens import RefreshToken
from apps.common.rls import set_postgres_tenant_context

APP_ADMIN = 'admin'
APP_FIELD = 'field'
VALID_APPS = (APP_ADMIN, APP_FIELD)

ALLOWED_ROLES_BY_APP = {
    APP_ADMIN: {'admin'},
    APP_FIELD: {'supervisor', 'technician'},
}

APP_AUDIENCE = {
    APP_ADMIN: 'repairradar-admin',
    APP_FIELD: 'repairradar-field',
}

APP_COOKIES = {
    APP_ADMIN: {
        'access': 'rr_admin_access',
        'refresh': 'rr_admin_refresh',
    },
    APP_FIELD: {
        'access': 'rr_field_access',
        'refresh': 'rr_field_refresh',
    },
}


def resolve_app_scope_for_role(role: str) -> str:
    if role == 'admin':
        return APP_ADMIN
    if role in ('supervisor', 'technician'):
        return APP_FIELD
    raise ValueError(f"Unsupported role '{role}' for app scoping.")


def issue_scoped_tokens(user, app_scope: str) -> dict:
    """Issues JWT access and refresh tokens stamped with role, tenant, and app audience claims."""
    if app_scope not in VALID_APPS:
        raise ValueError(f"Invalid app_scope: {app_scope}")
    if user.role not in ALLOWED_ROLES_BY_APP[app_scope]:
        raise PermissionError("User role is not permitted for this application.")

    refresh = RefreshToken.for_user(user)
    claims = {
        'role': user.role,
        'organization_id': user.organization_id,
        'organization_name': user.organization.name if user.organization else '',
        'app_scope': app_scope,
        'aud': APP_AUDIENCE[app_scope],
    }
    for key, val in claims.items():
        refresh[key] = val

    access = refresh.access_token
    for key, val in claims.items():
        access[key] = val

    return {
        'refresh': str(refresh),
        'access': str(access),
    }


def set_auth_cookies(response, app_scope: str, tokens: dict) -> None:
    cookies = APP_COOKIES[app_scope]
    secure = not getattr(settings, 'DEBUG', True)
    access_max_age = int(settings.SIMPLE_JWT['ACCESS_TOKEN_LIFETIME'].total_seconds())
    refresh_max_age = int(settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'].total_seconds())

    response.set_cookie(
        cookies['access'],
        tokens['access'],
        max_age=access_max_age,
        httponly=True,
        secure=secure,
        samesite='Lax',
        path='/api/',
    )
    if tokens.get('refresh'):
        response.set_cookie(
            cookies['refresh'],
            tokens['refresh'],
            max_age=refresh_max_age,
            httponly=True,
            secure=secure,
            samesite='Lax',
            path='/api/',
        )


def clear_auth_cookies(response, app_scope: str) -> None:
    cookies = APP_COOKIES[app_scope]
    response.delete_cookie(cookies['access'], path='/api/')
    response.delete_cookie(cookies['refresh'], path='/api/')


def enforce_cookie_csrf(request) -> None:
    """Enforces Django CSRF validation when credentials are read from HTTP cookies on unsafe methods."""
    if request.method in ('GET', 'HEAD', 'OPTIONS', 'TRACE'):
        return
    check = CSRFCheck(lambda req: None)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise PermissionDenied(f'CSRF Failed: {reason}')


class AppScopedJWTAuthentication(JWTAuthentication):
    """
    Validates Bearer JWT tokens or app-specific HTTP-only cookies while enforcing:
    1. Strict isolation between Admin App (`admin`) and Field App (`field`) sessions.
    2. Matching user role & company tenant membership.
    """

    def authenticate(self, request):
        app_header = (request.headers.get('X-RepairRadar-App') or '').strip().lower()
        if app_header and app_header not in VALID_APPS:
            raise AuthenticationFailed('Invalid RepairRadar application scope header.')

        header = self.get_header(request)
        raw_token = self.get_raw_token(header) if header is not None else None
        if raw_token in (b'', b'null', b'undefined', b'None'):
            raw_token = None

        used_cookie_auth = False
        if raw_token is None and app_header in VALID_APPS:
            cookie_name = APP_COOKIES[app_header]['access']
            cookie_val = (request.COOKIES.get(cookie_name) or '').strip()
            if cookie_val and cookie_val not in ('null', 'undefined', 'None'):
                raw_token = cookie_val.encode('utf-8')
                used_cookie_auth = True

        if raw_token is None:
            return None

        if used_cookie_auth:
            enforce_cookie_csrf(request)

        try:
            validated_token = self.get_validated_token(raw_token)
        except Exception as exc:
            raise AuthenticationFailed('Your session token is invalid or expired. Please sign in again.') from exc

        user = self.get_user(validated_token)

        if not getattr(user, 'organization_id', None):
            raise AuthenticationFailed('User is not associated with an active company workspace.')

        token_scope = validated_token.get('app_scope')
        token_aud = validated_token.get('aud')
        token_org_id = validated_token.get('organization_id')

        if app_header:
            if token_scope != app_header or token_aud != APP_AUDIENCE[app_header]:
                raise AuthenticationFailed(
                    f'Session is not valid for the {app_header} application.'
                )
            if user.role not in ALLOWED_ROLES_BY_APP[app_header]:
                raise AuthenticationFailed(
                    f'Role "{user.role}" is not permitted on the {app_header} application.'
                )
        elif token_scope in VALID_APPS:
            if user.role not in ALLOWED_ROLES_BY_APP[token_scope]:
                raise AuthenticationFailed('Token application scope does not match user role.')

        if token_org_id is not None and token_org_id != user.organization_id:
            raise AuthenticationFailed('Token company tenant does not match active user company.')

        set_postgres_tenant_context(user.organization_id)
        return (user, validated_token)
