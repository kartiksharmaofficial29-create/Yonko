"""
Rule-based entity and phrase extraction using spaCy PhraseMatcher.
Loads domain dictionaries for machine types, components, symptoms, impact phrases.
"""
import json
import logging
import os
import re
from typing import Dict, Any, List, Optional
import spacy
from spacy.matcher import PhraseMatcher
from .constants import DATA_DIR, NEGATION_PATTERNS

logger = logging.getLogger(__name__)

class RuleBasedExtractor:
    _instance = None
    _nlp = None
    _initialized = False

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        if self._initialized:
            return
        if RuleBasedExtractor._nlp is None:
            if os.environ.get('ENABLE_SPACY_MODEL', '0') == '1':
                try:
                    RuleBasedExtractor._nlp = spacy.load('en_core_web_sm')
                except Exception:
                    RuleBasedExtractor._nlp = spacy.blank('en')
            else:
                RuleBasedExtractor._nlp = spacy.blank('en')
        self.nlp = RuleBasedExtractor._nlp
        self._load_dictionaries()
        self._init_matchers()
        self._initialized = True

    def _load_dictionaries(self):
        with open(DATA_DIR / 'machine_types.json', 'r', encoding='utf-8') as f:
            self.machine_types_data = json.load(f)
        with open(DATA_DIR / 'components.json', 'r', encoding='utf-8') as f:
            self.components_data = json.load(f)
        with open(DATA_DIR / 'symptoms.json', 'r', encoding='utf-8') as f:
            self.symptoms_data = json.load(f)
        with open(DATA_DIR / 'impact_phrases.json', 'r', encoding='utf-8') as f:
            self.impact_phrases_data = json.load(f)

    def _init_matchers(self):
        self.matcher = PhraseMatcher(self.nlp.vocab, attr="LOWER")

        # Machine patterns
        self.machine_patterns = {}
        patterns = []
        for item in self.machine_types_data:
            name = item["name"]
            self.machine_patterns[name.lower()] = item
            patterns.append(self.nlp.make_doc(name))
            for syn in item.get("synonyms", []):
                self.machine_patterns[syn.lower()] = item
                patterns.append(self.nlp.make_doc(syn))
        self.matcher.add("MACHINE_TYPE", patterns)

        # Component patterns
        self.component_patterns = {}
        patterns = []
        for item in self.components_data:
            name = item["name"]
            self.component_patterns[name.lower()] = item
            patterns.append(self.nlp.make_doc(name))
            for syn in item.get("synonyms", []):
                self.component_patterns[syn.lower()] = item
                patterns.append(self.nlp.make_doc(syn))
        self.matcher.add("COMPONENT", patterns)

        # Symptom patterns
        self.symptom_patterns = {}
        patterns = []
        for item in self.symptoms_data:
            name = item["name"]
            self.symptom_patterns[name.lower()] = item
            patterns.append(self.nlp.make_doc(name))
            for syn in item.get("synonyms", []):
                self.symptom_patterns[syn.lower()] = item
                patterns.append(self.nlp.make_doc(syn))
        self.matcher.add("SYMPTOM", patterns)

        # Impact patterns
        self.impact_patterns = {}
        patterns = []
        for item in self.impact_phrases_data:
            phrase = item["phrase"]
            self.impact_patterns[phrase.lower()] = item
            patterns.append(self.nlp.make_doc(phrase))
        self.matcher.add("IMPACT", patterns)

    def is_negated(self, doc, start_idx: int, window: int = 3) -> bool:
        """Checks if a matched span is preceded by negation tokens."""
        negation_tokens = {'no', 'not', 'never', 'without', 'neither', 'nor', "didn't", "wasn't", "isn't"}
        check_start = max(0, start_idx - window)
        for i in range(check_start, start_idx):
            if doc[i].text.lower() in negation_tokens:
                return True
        return False

    def extract(self, text: str) -> Dict[str, Any]:
        """
        Executes spaCy rule extraction on normalized text.
        """
        doc = self.nlp(text)
        matches = self.matcher(doc)

        matched_machines = []
        matched_components = []
        matched_symptoms = []
        matched_impacts = []
        negated_symptoms = []
        matched_phrases = []

        for match_id, start, end in matches:
            label = self.nlp.vocab.strings[match_id]
            span = doc[start:end]
            span_text = span.text.lower()
            matched_phrases.append(span_text)

            negated = self.is_negated(doc, start)

            if label == "MACHINE_TYPE":
                item = self.machine_patterns.get(span_text)
                if item and item["name"] not in matched_machines:
                    matched_machines.append(item["name"])

            elif label == "COMPONENT":
                item = self.component_patterns.get(span_text)
                if item and item["name"] not in matched_components:
                    matched_components.append(item["name"])

            elif label == "SYMPTOM":
                item = self.symptom_patterns.get(span_text)
                if item:
                    if negated:
                        negated_symptoms.append(item["name"])
                    elif item["name"] not in matched_symptoms:
                        matched_symptoms.append(item["name"])

            elif label == "IMPACT":
                item = self.impact_patterns.get(span_text)
                if item and item["phrase"] not in matched_impacts:
                    matched_impacts.append(item["phrase"])

        # Determine primary machine type, component, and impact
        primary_machine = matched_machines[0] if matched_machines else None
        primary_component = matched_components[0] if matched_components else None
        primary_impact = matched_impacts[0] if matched_impacts else None

        # Calculate confidence contribution
        confidence = 0.0
        if primary_machine:
            confidence += 0.25
        if primary_component:
            confidence += 0.35
        if matched_symptoms:
            confidence += min(0.30, len(matched_symptoms) * 0.15)
        if primary_impact:
            confidence += 0.10

        return {
            "machine_type": primary_machine,
            "all_machine_types": matched_machines,
            "component": primary_component,
            "all_components": matched_components,
            "symptoms": matched_symptoms,
            "negated_symptoms": negated_symptoms,
            "impact": primary_impact,
            "all_impacts": matched_impacts,
            "matched_phrases": list(set(matched_phrases)),
            "extraction_confidence": round(min(confidence, 1.0), 2),
        }
