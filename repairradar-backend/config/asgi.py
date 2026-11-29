"""
ASGI config for RepairRadar project.
"""
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
VENDOR_DIR = BASE_DIR / 'apps' / 'common' / 'vendor'
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))
if vendor_dir_str := str(VENDOR_DIR):
    if vendor_dir_str not in sys.path and VENDOR_DIR.exists():
        sys.path.insert(0, vendor_dir_str)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')

from django.core.asgi import get_asgi_application

application = get_asgi_application()
