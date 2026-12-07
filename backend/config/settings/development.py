from .base import *

DEBUG = True

# Email backend in development: console
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'

# Allow all origins in local dev if needed
CORS_ALLOW_ALL_ORIGINS = env.bool('CORS_ALLOW_ALL_ORIGINS', default=False)

# Optional local SQLite override only if explicitly requested AND no remote PostgreSQL URL is active
if env.bool('USE_SQLITE_DEV', default=False) and 'neon.tech' not in env('DATABASE_URL', default=''):
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'dev.sqlite3',
        }
    }
