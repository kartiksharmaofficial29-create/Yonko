import unittest
from unittest.mock import patch
from apps.nlp_engine.pipeline import NLPPipeline
from apps.nlp_engine.preprocessing import TextPreprocessor
from apps.nlp_engine.scoring import TriageScorer

class NLPPipelineTests(unittest.TestCase):
    def test_text_preprocessing_and_negation_preservation(self):
        preprocessor = TextPreprocessor()
        raw = "Lathe machine running fine,  no smoke,  no leakage, but vibration is high.  "
        res = preprocessor.preprocess(raw)
        assert res["detected_language"] == "en"
        assert "no smoke" in res["negated_clauses"] or "smoke" in str(res["negated_clauses"])
        assert "  " not in res["normalized_text"]

    def test_spacy_rule_extraction_accuracy(self):
        pipe = NLPPipeline()
        text = "CNC machine #3 main spindle making grinding noise and excessive vibration. Line down."
        result = pipe.analyze(text)

        assert result["extracted"]["machine_type"] == "CNC machine"
        assert result["extracted"]["component"] == "spindle"
        assert "grinding noise" in result["extracted"]["symptoms"]
        assert result["suggested_category"] == "mechanical"
        assert result["suggested_priority"] in ["high", "urgent"]
        assert result["confidence"] >= 0.70
        assert len(result["recommended_checklist"]) > 0

    def test_priority_scoring_rules(self):
        scorer = TriageScorer()
        extracted = {
            "component": "hydraulic hose",
            "symptoms": ["sparks", "smoke"],
            "impact": "stopped",
            "raw_text": "sparks and smoke visible near line stopped",
        }
        pri, explanation, reasons = scorer.score_priority(extracted, machine_criticality="critical")
        assert pri == "urgent"
        assert any("Safety" in r or "hazard" in r.lower() or "smoke" in r.lower() for r in reasons)

    def test_gemini_fallback_on_network_or_api_failure(self):
        pipe = NLPPipeline()
        # Mock Gemini to return None (simulating timeout or invalid API key)
        with patch.object(pipe.gemini_client, 'analyze_report', return_value=None):
            result = pipe.analyze(
                "Strange issue on pump without clear symptoms.",
                force_gemini=True
            )
            # Must complete without crashing
            assert result["needs_review"] is True
            assert result["gemini_used"] is False
            assert "analysis_id" in result
            assert "suggested_category" in result

    def test_spelling_auto_correction_before_extraction_and_normalized_text(self):
        pipe = NLPPipeline()
        noisy = "CNC #3 spindl makng grnding noice and excesive viberation, hydralic pump leek."
        result = pipe.analyze(noisy)

        corrected = result["normalized_text"]
        assert "spindle" in corrected
        assert "making" in corrected
        assert "grinding" in corrected
        assert "noise" in corrected
        assert "excessive" in corrected
        assert "vibration" in corrected
        assert "hydraulic" in corrected
        assert "leak" in corrected
        assert "CNC" in corrected and "#3" in corrected
        assert result["extracted"]["component"] in ("spindle", "pump")
        assert len(result["spelling_corrections"]) >= 5
