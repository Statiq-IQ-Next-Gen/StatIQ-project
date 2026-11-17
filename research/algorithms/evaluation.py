"""
StatIQ AI - Recommendation Evaluation

Evaluates:

    Method A - Generic
    Method B - Content-Based
    Method C - Proposed StatIQ

IMPORTANT:
    Recommendation relevance is determined from
    relevance_ground_truth.csv.

    Course competency metadata is determined from
    courses.csv, which is the authoritative course dataset.

Metrics:
    Precision@K
    Recall@K
    NDCG@K
    Competency Coverage

Inputs:
    relevance_ground_truth.csv
    courses.csv
    generic_recommendation_results.csv
    content_based_recommendation_results.csv
    recommendation_results.csv

Outputs:
    recommendation_evaluation.csv
    recommendation_evaluation_summary.csv
"""

from pathlib import Path
import math

import pandas as pd


# ============================================================
# PATHS
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

GROUND_TRUTH_FILE = DATA_DIR / "relevance_ground_truth.csv"

COURSES_FILE = DATA_DIR / "courses.csv"

GENERIC_FILE = DATA_DIR / "generic_recommendation_results.csv"

CONTENT_FILE = DATA_DIR / "content_based_recommendation_results.csv"

PROPOSED_FILE = DATA_DIR / "recommendation_results.csv"

OUTPUT_FILE = DATA_DIR / "recommendation_evaluation.csv"

SUMMARY_FILE = DATA_DIR / "recommendation_evaluation_summary.csv"


# ============================================================
# CONFIGURATION
# ============================================================

K_VALUES = [1, 3, 5]


# ============================================================
# VALIDATION
# ============================================================

def validate_file(path):
    if not path.exists():
        raise FileNotFoundError(
            f"\nRequired file not found:\n{path}"
        )


def validate_columns(
    dataframe,
    required_columns,
    file_name
):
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
# PRECISION@K
# ============================================================

def precision_at_k(
    recommendations,
    relevant_courses,
    k
):
    top_k = recommendations[:k]

    if not top_k:
        return 0.0

    relevant_count = sum(
        course in relevant_courses
        for course in top_k
    )

    return relevant_count / len(top_k)


# ============================================================
# RECALL@K
# ============================================================

def recall_at_k(
    recommendations,
    relevant_courses,
    k
):
    if not relevant_courses:
        return 0.0

    top_k = recommendations[:k]

    relevant_count = sum(
        course in relevant_courses
        for course in top_k
    )

    return relevant_count / len(relevant_courses)


# ============================================================
# DCG
# ============================================================

def dcg_at_k(
    recommendations,
    relevant_courses,
    k
):
    score = 0.0

    for position, course in enumerate(
        recommendations[:k],
        start=1
    ):
        if course in relevant_courses:
            score += (
                1 /
                math.log2(position + 1)
            )

    return score


# ============================================================
# NDCG@K
# ============================================================

def ndcg_at_k(
    recommendations,
    relevant_courses,
    k
):
    if not relevant_courses:
        return 0.0

    actual_dcg = dcg_at_k(
        recommendations,
        relevant_courses,
        k
    )

    ideal_count = min(
        len(relevant_courses),
        k
    )

    ideal_dcg = sum(
        1 /
        math.log2(position + 1)
        for position in range(
            1,
            ideal_count + 1
        )
    )

    if ideal_dcg == 0:
        return 0.0

    return actual_dcg / ideal_dcg


# ============================================================
# COMPETENCY COVERAGE
# ============================================================

def competency_coverage(
    recommendations,
    course_competencies,
    target_competencies
):
    target_set = set(
        target_competencies
    )

    if not target_set:
        return 0.0

    covered = set()

    for course_id in recommendations:

        course_competencies_for_course = set(
            course_competencies.get(
                str(course_id),
                []
            )
        )

        covered.update(
            course_competencies_for_course.intersection(
                target_set
            )
        )

    return (
        len(covered) /
        len(target_set)
    )


# ============================================================
# PREPARE RECOMMENDATIONS
# ============================================================

def prepare_recommendations(
    dataframe
):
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
# COURSE COMPETENCY MAP
# ============================================================

