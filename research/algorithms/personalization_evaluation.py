"""
StatIQ AI - Personalization / Gap Alignment Evaluation

Purpose:
    Evaluate whether each recommendation method targets the
    learner's actual competency gaps.

Methods:
    Method A - Generic
    Method B - Content-Based
    Method C - Proposed StatIQ

Unlike the role-relevance evaluation, this experiment does NOT
use relevance_ground_truth.csv.

Instead, it uses:
    gap_results.csv
        -> learner-specific competency gaps

    courses.csv
        -> authoritative course -> competency mapping

    recommendation result files
        -> ranked recommendations

Metrics:
    Gap Alignment@1
    Gap Alignment@3
    Gap Alignment@5
    High-Priority Gap Coverage@1
    High-Priority Gap Coverage@3
    High-Priority Gap Coverage@5
    Average Recommended Gap@1
    Average Recommended Gap@3
    Average Recommended Gap@5

Interpretation:
    Gap Alignment measures whether recommended courses target
    competencies where the learner currently has a measurable gap.

    High-Priority Gap Coverage measures whether recommendations
    target the learner's highest-priority competency gaps.

    Average Recommended Gap measures the average size of the
    learner's competency gap represented by recommended courses.

Important:
    This experiment evaluates personalization/gap targeting.
    It does not measure actual learning improvement.
"""

from pathlib import Path

import pandas as pd


# ============================================================
# PATHS
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

GAP_FILE = DATA_DIR / "gap_results.csv"

COURSES_FILE = DATA_DIR / "courses.csv"

GENERIC_FILE = (
    DATA_DIR /
    "generic_recommendation_results.csv"
)

CONTENT_FILE = (
    DATA_DIR /
    "content_based_recommendation_results.csv"
)

PROPOSED_FILE = (
    DATA_DIR /
    "recommendation_results.csv"
)

OUTPUT_FILE = (
    DATA_DIR /
    "personalization_evaluation.csv"
)

SUMMARY_FILE = (
    DATA_DIR /
    "personalization_evaluation_summary.csv"
)


# ============================================================
# CONFIGURATION
# ============================================================

K_VALUES = [1, 3, 5]

# A competency with gap > 0 is considered an actual gap.
MIN_GAP = 0

# Priority level used for high-priority gap analysis.
HIGH_PRIORITY_LEVELS = {
    "High"
}


# ============================================================
# VALIDATION
# ============================================================

def validate_file(path):
    """
    Check whether a required file exists.
    """

    if not path.exists():

        raise FileNotFoundError(
            f"\nRequired file not found:\n{path}"
        )


def validate_columns(
    dataframe,
    required_columns,
    file_name
):
    """
    Validate required columns.
    """

    missing = [
        column
        for column in required_columns
        if column not in dataframe.columns
    ]

    if missing:

        raise ValueError(
            f"\nMissing columns in {file_name}: "
            f"{missing}\n"
            f"Available columns: "
            f"{list(dataframe.columns)}"
        )


# ============================================================
# COURSE COMPETENCY MAP
# ============================================================

def build_course_competency_map(
    courses_df
):
    """
    Build authoritative:

        course_id -> competency IDs

    from courses.csv.
    """

    mapping = {}

    for _, row in courses_df.iterrows():

        course_id = str(
            row["course_id"]
        ).strip()

        value = str(
            row["competency_tags"]
        ).strip()

        if not course_id:
            continue

        if not value:
            continue

        competencies = []

        # Support possible multi-tag formats.
        for separator in [
            "|",
            ",",
            ";"
        ]:

            if separator in value:

                competencies = [
                    item.strip()
                    for item in value.split(
                        separator
                    )
                    if item.strip()
                ]

                break

        else:

            competencies = [
                value
            ]

        mapping[
            course_id
        ] = competencies

    return mapping


# ============================================================
# PREPARE RECOMMENDATIONS
# ============================================================

