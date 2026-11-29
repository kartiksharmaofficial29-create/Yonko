"""
django-environ compatible interface.
"""
import os
import re
from urllib.parse import urlparse, unquote

class Path:
    def __init__(self, *args):
        self._path = os.path.join(*args)

    def __call__(self, *args):
        return os.path.join(self._path, *args)

    def __str__(self):
        return self._path


class Env:
    BOOLEAN_TRUE_STRINGS = ('true', 'on', 'ok', 'y', 'yes', '1')

    def __init__(self, **schema):
        self.schema = schema

    @classmethod
    def read_env(cls, env_file=None, overwrite=False, **kwargs):
        if env_file is None:
            env_file = '.env'
        if not os.path.exists(env_file):
            return
        with open(env_file, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith('#') or '=' not in line:
                    continue
                k, v = line.split('=', 1)
                k = k.strip()
                v = v.strip().strip("'\"")
                if overwrite or k not in os.environ:
                    os.environ[k] = v

    def __call__(self, var, cast=None, default=None):
        val = os.environ.get(var)
        if val is None:
            if default is not None:
                return default
            return None
        if cast is bool:
            return str(val).lower() in self.BOOLEAN_TRUE_STRINGS
        if cast is int:
            return int(val)
        if cast is float:
            return float(val)
        if cast is list:
            return [x.strip() for x in str(val).split(',') if x.strip()]
        if cast:
            return cast(val)
        return val

    def str(self, var, default=None):
        return self.__call__(var, cast=str, default=default)

    def bool(self, var, default=False):
        return self.__call__(var, cast=bool, default=default)

    def int(self, var, default=0):
        return self.__call__(var, cast=int, default=default)

    def float(self, var, default=0.0):
        return self.__call__(var, cast=float, default=default)

    def list(self, var, cast=None, default=None):
        val = self.__call__(var, default=default)
        if isinstance(val, list):
            return val
        if isinstance(val, str):
            res = [x.strip() for x in val.split(',') if x.strip()]
            if cast:
                return [cast(x) for x in res]
            return res
        return default or []

    def db(self, var='DATABASE_URL', default=None, engine=None):
        url = os.environ.get(var, default)
        if not url:
            return {}
        return self.db_url_config(url, engine=engine)

    @classmethod
    def db_url_config(cls, url, engine=None):
        if url.startswith('sqlite:'):
            # sqlite:////path or sqlite:///:memory:
            path = url.replace('sqlite:///', '')
            if not path or path == ':memory:':
                name = ':memory:'
            else:
                name = path
            return {
                'ENGINE': 'django.db.backends.sqlite3',
                'NAME': name,
            }
        
        parsed = urlparse(url)
        scheme = parsed.scheme.split('+')[0]
        
        engine_map = {
            'postgres': 'django.db.backends.postgresql',
            'postgresql': 'django.db.backends.postgresql',
            'psql': 'django.db.backends.postgresql',
            'sqlite': 'django.db.backends.sqlite3',
            'mysql': 'django.db.backends.mysql',
        }
        
        db_engine = engine or engine_map.get(scheme, 'django.db.backends.postgresql')
        db_name = unquote(parsed.path.lstrip('/')) if parsed.path else ''
        
        return {
            'ENGINE': db_engine,
            'NAME': db_name,
            'USER': unquote(parsed.username) if parsed.username else '',
            'PASSWORD': unquote(parsed.password) if parsed.password else '',
            'HOST': parsed.hostname or '',
            'PORT': str(parsed.port) if parsed.port else '',
        }
