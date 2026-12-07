"""
Lightweight, zero-external-dependency spell-correction tailored for industrial
maintenance fault reports and general English descriptions.
"""
import difflib
import json
import re
from typing import Dict, List, Set, Tuple
from .constants import CATEGORIES, DATA_DIR, IMPACT_LEVELS, NEGATION_TERMS, PRIORITIES

# High-frequency maintenance & general English words given priority over rare dictionary entries
_CORE_PRIORITY_WORDS: Set[str] = {
    # Common function / reporting words
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'there', 'their', 'these', 'those',
    'when', 'where', 'which', 'while', 'during', 'after', 'before', 'since', 'until', 'under',
    'above', 'around', 'through', 'within', 'without', 'because', 'about', 'into', 'near',
    'was', 'were', 'are', 'been', 'being', 'have', 'has', 'had', 'does', 'did', 'will', 'would',
    'could', 'should', 'can', 'may', 'might', 'must', 'not', 'only', 'also', 'very', 'more',
    'most', 'some', 'many', 'much', 'any', 'all', 'both', 'each', 'every', 'still', 'just',
    'then', 'than', 'now', 'suddenly', 'frequently', 'constantly', 'repeatedly', 'intermittently',
    # Maintenance / inspection verbs & participles
    'making', 'causing', 'creating', 'generating', 'writing', 'showing', 'displaying', 'running',
    'working', 'operating', 'stopping', 'stopped', 'starting', 'started', 'failing', 'failed',
    'breaking', 'broken', 'leaking', 'dripping', 'spraying', 'smoking', 'sparking', 'arcing',
    'burning', 'burnt', 'overheating', 'overheated', 'heating', 'vibrating', 'shaking', 'jittering',
    'grinding', 'screeching', 'rattling', 'clicking', 'humming', 'tripping', 'tripped', 'slipping',
    'binding', 'jammed', 'stuck', 'damaged', 'cracked', 'worn', 'loose', 'disconnected', 'missing',
    'blocked', 'clogged', 'contaminated', 'corroded', 'misaligned', 'dropped', 'dropping', 'rising',
    'fluctuating', 'freezing', 'froze', 'stalling', 'stalled', 'slowing', 'slowed', 'losing', 'lost',
    'detected', 'noticed', 'observed', 'reported', 'checked', 'inspected', 'replaced', 'needed',
    'requires', 'required', 'affecting', 'impacting', 'halted', 'paused', 'shut', 'shutdown',
    # Industrial / fault nouns & adjectives
    'machine', 'machines', 'equipment', 'system', 'unit', 'line', 'station', 'assembly', 'station',
    'fault', 'faults', 'issue', 'issues', 'problem', 'problems', 'error', 'errors', 'alarm', 'alarms',
    'warning', 'warnings', 'alert', 'alerts', 'failure', 'failures', 'defect', 'defects', 'damage',
    'description', 'summary', 'report', 'reports', 'spelling', 'mistakes', 'mistake', 'details',
    'production', 'throughput', 'output', 'quality', 'safety', 'hazard', 'risk', 'operator',
    'mechanical', 'electrical', 'hydraulic', 'pneumatic', 'thermal', 'structural', 'abnormal',
    'excessive', 'unusual', 'severe', 'heavy', 'loud', 'high', 'low', 'hot', 'cold', 'intermittent',
    'continuous', 'critical', 'urgent', 'medium', 'minor', 'major', 'complete', 'partial',
    'pressure', 'temperature', 'voltage', 'current', 'amperage', 'power', 'speed', 'torque', 'load',
    'flow', 'level', 'coolant', 'lubricant', 'grease', 'oil', 'fluid', 'water', 'air', 'steam',
    'noise', 'sound', 'vibration', 'vibrations', 'smoke', 'sparks', 'smell', 'odor', 'fumes',
    'leak', 'leaks', 'leakage', 'puddle', 'drip', 'drips', 'heat', 'overheat', 'code', 'codes',
    'spindle', 'bearing', 'bearings', 'motor', 'motors', 'pump', 'pumps', 'valve', 'valves',
    'sensor', 'sensors', 'switch', 'switches', 'relay', 'relays', 'breaker', 'fuse', 'wiring',
    'cable', 'cables', 'connector', 'connectors', 'hose', 'hoses', 'pipe', 'pipes', 'tube',
    'cylinder', 'cylinders', 'piston', 'seal', 'seals', 'gasket', 'gaskets', 'manifold', 'filter',
    'gear', 'gears', 'gearbox', 'belt', 'belts', 'pulley', 'chain', 'coupling', 'shaft', 'chuck',
    'turret', 'axis', 'rail', 'guide', 'servo', 'drive', 'drives', 'inverter', 'controller',
    'panel', 'cabinet', 'screen', 'touchscreen', 'display', 'button', 'compressor', 'boiler',
    'conveyor', 'lathe', 'mill', 'milling', 'press', 'stamping', 'forging', 'robot', 'robotic',
    'cooling', 'fan', 'blower', 'exhaust', 'intake', 'drain', 'reservoir', 'tank', 'gauge',
    'alignment', 'calibration', 'balance', 'tension', 'clearance', 'RPM', 'PSI',
}

