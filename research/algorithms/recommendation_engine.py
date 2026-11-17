"""
StatIQ AI - Competency-Aware Recommendation Engine

Purpose:
    Generate personalized course recommendations based on:
    1. Learner competency gaps
    2. Gap priority
    3. Competency match
    4. Difficulty match
    5. Learning history

Input files:
    research/data/gap_results.csv
    research/data/courses.csv
    research/data/learning_history.csv

Output:
    research/data/recommendation_results.csv

This is the proposed deterministic recommendation method.
No external API or LLM is required.
"""

from pathlib import Path
import pandas as pd
import numpy as np


# ============================================================
# PATH CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

GAP_FILE = DATA_DIR / "gap_results.csv"
COURSES_FILE = DATA_DIR / "courses.csv"
HISTORY_FILE = DATA_DIR / "learning_history.csv"

OUTPUT_FILE = DATA_DIR / "recommendation_results.csv"


# ============================================================
# CONFIGURATION
# ============================================================

TOP_K = 5

# Weights for the proposed recommendation model.
#
# Competency Match:
#     Does the course directly address a competency gap?
#
# Gap Priority:
#     How important is the learner's competency gap?
#
# Difficulty Match:
#     Is the course difficulty appropriate for the learner?
#
# Learning History:
#     Has the learner already taken/completed this course?
#
WEIGHTS = {
    "competency_match": 0.40,
    "gap_priority": 0.30,
    "difficulty_match": 0.20,
    "learning_history": 0.10,
}


# ============================================================
# UTILITY FUNCTIONS
# ============================================================

def validate_file(path: Path):
    """Check whether an input file exists."""
    if not path.exists():
        raise FileNotFoundError(
            f"\nRequired file not found:\n{path}\n"
        )


def validate_columns(df, required_columns, file_name):
    """Check whether required columns exist."""
    missing = [
        column for column in required_columns
        if column not in df.columns
    ]

    if missing:
        raise ValueError(
            f"\nMissing columns in {file_name}: {missing}\n"
            f"Available columns: {list(df.columns)}\n"
        )


def normalize(value, minimum, maximum):
    """
    Normalize a numeric value to 0-1.

    Formula:
        (value - min) / (max - min)
    """
    if maximum == minimum:
        return 0.0

    return (value - minimum) / (maximum - minimum)


# ============================================================
# DIFFICULTY MATCHING
# ============================================================

def target_course_level(current_score):
    """
    Determine the recommended course difficulty
    from the learner's current competency score.

    Current score:
        < 50  -> Beginner
        < 70  -> Intermediate
        >= 70 -> Advanced
    """

    if current_score < 50:
        return "Beginner"

    elif current_score < 70:
        return "Intermediate"

    return "Advanced"


def calculate_difficulty_match(course_level, current_score):
    """
    Calculate how well the course difficulty matches
    the learner's current competency level.

    Exact level:
        1.0

    Adjacent level:
        0.6

    Distant level:
        0.2
    """

    recommended_level = target_course_level(current_score)

    levels = {
        "Beginner": 0,
        "Intermediate": 1,
        "Advanced": 2,
    }

    course_level = str(course_level).strip().title()

    # Unknown course level
    if course_level not in levels:
        return 0.5

    distance = abs(
        levels[course_level] -
        levels[recommended_level]
    )

    if distance == 0:
        return 1.0

    elif distance == 1:
        return 0.6

    return 0.2


# ============================================================
# LEARNING HISTORY
# ============================================================

def calculate_learning_history_score(
    history_df,
    learner_id,
    course_id
):
    """
    Calculate learning-history score.

    No history:
        0.50

    Course attempted but incomplete:
        0.80

    Course completed:
        0.10

    Rationale:
        Incomplete learning can indicate an existing learning
        path that may be resumed, while completed courses
        should receive a strong penalty to avoid repetition.
    """

    records = history_df[
        (history_df["learner_id"].astype(str) == str(learner_id))
        &
        (history_df["course_id"].astype(str) == str(course_id))
    ]

    if records.empty:
        return 0.50, "No previous learning history"

    # Check completion values
    completion_values = (
        records["completion"]
        .astype(str)
        .str.lower()
        .str.strip()
    )

    completed_values = {
        "1",
        "true",
        "yes",
        "completed",
        "complete",
        "100",
        "100.0",
    }

    if completion_values.isin(completed_values).any():
        return 0.10, "Course already completed"

    return 0.80, "Course previously attempted but incomplete"


# ============================================================
# COURSE COMPETENCY MATCH
# ============================================================

