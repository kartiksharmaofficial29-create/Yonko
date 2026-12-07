"""
RepairRadar - Base Django Settings
"""
import os
import sys
from datetime import timedelta
from pathlib import Path

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Include vendor directory in sys.path
VENDOR_DIR = BASE_DIR / 'apps' / 'common' / 'vendor'
if str(VENDOR_DIR) not in sys.path:
    sys.path.append(str(VENDOR_DIR))
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

import environ

env = environ.Env()
# Read .env file if present
environ.Env.read_env(os.path.join(BASE_DIR, '.env'))

SECRET_KEY = env('SECRET_KEY', default='django-insecure-repairradar-secret-key-production-change-me')

DEBUG = env.bool('DEBUG', default=False)

ALLOWED_HOSTS = [
    h.strip() for h in env.list('ALLOWED_HOSTS', default=['localhost', '127.0.0.1']) if h.strip()
]
_render_external_hostname = env('RENDER_EXTERNAL_HOSTNAME', default='').strip()
if _render_external_hostname and _render_external_hostname not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_render_external_hostname)

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# Application definition
DJANGO_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
]

THIRD_PARTY_APPS = [
    'rest_framework',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',
    'drf_spectacular',
]

LOCAL_APPS = [
    'apps.accounts.apps.AccountsConfig',
    'apps.organizations.apps.OrganizationsConfig',
    'apps.machines.apps.MachinesConfig',
    'apps.technicians.apps.TechniciansConfig',
    'apps.reports.apps.ReportsConfig',
    'apps.tickets.apps.TicketsConfig',
    'apps.nlp_engine.apps.NlpEngineConfig',
    'apps.knowledge_base.apps.KnowledgeBaseConfig',
    'apps.analytics.apps.AnalyticsConfig',
    'apps.common.apps.CommonConfig',
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'apps.common.middleware.SecurityHeadersAndTenantRLSMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'

# Database - Neon PostgreSQL / PostgreSQL
# When running migrations or administrative tasks, use DIRECT_DATABASE_URL if specified, otherwise DATABASE_URL (pooled)
is_migration_command = any(arg in sys.argv for arg in ['migrate', 'makemigrations', 'inspectdb', 'dbshell', 'test'])
direct_db_url = env('DIRECT_DATABASE_URL', default=None)
pooled_db_url = env('DATABASE_URL', default=None)

raw_active_url = direct_db_url if (is_migration_command and direct_db_url) else pooled_db_url

if raw_active_url and not any(ph in raw_active_url for ph in ['ep-xxxx', 'user:password', 'replace-with']):
    DATABASES = {
        'default': env.db_url_config(raw_active_url)
    }
    # Require SSL for Neon PostgreSQL and remote connections
    if DATABASES['default']['ENGINE'].endswith('postgresql'):
        db_host = DATABASES['default'].get('HOST', '')
        if 'neon.tech' in db_host or env.bool('DB_REQUIRE_SSL', default=False):
            DATABASES['default'].setdefault('OPTIONS', {})
            DATABASES['default']['OPTIONS']['sslmode'] = 'require'
else:
    # Local fallback for development until Neon credentials are provided
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'dev.sqlite3',
        }
    }

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 8}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

# Media files
MEDIA_URL = env('MEDIA_URL', default='/media/')
MEDIA_ROOT = BASE_DIR / env('MEDIA_ROOT', default='media')
MAX_UPLOAD_SIZE = 5 * 1024 * 1024  # 5 MB

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# REST Framework Configuration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'apps.accounts.authentication.AppScopedJWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_FILTER_BACKENDS': (
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ),
    'DEFAULT_PAGINATION_CLASS': 'apps.common.pagination.StandardResultsSetPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_THROTTLE_CLASSES': (
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
    ),
    'DEFAULT_THROTTLE_RATES': {
        'anon': env('THROTTLE_ANON_RATE', default='60/min'),
        'user': env('THROTTLE_USER_RATE', default='300/min'),
        'auth_login': env('THROTTLE_AUTH_LOGIN_RATE', default='12/min'),
        'auth_onboarding': env('THROTTLE_AUTH_ONBOARDING_RATE', default='10/min'),
        'auth_password_reset': env('THROTTLE_PASSWORD_RESET_RATE', default='5/min'),
        'nlp_analyze': env('THROTTLE_NLP_ANALYZE_RATE', default='30/min'),
    },
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'EXCEPTION_HANDLER': 'apps.common.exceptions.custom_exception_handler',
}

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'

# SimpleJWT Settings
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=int(env('JWT_ACCESS_TOKEN_LIFETIME_MINUTES', default=60))),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=int(env('JWT_REFRESH_TOKEN_LIFETIME_DAYS', default=7))),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'ALGORITHM': 'HS256',
    'SIGNING_KEY': SECRET_KEY,
    'AUDIENCE': None,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'AUTH_HEADER_NAME': 'HTTP_AUTHORIZATION',
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
}

# CORS Settings
from corsheaders.defaults import default_headers

def _clean_origin_list(raw_items):
    cleaned = []
    for item in raw_items:
        val = str(item or '').strip().rstrip('/')
        if val and val not in cleaned:
            cleaned.append(val)
    return cleaned

_frontend_origins = _clean_origin_list(env.list('FRONTEND_URL', default=[]))

CORS_ALLOWED_ORIGINS = _clean_origin_list(env.list('CORS_ALLOWED_ORIGINS', default=[
    'http://localhost:3000',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://app.localhost:5173',
    'http://admin.localhost:5174',
]) + _frontend_origins)
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = list(default_headers) + [
    'x-repairradar-app',
]
CSRF_TRUSTED_ORIGINS = _clean_origin_list(env.list('CSRF_TRUSTED_ORIGINS', default=[
    'http://localhost:3000',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://app.localhost:5173',
    'http://admin.localhost:5174',
]) + _frontend_origins)

# drf-spectacular Documentation Settings
SPECTACULAR_SETTINGS = {
    'TITLE': 'RepairRadar API',
    'DESCRIPTION': 'Single-organization NLP-powered industrial maintenance triage and ticketing platform API.',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
    'COMPONENT_SPLIT_REQUEST': True,
}

# Gemini & NLP Settings
GEMINI_API_KEY = env('GEMINI_API_KEY', default='')
GEMINI_MODEL_NAME = env('GEMINI_MODEL_NAME', default='gemini-1.5-flash')
GEMINI_TIMEOUT_SECONDS = int(env('GEMINI_TIMEOUT_SECONDS', default=10))
GEMINI_MAX_RETRIES = int(env('GEMINI_MAX_RETRIES', default=2))
NLP_CONFIDENCE_THRESHOLD = float(env('NLP_CONFIDENCE_THRESHOLD', default=0.65))

# Single Organization Settings
DEFAULT_ORGANIZATION_NAME = env('DEFAULT_ORGANIZATION_NAME', default='Demo Manufacturing Plant')
DEFAULT_ORGANIZATION_SLUG = env('DEFAULT_ORGANIZATION_SLUG', default='demo-plant')

# Email Settings
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
DEFAULT_FROM_EMAIL = env('DEFAULT_FROM_EMAIL', default='repairradar@example.com')

# Google OAuth 2.0 Settings (Admin Portal Sign-In & Onboarding)
GOOGLE_OAUTH_CLIENT_ID = env('GOOGLE_OAUTH_CLIENT_ID', default='').strip()
GOOGLE_OAUTH_CLIENT_SECRET = env('GOOGLE_OAUTH_CLIENT_SECRET', default='').strip()