# Explicit high-confidence overrides where raw typo might collide with rare/unrelated words (e.g., leek, baring)
_DIRECT_TYPO_MAP: Dict[str, str] = {
    'teh': 'the',
    'hte': 'the',
    'adn': 'and',
    'nad': 'and',
    'wiht': 'with',
    'wtih': 'with',
    'form': 'from',
    'spindl': 'spindle',
    'spindel': 'spindle',
    'spindlele': 'spindle',
    'baring': 'bearing',
    'bearng': 'bearing',
    'bering': 'bearing',
    'moter': 'motor',
    'motr': 'motor',
    'motoer': 'motor',
    'pum': 'pump',
    'pmup': 'pump',
    'valv': 'valve',
    'vlave': 'valve',
    'sensr': 'sensor',
    'senser': 'sensor',
    'hydralic': 'hydraulic',
    'hydrualic': 'hydraulic',
    'hydarulic': 'hydraulic',
    'hydrauilc': 'hydraulic',
    'hydralics': 'hydraulics',
    'pnumatic': 'pneumatic',
    'numatic': 'pneumatic',
    'pneumtic': 'pneumatic',
    'elctrical': 'electrical',
    'electical': 'electrical',
    'electircal': 'electrical',
    'electrcal': 'electrical',
    'mechincal': 'mechanical',
    'mechnical': 'mechanical',
    'mecanincal': 'mechanical',
    'mechanicl': 'mechanical',
    'machne': 'machine',
    'machin': 'machine',
    'machien': 'machine',
    'machiene': 'machine',
    'viberation': 'vibration',
    'vibraton': 'vibration',
    'vibartion': 'vibration',
    'vibrtion': 'vibration',
    'noice': 'noise',
    'nosie': 'noise',
    'grnding': 'grinding',
    'grindng': 'grinding',
    'leek': 'leak',
    'leeking': 'leaking',
    'leekage': 'leakage',
    'leakng': 'leaking',
    'overheeting': 'overheating',
    'overhiting': 'overheating',
    'overheatng': 'overheating',
    'temprature': 'temperature',
    'temparature': 'temperature',
    'temperautre': 'temperature',
    'presure': 'pressure',
    'pressur': 'pressure',
    'pressre': 'pressure',
    'coolent': 'coolant',
    'colant': 'coolant',
    'smok': 'smoke',
    'smokng': 'smoking',
    'sparkes': 'sparks',
    'spraks': 'sparks',
    'errror': 'error',
    'eror': 'error',
    'alram': 'alarm',
    'warining': 'warning',
    'stoped': 'stopped',
    'stoping': 'stopping',
    'runing': 'running',
    'makng': 'making',
    'cousing': 'causing',
    'casuing': 'causing',
    'writting': 'writing',
    'writng': 'writing',
    'genrating': 'generating',
    'generatng': 'generating',
    'descripton': 'description',
    'discription': 'description',
    'desciption': 'description',
    'speeling': 'spelling',
    'speling': 'spelling',
    'mistaeks': 'mistakes',
    'mistaks': 'mistakes',
    'mistakess': 'mistakes',
    'summery': 'summary',
    'sumary': 'summary',
    'damged': 'damaged',
    'dammaged': 'damaged',
    'brokn': 'broken',
    'borken': 'broken',
    'failur': 'failure',
    'failuer': 'failure',
    'fualt': 'fault',
    'fautl': 'fault',
    'prodution': 'production',
    'producton': 'production',
    'conveyer': 'conveyor',
    'gearbx': 'gearbox',
    'cyilnder': 'cylinder',
    'cilinder': 'cylinder',
    'compressr': 'compressor',
    'unusal': 'unusual',
    'abnorml': 'abnormal',
    'excesive': 'excessive',
    'excessiv': 'excessive',
    'sudnly': 'suddenly',
    'sudenly': 'suddenly',
}

_DIRECT_TYPO_LOWER = {k.lower(): v for k, v in _DIRECT_TYPO_MAP.items()}
_ALPHABET = 'abcdefghijklmnopqrstuvwxyz'
_WORD_RE = re.compile(r"(?<![A-Za-z0-9_#-])([A-Za-z]{3,})(?![A-Za-z0-9_#-])")


def _edits1(word: str) -> Set[str]:
    splits = [(word[:i], word[i:]) for i in range(len(word) + 1)]
    deletes = [L + R[1:] for L, R in splits if R]
    transposes = [L + R[1] + R[0] + R[2:] for L, R in splits if len(R) > 1]
    replaces = [L + c + R[1:] for L, R in splits if R for c in _ALPHABET]
    inserts = [L + c + R for L, R in splits for c in _ALPHABET]
    return set(deletes + transposes + replaces + inserts)