def competency_match(course, gap):
    """
    Determine whether the course addresses the learner's
    competency gap.

    Exact competency match:
        1.0

    No exact match:
        0.0
    """

    course_competency = str(
        course["competency_tags"]
    ).strip()

    gap_competency = str(
        gap["competency_id"]
    ).strip()

    # Handle multiple competency tags such as:
    # STAT001|STAT002
    # STAT001,STAT002
    # STAT001;STAT002

    separators = ["|", ",", ";"]

    tags = [course_competency]

    for separator in separators:
        if separator in course_competency:
            tags = [
                item.strip()
                for item in course_competency.split(separator)
            ]
            break

    if gap_competency in tags:
        return 1.0

    return 0.0


# ============================================================
# RECOMMENDATION REASON
# ============================================================

def generate_reason(
    competency_match_score,
    gap_score,
    priority_score,
    difficulty_score,
    history_score,
    history_reason,
):
    """
    Generate a human-readable explanation
    for the recommendation.
    """

    reasons = []

    if competency_match_score == 1.0:
        reasons.append("directly addresses the competency gap")

    if gap_score >= 30:
        reasons.append("the learner has a significant skill gap")

    elif gap_score > 0:
        reasons.append("the learner has a measurable skill gap")

    if priority_score >= 100:
        reasons.append("the gap has high priority")

    if difficulty_score == 1.0:
        reasons.append("course difficulty matches the learner's level")

    elif difficulty_score == 0.6:
        reasons.append("course difficulty is reasonably close to the learner's level")

    if history_score == 0.80:
        reasons.append("the learner previously started but did not complete it")

    elif history_score == 0.50:
        reasons.append("the learner has no previous history with this course")

    elif history_score == 0.10:
        reasons.append("course completion history reduces its recommendation priority")

    if not reasons:
        reasons.append("course has some relevance to the learner profile")

    return "; ".join(reasons)


