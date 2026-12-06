import os
from .base import *

DEBUG = False
SECRET_KEY = 'test-insecure-secret-key-for-repairradar-automated-testing'

# Use fast in-memory SQLite for unit tests unless explicit test postgres url is provided
if os.environ.get('TEST_DATABASE_URL'):
    DATABASES = {'default': env.db('TEST_DATABASE_URL')}
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': ':memory:',
        }
    }

PASSWORD_HASHERS = [
    'django.contrib.auth.hashers.MD5PasswordHasher',
]

EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'

# High limits during general automated test suite; throttle tests override explicitly via @override_settings
REST_FRAMEWORK['DEFAULT_THROTTLE_RATES'] = {
    'anon': '10000/min',
    'user': '10000/min',
    'auth_login': '10000/min',
    'auth_onboarding': '10000/min',
    'auth_password_reset': '10000/min',
    'nlp_analyze': '10000/min',
}
