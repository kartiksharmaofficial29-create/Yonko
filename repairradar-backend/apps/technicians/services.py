"""
Explainable Technician Matching Service.
Ranks internal technicians using a strict lexicographical priority hierarchy:
1. Availability (Available > On Job > On Leave > Unavailable / Inactive)
2. Relevance of the technician's skills to the ticket
3. Relevant experience (stored years_of_experience, then similar resolved tickets)
4. Tie-breakers (lower active ticket workload, then name/ID)
"""
import logging
import re
from typing import Any, Dict, List, Optional, Set
from apps.nlp_engine.embeddings import EmbeddingService
from .models import AvailabilityStatus, TechnicianProfile

logger = logging.getLogger(__name__)

AVAILABILITY_TIER_MAP = {
    AvailabilityStatus.AVAILABLE: 0,
    AvailabilityStatus.ON_JOB: 1,
    AvailabilityStatus.LEAVE: 2,
    AvailabilityStatus.UNAVAILABLE: 3,
    AvailabilityStatus.INACTIVE: 3,
}


def _tokenize(text: str) -> Set[str]:
    return {tok for tok in re.findall(r"[a-z0-9]{3,}", (text or "").lower())}


class TechnicianMatchingService:
    def __init__(self):
        self.embedding_service = EmbeddingService()

    def _compute_skill_match(
        self,
        tech: TechnicianProfile,
        category_clean: str,
        machine_clean: str,
        component_clean: str,
        report_clean: str,
        report_tokens: Set[str],
    ) -> Dict[str, Any]:
        tech_skills = list(tech.skills.all())
        matched_skills: List[str] = []
        matched_machines: List[str] = []
        skill_points = 0

        for skill in tech_skills:
            skill_name = (skill.name or "").lower()
            skill_cat = (skill.category or "").lower()
            skill_tokens = _tokenize(skill_name)

            category_hit = bool(
                category_clean
                and category_clean != "unknown"
                and (category_clean in skill_name or category_clean in skill_cat)
            )
            component_hit = bool(component_clean and component_clean in skill_name)
            text_phrase_hit = bool(len(skill_name) >= 3 and skill_name in report_clean)
            token_overlap = skill_tokens & report_tokens
            token_hit = bool(token_overlap)

            if category_hit or component_hit or text_phrase_hit or token_hit:
                matched_skills.append(skill.name)
                pts = 0
                if component_hit or text_phrase_hit:
                    pts += 120
                if category_hit:
                    pts += 100
                if token_hit:
                    pts += 80 + min(40, len(token_overlap) * 20)
                skill_points += pts

        expertise_desc = (tech.expertise_description or "").lower()
        if machine_clean and machine_clean in expertise_desc:
            matched_machines.append(machine_clean)
            skill_points += 40

        sim_score = 0.0
        if report_clean and expertise_desc:
            sim_score = float(self.embedding_service.compute_similarity(report_clean, tech.expertise_description) or 0.0)
            skill_points += round(sim_score * 20.0, 2)

        unique_skills = sorted(set(matched_skills))
        unique_machines = sorted(set(matched_machines))
        # Explicit matched skill count dominates; machine & semantic similarity refine within skill count.
        relevance_tuple = (len(unique_skills), len(unique_machines), round(skill_points, 2))
        return {
            "matched_skills": unique_skills,
            "matched_machines": unique_machines,
            "similarity": sim_score,
            "relevance_tuple": relevance_tuple,
        }

    def match_technicians(
        self,
        category: str,
        machine_type: Optional[str] = None,
        component: Optional[str] = None,
        report_text: str = "",
        top_k: int = 10,
        organization=None,
    ) -> List[Dict[str, Any]]:
        """
        Ranks technicians strictly by Availability -> Skill Relevance -> Experience -> Workload tie-breaker.
        """
        qs = TechnicianProfile.objects.select_related('user').prefetch_related('skills')
        if organization is not None:
            qs = qs.filter(user__organization=organization)
        technicians = list(qs.all())
        if not technicians:
            return []

        category_clean = (category or "").strip().lower()
        machine_clean = (machine_type or "").strip().lower()
        component_clean = (component or "").strip().lower()
        report_clean = (report_text or "").strip().lower()
        report_tokens = _tokenize(" ".join(filter(None, [report_clean, component_clean, machine_clean])))

        ranked_results = []

        for tech in technicians:
            active_tickets = tech.active_tickets_count
            years_exp = int(tech.years_of_experience or 0)
            similar_handled = tech.assigned_tickets.filter(
                status__in=['resolved', 'closed'],
                category=category_clean,
            ).count() if category_clean else 0

            availability_tier = AVAILABILITY_TIER_MAP.get(tech.availability, 3)
            is_deprioritized = tech.availability in (
                AvailabilityStatus.INACTIVE,
                AvailabilityStatus.UNAVAILABLE,
                AvailabilityStatus.LEAVE,
            )

            skill_info = self._compute_skill_match(
                tech=tech,
                category_clean=category_clean,
                machine_clean=machine_clean,
                component_clean=component_clean,
                report_clean=report_clean,
                report_tokens=report_tokens,
            )

            reasons: List[str] = []

            if is_deprioritized:
                if tech.availability == AvailabilityStatus.INACTIVE:
                    reasons.append("Inactive status (deprioritized below available technicians)")
                elif tech.availability == AvailabilityStatus.UNAVAILABLE:
                    reasons.append("Unavailable status (deprioritized below available technicians)")
                else:
                    reasons.append("On Leave (deprioritized below available technicians)")
                if tech.status_note:
                    reasons.append(f"Status note: {tech.status_note}")
            elif tech.availability == AvailabilityStatus.AVAILABLE:
                reasons.append("Currently available for assignment")
            elif tech.availability == AvailabilityStatus.ON_JOB:
                reasons.append("Currently on job (ranked below immediately available technicians)")

            if skill_info["matched_skills"]:
                reasons.append(f"Matched skills: {', '.join(skill_info['matched_skills'])}")
            else:
                all_skill_names = [s.name for s in tech.skills.all()]
                if all_skill_names:
                    reasons.append(f"Registered skills: {', '.join(all_skill_names[:4])} (no direct match for {category_clean or 'ticket'})")
                else:
                    reasons.append("No registered skills matching this ticket")

            if skill_info["matched_machines"] and machine_type:
                reasons.append(f"Experience with {machine_type} equipment")

            if years_exp > 0 and similar_handled > 0:
                reasons.append(
                    f"{years_exp} year(s) of experience · resolved {similar_handled} similar {category_clean} ticket(s)"
                )
            elif years_exp > 0:
                reasons.append(f"{years_exp} year(s) of maintenance experience")
            elif similar_handled > 0:
                reasons.append(f"Resolved {similar_handled} similar {category_clean} ticket(s)")

            if active_tickets > 0:
                reasons.append(f"Current active workload: {active_tickets} ticket(s) in progress")
            else:
                reasons.append("Zero active backlog")

            ranked_results.append({
                "_sort_key": (
                    availability_tier,
                    -skill_info["relevance_tuple"][0],
                    -skill_info["relevance_tuple"][1],
                    -skill_info["relevance_tuple"][2],
                    -years_exp,
                    -similar_handled,
                    active_tickets,
                    (tech.user.full_name or "").lower(),
                    tech.id,
                ),
                "technician_id": tech.id,
                "name": tech.user.full_name,
                "availability": tech.availability,
                "status_note": tech.status_note or "",
                "status_updated_at": tech.status_updated_at.isoformat() if tech.status_updated_at else None,
                "eligible_for_semantic_match": not is_deprioritized,
                "matched_skills": [] if is_deprioritized else skill_info["matched_skills"],
                "matched_machine_expertise": [] if is_deprioritized else skill_info["matched_machines"],
                "years_of_experience": years_exp,
                "similar_tickets_handled": similar_handled,
                "current_active_tickets": active_tickets,
                "reasons": reasons,
            })

        ranked_results.sort(key=lambda x: x["_sort_key"])

        eligible = [item for item in ranked_results if item["eligible_for_semantic_match"]]
        deprioritized = [item for item in ranked_results if not item["eligible_for_semantic_match"]]
        ordered = eligible[:top_k] + deprioritized

        total_ordered = len(ordered)
        for idx, item in enumerate(ordered):
            item.pop("_sort_key", None)
            item["rank"] = idx + 1
            item["recommended"] = bool(idx == 0 and item["eligible_for_semantic_match"])
            # Internal monotonic ordering score preserved for API compatibility; hidden in UI.
            if item["eligible_for_semantic_match"]:
                item["match_score"] = float(max(10, 100 - idx * 5))
            else:
                item["match_score"] = 0.0 if item["availability"] in (AvailabilityStatus.INACTIVE, AvailabilityStatus.UNAVAILABLE) else 5.0

        return ordered
