"""
Constants for NLP Engine domain vocabulary and categories.
"""
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent / 'data'

CATEGORIES = [
    'mechanical',
    'electrical',
    'hydraulic',
    'pneumatic',
    'unknown',
]

PRIORITIES = [
    'low',
    'medium',
    'high',
    'urgent',
]

IMPACT_LEVELS = [
    'none',
    'slowdown',
    'stopped',
    'safety_concern',
]

NEGATION_TERMS = {
    'no', 'not', 'never', 'none', 'without', 'neither', 'nor', "didn't", "wasn't", "isn't", "aren't"
}

NEGATION_PATTERNS = [
    r'\bno\s+smoke\b',
    r'\bno\s+leakage\b',
    r'\bno\s+leak\b',
    r'\bnot\s+overheating\b',
    r'\bno\s+error\s+code\b',
    r'\bno\s+sparks\b',
    r'\bno\s+vibration\b',
    r'\bno\s+unusual\s+noise\b',
]
