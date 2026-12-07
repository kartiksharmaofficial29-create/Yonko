"""
Text Preprocessing Stage for NLP Pipeline.
Cleans raw report text while preserving critical negations and technical terminology.
"""
import re
from typing import Dict, Any, List
from .spellcheck import MaintenanceSpellChecker

MAX_PREPROCESS_TEXT_LENGTH = 4000


class TextPreprocessor:
    def __init__(self):
        # Bounded non-overlapping negation patterns prevent ReDoS backtracking on arbitrary text
        self.negation_patterns = [
            re.compile(r'\bno\s+([a-z]+(?:\s+[a-z]+){0,6})', re.IGNORECASE),
            re.compile(r'\bnot\s+([a-z]+(?:\s+[a-z]+){0,6})', re.IGNORECASE),
            re.compile(r'\bwithout\s+([a-z]+(?:\s+[a-z]+){0,6})', re.IGNORECASE),
        ]
        self.spellchecker = MaintenanceSpellChecker.get_instance()

    def preprocess(self, raw_text: str) -> Dict[str, Any]:
        """
        Cleans and normalizes text.
        Returns:
            {
                "raw_text": str,
                "normalized_text": str,
                "detected_language": str,
                "negated_clauses": List[str]
            }
        """
        if not raw_text or not raw_text.strip():
            return {
                "raw_text": "",
                "normalized_text": "",
                "spelling_corrections": [],
                "detected_language": "en",
                "negated_clauses": [],
            }

        raw_text = raw_text[:MAX_PREPROCESS_TEXT_LENGTH]
        # 1. Normalize line breaks and tabs
        text = raw_text.replace('\r\n', '\n').replace('\r', '\n').replace('\t', ' ')

        # 2. Collapse excessive whitespace
        text = re.sub(r'[ ]+', ' ', text)
        text = re.sub(r'\n{3,}', '\n\n', text).strip()

        # 3. Auto-correct spelling mistakes cleanly while preserving technical identifiers
        text, spelling_corrections = self.spellchecker.correct_text(text)

        # 4. Detect approximate language
        detected_language = self._approximate_language(text)

        # 5. Extract explicit negated clauses for downstream safety checks
        negated_clauses = self._extract_negations(text)

        return {
            "raw_text": raw_text.strip(),
            "normalized_text": text,
            "spelling_corrections": spelling_corrections,
            "detected_language": detected_language,
            "negated_clauses": negated_clauses,
        }

    def _approximate_language(self, text: str) -> str:
        ascii_chars = sum(1 for c in text if ord(c) < 128)
        ratio = ascii_chars / max(len(text), 1)
        return "en" if ratio > 0.8 else "non-en"

    def _extract_negations(self, text: str) -> List[str]:
        negations = []
        lower = text.lower()
        for pat in self.negation_patterns:
            matches = pat.findall(lower)
            for m in matches:
                clause = m.split(',')[0].split('.')[0].strip()
                if clause:
                    negations.append(clause[:30])
        return negations
