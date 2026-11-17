from pathlib import Path
import pandas as pd


# ============================================================
# PATHS
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "research" / "data"


LEARNERS_FILE = DATA_DIR / "learners.csv"
ROLE_COMPETENCIES_FILE = DATA_DIR / "role_competencies.csv"
COURSES_FILE = DATA_DIR / "courses.csv"

OUTPUT_FILE = DATA_DIR / "independent_relevance_ground_truth.csv"


# ============================================================
# CONFIGURATION
# ============================================================

# A course is considered independently relevant when:
#
# 1. Its competency is required by the learner's role.
# 2. The course is not evaluated using the learner's current
#    score, gap score, priority score, or recommendation score.
#
# This creates an evaluation signal independent from the
# learner-specific competency-gap calculation.
# ============================================================


def load_data():
    """Load and validate all required datasets."""

    print("Loading learners...")
    learners = pd.read_csv(LEARNERS_FILE)

    print("Loading role competencies...")
    role_competencies = pd.read_csv(ROLE_COMPETENCIES_FILE)

    print("Loading courses...")
    courses = pd.read_csv(COURSES_FILE)

    required_learners = {
        "learner_id",
        "role",
    }

    required_role_competencies = {
        "role",
        "competency_id",
    }

    required_courses = {
        "course_id",
        "title",
        "competency_tags",
        "level",
        "duration_hours",
        "type",
    }

    missing = required_learners - set(learners.columns)
    if missing:
        raise ValueError(
            f"learners.csv is missing columns: {sorted(missing)}"
        )

    missing = required_role_competencies - set(role_competencies.columns)
    if missing:
        raise ValueError(
            f"role_competencies.csv is missing columns: {sorted(missing)}"
        )

    missing = required_courses - set(courses.columns)
    if missing:
        raise ValueError(
            f"courses.csv is missing columns: {sorted(missing)}"
        )

    return learners, role_competencies, courses


# ============================================================
# COURSE COMPETENCY PARSER
# ============================================================

def parse_course_competencies(value):
    """
    Convert competency_tags into a normalized list.

    Supports separators such as:
    - |
    - ,
    - ;
    """

    if pd.isna(value):
        return []

    value = str(value).strip()

    if not value:
        return []

    for separator in ["|", ";"]:
        value = value.replace(separator, ",")

    return [
        item.strip()
        for item in value.split(",")
        if item.strip()
    ]


# ============================================================
# BUILD ROLE COMPETENCY MAP
# ============================================================

def build_role_competency_map(role_competencies):
    """
    Build:

        role -> set of required competency IDs

    This uses only the role competency framework.
    """

    role_map = {}

    for _, row in role_competencies.iterrows():

        role = str(row["role"]).strip()
        competency_id = str(row["competency_id"]).strip()

        if role not in role_map:
            role_map[role] = set()

        role_map[role].add(competency_id)

    return role_map


# ============================================================
# CREATE COURSE COMPETENCY MAP
# ============================================================

def build_course_competency_map(courses):
    """
    Build:

        course_id -> set of competency IDs
    """

    course_map = {}

    for _, row in courses.iterrows():

        course_id = str(row["course_id"]).strip()

        competencies = parse_course_competencies(
            row["competency_tags"]
        )

        course_map[course_id] = set(competencies)

    return course_map


# ============================================================
# CREATE INDEPENDENT GROUND TRUTH
# ============================================================