def build_course_competency_map(
    courses_df
):
    """
    Build the authoritative course -> competency mapping
    directly from courses.csv.

    courses.csv columns:
        course_id
        title
        competency_tags
        level
        duration_hours
        type
    """

    mapping = {}

    for _, row in courses_df.iterrows():

        course_id = str(
            row["course_id"]
        ).strip()

        value = str(
            row["competency_tags"]
        ).strip()

        if not course_id or not value:
            continue

        competencies = []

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
# EVALUATE ONE METHOD
# ============================================================

def evaluate_method(
    method_name,
    recommendation_df,
    ground_truth_df,
    course_competencies
):

    print(
        f"\nEvaluating {method_name}..."
    )

    recommendations = (
        prepare_recommendations(
            recommendation_df
        )
    )

    rows = []

    learners = (
        ground_truth_df[
            "learner_id"
        ]
        .astype(str)
        .unique()
    )

    for learner_id in learners:

        # ----------------------------------------------------
        # Independent ground truth
        # ----------------------------------------------------

        learner_truth = (
            ground_truth_df[
                ground_truth_df[
                    "learner_id"
                ].astype(str)
                ==
                learner_id
            ]
        )

        relevant_courses = set(
            learner_truth[
                learner_truth[
                    "relevant"
                ] == 1
            ][
                "course_id"
            ]
            .astype(str)
            .tolist()
        )

        # ----------------------------------------------------
        # Role competencies
        # ----------------------------------------------------

        target_competencies = set()

        for _, row in learner_truth.iterrows():

            role_competencies = str(
                row[
                    "role_competencies"
                ]
            )

            if role_competencies:

                for competency in (
                    role_competencies.split("|")
                ):

                    competency = (
                        competency.strip()
                    )

                    if competency:

                        target_competencies.add(
                            competency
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

            precision = precision_at_k(
                learner_recommendations,
                relevant_courses,
                k
            )

            recall = recall_at_k(
                learner_recommendations,
                relevant_courses,
                k
            )

            ndcg = ndcg_at_k(
                learner_recommendations,
                relevant_courses,
                k
            )

            coverage = competency_coverage(
                learner_recommendations[:k],
                course_competencies,
                target_competencies
            )

            rows.append(
                {
                    "method":
                        method_name,

                    "learner_id":
                        learner_id,

                    "k":
                        k,

                    "precision":
                        round(
                            precision,
                            4
                        ),

                    "recall":
                        round(
                            recall,
                            4
                        ),

                    "ndcg":
                        round(
                            ndcg,
                            4
                        ),

                    "competency_coverage":
                        round(
                            coverage,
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
    print("StatIQ AI - Independent Recommendation Evaluation")
    print("=" * 70)

    # --------------------------------------------------------
    # Validate files
    # --------------------------------------------------------

    validate_file(
        GROUND_TRUTH_FILE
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

    ground_truth_df = pd.read_csv(
        GROUND_TRUTH_FILE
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
    # Validate ground truth
    # --------------------------------------------------------

    validate_columns(
        ground_truth_df,
        [
            "learner_id",
            "course_id",
            "role_competencies",
            "course_competencies",
            "relevant"
        ],
        "relevance_ground_truth.csv"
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
    # Authoritative course competency mapping
    # --------------------------------------------------------

    course_competencies = (
        build_course_competency_map(
            courses_df
        )
    )

    print(
        f"\nCourses in competency map:"
        f" {len(course_competencies)}"
    )

    # --------------------------------------------------------
    # Evaluate
    # --------------------------------------------------------

    generic_results = evaluate_method(
        "Generic",
        generic_df,
        ground_truth_df,
        course_competencies
    )

    content_results = evaluate_method(
        "Content-Based",
        content_df,
        ground_truth_df,
        course_competencies
    )

    proposed_results = evaluate_method(
        "Proposed StatIQ",
        proposed_df,
        ground_truth_df,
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
                "precision",
                "recall",
                "ndcg",
                "competency_coverage"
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
    print("INDEPENDENT EVALUATION RESULTS")
    print("=" * 70)

    print(
        summary_df.to_string(
            index=False
        )
    )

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
    print("EVALUATION COMPLETED")
    print("=" * 70)


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()