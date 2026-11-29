"""
Standalone runner script for seed_demo_data.
Can be executed directly: python scripts/seed_demo_data.py
"""
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
sys.path.insert(0, str(BASE_DIR / 'apps' / 'common' / 'vendor'))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.development')
import django
django.setup()

from django.core.management import call_command

if __name__ == '__main__':
    call_command('seed_demo_data')
