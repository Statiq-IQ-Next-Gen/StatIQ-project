from __future__ import annotations

from typing import Any

import pandas as pd


# ============================================================
# RESEARCH MODEL WEIGHTS
# ============================================================

WEIGHTS = {
    "competency_match": 0.40,
    "gap_priority": 0.30,
    "difficulty_match": 0.20,
    "learning_history": 0.10,
}


# ============================================================
# APPLICATION → RESEARCH COMPETENCY MAPPING
# ============================================================

APPLICATION_TO_RESEARCH = {
    "c-survey": "STAT001",
    "c-sampling": "STAT002",
    "c-na": "STAT003",
    "c-price": "STAT004",
    "c-labour": "STAT005",
    "c-quality": "STAT006",

    "c-python": "TECH001",
    "c-r": "TECH002",
    "c-sql": "TECH003",
    "c-viz": "TECH004",
    "c-aiml": "TECH005",
    "c-api": "TECH006",

    "c-cyber": "DIG001",
    "c-privacy": "DIG002",
    "c-dgov": "DIG003",

    "c-comm": "BEH001",
    "c-lead": "BEH002",
    "c-coord": "BEH003",
}


# ============================================================
# DIFFICULTY
# ============================================================

def target_course_level(current_score: float) -> str:
    if current_score < 50:
        return "Beginner"

    if current_score < 70:
        return "Intermediate"

    return "Advanced"


def calculate_difficulty_match(
    course_level: Any,
    current_score: float,
) -> float:

    recommended_level = target_course_level(current_score)

    levels = {
        "Beginner": 0,
        "Intermediate": 1,
        "Advanced": 2,
    }

    course_level = str(course_level).strip().title()

    if course_level not in levels:
        return 0.5

    distance = abs(
        levels[course_level] -
        levels[recommended_level]
    )

    if distance == 0:
        return 1.0

    if distance == 1:
        return 0.6

    return 0.2


# ============================================================
# COURSE COMPETENCY MATCH
# ============================================================

def parse_competency_tags(value: Any) -> list[str]:
    if value is None:
        return []

    text = str(value).strip()

    if not text:
        return []

    for separator in ["|", ",", ";"]:
        if separator in text:
            return [
                item.strip()
                for item in text.split(separator)
                if item.strip()
            ]

    return [text]


def competency_match(
    course: pd.Series,
    research_competency_id: str,
) -> float:

    tags = parse_competency_tags(
        course.get("competency_tags")
    )

    return 1.0 if research_competency_id in tags else 0.0


# ============================================================
# GAP PRIORITY
# ============================================================

def normalize(
    value: float,
    minimum: float,
    maximum: float,
) -> float:

    if maximum == minimum:
        return 0.0

    return (value - minimum) / (maximum - minimum)


def calculate_priority_score(
    gap: float,
    role_weight: float,
    importance: float,
) -> float:

    return (
        max(0.0, gap)
        * max(0.0, role_weight)
        * max(0.0, importance)
    )


# ============================================================
# LEARNING HISTORY
# ============================================================

def calculate_learning_history_score(
    history: list[dict[str, Any]],
    course_id: str,
) -> tuple[float, str]:

    records = [
        item
        for item in history
        if str(item.get("course_id")) == str(course_id)
    ]

    if not records:
        return 0.50, "No previous learning history"

    for record in records:
        status = str(
            record.get("status", "")
        ).strip().lower()

        progress = record.get("progress_percent", 0)

        try:
            progress = float(progress)
        except (TypeError, ValueError):
            progress = 0

        if status == "completed" or progress >= 100:
            return (
                0.10,
                "Course already completed",
            )

    return (
        0.80,
        "Course previously attempted but incomplete",
    )


# ============================================================
# RECOMMENDATION EXPLANATION
# ============================================================

