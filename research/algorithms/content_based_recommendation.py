"""
StatIQ AI - Content-Based Recommendation Baseline

Method B:
    Content/competency similarity based recommendation.

Purpose:
    Recommend courses by comparing learner competency gaps
    with course competency tags.

This method does NOT use:
    - role weight
    - gap priority
    - difficulty matching
    - learning-history weighting

It focuses on similarity between:
    Learner's required competencies
                and
    Course competencies

Output:
    research/data/content_based_recommendation_results.csv
"""

from pathlib import Path
import pandas as pd


# ============================================================
# PATH CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

GAP_FILE = DATA_DIR / "gap_results.csv"
COURSES_FILE = DATA_DIR / "courses.csv"
HISTORY_FILE = DATA_DIR / "learning_history.csv"

OUTPUT_FILE = (
    DATA_DIR /
    "content_based_recommendation_results.csv"
)

TOP_K = 5


# ============================================================
# VALIDATION
# ============================================================

def validate_file(path):
    if not path.exists():
        raise FileNotFoundError(
            f"\nRequired file not found:\n{path}"
        )


def validate_columns(df, required_columns, file_name):

    missing = [
        column
        for column in required_columns
        if column not in df.columns
    ]

    if missing:
        raise ValueError(
            f"\nMissing columns in {file_name}: {missing}\n"
            f"Available columns: {list(df.columns)}"
        )


# ============================================================
# COURSE COMPETENCY PARSER
# ============================================================

def parse_competencies(value):
    """
    Convert competency_tags into a list.

    Supports:
        STAT001
        STAT001|STAT002
        STAT001,STAT002
        STAT001;STAT002
    """

    value = str(value).strip()

    for separator in ["|", ",", ";"]:

        if separator in value:

            return [
                item.strip()
                for item in value.split(separator)
                if item.strip()
            ]

    return [value]


# ============================================================
# SIMILARITY CALCULATION
# ============================================================