def prepare_recommendations(
    dataframe
):
    """
    Return:

        learner_id ->
        ranked list of course IDs
    """

    result = {}

    for learner_id, group in (
        dataframe.groupby(
            "learner_id"
        )
    ):

        group = group.sort_values(
            "recommendation_rank"
        )

        result[
            str(learner_id)
        ] = (
            group[
                "course_id"
            ]
            .astype(str)
            .tolist()
        )

    return result


# ============================================================
# PREPARE LEARNER GAPS
# ============================================================

def prepare_learner_gaps(
    gap_df
):
    """
    Build learner-specific gap information.

    Returns:

        {
            learner_id: {
                competency_id: {
                    gap,
                    priority_score,
                    priority_level
                }
            }
        }
    """

    learner_gaps = {}

    for learner_id, group in (
        gap_df.groupby(
            "learner_id"
        )
    ):

        learner_id = str(
            learner_id
        )

        learner_gaps[
            learner_id
        ] = {}

        for _, row in group.iterrows():

            competency_id = str(
                row["competency_id"]
            ).strip()

            gap = float(
                row["gap"]
            )

            priority_score = float(
                row["priority_score"]
            )

            priority_level = str(
                row["priority_level"]
            ).strip()

            # Only competencies with a real
            # measurable gap are included.
            if gap > MIN_GAP:

                learner_gaps[
                    learner_id
                ][
                    competency_id
                ] = {
                    "gap": gap,
                    "priority_score": priority_score,
                    "priority_level": priority_level
                }

    return learner_gaps


# ============================================================
# COURSE GAP INFORMATION
# ============================================================

def get_course_gap_values(
    course_id,
    learner_gap_data,
    course_competencies
):
    """
    Return the learner's gap values represented by a course.

    A course may theoretically contain multiple competencies.

    Returns:

        matched_competencies
        gap_values
        priority_scores
        high_priority_matches
    """

    competencies = course_competencies.get(
        str(course_id),
        []
    )

    matched_competencies = []

    gap_values = []

    priority_scores = []

    high_priority_matches = []

    for competency_id in competencies:

        competency_id = str(
            competency_id
        ).strip()

        if competency_id not in learner_gap_data:
            continue

        gap_info = learner_gap_data[
            competency_id
        ]

        matched_competencies.append(
            competency_id
        )

        gap_values.append(
            gap_info["gap"]
        )

        priority_scores.append(
            gap_info["priority_score"]
        )

        if (
            gap_info["priority_level"]
            in HIGH_PRIORITY_LEVELS
        ):
            high_priority_matches.append(
                competency_id
            )

    return (
        matched_competencies,
        gap_values,
        priority_scores,
        high_priority_matches
    )


# ============================================================
# GAP ALIGNMENT
# ============================================================

def calculate_gap_alignment(
    recommendations,
    learner_gap_data,
    course_competencies,
    k
):
    """
    Calculate the proportion of recommendations that
    target an actual learner competency gap.

    Example:

        Top 5 recommendations

        3 target actual gaps

        Gap Alignment@5 = 3 / 5 = 0.60
    """

    top_k = recommendations[:k]

    if not top_k:

        return 0.0

    aligned = 0

    for course_id in top_k:

        competencies = course_competencies.get(
            str(course_id),
            []
        )

        if any(
            competency in learner_gap_data
            for competency in competencies
        ):

            aligned += 1

    return (
        aligned /
        len(top_k)
    )


# ============================================================
# HIGH-PRIORITY GAP COVERAGE
# ============================================================

def calculate_high_priority_coverage(
    recommendations,
    learner_gap_data,
    course_competencies,
    k
):
    """
    Calculate how many high-priority competency gaps
    are covered by the top-k recommendations.

    Example:

        Learner has 2 high-priority gaps.

        Top 5 recommendations cover both.

        Coverage = 2 / 2 = 1.0
    """

    high_priority_gaps = {
        competency_id
        for competency_id, gap_info
        in learner_gap_data.items()
        if (
            gap_info["priority_level"]
            in HIGH_PRIORITY_LEVELS
        )
    }

    if not high_priority_gaps:

        return 0.0

    covered = set()

    for course_id in recommendations[:k]:

        competencies = course_competencies.get(
            str(course_id),
            []
        )

        covered.update(
            set(competencies).intersection(
                high_priority_gaps
            )
        )

    return (
        len(covered) /
        len(high_priority_gaps)
    )


