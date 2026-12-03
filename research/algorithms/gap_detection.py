"""
StatIQ AI - Competency Gap Detection

Purpose:
    Identify competency gaps for learners by comparing their current
    assessment scores with the competency requirements of their role.

Research Model:
    Gap = Required Competency - Current Competency

    Priority Score =
        Gap × Role Weight × Competency Importance

Input files:
    research/data/learners.csv
    research/data/competencies.csv
    research/data/assessments.csv
    research/data/role_competencies.csv

Output:
    research/data/gap_results.csv

IMPORTANT:
    All data used by this research prototype is synthetic.
    This module does not use external APIs or LLMs.
"""

from pathlib import Path
import csv
import sys


# ---------------------------------------------------------
# PROJECT PATHS
# ---------------------------------------------------------

CURRENT_FILE = Path(__file__).resolve()

# research/algorithms/gap_detection.py
#          ↑
# parents[0] = algorithms
# parents[1] = research
# parents[2] = project root

PROJECT_ROOT = CURRENT_FILE.parents[2]

DATA_DIR = PROJECT_ROOT / "research" / "data"

LEARNERS_FILE = DATA_DIR / "learners.csv"
COMPETENCIES_FILE = DATA_DIR / "competencies.csv"
ASSESSMENTS_FILE = DATA_DIR / "assessments.csv"
ROLE_COMPETENCIES_FILE = DATA_DIR / "role_competencies.csv"

OUTPUT_FILE = DATA_DIR / "gap_results.csv"


# ---------------------------------------------------------
# CSV HELPERS
# ---------------------------------------------------------

def read_csv(file_path: Path):
    """
    Read a CSV file and return a list of dictionaries.
    """

    if not file_path.exists():
        raise FileNotFoundError(
            f"Required file not found:\n{file_path}"
        )

    with file_path.open(
        "r",
        encoding="utf-8-sig",
        newline=""
    ) as file:
        return list(csv.DictReader(file))


def write_csv(file_path: Path, rows, fieldnames):
    """
    Write a list of dictionaries to a CSV file.
    """

    file_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    with file_path.open(
        "w",
        encoding="utf-8",
        newline=""
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=fieldnames
        )

        writer.writeheader()
        writer.writerows(rows)


# ---------------------------------------------------------
# VALIDATION HELPERS
# ---------------------------------------------------------

def require_columns(rows, required_columns, file_name):
    """
    Make sure a CSV contains the expected columns.
    """

    if not rows:
        raise ValueError(
            f"{file_name} is empty."
        )

    available_columns = set(rows[0].keys())

    missing = [
        column
        for column in required_columns
        if column not in available_columns
    ]

    if missing:
        raise ValueError(
            f"{file_name} is missing columns: {missing}"
        )


def to_float(value, field_name):
    """
    Safely convert a value to float.
    """

    try:
        return float(value)
    except (TypeError, ValueError):
        raise ValueError(
            f"Invalid numeric value '{value}' "
            f"for field '{field_name}'."
        )


def clamp(value, minimum=0.0, maximum=100.0):
    """
    Keep a score between minimum and maximum.
    """

    return max(
        minimum,
        min(maximum, value)
    )


# ---------------------------------------------------------
# LOAD DATA
# ---------------------------------------------------------

def load_data():

    learners = read_csv(
        LEARNERS_FILE
    )

    competencies = read_csv(
        COMPETENCIES_FILE
    )

    assessments = read_csv(
        ASSESSMENTS_FILE
    )

    role_competencies = read_csv(
        ROLE_COMPETENCIES_FILE
    )

    # Validate learners.csv

    require_columns(
        learners,
        [
            "learner_id",
            "role"
        ],
        "learners.csv"
    )

    # Validate competencies.csv

    require_columns(
        competencies,
        [
            "competency_id",
            "category",
            "name",
            "importance"
        ],
        "competencies.csv"
    )

    # Validate assessments.csv

    require_columns(
        assessments,
        [
            "learner_id",
            "competency_id",
            "score",
            "assessment_type"
        ],
        "assessments.csv"
    )

    # Validate role_competencies.csv

    require_columns(
        role_competencies,
        [
            "role",
            "competency_id",
            "required_score",
            "role_weight"
        ],
        "role_competencies.csv"
    )

    return (
        learners,
        competencies,
        assessments,
        role_competencies
    )


