"""
Hybrid NLP Pipeline for RepairRadar.
Coordinates:
1. Text Preprocessing
2. spaCy Rule-based Extraction
3. Sentence Transformer Semantic Matching
4. Transparent Category and Priority Scoring
5. Safe Gemini Enrichment Layer with Pydantic Validation
"""
import json
import logging
import time
import uuid
from typing import Dict, Any, List, Optional
from django.conf import settings

from .constants import DATA_DIR
from .preprocessing import TextPreprocessor
from .extraction import RuleBasedExtractor
from .embeddings import EmbeddingService
from .scoring import TriageScorer
from .gemini_client import GeminiEnrichmentClient
from .schemas import FinalAnalysisResponse, ExtractedEntities

logger = logging.getLogger(__name__)

class NLPPipeline:
    def __init__(self):
        self.preprocessor = TextPreprocessor()
        self.extractor = RuleBasedExtractor()
        self.embedding_service = EmbeddingService()
        self.scorer = TriageScorer()
        self.gemini_client = GeminiEnrichmentClient()
        self._load_category_descriptions()
        self._load_checklists()

    def _load_category_descriptions(self):
        with open(DATA_DIR / 'category_descriptions.json', 'r', encoding='utf-8') as f:
            self.category_descriptions = json.load(f)

    def _load_checklists(self):
        with open(DATA_DIR / 'checklist_templates.json', 'r', encoding='utf-8') as f:
            self.checklists = json.load(f)

    def analyze(
        self,
        raw_text: str,
        machine_criticality: str = "medium",
        historical_reports: Optional[List[Dict[str, Any]]] = None,
        force_gemini: bool = False
    ) -> Dict[str, Any]:
        """
        Executes complete hybrid triage pipeline.
        Returns serialized FinalAnalysisResponse dictionary.
        """
        start_time = time.time()
        analysis_id = str(uuid.uuid4())
        warnings = []
        gemini_used = False
        gemini_result_payload = None

        # 1. Preprocessing
        prep = self.preprocessor.preprocess(raw_text)
        normalized_text = prep["normalized_text"]
        if prep["detected_language"] != "en":
            warnings.append("Non-standard language or character set detected; confidence may be reduced.")

        # 2. spaCy Rule-based Extraction
        spacy_result = self.extractor.extract(normalized_text)
        extracted = {
            "machine_type": spacy_result.get("machine_type"),
            "component": spacy_result.get("component"),
            "symptoms": spacy_result.get("symptoms", []),
            "impact": spacy_result.get("impact"),
            "raw_text": normalized_text,
        }

        # 3. Sentence Transformer Semantic Matching
        semantic_scores = self.embedding_service.rank_categories(
            normalized_text,
            self.category_descriptions
        )
        similar_reports = self.embedding_service.find_similar_fault_reports(
            normalized_text,
            historical_reports or [],
            top_k=3
        )

        # 4. Transparent Scoring
        suggested_cat, confidence, cat_reasons = self.scorer.score_category(
            extracted,
            semantic_scores
        )
        suggested_pri, pri_explanation, pri_reasons = self.scorer.score_priority(
            extracted,
            machine_criticality=machine_criticality
        )

        threshold = 0.65
        try:
            if settings.configured:
                threshold = getattr(settings, 'NLP_CONFIDENCE_THRESHOLD', 0.65)
        except Exception:
            pass
        explanation = f"Category suggested as {suggested_cat.upper()} ({', '.join(cat_reasons) if cat_reasons else 'Semantic similarity'}). {pri_explanation}"

        # 5. Gemini Enrichment Layer (conditional)
        needs_gemini = (
            force_gemini or
            confidence < threshold or
            suggested_cat == "unknown" or
            (not extracted.get("component") and not extracted.get("symptoms"))
        )

        if needs_gemini and self.gemini_client.is_configured:
            gemini_out = self.gemini_client.analyze_report(normalized_text, extracted)
            if gemini_out:
                gemini_used = True
                gemini_result_payload = gemini_out.model_dump()
                if gemini_out.normalized_report and gemini_out.normalized_report.strip():
                    normalized_text = gemini_out.normalized_report.strip()
                
                # Adopt enriched attributes if rule-based was weak/missing
                if suggested_cat == "unknown" or confidence < threshold:
                    suggested_cat = gemini_out.suggested_category
                    confidence = round(max(confidence, gemini_out.confidence), 2)
                    explanation = f"[Gemini Enriched] {gemini_out.explanation}"
                if gemini_out.suggested_priority in ['high', 'urgent'] and suggested_pri in ['low', 'medium']:
                    suggested_pri = gemini_out.suggested_priority
                if not extracted["component"] and gemini_out.component:
                    extracted["component"] = gemini_out.component
                if not extracted["symptoms"] and gemini_out.symptoms:
                    extracted["symptoms"] = gemini_out.symptoms
                if not extracted["impact"] and gemini_out.production_impact != "none":
                    extracted["impact"] = gemini_out.production_impact
            else:
                warnings.append("External AI enrichment was unavailable or timed out; relied on rule-based NLP.")

        # 6. Recommended Generic Checklist
        recommended_checklist = self.checklists.get(
            suggested_cat,
            self.checklists.get("unknown", [])
        )

        matched_evidence = spacy_result.get("matched_phrases", [])
        if prep.get("negated_clauses"):
            matched_evidence.extend([f"negated: {c}" for c in prep["negated_clauses"]])

        latency_ms = int((time.time() - start_time) * 1000)

        response_obj = FinalAnalysisResponse(
            analysis_id=analysis_id,
            raw_text=raw_text,
            normalized_text=normalized_text,
            spelling_corrections=prep.get("spelling_corrections", []),
            extracted=ExtractedEntities(
                machine_type=extracted.get("machine_type"),
                component=extracted.get("component"),
                symptoms=extracted.get("symptoms", []),
                impact=extracted.get("impact"),
            ),
            suggested_category=suggested_cat,
            suggested_priority=suggestri if (suggestri := suggested_pri) else "medium",
            confidence=float(confidence),
            needs_review=True,
            explanation=explanation,
            matched_evidence=matched_evidence,
            similar_reports=similar_reports,
            recommended_checklist=recommended_checklist,
            gemini_used=gemini_used,
            warnings=warnings,
        )

        result_dict = response_obj.model_dump()
        result_dict["latency_ms"] = latency_ms
        result_dict["spacy_result"] = spacy_result
        result_dict["embedding_result"] = semantic_scores
        result_dict["gemini_result"] = gemini_result_payload

        return result_dict
