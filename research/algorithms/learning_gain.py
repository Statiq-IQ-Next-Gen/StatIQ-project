"""
StatIQ AI - Learning Gain Analysis

Purpose:
    Measure competency improvement between pre-test
    and post-test assessments.

Research experiment:

    Pre-Test
        ↓
    Learning Intervention
        ↓
    Post-Test
        ↓
    Learning Gain

Metrics:
    - Absolute improvement
    - Improvement percentage
    - Gap reduction
    - Average learning gain
    - Learner improvement rate
    - Competency improvement

Input:
    research/data/assessments.csv
    research/data/gap_results.csv

Output:
    research/data/learning_gain_results.csv
    research/data/learning_gain_summary.csv

Note:
    This is a synthetic research experiment and should
    not be interpreted as evidence about real employees.
"""

from pathlib import Path
import pandas as pd
import numpy as np


# ============================================================
# PATH CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

ASSESSMENTS_FILE = (
    DATA_DIR /
    "assessments.csv"
)

GAP_FILE = (
    DATA_DIR /
    "gap_results.csv"
)

OUTPUT_FILE = (
    DATA_DIR /
    "learning_gain_results.csv"
)

SUMMARY_FILE = (
    DATA_DIR /
    "learning_gain_summary.csv"
)


# ============================================================
# CONFIGURATION
# ============================================================

RANDOM_SEED = 42

