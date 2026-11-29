"""
Rule-based transparent scoring for Category and Priority triage.
Provides auditable, deterministic criteria with human-readable explanations.
"""
from typing import Dict, Any, Tuple, List
from .constants import CATEGORIES, PRIORITIES

class TriageScorer:
    def __init__(self):
        # Component to category mappings
        self.component_categories = {
            "spindle": "mechanical",
            "bearing": "mechanical",
            "belt": "mechanical",
            "gearbox": "mechanical",
            "conveyor belt": "mechanical",
            "motor": "electrical",
            "servo drive": "electrical",
            "plc": "electrical",
            "control panel": "electrical",
            "sensor": "electrical",
            "hydraulic hose": "hydraulic",
            "pump": "hydraulic",
            "valve": "hydraulic",
            "compressor": "pneumatic",
        }

        # Symptom to category mappings
        self.symptom_categories = {
            "grinding noise": ("mechanical", 30),
            "vibration": ("mechanical", 25),
            "unusual noise": ("mechanical", 20),
            "misalignment": ("mechanical", 25),
            "high temperature": ("mechanical", 25),
            "overheating": ("electrical", 30),
            "intermittent shutdown": ("electrical", 30),
            "error code": ("electrical", 25),
            "sparks": ("electrical", 40),
            "smoke": ("electrical", 40),
            "oil leakage": ("hydraulic", 35),
            "low pressure": ("pneumatic", 30),
            "water leakage": ("mechanical", 15),
        }

    def score_category(
        self,
        extracted: Dict[str, Any],
        semantic_scores: Dict[str, float]
    ) -> Tuple[str, float, List[str]]:
        """
        Scores category candidates based on component, symptoms, and semantic similarity.
        Returns: (suggested_category, confidence, reasons)
        """
        category_votes = {cat: 0.0 for cat in CATEGORIES}
        reasons = []

        # 1. Component contribution
        component = (extracted.get("component") or "").lower()
        if component in self.component_categories:
            cat = self.component_categories[component]
            category_votes[cat] += 40.0
            reasons.append(f"Component '{component}' strongly indicates {cat} maintenance")

        # 2. Symptoms contribution
        for symptom in extracted.get("symptoms", []):
            sym_lower = symptom.lower()
            if sym_lower in self.symptom_categories:
                cat, pts = self.symptom_categories[sym_lower]
                category_votes[cat] += pts
                reasons.append(f"Symptom '{symptom}' aligns with {cat} failure mode")

        # 3. Semantic similarity contribution (scale 0-30)
        for cat, sim in semantic_scores.items():
            if cat in category_votes:
                category_votes[cat] += sim * 30.0

        # Determine winner
        sorted_votes = sorted(category_votes.items(), key=lambda x: x[1], reverse=True)
        winner, top_score = sorted_votes[0]

        if top_score < 15.0 or winner == "unknown":
            return "unknown", 0.35, ["Insufficient clear indicators to isolate category; marked as unknown for review"]

        # Calculate confidence
        total_votes = sum(category_votes.values())
        confidence = round(min(0.95, top_score / (total_votes + 1e-5) * 1.2), 2)
        confidence = max(0.40, min(0.95, confidence))

        return winner, confidence, reasons

    def score_priority(
        self,
        extracted: Dict[str, Any],
        machine_criticality: str = "medium"
    ) -> Tuple[str, str, List[str]]:
        """
        Computes rule-based priority with transparent explanation.
        Priority logic considers:
        - production stopped / line down
        - safety concern / hazard / smoke / sparks
        - leakage
        - machine criticality
        """
        impact = (extracted.get("impact") or "").lower()
        symptoms = [s.lower() for s in extracted.get("symptoms", [])]
        raw_text = extracted.get("raw_text", "").lower()
        reasons = []

        score = 0

        # Safety & Critical Hazard Triggers (URGENT)
        if any(w in symptoms or w in raw_text for w in ["smoke", "sparks", "fire", "shock", "hazard", "safety concern"]):
            reasons.append("Safety risk or fire/smoke/sparks hazard detected")
            score += 50

        # Production impact
        if impact in ["stopped", "line down", "production stopped"] or any(
            p in raw_text for p in ["line down", "production stopped", "machine stopped", "line stopped"]
        ):
            reasons.append("Production line stopped due to fault")
            score += 45
        elif impact in ["slowdown", "reduced speed", "quality defect"]:
            reasons.append("Production throughput reduced / quality defect occurring")
            score += 20

        # Machine criticality
        crit = (machine_criticality or "medium").lower()
        if crit == "critical":
            reasons.append("Machine is designated as plant-critical infrastructure")
            score += 25
        elif crit == "high":
            reasons.append("Machine is high criticality")
            score += 15

        # Active leakage or severe symptoms
        if any(s in symptoms for s in ["oil leakage", "overheating", "high temperature"]):
            reasons.append("Severe active condition (leakage / thermal overload)")
            score += 15

        if any(s in symptoms for s in ["intermittent shutdown", "vibration", "grinding noise"]):
            score += 10

        # Map score to priority
        if score >= 50:
            suggested_priority = "urgent"
            explanation = "URGENT priority assigned: " + "; ".join(reasons)
        elif score >= 35:
            suggested_priority = "high"
            explanation = "HIGH priority assigned: " + "; ".join(reasons)
        elif score >= 15:
            suggested_priority = "medium"
            explanation = "MEDIUM priority assigned: " + ("; ".join(reasons) if reasons else "Standard operating anomaly")
        else:
            suggested_priority = "low"
            explanation = "LOW priority: minor or non-disruptive symptom reported without safety or line impact"

        return suggested_priority, explanation, reasons
