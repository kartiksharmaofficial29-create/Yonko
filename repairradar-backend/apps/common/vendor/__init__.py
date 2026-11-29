"""
Vendor packages loader for environments where external dependencies are not pre-installed.
"""
import sys
from pathlib import Path

VENDOR_DIR = Path(__file__).resolve().parent

if str(VENDOR_DIR) not in sys.path:
    sys.path.insert(0, str(VENDOR_DIR))