def generate_reason(
    competency_match_score: float,
    gap_score: float,
    priority_score: float,
    difficulty_score: float,
    history_score: float,
    history_reason: str,
) -> str:

    reasons: list[str] = []

    if competency_match_score == 1.0:
        reasons.append(
            "directly addresses the competency gap"
        )

    if gap_score >= 30:
        reasons.append(
            "the learner has a significant skill gap"
        )
    elif gap_score > 0:
        reasons.append(
            "the learner has a measurable skill gap"
        )

    if priority_score >= 100:
        reasons.append(
            "the gap has high priority"
        )

    if difficulty_score == 1.0:
        reasons.append(
            "course difficulty matches the learner's level"
        )
    elif difficulty_score == 0.6:
        reasons.append(
            "course difficulty is reasonably close to the learner's level"
        )

    if history_score == 0.80:
        reasons.append(
            "the learner previously started but did not complete it"
        )
    elif history_score == 0.50:
        reasons.append(
            "the learner has no previous history with this course"
        )

    if history_score == 0.10:
        reasons.append(
            "course completion history reduces its recommendation priority"
        )

    if not reasons:
        reasons.append(
            "course has some relevance to the learner profile"
        )

    return "; ".join(reasons)


# ============================================================
# LIVE RECOMMENDATION ENGINE
# ============================================================

