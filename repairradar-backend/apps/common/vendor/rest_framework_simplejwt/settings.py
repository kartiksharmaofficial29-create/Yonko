from datetime import timedelta
from django.conf import settings

DEFAULTS = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=60),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': False,
    'BLACKLIST_AFTER_ROTATION': False,
    'ALGORITHM': 'HS256',
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
    'AUTH_HEADER_TYPES': ('Bearer',),
    'AUTH_HEADER_NAME': 'HTTP_AUTHORIZATION',
    'TOKEN_TYPE_CLAIM': 'token_type',
}

class APISettings:
    def __getattr__(self, item):
        if item == 'SIGNING_KEY':
            try:
                if settings.configured and hasattr(settings, 'SECRET_KEY'):
                    return settings.SECRET_KEY
            except Exception:
                pass
            return 'default-repairradar-secret-key-12345'
            
        try:
            if settings.configured:
                user_settings = getattr(settings, 'SIMPLE_JWT', {})
                if item in user_settings:
                    return user_settings[item]
        except Exception:
            pass

        if item in DEFAULTS:
            return DEFAULTS[item]
        raise AttributeError(f"Invalid SimpleJWT setting: '{item}'")

api_settings = APISettings()
