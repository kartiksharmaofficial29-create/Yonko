"""
Celery configuration placeholder.
RepairRadar MVP executes NLP analysis and matching synchronously.
Celery is prepared here as an architectural extension point for background tasks.
"""
import os

# Set default Django settings module for 'celery' program.
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.development')

# Celery app placeholder - not instantiated in MVP to avoid external broker dependencies
# from celery import Celery
# app = Celery('repairradar')
# app.config_from_object('django.conf:settings', namespace='CELERY')
# app.autodiscover_tasks()
