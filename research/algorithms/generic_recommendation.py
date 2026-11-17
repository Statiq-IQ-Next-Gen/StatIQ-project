"""
StatIQ AI - Generic Recommendation Baseline

Method A:
    Generic / non-personalized recommendation.

Purpose:
    Provide a baseline against which the proposed
    competency-aware recommendation model can be compared.

The method does NOT use:
    - learner competency gaps
    - role requirements
    - assessment scores
    - personalized gap priority

It simply recommends generally available courses.

Output:
    research/data/generic_recommendation_results.csv
"""

from pathlib import Path
import pandas as pd


# ============================================================
# PATH CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

LEARNERS_FILE = DATA_DIR / "learners.csv"
COURSES_FILE = DATA_DIR / "courses.csv"
HISTORY_FILE = DATA_DIR / "learning_history.csv"

OUTPUT_FILE = (
    DATA_DIR /
    "generic_recommendation_results.csv"
)


# ============================================================
# CONFIGURATION
# ============================================================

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
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Generic Recommendation Baseline")
    print("=" * 70)

    # --------------------------------------------------------
    # Validate files
    # --------------------------------------------------------

    validate_file(LEARNERS_FILE)
    validate_file(COURSES_FILE)
    validate_file(HISTORY_FILE)

    # --------------------------------------------------------
    # Load data
    # --------------------------------------------------------

    learners_df = pd.read_csv(LEARNERS_FILE)
    courses_df = pd.read_csv(COURSES_FILE)
    history_df = pd.read_csv(HISTORY_FILE)

    # --------------------------------------------------------
    # Validate columns
    # --------------------------------------------------------

    validate_columns(
        learners_df,
        ["learner_id"],
        "learners.csv"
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
        f"\nLearners : {len(learners_df)}"
    )

    print(
        f"Courses  : {len(courses_df)}"
    )

    # --------------------------------------------------------
    # Generate recommendations
    # --------------------------------------------------------

    results = []

    for _, learner in learners_df.iterrows():

        learner_id = learner["learner_id"]

        # Courses already completed by learner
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

        # Remove already completed courses
        available_courses = courses_df[
            ~courses_df["course_id"]
            .astype(str)
            .isin(completed_courses)
        ].copy()

        # Generic baseline:
        # simply take courses in a consistent
        # non-personalized order.
        available_courses = available_courses.sort_values(
            by="course_id"
        )

        top_courses = available_courses.head(TOP_K)

        rank = 1

        for _, course in top_courses.iterrows():

            results.append(
                {
                    "learner_id": learner_id,

                    "course_id":
                        course["course_id"],

                    "course_title":
                        course["title"],

                    "course_competency_id":
                        course["competency_tags"],

                    "course_level":
                        course["level"],

                    "recommendation_rank":
                        rank,

                    "method":
                        "Generic",

                    "reason":
                        "General non-personalized course recommendation"
                }
            )

            rank += 1

    # --------------------------------------------------------
    # Create DataFrame
    # --------------------------------------------------------

    results_df = pd.DataFrame(results)

    # --------------------------------------------------------
    # Save results
    # --------------------------------------------------------

    results_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # --------------------------------------------------------
    # Display results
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

    print("\n" + "-" * 70)
    print("GENERIC RECOMMENDATIONS")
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
                    "course_title"
                ]
            ].to_string(index=False)
        )

    print("\n" + "=" * 70)
    print("GENERIC BASELINE COMPLETED")
    print("=" * 70)


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()