# ============================================================
# MAIN RECOMMENDATION ENGINE
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Competency-Aware Recommendation Engine")
    print("=" * 70)

    # --------------------------------------------------------
    # Validate input files
    # --------------------------------------------------------

    validate_file(GAP_FILE)
    validate_file(COURSES_FILE)
    validate_file(HISTORY_FILE)

    # --------------------------------------------------------
    # Load datasets
    # --------------------------------------------------------

    print("\nLoading datasets...")

    gap_df = pd.read_csv(GAP_FILE)
    courses_df = pd.read_csv(COURSES_FILE)
    history_df = pd.read_csv(HISTORY_FILE)

    # --------------------------------------------------------
    # Validate columns
    # --------------------------------------------------------

    validate_columns(
        gap_df,
        [
            "learner_id",
            "role",
            "competency_id",
            "competency",
            "required_score",
            "current_score",
            "gap",
            "priority_score",
        ],
        "gap_results.csv",
    )

    validate_columns(
        courses_df,
        [
            "course_id",
            "title",
            "competency_tags",
            "level",
        ],
        "courses.csv",
    )

    validate_columns(
        history_df,
        [
            "learner_id",
            "course_id",
            "completion",
        ],
        "learning_history.csv",
    )

    print(f"Gap records       : {len(gap_df)}")
    print(f"Course records     : {len(courses_df)}")
    print(f"History records    : {len(history_df)}")

    # --------------------------------------------------------
    # Clean numeric columns
    # --------------------------------------------------------

    numeric_gap_columns = [
        "required_score",
        "current_score",
        "gap",
        "priority_score",
    ]

    for column in numeric_gap_columns:
        gap_df[column] = pd.to_numeric(
            gap_df[column],
            errors="coerce"
        )

    gap_df = gap_df.dropna(
        subset=numeric_gap_columns
    )

    # --------------------------------------------------------
    # Normalize priority scores
    # --------------------------------------------------------

    priority_min = gap_df["priority_score"].min()
    priority_max = gap_df["priority_score"].max()

    # --------------------------------------------------------
    # Generate recommendations
    # --------------------------------------------------------

    recommendations = []

    print("\nGenerating recommendations...")

    for _, gap in gap_df.iterrows():

        learner_id = gap["learner_id"]

        learner_courses = courses_df.copy()

        for _, course in learner_courses.iterrows():

            # ----------------------------------------------
            # 1. Competency Match
            # ----------------------------------------------

            competency_match_score = competency_match(
                course,
                gap
            )

            # ----------------------------------------------
            # 2. Gap Priority
            # ----------------------------------------------

            gap_priority_score = normalize(
                gap["priority_score"],
                priority_min,
                priority_max
            )

            # ----------------------------------------------
            # 3. Difficulty Match
            # ----------------------------------------------

            difficulty_score = calculate_difficulty_match(
                course["level"],
                gap["current_score"]
            )

            # ----------------------------------------------
            # 4. Learning History
            # ----------------------------------------------

            history_score, history_reason = (
                calculate_learning_history_score(
                    history_df,
                    learner_id,
                    course["course_id"]
                )
            )

            # ----------------------------------------------
            # 5. Final Recommendation Score
            # ----------------------------------------------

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

            # Convert to percentage
            final_score_percentage = final_score * 100

            # ----------------------------------------------
            # Recommendation explanation
            # ----------------------------------------------

            reason = generate_reason(
                competency_match_score,
                gap["gap"],
                gap["priority_score"],
                difficulty_score,
                history_score,
                history_reason,
            )

            recommendations.append(
                {
                    "learner_id": learner_id,
                    "role": gap["role"],

                    "competency_id": gap["competency_id"],
                    "competency": gap["competency"],

                    "required_score": gap["required_score"],
                    "current_score": gap["current_score"],
                    "gap_score": gap["gap"],
                    "gap_priority_score": gap["priority_score"],

                    "course_id": course["course_id"],
                    "course_title": course["title"],
                    "course_competency_id": course["competency_tags"],
                    "course_level": course["level"],

                    "competency_match": round(
                        competency_match_score,
                        4
                    ),

                    "gap_priority_normalized": round(
                        gap_priority_score,
                        4
                    ),

                    "difficulty_match": round(
                        difficulty_score,
                        4
                    ),

                    "learning_history_score": round(
                        history_score,
                        4
                    ),

                    "final_score": round(
                        final_score_percentage,
                        2
                    ),

                    "history_reason": history_reason,

                    "recommendation_reason": reason,
                }
            )

    # --------------------------------------------------------
    # Convert to DataFrame
    # --------------------------------------------------------

    recommendations_df = pd.DataFrame(
        recommendations
    )

    if recommendations_df.empty:
        print("\nNo recommendations generated.")
        return

    # --------------------------------------------------------
    # Remove completed courses
    #
    # Completed courses remain calculated internally so the
    # research model can see their history penalty, but they
    # are excluded from the final learner recommendations.
    # --------------------------------------------------------

    recommendations_df = recommendations_df[
        recommendations_df["history_reason"]
        != "Course already completed"
    ].copy()

    # --------------------------------------------------------
    # Sort recommendations
    # --------------------------------------------------------

    recommendations_df = recommendations_df.sort_values(
        by=[
            "learner_id",
            "final_score",
            "gap_priority_score",
        ],
        ascending=[
            True,
            False,
            False,
        ],
    )

    # --------------------------------------------------------
    # Keep Top-K recommendations per learner
    # --------------------------------------------------------

    recommendations_df[
        "recommendation_rank"
    ] = (
        recommendations_df
        .groupby("learner_id")
        .cumcount()
        + 1
    )

    recommendations_df = recommendations_df[
        recommendations_df["recommendation_rank"] <= TOP_K
    ].copy()

    # --------------------------------------------------------
    # Save output
    # --------------------------------------------------------

    recommendations_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # --------------------------------------------------------
    # Display summary
    # --------------------------------------------------------

    print("\n" + "=" * 70)
    print("RECOMMENDATION ENGINE COMPLETED")
    print("=" * 70)

    print(
        f"\nOutput file:\n{OUTPUT_FILE}"
    )

    print(
        f"\nTotal recommendations generated: "
        f"{len(recommendations_df)}"
    )

    print(
        f"Learners covered: "
        f"{recommendations_df['learner_id'].nunique()}"
    )

    # --------------------------------------------------------
    # Display recommendations learner-wise
    # --------------------------------------------------------

    print("\n" + "-" * 70)
    print("TOP RECOMMENDATIONS")
    print("-" * 70)

    for learner_id, learner_data in (
        recommendations_df
        .groupby("learner_id")
    ):

        print(f"\nLearner: {learner_id}")

        display_columns = [
            "recommendation_rank",
            "course_id",
            "course_title",
            "competency",
            "gap_score",
            "final_score",
        ]

        print(
            learner_data[
                display_columns
            ].to_string(index=False)
        )

    print("\n" + "=" * 70)
    print("Research model formula")
    print("=" * 70)

    print(
        "\nFinal Score = "
        "(0.40 × Competency Match) + "
        "(0.30 × Gap Priority) + "
        "(0.20 × Difficulty Match) + "
        "(0.10 × Learning History)"
    )

    print("\nRecommendation file created successfully.")


# ============================================================
# PROGRAM ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()