import multiprocessing
import os

bind = f"0.0.0.0:{os.environ.get('PORT', '8000')}"
_default_workers = 1 if os.environ.get('RENDER') else min(2, multiprocessing.cpu_count() * 2 + 1)
workers = int(os.environ.get('WEB_CONCURRENCY', _default_workers))
threads = int(os.environ.get('PYTHON_MAX_THREADS', '4'))
worker_class = 'gthread'
worker_tmp_dir = '/dev/shm'
timeout = 120
keepalive = 5
max_requests = 1000
max_requests_jitter = 50
accesslog = '-'
errorlog = '-'
loglevel = os.environ.get('GUNICORN_LOG_LEVEL', 'info')