# ============================================================
# AVERAGE RECOMMENDED GAP
# ============================================================

def calculate_average_recommended_gap(
    recommendations,
    learner_gap_data,
    course_competencies,
    k
):
    """
    Calculate the average competency-gap magnitude
    represented by the top-k recommendations.

    Courses that do not target an actual gap contribute
    0 to this metric.
    """

    top_k = recommendations[:k]

    if not top_k:

        return 0.0

    course_gap_values = []

    for course_id in top_k:

        (
            matched_competencies,
            gap_values,
            priority_scores,
            high_priority_matches
        ) = get_course_gap_values(
            course_id,
            learner_gap_data,
            course_competencies
        )

        if gap_values:

            # If a course has multiple matched competencies,
            # use the maximum gap represented by that course.
            course_gap_values.append(
                max(gap_values)
            )

        else:

            course_gap_values.append(
                0.0
            )

    return (
        sum(course_gap_values) /
        len(course_gap_values)
    )


# ============================================================
# EVALUATE ONE METHOD
# ============================================================

def evaluate_method(
    method_name,
    recommendation_df,
    learner_gaps,
    course_competencies
):
    """
    Evaluate one recommendation method
    across all learners.
    """

    print(
        f"\nEvaluating {method_name}..."
    )

    recommendations = (
        prepare_recommendations(
            recommendation_df
        )
    )

    rows = []

    learners = sorted(
        learner_gaps.keys()
    )

    for learner_id in learners:

        learner_gap_data = learner_gaps.get(
            learner_id,
            {}
        )

        learner_recommendations = (
            recommendations.get(
                learner_id,
                []
            )
        )

        # ----------------------------------------------------
        # Metrics
        # ----------------------------------------------------

        for k in K_VALUES:

            gap_alignment = (
                calculate_gap_alignment(
                    learner_recommendations,
                    learner_gap_data,
                    course_competencies,
                    k
                )
            )

            high_priority_coverage = (
                calculate_high_priority_coverage(
                    learner_recommendations,
                    learner_gap_data,
                    course_competencies,
                    k
                )
            )

            average_recommended_gap = (
                calculate_average_recommended_gap(
                    learner_recommendations,
                    learner_gap_data,
                    course_competencies,
                    k
                )
            )

            rows.append(
                {
                    "method":
                        method_name,

                    "learner_id":
                        learner_id,

                    "k":
                        k,

                    "gap_alignment":
                        round(
                            gap_alignment,
                            4
                        ),

                    "high_priority_gap_coverage":
                        round(
                            high_priority_coverage,
                            4
                        ),

                    "average_recommended_gap":
                        round(
                            average_recommended_gap,
                            4
                        )
                }
            )

    return pd.DataFrame(
        rows
    )


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print(
        "StatIQ AI - Personalization / Gap Alignment Evaluation"
    )
    print("=" * 70)

    # --------------------------------------------------------
    # Validate files
    # --------------------------------------------------------

    validate_file(
        GAP_FILE
    )

    validate_file(
        COURSES_FILE
    )

    validate_file(
        GENERIC_FILE
    )

    validate_file(
        CONTENT_FILE
    )

    validate_file(
        PROPOSED_FILE
    )

    # --------------------------------------------------------
    # Load
    # --------------------------------------------------------

    gap_df = pd.read_csv(
        GAP_FILE
    )

    courses_df = pd.read_csv(
        COURSES_FILE
    )

    generic_df = pd.read_csv(
        GENERIC_FILE
    )

    content_df = pd.read_csv(
        CONTENT_FILE
    )

    proposed_df = pd.read_csv(
        PROPOSED_FILE
    )

    # --------------------------------------------------------
    # Validate gap dataset
    # --------------------------------------------------------

    validate_columns(
        gap_df,
        [
            "learner_id",
            "competency_id",
            "gap",
            "priority_score",
            "priority_level"
        ],
        "gap_results.csv"
    )

    # --------------------------------------------------------
    # Validate courses
    # --------------------------------------------------------

    validate_columns(
        courses_df,
        [
            "course_id",
            "title",
            "competency_tags",
            "level",
            "duration_hours",
            "type"
        ],
        "courses.csv"
    )

    # --------------------------------------------------------
    # Validate recommendation files
    # --------------------------------------------------------

    for dataframe, filename in [

        (
            generic_df,
            "generic_recommendation_results.csv"
        ),

        (
            content_df,
            "content_based_recommendation_results.csv"
        ),

        (
            proposed_df,
            "recommendation_results.csv"
        )

    ]:

        validate_columns(
            dataframe,
            [
                "learner_id",
                "course_id",
                "recommendation_rank"
            ],
            filename
        )

    # --------------------------------------------------------
    # Build datasets
    # --------------------------------------------------------

    learner_gaps = (
        prepare_learner_gaps(
            gap_df
        )
    )

    course_competencies = (
        build_course_competency_map(
            courses_df
        )
    )

    print(
        f"\nLearners with gap data:"
        f" {len(learner_gaps)}"
    )

    print(
        f"Courses in competency map:"
        f" {len(course_competencies)}"
    )

    # --------------------------------------------------------
    # Evaluate methods
    # --------------------------------------------------------

    generic_results = evaluate_method(
        "Generic",
        generic_df,
        learner_gaps,
        course_competencies
    )

    content_results = evaluate_method(
        "Content-Based",
        content_df,
        learner_gaps,
        course_competencies
    )

    proposed_results = evaluate_method(
        "Proposed StatIQ",
        proposed_df,
        learner_gaps,
        course_competencies
    )

    # --------------------------------------------------------
    # Combine
    # --------------------------------------------------------

    evaluation_df = pd.concat(
        [
            generic_results,
            content_results,
            proposed_results
        ],
        ignore_index=True
    )

    # --------------------------------------------------------
    # Save detailed results
    # --------------------------------------------------------

    evaluation_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # --------------------------------------------------------
    # Summary
    # --------------------------------------------------------

    summary_df = (
        evaluation_df
        .groupby(
            [
                "method",
                "k"
            ]
        )[
            [
                "gap_alignment",
                "high_priority_gap_coverage",
                "average_recommended_gap"
            ]
        ]
        .mean()
        .reset_index()
    )

    summary_df.to_csv(
        SUMMARY_FILE,
        index=False
    )

    # --------------------------------------------------------
    # Display
    # --------------------------------------------------------

    print("\n" + "=" * 70)
    print(
        "PERSONALIZATION EVALUATION RESULTS"
    )
    print("=" * 70)

    print(
        summary_df.to_string(
            index=False
        )
    )

    # --------------------------------------------------------
    # Additional interpretation information
    # --------------------------------------------------------

    print("\n" + "-" * 70)
    print("METRIC INTERPRETATION")
    print("-" * 70)

    print(
        "\nGap Alignment:"
        "\n  Proportion of recommended courses that"
        "\n  target an actual learner competency gap."
    )

    print(
        "\nHigh-Priority Gap Coverage:"
        "\n  Proportion of the learner's High-priority"
        "\n  competency gaps covered by recommendations."
    )

    print(
        "\nAverage Recommended Gap:"
        "\n  Average size of the learner competency gap"
        "\n  targeted by recommended courses."
    )

    # --------------------------------------------------------
    # Output files
    # --------------------------------------------------------

    print("\n" + "-" * 70)
    print("OUTPUT FILES")
    print("-" * 70)

    print(
        f"\nDetailed:"
        f"\n{OUTPUT_FILE}"
    )

    print(
        f"\nSummary:"
        f"\n{SUMMARY_FILE}"
    )

    print("\n" + "=" * 70)
    print(
        "PERSONALIZATION EVALUATION COMPLETED"
    )
    print("=" * 70)


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()