# ---------------------------------------------------------
# BUILD LOOKUP TABLES
# ---------------------------------------------------------

def build_competency_lookup(competencies):

    lookup = {}

    for row in competencies:

        competency_id = row["competency_id"]

        lookup[competency_id] = {
            "category": row["category"],
            "name": row["name"],
            "importance": to_float(
                row["importance"],
                "importance"
            )
        }

    return lookup


def build_role_lookup(role_competencies):

    lookup = {}

    for row in role_competencies:

        role = row["role"]
        competency_id = row["competency_id"]

        if role not in lookup:
            lookup[role] = {}

        lookup[role][competency_id] = {
            "required_score": to_float(
                row["required_score"],
                "required_score"
            ),
            "role_weight": to_float(
                row["role_weight"],
                "role_weight"
            )
        }

    return lookup


# ---------------------------------------------------------
# CURRENT COMPETENCY CALCULATION
# ---------------------------------------------------------

def build_current_competencies(assessments):

    """
    Calculate the current competency score for each learner.

    Only PRE assessments are used for the initial gap analysis.

    Structure:

        learner_id
            ↓
        competency_id
            ↓
        current_score
    """

    scores = {}

    for row in assessments:

        if row["assessment_type"].strip().lower() != "pre":
            continue

        learner_id = row["learner_id"]
        competency_id = row["competency_id"]

        score = clamp(
            to_float(
                row["score"],
                "score"
            )
        )

        if learner_id not in scores:
            scores[learner_id] = {}

        # If multiple pre-test records exist for the same
        # competency, calculate their average.

        if competency_id not in scores[learner_id]:
            scores[learner_id][competency_id] = []

        scores[learner_id][competency_id].append(
            score
        )

    # Convert score lists into averages.

    current_scores = {}

    for learner_id, competency_scores in scores.items():

        current_scores[learner_id] = {}

        for competency_id, values in competency_scores.items():

            current_scores[learner_id][competency_id] = (
                sum(values) / len(values)
            )

    return current_scores


# ---------------------------------------------------------
# GAP CALCULATION
# ---------------------------------------------------------

def calculate_gap(
    required_score,
    current_score
):
    """
    Gap = Required Score - Current Score

    A negative gap means the learner is already above
    the required competency level.

    For prioritization, we convert negative gaps to zero.
    """

    raw_gap = required_score - current_score

    return max(
        0.0,
        raw_gap
    )


# ---------------------------------------------------------
# PRIORITY CALCULATION
# ---------------------------------------------------------

def calculate_priority(
    gap,
    role_weight,
    competency_importance
):
    """
    Priority Score =
        Gap × Role Weight × Competency Importance
    """

    return (
        gap
        * role_weight
        * competency_importance
    )


# ---------------------------------------------------------
# PRIORITY LABEL
# ---------------------------------------------------------

def get_priority_level(priority_score):

    """
    Convert numerical priority into an understandable
    research/demo label.

    These thresholds are prototype thresholds and can
    later be validated experimentally.
    """

    if priority_score >= 80:
        return "High"

    if priority_score >= 40:
        return "Medium"

    if priority_score > 0:
        return "Low"

    return "No Gap"


