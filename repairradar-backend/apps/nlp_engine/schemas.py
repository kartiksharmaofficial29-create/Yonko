"""
Pydantic schemas for Gemini structured output and NLP analysis results.
Strict validation ensures that outputs conform exactly to the required specification.
"""
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class GeminiAnalysisOutput(BaseModel):
    """
    Schema required for Gemini structured response.
    """
    normalized_report: str = Field(description="Normalized and cleaned free-text report")
    machine_type: Optional[str] = Field(default=None, description="Suggested machine type if identified")
    component: Optional[str] = Field(default=None, description="Suggested damaged or suspect component")
    symptoms: List[str] = Field(default_factory=list, description="List of observed symptoms")
    production_impact: str = Field(default="none", description="none | slowdown | stopped | safety_concern")
    suggested_category: str = Field(default="unknown", description="mechanical | electrical | hydraulic | pneumatic | unknown")
    suggested_priority: str = Field(default="medium", description="low | medium | high | urgent")
    confidence: float = Field(default=0.5, ge=0.0, le=1.0, description="Confidence score 0.0 to 1.0")
    explanation: str = Field(description="Transparent explanation of the suggestion")
    needs_review: bool = Field(default=True, description="Always true for human supervisor review")
    clarifying_question: Optional[str] = Field(default=None, description="Optional question for missing details")

    @field_validator('production_impact')
    @classmethod
    def validate_production_impact(cls, v: str) -> str:
        valid = {'none', 'slowdown', 'stopped', 'safety_concern'}
        cleaned = v.lower().strip()
        return cleaned if cleaned in valid else 'none'

    @field_validator('suggested_category')
    @classmethod
    def validate_category(cls, v: str) -> str:
        valid = {'mechanical', 'electrical', 'hydraulic', 'pneumatic', 'unknown'}
        cleaned = v.lower().strip()
        return cleaned if cleaned in valid else 'unknown'

    @field_validator('suggested_priority')
    @classmethod
    def validate_priority(cls, v: str) -> str:
        valid = {'low', 'medium', 'high', 'urgent'}
        cleaned = v.lower().strip()
        return cleaned if cleaned in valid else 'medium'


class ExtractedEntities(BaseModel):
    machine_type: Optional[str] = None
    component: Optional[str] = None
    symptoms: List[str] = Field(default_factory=list)
    impact: Optional[str] = None


class FinalAnalysisResponse(BaseModel):
    """
    Final structured analysis response sent to the Supervisor.
    """
    analysis_id: str
    raw_text: str
    normalized_text: str
    extracted: ExtractedEntities
    suggested_category: str
    suggested_priority: str
    confidence: float
    needs_review: bool = True
    explanation: str
    matched_evidence: List[str] = Field(default_factory=list)
    similar_reports: List[dict] = Field(default_factory=list)
    recommended_checklist: List[str] = Field(default_factory=list)
    gemini_used: bool = False
    warnings: List[str] = Field(default_factory=list)
