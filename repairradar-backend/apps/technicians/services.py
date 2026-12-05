"""
Explainable Technician Matching Service.
Ranks internal technicians for a fault report or ticket based on:
1. Explicit skill overlap
2. Machine-type expertise
3. Availability status
4. Semantic similarity between report description and technician expertise
5. Historical similar-ticket resolution count
6. Current workload penalty
"""
import logging
from typing import List, Dict, Any, Optional
from django.db.models import Count, Q
from apps.nlp_engine.embeddings import EmbeddingService
from .models import TechnicianProfile, AvailabilityStatus

logger = logging.getLogger(__name__)

class TechnicianMatchingService:
    def __init__(self):
        self.embedding_service = EmbeddingService()

    def match_technicians(
        self,
        category: str,
        machine_type: Optional[str] = None,
        component: Optional[str] = None,
        report_text: str = "",
        top_k: int = 5,
        organization=None,
    ) -> List[Dict[str, Any]]:
        """
        Ranks active technicians in the company with transparent explainable reasons.
        """
        qs = TechnicianProfile.objects.select_related('user').prefetch_related('skills')
        if organization is not None:
            qs = qs.filter(user__organization=organization)
        technicians = qs.all()
        if not technicians.exists():
            return []

        ranked_results = []

        category_clean = (category or "").lower()
        machine_clean = (machine_type or "").lower()
        component_clean = (component or "").lower()

        for tech in technicians:
            active_tickets = tech.active_tickets_count

            # Skip NLP semantic matching & skill boosting for Inactive / Unavailable / On-Leave technicians
            # so active technicians always rank first and supervisors are clearly informed.
            if tech.availability in (
                AvailabilityStatus.INACTIVE,
                AvailabilityStatus.UNAVAILABLE,
                AvailabilityStatus.LEAVE,
            ):
                if tech.availability == AvailabilityStatus.INACTIVE:
                    priority_tier = 2
                    status_reason = "Excluded from NLP semantic search: Technician marked status as Inactive (lowest priority)."
                elif tech.availability == AvailabilityStatus.UNAVAILABLE:
                    priority_tier = 2
                    status_reason = "Excluded from NLP semantic search: Technician marked status as Unavailable (lowest priority)."
                else:
                    priority_tier = 1
                    status_reason = "Excluded from priority NLP semantic search: Technician is currently On Leave."

                reasons = [status_reason]
                if tech.status_note:
                    reasons.append(f"Status note: {tech.status_note}")
                if active_tickets > 0:
                    reasons.append(f"Current active workload: {active_tickets} ticket(s) in progress")

                ranked_results.append({
                    "_priority_tier": priority_tier,
                    "technician_id": tech.id,
                    "name": tech.user.full_name,
                    "match_score": 0.0 if priority_tier == 2 else 5.0,
                    "availability": tech.availability,
                    "status_note": tech.status_note or "",
                    "status_updated_at": tech.status_updated_at.isoformat() if tech.status_updated_at else None,
                    "eligible_for_semantic_match": False,
                    "matched_skills": [],
                    "matched_machine_expertise": [],
                    "similar_tickets_handled": 0,
                    "current_active_tickets": active_tickets,
                    "reasons": reasons,
                })
                continue

            score = 0.0
            reasons = []
            matched_skills = []
            matched_machines = []

            # 1. Availability Status (Active / Eligible tier)
            if tech.availability == AvailabilityStatus.AVAILABLE:
                score += 30.0
                reasons.append("Currently available for assignment")
            elif tech.availability == AvailabilityStatus.ON_JOB:
                score += 15.0
                reasons.append("Currently on job with active capacity")

            # 2. Explicit Skill Overlap
            tech_skills = list(tech.skills.all())
            for skill in tech_skills:
                skill_name = skill.name.lower()
                skill_cat = (skill.category or "").lower()

                # Check category alignment
                if category_clean and (category_clean in skill_name or category_clean in skill_cat):
                    matched_skills.append(skill.name)
                    score += 20.0
                # Check component alignment
                if component_clean and component_clean in skill_name:
                    matched_skills.append(skill.name)
                    score += 15.0

            if matched_skills:
                unique_matched = list(set(matched_skills))
                reasons.append(f"Has certified skills: {', '.join(unique_matched)}")

            # 3. Machine-Type Expertise
            expertise_desc = (tech.expertise_description or "").lower()
            if machine_clean and machine_clean in expertise_desc:
                matched_machines.append(machine_type)
                score += 20.0
                reasons.append(f"Expertise in {machine_type} systems")

            # 4. Semantic Similarity with Expertise Description
            if report_text and expertise_desc:
                sim = self.embedding_service.compute_similarity(report_text, tech.expertise_description)
                sim_pts = round(sim * 25.0, 1)
                score += sim_pts
                if sim > 0.3:
                    reasons.append(f"High technical background match with report symptoms ({int(sim*100)}% match)")

            # 5. Historical Resolved Similar Tickets Count
            similar_handled = tech.assigned_tickets.filter(
                status__in=['resolved', 'closed'],
                category=category_clean
            ).count()
            if similar_handled > 0:
                score += min(20.0, similar_handled * 4.0)
                reasons.append(f"Successfully resolved {similar_handled} similar {category_clean} tickets")

            # 6. Current Workload Penalty
            workload_penalty = active_tickets * 6.0
            score -= workload_penalty
            if active_tickets > 0:
                reasons.append(f"Current active workload: {active_tickets} ticket(s) in progress")
            else:
                reasons.append("Zero active backlog")

            final_score = max(5.0, round(score, 1))

            ranked_results.append({
                "_priority_tier": 0,
                "technician_id": tech.id,
                "name": tech.user.full_name,
                "match_score": final_score,
                "availability": tech.availability,
                "status_note": tech.status_note or "",
                "status_updated_at": tech.status_updated_at.isoformat() if tech.status_updated_at else None,
                "eligible_for_semantic_match": True,
                "matched_skills": list(set(matched_skills)),
                "matched_machine_expertise": list(set(matched_machines)),
                "similar_tickets_handled": similar_handled,
                "current_active_tickets": active_tickets,
                "reasons": reasons,
            })

        # Rank active/eligible technicians first by score descending, then deprioritized ones at bottom
        ranked_results.sort(key=lambda x: (x["_priority_tier"], -x["match_score"], x["current_active_tickets"]))

        eligible = [item for item in ranked_results if item["eligible_for_semantic_match"]]
        deprioritized = [item for item in ranked_results if not item["eligible_for_semantic_match"]]
        ordered = eligible[:top_k] + deprioritized

        for idx, item in enumerate(ordered):
            item.pop("_priority_tier", None)
            item["rank"] = idx + 1
            item["recommended"] = bool(idx == 0 and item["eligible_for_semantic_match"])

        return ordered