def create_ground_truth(
    learners,
    role_competencies,
    courses,
):
    """
    Create learner-course relevance labels.

    IMPORTANT:

    This ground truth does NOT use:
        - current competency score
        - gap score
        - priority score
        - recommendation score
        - learning history

    Relevance is determined independently from:

        Learner Role
             ↓
        Role Required Competencies
             ↓
        Course Competencies
    """

    role_map = build_role_competency_map(role_competencies)
    course_map = build_course_competency_map(courses)

    records = []

    for _, learner in learners.iterrows():

        learner_id = str(learner["learner_id"]).strip()
        role = str(learner["role"]).strip()

        required_competencies = role_map.get(role, set())

        for _, course in courses.iterrows():

            course_id = str(course["course_id"]).strip()
            course_title = str(course["title"]).strip()

            course_competencies = course_map.get(
                course_id,
                set()
            )

            matched_competencies = sorted(
                required_competencies.intersection(
                    course_competencies
                )
            )

            relevant = 1 if matched_competencies else 0

            records.append(
                {
                    "learner_id": learner_id,
                    "role": role,
                    "course_id": course_id,
                    "course_title": course_title,
                    "role_required_competencies": "|".join(
                        sorted(required_competencies)
                    ),
                    "course_competencies": "|".join(
                        sorted(course_competencies)
                    ),
                    "matched_competencies": "|".join(
                        matched_competencies
                    ),
                    "matched_competency_count": len(
                        matched_competencies
                    ),
                    "relevant": relevant,
                    "ground_truth_method": (
                        "Independent Role-Course "
                        "Competency Alignment"
                    ),
                }
            )

    return pd.DataFrame(records)


# ============================================================
# VALIDATION
# ============================================================

def validate_ground_truth(
    ground_truth,
    learners,
    courses,
):
    """Validate generated ground truth."""

    expected_rows = len(learners) * len(courses)

    print()
    print("Validating independent ground truth...")

    print(f"Expected rows: {expected_rows}")
    print(f"Actual rows:   {len(ground_truth)}")

    if len(ground_truth) != expected_rows:
        raise ValueError(
            "Ground truth row count does not match "
            "learners × courses."
        )

    if ground_truth["learner_id"].nunique() != len(learners):
        raise ValueError(
            "Learner count mismatch."
        )

    if ground_truth["course_id"].nunique() != len(courses):
        raise ValueError(
            "Course count mismatch."
        )

    duplicate_count = ground_truth.duplicated(
        subset=["learner_id", "course_id"]
    ).sum()

    print(f"Duplicate learner-course pairs: {duplicate_count}")

    if duplicate_count > 0:
        raise ValueError(
            "Duplicate learner-course pairs detected."
        )

    if not set(ground_truth["relevant"].unique()).issubset(
        {0, 1}
    ):
        raise ValueError(
            "Relevant column contains values other than 0/1."
        )

    print(
        "Relevant records:",
        int(ground_truth["relevant"].sum())
    )

    print(
        "Non-relevant records:",
        int((ground_truth["relevant"] == 0).sum())
    )


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Independent Recommendation Ground Truth")
    print("=" * 70)
    print()

    learners, role_competencies, courses = load_data()

    print()
    print(f"Learners: {len(learners)}")
    print(f"Courses: {len(courses)}")
    print(
        f"Roles: {role_competencies['role'].nunique()}"
    )
    print(
        "Role-competency mappings:",
        len(role_competencies)
    )

    print()
    print("Creating independent ground truth...")

    ground_truth = create_ground_truth(
        learners,
        role_competencies,
        courses,
    )

    validate_ground_truth(
        ground_truth,
        learners,
        courses,
    )

    OUTPUT_FILE.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    ground_truth.to_csv(
        OUTPUT_FILE,
        index=False,
    )

    print()
    print("=" * 70)
    print("GROUND TRUTH SUMMARY")
    print("=" * 70)

    print(
        f"Total records: {len(ground_truth)}"
    )

    print(
        f"Unique learners: "
        f"{ground_truth['learner_id'].nunique()}"
    )

    print(
        f"Unique courses: "
        f"{ground_truth['course_id'].nunique()}"
    )

    print(
        f"Relevant: "
        f"{int(ground_truth['relevant'].sum())}"
    )

    print(
        f"Not relevant: "
        f"{int((ground_truth['relevant'] == 0).sum())}"
    )

    relevance_rate = ground_truth["relevant"].mean()

    print(
        f"Relevance rate: "
        f"{relevance_rate:.4f}"
    )

    print()
    print("Ground truth method:")
    print(
        "Independent Role-Course Competency Alignment"
    )

    print()
    print("Output file:")
    print(OUTPUT_FILE)

    print()
    print("=" * 70)
    print("INDEPENDENT GROUND TRUTH CREATED")
    print("=" * 70)


if __name__ == "__main__":
    main()