def calculate_live_gaps(learner_id, target_role_id, role_name, competencies):
    """Calculate gaps from validated production inputs using the research formulas.

    Production inputs are supplied by the authenticated application. Unlike the
    synthetic research batch calculation, missing current scores remain
    unassessed and are not converted to zero.
    """
    if not learner_id or not target_role_id:
        raise ValueError("learner_id and target_role_id are required")
    if not isinstance(competencies, list) or not competencies:
        raise ValueError("competencies must be a non-empty list")

    rows = []
    assessed_count = 0
    weighted_coverage = 0.0
    total_weight = 0.0

    for item in competencies:
        competency_id = str(item.get("competency_id", "")).strip()
        name = str(item.get("name", "")).strip()
        if not competency_id or not name:
            raise ValueError("each competency requires competency_id and name")

        required = float(item["required_score"])
        role_weight = float(item["role_weight"])
        importance_raw = item.get("importance")
        importance = float(importance_raw) if importance_raw is not None else None
        current_raw = item.get("current_score")
        assessed = current_raw is not None
        current = clamp(float(current_raw)) if assessed else None

        if not 0 <= required <= 100 or role_weight < 0 or (importance is not None and importance < 0):
            raise ValueError("competency requirements and weights are out of range")

        if not assessed:
            gap = priority_score = None
            priority_level = None
        else:
            assessed_count += 1
            gap = calculate_gap(required, current)
            priority_score = calculate_priority(gap, role_weight, importance) if importance is not None else None
            priority_level = get_priority_level(priority_score) if priority_score is not None else None
            if required > 0:
                weighted_coverage += min(current / required, 1.0) * role_weight
                total_weight += role_weight
            elif role_weight > 0:
                weighted_coverage += role_weight
                total_weight += role_weight

        rows.append({
            "competency_id": competency_id,
            "research_competency_id": item.get("research_competency_id"),
            "name": name,
            "domain": item.get("domain"),
            "current_score": round(current, 2) if current is not None else None,
            "required_score": round(required, 2),
            "gap": round(gap, 2) if gap is not None else None,
            "role_weight": round(role_weight, 4),
            "importance": round(importance, 4) if importance is not None else None,
            "priority_score": round(priority_score, 2) if priority_score is not None else None,
            "priority_level": priority_level,
            "assessed": assessed,
            "assessment_evidence": item.get("assessment_evidence", []),
        })

    rows.sort(key=lambda row: (
        row["priority_score"] is None,
        -(row["priority_score"] or 0),
        row["name"].casefold(),
    ))
    total = len(rows)
    return {
        "learner_id": learner_id,
        "target_role_id": target_role_id,
        "target_role": role_name,
        "status": "calculated" if assessed_count else "awaiting_assessment",
        "gaps": rows,
        "positive_gaps": [row for row in rows if row["assessed"] and row["gap"] is not None and row["gap"] > 0],
        "strengths": [row for row in rows if row["assessed"] and row["gap"] == 0],
        "unassessed_competencies": [row for row in rows if not row["assessed"]],
        "assessment_coverage": {
            "assessed": assessed_count,
            "unassessed": total - assessed_count,
            "total": total,
            "percentage": round(assessed_count / total * 100, 2),
        },
        "role_readiness": round(weighted_coverage / total_weight * 100, 2)
        if assessed_count == total and total_weight > 0 else None,
        "source": "MySQL learner assessment evidence + original StatIQ research gap methodology",
    }


# ---------------------------------------------------------
# MAIN GAP DETECTION
# ---------------------------------------------------------

