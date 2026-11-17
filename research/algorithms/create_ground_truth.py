"""
StatIQ AI - Independent Recommendation Ground Truth

Purpose:
    Create an independent relevance reference for evaluating
    recommendation methods.

Instead of defining relevance directly from the learner's
current competency gaps, this module uses:

    Learner Role
        +
    Role Competencies
        +
    Course Competency Tags

to determine whether a course is relevant for that role.

This provides a separate evaluation signal from the learner's
current assessment scores.

Input:
    research/data/learners.csv
    research/data/role_competencies.csv
    research/data/courses.csv

Output:
    research/data/relevance_ground_truth.csv
"""

from pathlib import Path

import pandas as pd


# ============================================================
# PATH CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

LEARNERS_FILE = (
    DATA_DIR /
    "learners.csv"
)

ROLE_COMPETENCIES_FILE = (
    DATA_DIR /
    "role_competencies.csv"
)

COURSES_FILE = (
    DATA_DIR /
    "courses.csv"
)

OUTPUT_FILE = (
    DATA_DIR /
    "relevance_ground_truth.csv"
)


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
# COMPETENCY PARSER
# ============================================================

def parse_competencies(value):

    value = str(value).strip()

    for separator in [
        "|",
        ",",
        ";"
    ]:

        if separator in value:

            return [
                item.strip()
                for item in value.split(separator)
                if item.strip()
            ]

    return [value]


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Independent Recommendation Ground Truth")
    print("=" * 70)

    # --------------------------------------------------------
    # Validate files
    # --------------------------------------------------------

    validate_file(
        LEARNERS_FILE
    )

    validate_file(
        ROLE_COMPETENCIES_FILE
    )

    validate_file(
        COURSES_FILE
    )

    # --------------------------------------------------------
    # Load datasets
    # --------------------------------------------------------

    learners_df = pd.read_csv(
        LEARNERS_FILE
    )

    role_competencies_df = pd.read_csv(
        ROLE_COMPETENCIES_FILE
    )

    courses_df = pd.read_csv(
        COURSES_FILE
    )

    # --------------------------------------------------------
    # Validate learners
    # --------------------------------------------------------

    validate_columns(
        learners_df,
        [
            "learner_id",
            "role"
        ],
        "learners.csv"
    )

    # --------------------------------------------------------
    # Validate role competencies
    # --------------------------------------------------------

    validate_columns(
        role_competencies_df,
        [
            "role",
            "competency_id"
        ],
        "role_competencies.csv"
    )

    # --------------------------------------------------------
    # Validate courses
    # --------------------------------------------------------

    validate_columns(
        courses_df,
        [
            "course_id",
            "title",
            "competency_tags"
        ],
        "courses.csv"
    )

    print(
        f"\nLearners:"
        f" {len(learners_df)}"
    )

    print(
        f"Roles:"
        f" {role_competencies_df['role'].nunique()}"
    )

    print(
        f"Courses:"
        f" {len(courses_df)}"
    )

    # ========================================================
    # CREATE ROLE → COMPETENCY MAPPING
    # ========================================================

    role_mapping = {}

    for role, group in (
        role_competencies_df
        .groupby("role")
    ):

        role_mapping[
            str(role).strip()
        ] = set(
            group[
                "competency_id"
            ]
            .astype(str)
            .str.strip()
        )

    # ========================================================
    # CREATE GROUND TRUTH
    # ========================================================

    results = []

    for _, learner in learners_df.iterrows():

        learner_id = learner[
            "learner_id"
        ]

        role = str(
            learner["role"]
        ).strip()

        required_competencies = (
            role_mapping.get(
                role,
                set()
            )
        )

        # ----------------------------------------------------
        # Evaluate every course
        # ----------------------------------------------------

        for _, course in courses_df.iterrows():

            course_id = course[
                "course_id"
            ]

            course_competencies = set(
                parse_competencies(
                    course[
                        "competency_tags"
                    ]
                )
            )

            matched_competencies = (
                required_competencies
                .intersection(
                    course_competencies
                )
            )

            # ------------------------------------------------
            # Relevance
            # ------------------------------------------------

            if matched_competencies:

                relevance = 1

            else:

                relevance = 0

            results.append(
                {
                    "learner_id":
                        learner_id,

                    "role":
                        role,

                    "course_id":
                        course_id,

                    "course_title":
                        course["title"],

                    "role_competencies":
                        "|".join(
                            sorted(
                                required_competencies
                            )
                        ),

                    "course_competencies":
                        "|".join(
                            sorted(
                                course_competencies
                            )
                        ),

                    "matched_competencies":
                        "|".join(
                            sorted(
                                matched_competencies
                            )
                        ),

                    "relevant":
                        relevance,

                    "ground_truth_method":
                        "Role-Competency Mapping"
                }
            )

    # --------------------------------------------------------
    # Create DataFrame
    # --------------------------------------------------------

    ground_truth_df = pd.DataFrame(
        results
    )

    # --------------------------------------------------------
    # Save
    # --------------------------------------------------------

    ground_truth_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # ========================================================
    # SUMMARY
    # ========================================================

    relevant_count = int(
        ground_truth_df[
            "relevant"
        ].sum()
    )

    total_count = len(
        ground_truth_df
    )

    relevance_rate = (
        relevant_count /
        total_count
        if total_count > 0
        else 0
    )

    print("\n" + "=" * 70)
    print("GROUND TRUTH CREATED")
    print("=" * 70)

    print(
        f"\nTotal learner-course pairs:"
        f" {total_count}"
    )

    print(
        f"Relevant pairs:"
        f" {relevant_count}"
    )

    print(
        f"Non-relevant pairs:"
        f" {total_count - relevant_count}"
    )

    print(
        f"Relevance rate:"
        f" {relevance_rate:.2%}"
    )

    print(
        f"\nOutput:"
        f"\n{OUTPUT_FILE}"
    )

    # --------------------------------------------------------
    # Role summary
    # --------------------------------------------------------

    print("\n" + "-" * 70)
    print("ROLE-LEVEL SUMMARY")
    print("-" * 70)

    role_summary = (
        ground_truth_df
        .groupby("role")
        .agg(
            total_courses=(
                "course_id",
                "count"
            ),

            relevant_courses=(
                "relevant",
                "sum"
            )
        )
        .reset_index()
    )

    role_summary[
        "relevance_rate"
    ] = (
        role_summary[
            "relevant_courses"
        ]
        /
        role_summary[
            "total_courses"
        ]
    )

    print(
        role_summary.to_string(
            index=False
        )
    )

    print("\n" + "=" * 70)
    print("GROUND TRUTH GENERATION COMPLETED")
    print("=" * 70)


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()