POST_TEST_IMPROVEMENT_MIN = 5
POST_TEST_IMPROVEMENT_MAX = 25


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
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Learning Gain Analysis")
    print("=" * 70)

    np.random.seed(
        RANDOM_SEED
    )

    # --------------------------------------------------------
    # Validate files
    # --------------------------------------------------------

    validate_file(
        ASSESSMENTS_FILE
    )

    validate_file(
        GAP_FILE
    )

    # --------------------------------------------------------
    # Load datasets
    # --------------------------------------------------------

    assessments_df = pd.read_csv(
        ASSESSMENTS_FILE
    )

    gap_df = pd.read_csv(
        GAP_FILE
    )

    print(
        f"\nAssessment records:"
        f" {len(assessments_df)}"
    )

    print(
        f"Gap records:"
        f" {len(gap_df)}"
    )

    # --------------------------------------------------------
    # Validate assessment columns
    # --------------------------------------------------------

    validate_columns(
        assessments_df,
        [
            "learner_id",
            "competency_id",
            "score",
            "assessment_type"
        ],
        "assessments.csv"
    )

    validate_columns(
        gap_df,
        [
            "learner_id",
            "competency_id",
            "required_score",
            "current_score"
        ],
        "gap_results.csv"
    )

    # --------------------------------------------------------
    # Convert score
    # --------------------------------------------------------

    assessments_df["score"] = pd.to_numeric(
        assessments_df["score"],
        errors="coerce"
    )

    assessments_df = assessments_df.dropna(
        subset=["score"]
    )

    # --------------------------------------------------------
    # Identify pre-test records
    # --------------------------------------------------------

    assessment_type = (
        assessments_df[
            "assessment_type"
        ]
        .astype(str)
        .str.lower()
        .str.strip()
    )

    pre_mask = assessment_type.isin(
        [
            "pre",
            "pre-test",
            "pretest",
            "before"
        ]
    )

    pre_tests = assessments_df[
        pre_mask
    ].copy()

    # --------------------------------------------------------
    # If no explicit pre-test records exist,
    # use the lowest available assessment score
    # per learner/competency as baseline.
    # --------------------------------------------------------

    if pre_tests.empty:

        print(
            "\nNo explicit pre-test records found."
        )

        print(
            "Using the lowest available score "
            "as the baseline."
        )

        pre_tests = (
            assessments_df
            .sort_values("score")
            .groupby(
                [
                    "learner_id",
                    "competency_id"
                ],
                as_index=False
            )
            .first()
        )

    # --------------------------------------------------------
    # Keep required columns
    # --------------------------------------------------------

    pre_tests = pre_tests[
        [
            "learner_id",
            "competency_id",
            "score"
        ]
    ].rename(
        columns={
            "score": "pre_test_score"
        }
    )

    # --------------------------------------------------------
    # Generate synthetic post-test scores
    #
    # This is an experimental simulation because the current
    # project dataset does not contain actual post-learning
    # observations.
    # --------------------------------------------------------

    post_tests = pre_tests.copy()

    improvements = np.random.randint(
        POST_TEST_IMPROVEMENT_MIN,
        POST_TEST_IMPROVEMENT_MAX + 1,
        size=len(post_tests)
    )

    post_tests["post_test_score"] = (
        post_tests["pre_test_score"]
        +
        improvements
    )

    # Cap score at 100

    post_tests["post_test_score"] = (
        post_tests["post_test_score"]
        .clip(
            upper=100
        )
    )

    # --------------------------------------------------------
    # Merge pre/post results
    # --------------------------------------------------------

    results_df = post_tests.copy()

    # --------------------------------------------------------
    # Merge competency requirement
    # --------------------------------------------------------

    gap_information = gap_df[
        [
            "learner_id",
            "competency_id",
            "required_score"
        ]
    ].drop_duplicates(
        subset=[
            "learner_id",
            "competency_id"
        ]
    )

    results_df = results_df.merge(
        gap_information,
        on=[
            "learner_id",
            "competency_id"
        ],
        how="left"
    )

    # --------------------------------------------------------
    # Calculate absolute improvement
    # --------------------------------------------------------

    results_df[
        "absolute_improvement"
    ] = (
        results_df[
            "post_test_score"
        ]
        -
        results_df[
            "pre_test_score"
        ]
    )

    # --------------------------------------------------------
    # Calculate improvement percentage
    # --------------------------------------------------------

    results_df[
        "improvement_percentage"
    ] = np.where(
        results_df[
            "pre_test_score"
        ] > 0,

        (
            results_df[
                "absolute_improvement"
            ]
            /
            results_df[
                "pre_test_score"
            ]
        )
        * 100,

        0
    )

    # --------------------------------------------------------
    # Calculate pre-test gap
    # --------------------------------------------------------

    results_df[
        "pre_test_gap"
    ] = (
        results_df[
            "required_score"
        ]
        -
        results_df[
            "pre_test_score"
        ]
    )

    results_df[
        "pre_test_gap"
    ] = results_df[
        "pre_test_gap"
    ].clip(
        lower=0
    )

    # --------------------------------------------------------
    # Calculate post-test gap
    # --------------------------------------------------------

    results_df[
        "post_test_gap"
    ] = (
        results_df[
            "required_score"
        ]
        -
        results_df[
            "post_test_score"
        ]
    )

    results_df[
        "post_test_gap"
    ] = results_df[
        "post_test_gap"
    ].clip(
        lower=0
    )

    # --------------------------------------------------------
    # Gap reduction
    # --------------------------------------------------------

    results_df[
        "gap_reduction"
    ] = (
        results_df[
            "pre_test_gap"
        ]
        -
        results_df[
            "post_test_gap"
        ]
    )

    # --------------------------------------------------------
    # Gap reduction percentage
    # --------------------------------------------------------

    results_df[
        "gap_reduction_percentage"
    ] = np.where(
        results_df[
            "pre_test_gap"
        ] > 0,

        (
            results_df[
                "gap_reduction"
            ]
            /
            results_df[
                "pre_test_gap"
            ]
        )
        * 100,

        0
    )

    # --------------------------------------------------------
    # Competency status after learning
    # --------------------------------------------------------

    results_df[
        "competency_status"
    ] = np.where(

        results_df[
            "post_test_score"
        ]
        >=
        results_df[
            "required_score"
        ],

        "Competency Target Achieved",

        "Competency Gap Remains"
    )

    # --------------------------------------------------------
    # Learning outcome
    # --------------------------------------------------------

    results_df[
        "learning_outcome"
    ] = np.where(

        results_df[
            "absolute_improvement"
        ] > 0,

        "Improved",

        np.where(

            results_df[
                "absolute_improvement"
            ] == 0,

            "No Change",

            "Declined"
        )
    )

    # --------------------------------------------------------
    # Round numerical values
    # --------------------------------------------------------

    numerical_columns = [
        "pre_test_score",
        "post_test_score",
        "absolute_improvement",
        "improvement_percentage",
        "required_score",
        "pre_test_gap",
        "post_test_gap",
        "gap_reduction",
        "gap_reduction_percentage"
    ]

    for column in numerical_columns:

        results_df[column] = (
            results_df[column]
            .round(2)
        )

    # --------------------------------------------------------
    # Save detailed results
    # --------------------------------------------------------

    results_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # ========================================================
    # SUMMARY
    # ========================================================

    total_records = len(
        results_df
    )

    average_pre = (
        results_df[
            "pre_test_score"
        ].mean()
    )

    average_post = (
        results_df[
            "post_test_score"
        ].mean()
    )

    average_improvement = (
        results_df[
            "absolute_improvement"
        ].mean()
    )

    average_improvement_percentage = (
        results_df[
            "improvement_percentage"
        ].mean()
    )

    average_gap_reduction = (
        results_df[
            "gap_reduction"
        ].mean()
    )

    average_gap_reduction_percentage = (
        results_df[
            "gap_reduction_percentage"
        ].mean()
    )

    target_achieved = (
        results_df[
            "competency_status"
        ]
        .eq(
            "Competency Target Achieved"
        )
        .sum()
    )

    improved_count = (
        results_df[
            "learning_outcome"
        ]
        .eq("Improved")
        .sum()
    )

    # --------------------------------------------------------
    # Summary DataFrame
    # --------------------------------------------------------

    summary_df = pd.DataFrame(
        [
            {
                "metric":
                    "Total learner-competency records",

                "value":
                    total_records
            },

            {
                "metric":
                    "Average Pre-Test Score",

                "value":
                    round(
                        average_pre,
                        2
                    )
            },

            {
                "metric":
                    "Average Post-Test Score",

                "value":
                    round(
                        average_post,
                        2
                    )
            },

            {
                "metric":
                    "Average Absolute Improvement",

                "value":
                    round(
                        average_improvement,
                        2
                    )
            },

            {
                "metric":
                    "Average Improvement Percentage",

                "value":
                    round(
                        average_improvement_percentage,
                        2
                    )
            },

            {
                "metric":
                    "Average Gap Reduction",

                "value":
                    round(
                        average_gap_reduction,
                        2
                    )
            },

            {
                "metric":
                    "Average Gap Reduction Percentage",

                "value":
                    round(
                        average_gap_reduction_percentage,
                        2
                    )
            },

            {
                "metric":
                    "Records Achieving Competency Target",

                "value":
                    target_achieved
            },

            {
                "metric":
                    "Records Showing Improvement",

                "value":
                    improved_count
            }
        ]
    )

    # --------------------------------------------------------
    # Save summary
    # --------------------------------------------------------

    summary_df.to_csv(
        SUMMARY_FILE,
        index=False
    )

    # ========================================================
    # DISPLAY
    # ========================================================

    print("\n" + "=" * 70)
    print("LEARNING GAIN RESULTS")
    print("=" * 70)

    print(
        f"\nAverage Pre-Test Score:"
        f" {average_pre:.2f}"
    )

    print(
        f"Average Post-Test Score:"
        f" {average_post:.2f}"
    )

    print(
        f"Average Absolute Improvement:"
        f" {average_improvement:.2f}"
    )

    print(
        f"Average Improvement:"
        f" {average_improvement_percentage:.2f}%"
    )

    print(
        f"Average Gap Reduction:"
        f" {average_gap_reduction:.2f}"
    )

    print(
        f"Average Gap Reduction:"
        f" {average_gap_reduction_percentage:.2f}%"
    )

    print(
        f"Competency Targets Achieved:"
        f" {target_achieved}"
    )

    print(
        f"Records Improved:"
        f" {improved_count}"
    )

    print("\n" + "-" * 70)
    print("SAMPLE RESULTS")
    print("-" * 70)

    print(
        results_df[
            [
                "learner_id",
                "competency_id",
                "pre_test_score",
                "post_test_score",
                "absolute_improvement",
                "improvement_percentage",
                "pre_test_gap",
                "post_test_gap",
                "gap_reduction",
                "competency_status"
            ]
        ]
        .head(10)
        .to_string(index=False)
    )

    print("\n" + "=" * 70)
    print("FILES CREATED")
    print("=" * 70)

    print(
        f"\nDetailed results:"
        f"\n{OUTPUT_FILE}"
    )

    print(
        f"\nSummary:"
        f"\n{SUMMARY_FILE}"
    )


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()