def _preserve_case(original: str, replacement: str) -> str:
    if original.isupper():
        return replacement.upper()
    if original[0].isupper() and original[1:].islower():
        return replacement.capitalize()
    return replacement


class MaintenanceSpellChecker:
    _instance = None

    def __init__(self):
        self.priority_words: Set[str] = set()
        self.known_words: Set[str] = set()
        self._load_domain_words()
        self._load_spacy_words()

    @classmethod
    def get_instance(cls) -> 'MaintenanceSpellChecker':
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _add_phrase_tokens(self, text: str, priority: bool = True) -> None:
        for tok in re.findall(r"[A-Za-z]{2,}", text or ''):
            low = tok.lower()
            self.known_words.add(low)
            if priority:
                self.priority_words.add(low)

    def _load_domain_words(self) -> None:
        for w in _CORE_PRIORITY_WORDS:
            self._add_phrase_tokens(w, priority=True)
        for item in CATEGORIES + PRIORITIES + IMPACT_LEVELS + list(NEGATION_TERMS):
            self._add_phrase_tokens(item, priority=True)

        json_files = [
            'components.json',
            'symptoms.json',
            'machine_types.json',
            'impact_phrases.json',
            'category_descriptions.json',
            'checklist_templates.json',
        ]
        for filename in json_files:
            path = DATA_DIR / filename
            if not path.exists():
                continue
            try:
                data = json.loads(path.read_text(encoding='utf-8'))
            except Exception:
                continue
            self._walk_json_tokens(data)

        # Ensure mapped targets exist cleanly in priority words
        for target in _DIRECT_TYPO_LOWER.values():
            self._add_phrase_tokens(target, priority=True)

    def _walk_json_tokens(self, obj) -> None:
        if isinstance(obj, str):
            self._add_phrase_tokens(obj, priority=True)
        elif isinstance(obj, list):
            for item in obj:
                self._walk_json_tokens(item)
        elif isinstance(obj, dict):
            for v in obj.values():
                self._walk_json_tokens(v)

    def _load_spacy_words(self) -> None:
        try:
            import spacy
            nlp = spacy.load('en_core_web_sm')
            # Snapshot initial vocab strings cleanly without inserting lookups
            for s in list(nlp.vocab.strings):
                if s.isascii() and s.isalpha() and 3 <= len(s) <= 24:
                    # Skip random proper nouns where lowercase exists separately or only lowercase forms
                    if s.islower():
                        self.known_words.add(s)
        except Exception:
            pass

    def _best_candidate(self, word_lower: str) -> str:
        # 1. Explicit maintenance typo override
        if word_lower in _DIRECT_TYPO_LOWER:
            return _DIRECT_TYPO_LOWER[word_lower]

        # 2. Already known valid word
        if word_lower in self.known_words:
            return word_lower

        # 3. Single-edit matches against known vocabulary (prefer domain/priority words)
        candidates1 = _edits1(word_lower) & self.known_words
        if candidates1:
            priority_hits = candidates1 & self.priority_words
            pool = priority_hits if priority_hits else candidates1
            # Prefer matching prefix, similar length, then higher SequenceMatcher ratio
            return max(
                pool,
                key=lambda cand: (
                    1 if cand in self.priority_words else 0,
                    1 if cand[:1] == word_lower[:1] else 0,
                    -abs(len(cand) - len(word_lower)),
                    difflib.SequenceMatcher(None, word_lower, cand).ratio(),
                ),
            )

        # 4. Multi-edit close match strictly against domain & core priority words
        if len(word_lower) >= 5:
            close = difflib.get_close_matches(word_lower, self.priority_words, n=1, cutoff=0.78)
            if close:
                return close[0]

        return word_lower

    def correct_text(self, text: str) -> Tuple[str, List[Dict[str, str]]]:
        if not text or not text.strip():
            return text or '', []

        corrections: List[Dict[str, str]] = []
        seen_pairs: Set[Tuple[str, str]] = set()

        def _replace(match: re.Match) -> str:
            token = match.group(1)
            # Leave all-caps acronyms (CNC, PLC, PSI, HMI, RPM) untouched unless explicit typo
            if token.isupper() and len(token) <= 5 and token.lower() not in _DIRECT_TYPO_LOWER:
                return token
            low = token.lower()
            fixed_low = self._best_candidate(low)
            if fixed_low == low:
                return token
            fixed = _preserve_case(token, fixed_low)
            pair = (token, fixed)
            if pair not in seen_pairs:
                seen_pairs.add(pair)
                corrections.append({'from': token, 'to': fixed})
            return fixed

        corrected = _WORD_RE.sub(_replace, text)
        return corrected, corrections