def calculate_similarity(
    gap_competencies,
    course_competencies
):
    """
    Calculate Jaccard-style competency similarity.

    Formula:

        Similarity =
        Intersection / Union

    Example:

        Learner:
        {STAT001, STAT006}

        Course:
        {STAT001, STAT002}

        Intersection = {STAT001}
        Union = {STAT001, STAT002, STAT006}

        Similarity = 1 / 3
    """

    learner_set = set(gap_competencies)
    course_set = set(course_competencies)

    if not learner_set or not course_set:
        return 0.0

    intersection = learner_set.intersection(
        course_set
    )

    union = learner_set.union(
        course_set
    )

    return len(intersection) / len(union)


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Content-Based Recommendation")
    print("=" * 70)

    # --------------------------------------------------------
    # Validate files
    # --------------------------------------------------------

    validate_file(GAP_FILE)
    validate_file(COURSES_FILE)
    validate_file(HISTORY_FILE)

    # --------------------------------------------------------
    # Load data
    # --------------------------------------------------------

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
            "competency_id",
            "competency",
            "gap"
        ],
        "gap_results.csv"
    )

    validate_columns(
        courses_df,
        [
            "course_id",
            "title",
            "competency_tags",
            "level"
        ],
        "courses.csv"
    )

    validate_columns(
        history_df,
        [
            "learner_id",
            "course_id",
            "completion"
        ],
        "learning_history.csv"
    )

    print(
        f"\nGap records   : {len(gap_df)}"
    )

    print(
        f"Courses       : {len(courses_df)}"
    )

    # --------------------------------------------------------
    # Generate recommendations
    # --------------------------------------------------------

    results = []

    for learner_id, learner_gaps in (
        gap_df.groupby("learner_id")
    ):

        # Only competencies where learner actually
        # has a measurable gap.
        learner_gaps = learner_gaps[
            learner_gaps["gap"] > 0
        ]

        if learner_gaps.empty:
            continue

        # ----------------------------------------------------
        # Competencies that need improvement
        # ----------------------------------------------------

        gap_competencies = (
            learner_gaps["competency_id"]
            .astype(str)
            .str.strip()
            .tolist()
        )

        # ----------------------------------------------------
        # Courses already completed
        # ----------------------------------------------------

        learner_history = history_df[
            history_df["learner_id"].astype(str)
            ==
            str(learner_id)
        ]

        completed_courses = learner_history[
            learner_history["completion"]
            .astype(str)
            .str.lower()
            .isin(
                [
                    "1",
                    "true",
                    "yes",
                    "completed",
                    "complete",
                    "100",
                    "100.0"
                ]
            )
        ]["course_id"].astype(str).tolist()

        # ----------------------------------------------------
        # Score every available course
        # ----------------------------------------------------

        learner_results = []

        for _, course in courses_df.iterrows():

            course_competencies = parse_competencies(
                course["competency_tags"]
            )

            similarity = calculate_similarity(
                gap_competencies,
                course_competencies
            )

            # Skip courses that have no relation
            # to learner's competency gaps.
            if similarity <= 0:
                continue

            # ------------------------------------------------
            # Find matching competency gaps
            # ------------------------------------------------

            matched_competencies = (
                set(gap_competencies)
                .intersection(
                    set(course_competencies)
                )
            )

            matched_names = []

            for competency_id in matched_competencies:

                matching_rows = learner_gaps[
                    learner_gaps["competency_id"]
                    .astype(str)
                    ==
                    str(competency_id)
                ]

                for _, row in matching_rows.iterrows():
                    matched_names.append(
                        row["competency"]
                    )

            # ------------------------------------------------
            # History status
            # ------------------------------------------------

            if str(course["course_id"]) in completed_courses:

                history_status = "Completed"

            else:

                history_status = "Not completed"

            learner_results.append(
                {
                    "learner_id":
                        learner_id,

                    "course_id":
                        course["course_id"],

                    "course_title":
                        course["title"],

                    "course_competency_id":
                        course["competency_tags"],

                    "course_level":
                        course["level"],

                    "matched_competencies":
                        ", ".join(
                            sorted(
                                set(matched_names)
                            )
                        ),

                    "similarity_score":
                        round(
                            similarity,
                            4
                        ),

                    "history_status":
                        history_status,

                    "method":
                        "Content-Based",

                    "reason":
                        "Course selected because its competency "
                        "content matches the learner's identified "
                        "competency gaps."
                }
            )

        # ----------------------------------------------------
        # Rank courses
        # ----------------------------------------------------

        learner_results = sorted(
            learner_results,
            key=lambda x: x["similarity_score"],
            reverse=True
        )

        # ----------------------------------------------------
        # Remove completed courses
        # ----------------------------------------------------

        learner_results = [
            result
            for result in learner_results
            if result["history_status"]
            != "Completed"
        ]

        # ----------------------------------------------------
        # Keep Top K
        # ----------------------------------------------------

        learner_results = learner_results[:TOP_K]

        # ----------------------------------------------------
        # Assign rank
        # ----------------------------------------------------

        for rank, result in enumerate(
            learner_results,
            start=1
        ):

            result["recommendation_rank"] = rank

            results.append(result)

    # --------------------------------------------------------
    # Create DataFrame
    # --------------------------------------------------------

    results_df = pd.DataFrame(results)

    if results_df.empty:

        print(
            "\nNo content-based recommendations generated."
        )

        return

    # --------------------------------------------------------
    # Save output
    # --------------------------------------------------------

    results_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # --------------------------------------------------------
    # Display summary
    # --------------------------------------------------------

    print(
        f"\nOutput file created:"
        f"\n{OUTPUT_FILE}"
    )

    print(
        f"\nTotal recommendations:"
        f" {len(results_df)}"
    )

    print(
        f"Learners covered:"
        f" {results_df['learner_id'].nunique()}"
    )

    # --------------------------------------------------------
    # Display recommendations
    # --------------------------------------------------------

    print("\n" + "-" * 70)
    print("CONTENT-BASED RECOMMENDATIONS")
    print("-" * 70)

    for learner_id, learner_data in (
        results_df.groupby("learner_id")
    ):

        print(
            f"\nLearner: {learner_id}"
        )

        print(
            learner_data[
                [
                    "recommendation_rank",
                    "course_id",
                    "course_title",
                    "matched_competencies",
                    "similarity_score"
                ]
            ].to_string(index=False)
        )

    print("\n" + "=" * 70)
    print("CONTENT-BASED RECOMMENDATION COMPLETED")
    print("=" * 70)


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()