def generate_live_recommendations(
    learner_id: str,
    competencies: list[dict[str, Any]],
    learning_history: list[dict[str, Any]],
    courses_df: pd.DataFrame,
    competency_metadata_df: pd.DataFrame,
    limit: int = 5,
    live_courses: list[dict[str, Any]] | None = None,
    target_role_id: str | None = None,
) -> dict[str, Any]:

    dynamic_catalog = live_courses is not None
    course_records = live_courses if dynamic_catalog else [
        row.to_dict() for _, row in courses_df.iterrows()
    ]
    if not course_records:
        return {
            "learner_id": learner_id,
            "target_role_id": target_role_id,
            "status": "calculated",
            "count": 0,
            "recommendations": [],
            "source": "StatIQ AI live recommendation methodology",
        }

    # --------------------------------------------------------
    # Prepare research competency metadata
    # --------------------------------------------------------

    metadata: dict[str, dict[str, Any]] = {}

    for _, row in competency_metadata_df.iterrows():

        competency_id = str(
            row.get("competency_id", "")
        ).strip()

        if not competency_id:
            continue

        try:
            importance = float(
                row.get("importance", 1)
            )
        except (TypeError, ValueError):
            importance = 1.0

        metadata[competency_id] = {
            "name": str(
                row.get("name", competency_id)
            ),
            "importance": importance,
        }

    # --------------------------------------------------------
    # Build live research gaps
    # --------------------------------------------------------

    live_gaps: list[dict[str, Any]] = []

    for item in competencies:

        application_id = str(
            item.get("competencyId") or item.get("competency_id") or ""
        ).strip()

        if not application_id:
            continue

        requested_research_id = str(
            item.get("researchCompetencyId") or item.get("research_competency_id") or ""
        ).strip()
        research_id = requested_research_id or APPLICATION_TO_RESEARCH.get(application_id)

        # Production MySQL competency IDs may be UUIDs rather than the demo
        # application's c-* IDs. Accept only IDs present in the checked-in
        # research metadata so the application mapping remains bounded.
        if not dynamic_catalog and (not research_id or research_id not in metadata):
            continue

        try:
            current_raw = item.get("currentScore", item.get("current_score"))
            if current_raw is None or item.get("assessed") is False:
                continue
            current_score = float(current_raw)
        except (TypeError, ValueError):
            continue

        try:
            required_score = float(item.get("requiredScore", item.get("required_score", 0)) or 0)
        except (TypeError, ValueError):
            required_score = 0.0

        try:
            role_weight = float(item.get("roleWeight", item.get("role_weight", 0)) or 0)
        except (TypeError, ValueError):
            role_weight = 0.0

        try:
            supplied_importance = item.get("importance")
            importance = float(supplied_importance) if supplied_importance is not None else None
        except (TypeError, ValueError):
            importance = None

        gap = max(
            0.0,
            required_score - current_score,
        )

        if gap <= 0:
            continue

        if importance is None and research_id in metadata:
            importance = metadata[research_id].get("importance")

        priority_score = (
            calculate_priority_score(gap, role_weight, importance)
            if importance is not None else None
        )

        competency_name = str(item.get("competency") or item.get("name") or (
            metadata.get(research_id, {}).get("name") if research_id else application_id
        ))

        live_gaps.append(
            {
                "application_competency_id": application_id,
                "research_competency_id": research_id or None,
                "competency": competency_name,
                "current_score": current_score,
                "required_score": required_score,
                "gap": gap,
                "role_weight": role_weight,
                "importance": importance,
                "priority_score": priority_score,
            }
        )

    if not live_gaps:
        has_assessment = any(
            item.get("currentScore", item.get("current_score")) is not None
            and item.get("assessed") is not False
            for item in competencies
        )
        return {
            "learner_id": learner_id,
            "target_role_id": target_role_id,
            "status": "calculated" if has_assessment else "awaiting_assessment",
            "count": 0,
            "recommendations": [],
            "source": "StatIQ AI live recommendation methodology",
            "gap_count": 0,
            "message": "No assessed competency evidence is available." if not has_assessment else "No measurable competency gaps were found for the learner's target role.",
        }

    # --------------------------------------------------------
    # Normalize priority across this learner's gaps
    # --------------------------------------------------------

    priority_values = [float(item["priority_score"]) for item in live_gaps if item["priority_score"] is not None]
    priority_min = min(priority_values) if priority_values else 0.0
    priority_max = max(priority_values) if priority_values else 0.0

    completed_course_ids: set[str] = set()
    progress_by_course: dict[str, float] = {}
    for record in learning_history:
        if not isinstance(record, dict):
            continue
        cid = str(record.get("course_id") or "").strip()
        if not cid:
            continue
        status = str(record.get("status") or "").strip().lower()
        try:
            pct = float(record.get("progress_percent") or 0)
        except (TypeError, ValueError):
            pct = 0.0
        progress_by_course[cid] = max(progress_by_course.get(cid, 0.0), pct)
        if status == "completed" or pct >= 100:
            completed_course_ids.add(cid)

    catalog_course_ids = {
        str(course.get("course_id") or course.get("id") or "").strip()
        for course in course_records
    } - {""}

    recommendations: list[dict[str, Any]] = []
    covered_competency_ids: set[str] = set()

    # --------------------------------------------------------
    # Score every course against every live gap
    # --------------------------------------------------------

    for gap in live_gaps:
        for course in course_records:
            course_id = str(course.get("course_id") or course.get("id") or "").strip()
            course_title = str(course.get("title") or "").strip()
            if not course_id or not course_title:
                continue

            raw_prereqs = course.get("prerequisites")
            prereq_list = [str(item).strip() for item in raw_prereqs if str(item).strip()] if isinstance(raw_prereqs, list) else []
            if any(pre in catalog_course_ids and pre not in completed_course_ids for pre in prereq_list):
                continue

            if dynamic_catalog:
                mappings = course.get("competency_mappings") or course.get("competencyMappings") or []
                competency_match_score = 1.0 if any(
                    str(mapping.get("competency_id") or mapping.get("competencyId") or "") == gap["application_competency_id"]
                    and float(mapping.get("coverage_weight", mapping.get("coverageWeight", 1)) or 0) > 0
                    for mapping in mappings if isinstance(mapping, dict)
                ) else 0.0
            else:
                competency_match_score = competency_match(
                    pd.Series(course),
                    gap["research_competency_id"],
                ) if gap["research_competency_id"] else 0.0
            if competency_match_score <= 0:
                continue

            covered_competency_ids.add(str(gap["application_competency_id"]))

            raw_priority = gap["priority_score"]
            gap_priority_score = normalize(float(raw_priority), priority_min, priority_max) if raw_priority is not None else 0.0

            course_level = course.get("difficulty") if dynamic_catalog else course.get("level")
            difficulty_score = calculate_difficulty_match(
                course_level,
                float(gap["current_score"]),
            )

            history_score, history_reason = (
                calculate_learning_history_score(
                    learning_history,
                    course_id,
                )
            )
            try:
                raw_duration = course.get("duration_hours") if dynamic_catalog else course.get("duration_hours")
                duration_hours = round(float(raw_duration), 2) if raw_duration is not None else None
            except (TypeError, ValueError):
                duration_hours = None

            final_score = (
                WEIGHTS["competency_match"]
                * competency_match_score
                +
                WEIGHTS["gap_priority"]
                * gap_priority_score
                +
                WEIGHTS["difficulty_match"]
                * difficulty_score
                +
                WEIGHTS["learning_history"]
                * history_score
            )

            final_score_percentage = (
                final_score * 100
            )

            reason = generate_reason(
                competency_match_score,
                float(gap["gap"]),
                float(gap["priority_score"] or 0),
                difficulty_score,
                history_score,
                history_reason,
            )

            recommendations.append(
                {
                    "course_id": course_id,
                    "course_title": course_title,
                    "competency": gap["competency"],
                    "competency_name": gap["competency"],
                    "research_competency_id": gap[
                        "research_competency_id"
                    ],
                    "application_competency_id": gap[
                        "application_competency_id"
                    ],
                    "relevant_competency_id": gap["application_competency_id"],
                    "current_score": round(
                        float(gap["current_score"]),
                        2,
                    ),
                    "required_score": round(
                        float(gap["required_score"]),
                        2,
                    ),
                    "gap_score": round(
                        float(gap["gap"]),
                        2,
                    ),
                    "gap_priority_score": round(float(gap["priority_score"]), 4) if gap["priority_score"] is not None else None,
                    "gap_priority": (
                        "High" if gap["priority_score"] is not None and gap["priority_score"] >= 80
                        else "Medium" if gap["priority_score"] is not None and gap["priority_score"] >= 40
                        else "Low" if gap["priority_score"] is not None and gap["priority_score"] > 0
                        else "No Gap" if gap["priority_score"] is not None
                        else "Unavailable"
                    ),
                    "competency_match": round(
                        competency_match_score,
                        4,
                    ),
                    "gap_priority_normalized": round(
                        gap_priority_score,
                        4,
                    ),
                    "difficulty_match": round(
                        difficulty_score,
                        4,
                    ),
                    "learning_history_score": round(
                        history_score,
                        4,
                    ),
                    "final_score": round(
                        final_score_percentage,
                        2,
                    ),
                    "history_reason": history_reason,
                    "recommendation_reason": reason,
                    "reason": reason,
                    "difficulty_level": str(course_level) if course_level else "Unknown",
                    "duration_hours": duration_hours,
                    "prerequisites": prereq_list,
                    "progress_percent": round(progress_by_course.get(course_id, 0.0), 1),
                }
            )

    # --------------------------------------------------------
    # Remove completed courses
    # --------------------------------------------------------

    recommendations = [
        item
        for item in recommendations
        if item["history_reason"]
        != "Course already completed"
    ]

    # --------------------------------------------------------
    # Sort
    # --------------------------------------------------------

    recommendations.sort(
        key=lambda item: (
            item["final_score"],
            item["gap_priority_score"] if item["gap_priority_score"] is not None else 0.0,
            item["gap_score"],
        ),
        reverse=True,
    )

    # --------------------------------------------------------
    # Deduplicate courses
    #
    # A course can match multiple gaps. For the learner-facing
    # recommendation list, keep the strongest occurrence.
    # --------------------------------------------------------

    unique_recommendations: list[
        dict[str, Any]
    ] = []

    seen_courses: set[str] = set()

    for item in recommendations:

        course_id = str(item["course_id"])

        if course_id in seen_courses:
            continue

        seen_courses.add(course_id)
        unique_recommendations.append(item)

        if len(unique_recommendations) >= max(
            1,
            min(limit, 20),
        ):
            break

    # --------------------------------------------------------
    # Add rank
    # --------------------------------------------------------

    for index, item in enumerate(
        unique_recommendations,
        start=1,
    ):
        item["rank"] = index

    uncovered_gaps = [
        {
            "competency_id": gap["application_competency_id"],
            "competency": gap["competency"],
            "gap_score": round(float(gap["gap"]), 2),
            "gap_priority": (
                "High" if gap["priority_score"] is not None and gap["priority_score"] >= 80
                else "Medium" if gap["priority_score"] is not None and gap["priority_score"] >= 40
                else "Low" if gap["priority_score"] is not None and gap["priority_score"] > 0
                else "No Gap" if gap["priority_score"] is not None
                else "Unavailable"
            ),
        }
        for gap in live_gaps
        if str(gap["application_competency_id"]) not in covered_competency_ids
    ]

    return {
        "learner_id": learner_id,
        "target_role_id": target_role_id,
        "status": "calculated",
        "count": len(unique_recommendations),
        "recommendations": unique_recommendations,
        "source": (
            "StatIQ AI live research methodology"
        ),
        "methodology": {
            "competency_match_weight": 0.40,
            "gap_priority_weight": 0.30,
            "difficulty_match_weight": 0.20,
            "learning_history_weight": 0.10,
        },
        "gap_count": len(live_gaps),
        "uncovered_gaps": uncovered_gaps,
    }
