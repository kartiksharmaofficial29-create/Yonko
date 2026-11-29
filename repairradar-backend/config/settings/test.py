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
