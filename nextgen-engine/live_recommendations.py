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
) -> dict[str, Any]:

    if courses_df.empty:
        return {
            "learner_id": learner_id,
            "count": 0,
            "recommendations": [],
            "source": "StatIQ AI live research methodology",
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
            item.get("competencyId", "")
        ).strip()

        if not application_id:
            continue

        requested_research_id = str(
            item.get("researchCompetencyId", "")
        ).strip()
        research_id = requested_research_id or APPLICATION_TO_RESEARCH.get(
            application_id
        )

        # Production MySQL competency IDs may be UUIDs rather than the demo
        # application's c-* IDs. Accept only IDs present in the checked-in
        # research metadata so the application mapping remains bounded.
        if not research_id or research_id not in metadata:
            continue

        try:
            current_score = float(
                item.get("currentScore", 0) or 0
            )
        except (TypeError, ValueError):
            current_score = 0.0

        try:
            required_score = float(
                item.get("requiredScore", 0) or 0
            )
        except (TypeError, ValueError):
            required_score = 0.0

        try:
            role_weight = float(
                item.get("roleWeight", 0) or 0
            )
        except (TypeError, ValueError):
            role_weight = 0.0

        gap = max(
            0.0,
            required_score - current_score,
        )

        if gap <= 0:
            continue

        importance = metadata.get(
            research_id,
            {},
        ).get("importance", 1.0)

        priority_score = calculate_priority_score(
            gap=gap,
            role_weight=role_weight,
            importance=importance,
        )

        competency_name = metadata.get(
            research_id,
            {},
        ).get(
            "name",
            item.get(
                "competency",
                application_id,
            ),
        )

        live_gaps.append(
            {
                "application_competency_id": application_id,
                "research_competency_id": research_id,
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
        return {
            "learner_id": learner_id,
            "count": 0,
            "recommendations": [],
            "source": "StatIQ AI live research methodology",
            "message": (
                "No measurable competency gaps were found "
                "for the learner's target role."
            ),
        }

    # --------------------------------------------------------
    # Normalize priority across this learner's gaps
    # --------------------------------------------------------

    priority_values = [
        float(item["priority_score"])
        for item in live_gaps
    ]

    priority_min = min(priority_values)
    priority_max = max(priority_values)

    recommendations: list[dict[str, Any]] = []

    # --------------------------------------------------------
    # Score every course against every live gap
    # --------------------------------------------------------

    for gap in live_gaps:

        for _, course in courses_df.iterrows():

            competency_match_score = competency_match(
                course,
                gap["research_competency_id"],
            )

            gap_priority_score = normalize(
                float(gap["priority_score"]),
                priority_min,
                priority_max,
            )

            difficulty_score = calculate_difficulty_match(
                course.get("level"),
                float(gap["current_score"]),
            )

            history_score, history_reason = (
                calculate_learning_history_score(
                    learning_history,
                    str(course["course_id"]),
                )
            )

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
                float(gap["priority_score"]),
                difficulty_score,
                history_score,
                history_reason,
            )

            recommendations.append(
                {
                    "course_id": str(
                        course["course_id"]
                    ),
                    "course_title": str(
                        course["title"]
                    ),
                    "competency": gap["competency"],
                    "research_competency_id": gap[
                        "research_competency_id"
                    ],
                    "application_competency_id": gap[
                        "application_competency_id"
                    ],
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
                    "gap_priority_score": round(
                        float(gap["priority_score"]),
                        4,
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
            item["gap_priority_score"],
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

    return {
        "learner_id": learner_id,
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
    }