def detect_gaps():

    print("=" * 60)
    print("STATIQ AI - COMPETENCY GAP DETECTION")
    print("=" * 60)

    # Load all required data.

    (
        learners,
        competencies,
        assessments,
        role_competencies
    ) = load_data()

    print(
        f"Loaded {len(learners)} learners"
    )

    print(
        f"Loaded {len(competencies)} competencies"
    )

    print(
        f"Loaded {len(assessments)} assessment records"
    )

    print(
        f"Loaded {len(role_competencies)} role requirements"
    )

    # Build lookup structures.

    competency_lookup = build_competency_lookup(
        competencies
    )

    role_lookup = build_role_lookup(
        role_competencies
    )

    current_scores = build_current_competencies(
        assessments
    )

    # Final results.

    results = []

    # -----------------------------------------------------
    # PROCESS EACH LEARNER
    # -----------------------------------------------------

    for learner in learners:

        learner_id = learner["learner_id"]
        role = learner["role"]

        if role not in role_lookup:

            print(
                f"Warning: No competency requirements "
                f"found for role '{role}'."
            )

            continue

        learner_current_scores = (
            current_scores.get(
                learner_id,
                {}
            )
        )

        # -------------------------------------------------
        # PROCESS EACH REQUIRED COMPETENCY
        # -------------------------------------------------

        for competency_id, requirement in role_lookup[role].items():

            if competency_id not in competency_lookup:

                print(
                    f"Warning: Competency "
                    f"{competency_id} not found."
                )

                continue

            competency = competency_lookup[
                competency_id
            ]

            required_score = requirement[
                "required_score"
            ]

            role_weight = requirement[
                "role_weight"
            ]

            competency_importance = competency[
                "importance"
            ]

            # If no assessment exists, treat current
            # competency as 0 for the prototype.

            current_score = learner_current_scores.get(
                competency_id,
                0.0
            )

            current_score = clamp(
                current_score
            )

            # Calculate gap.

            gap = calculate_gap(
                required_score,
                current_score
            )

            # Calculate percentage of required competency
            # currently achieved.

            if required_score > 0:

                competency_percentage = (
                    current_score
                    / required_score
                ) * 100

            else:

                competency_percentage = 100.0

            competency_percentage = clamp(
                competency_percentage
            )

            # Calculate priority.

            priority_score = calculate_priority(
                gap,
                role_weight,
                competency_importance
            )

            priority_level = get_priority_level(
                priority_score
            )

            # -------------------------------------------------
            # STORE RESULT
            # -------------------------------------------------

            results.append({

                "learner_id": learner_id,

                "role": role,

                "competency_id": competency_id,

                "competency": competency[
                    "name"
                ],

                "category": competency[
                    "category"
                ],

                "required_score": round(
                    required_score,
                    2
                ),

                "current_score": round(
                    current_score,
                    2
                ),

                "gap": round(
                    gap,
                    2
                ),

                "role_weight": round(
                    role_weight,
                    2
                ),

                "competency_importance": round(
                    competency_importance,
                    2
                ),

                "priority_score": round(
                    priority_score,
                    2
                ),

                "priority_level": priority_level,

                "competency_percentage": round(
                    competency_percentage,
                    2
                )
            })

    # ---------------------------------------------------------
    # SORT RESULTS
    # ---------------------------------------------------------

    # Highest priority gaps should appear first.

    results.sort(
        key=lambda row: (
            row["learner_id"],
            -row["priority_score"]
        )
    )

    # ---------------------------------------------------------
    # SAVE RESULTS
    # ---------------------------------------------------------

    fieldnames = [
        "learner_id",
        "role",
        "competency_id",
        "competency",
        "category",
        "required_score",
        "current_score",
        "gap",
        "role_weight",
        "competency_importance",
        "priority_score",
        "priority_level",
        "competency_percentage"
    ]

    write_csv(
        OUTPUT_FILE,
        results,
        fieldnames
    )

    # ---------------------------------------------------------
    # SUMMARY
    # ---------------------------------------------------------

    gap_count = sum(
        1
        for row in results
        if row["gap"] > 0
    )

    high_count = sum(
        1
        for row in results
        if row["priority_level"] == "High"
    )

    medium_count = sum(
        1
        for row in results
        if row["priority_level"] == "Medium"
    )

    low_count = sum(
        1
        for row in results
        if row["priority_level"] == "Low"
    )

    print()
    print("-" * 60)
    print("GAP ANALYSIS COMPLETE")
    print("-" * 60)

    print(
        f"Total gap records: {gap_count}"
    )

    print(
        f"High priority: {high_count}"
    )

    print(
        f"Medium priority: {medium_count}"
    )

    print(
        f"Low priority: {low_count}"
    )

    print()
    print(
        f"Output saved to:\n{OUTPUT_FILE}"
    )

    print("=" * 60)

    return results


# ---------------------------------------------------------
# DISPLAY TOP GAPS
# ---------------------------------------------------------

def display_top_gaps(results, limit=10):

    print()
    print("=" * 60)
    print("TOP COMPETENCY GAPS")
    print("=" * 60)

    gap_results = [
        row
        for row in results
        if row["gap"] > 0
    ]

    gap_results.sort(
        key=lambda row: row["priority_score"],
        reverse=True
    )

    for row in gap_results[:limit]:

        print(
            f"{row['learner_id']} | "
            f"{row['role']} | "
            f"{row['competency']} | "
            f"Current: {row['current_score']} | "
            f"Required: {row['required_score']} | "
            f"Gap: {row['gap']} | "
            f"Priority: {row['priority_score']} "
            f"({row['priority_level']})"
        )


# ---------------------------------------------------------
# PROGRAM ENTRY POINT
# ---------------------------------------------------------

if __name__ == "__main__":

    try:

        results = detect_gaps()

        display_top_gaps(
            results,
            limit=10
        )

    except FileNotFoundError as error:

        print()
        print("ERROR:")
        print(error)
        print()
        print(
            "Make sure all required CSV files exist inside:"
        )
        print(DATA_DIR)

        sys.exit(1)

    except ValueError as error:

        print()
        print("DATA ERROR:")
        print(error)

        sys.exit(1)

    except Exception as error:

        print()
        print("UNEXPECTED ERROR:")
        print(error)

        sys.exit(1)
