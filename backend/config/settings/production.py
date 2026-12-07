from .base import *

DEBUG = False

# Fail fast if production runs with a weak or default secret key
if not SECRET_KEY or SECRET_KEY.startswith('django-insecure') or len(SECRET_KEY) < 32:
    raise ValueError("Production requires a strong SECRET_KEY environment variable (at least 32 characters).")

ALLOWED_HOSTS = [h.strip() for h in env.list('ALLOWED_HOSTS', default=[]) if h.strip()]
_render_external_hostname = env('RENDER_EXTERNAL_HOSTNAME', default='').strip()
if _render_external_hostname and _render_external_hostname not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_render_external_hostname)
CORS_ALLOW_ALL_ORIGINS = False
ENABLE_API_DOCS = env.bool('ENABLE_API_DOCS', default=False)

# Strict PostgreSQL enforcement
if not DATABASES['default']['ENGINE'].endswith('postgresql'):
    raise ValueError("Production requires PostgreSQL database engine.")

# Email configuration in production (use SMTP rather than console log leakage)
EMAIL_BACKEND = env('EMAIL_BACKEND', default='django.core.mail.backends.smtp.EmailBackend')
EMAIL_HOST = env('EMAIL_HOST', default='localhost')
EMAIL_PORT = env.int('EMAIL_PORT', default=587)
EMAIL_USE_TLS = env.bool('EMAIL_USE_TLS', default=True)
EMAIL_HOST_USER = env('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = env('EMAIL_HOST_PASSWORD', default='')

# Object Storage (S3 / Cloudflare R2) for media files instead of app-server disk
USE_S3_MEDIA = env.bool('USE_S3_MEDIA', default=False)
if USE_S3_MEDIA:
    STORAGES = {
        'default': {
            'BACKEND': 'storages.backends.s3.S3Storage',
            'OPTIONS': {
                'access_key': env('AWS_ACCESS_KEY_ID'),
                'secret_key': env('AWS_SECRET_ACCESS_KEY'),
                'bucket_name': env('AWS_STORAGE_BUCKET_NAME'),
                'endpoint_url': env('AWS_S3_ENDPOINT_URL', default=None),
                'region_name': env('AWS_S3_REGION_NAME', default='auto'),
                'default_acl': None,
                'querystring_auth': True,
                'object_parameters': {
                    'ContentDisposition': 'attachment',
                    'CacheControl': 'private, max-age=86400',
                },
            },
        },
        'staticfiles': {
            'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage',
        },
    }

# Security Headers & Cookies
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = env.bool('SECURE_SSL_REDIRECT', default=True)
SESSION_COOKIE_SECURE = env.bool('SESSION_COOKIE_SECURE', default=True)
CSRF_COOKIE_SECURE = env.bool('CSRF_COOKIE_SECURE', default=True)
SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True

# Production Logging
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '[{asctime}] {levelname} {name} {process:d} {thread:d} {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'verbose',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': 'INFO',
    },
    'loggers': {
        'django.request': {
            'handlers': ['console'],
            'level': 'ERROR',
            'propagate': False,
        },
        'apps': {
            'handlers': ['console'],
            'level': 'INFO',
            'propagate': False,
        },
    },
}
