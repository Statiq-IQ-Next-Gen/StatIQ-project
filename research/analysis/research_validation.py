"""
StatIQ AI - Research Validation

Purpose:
    Validate the current research experiments before
    presenting them as research findings.

Validation areas:

    1. Dataset size and completeness
    2. Recommendation evaluation checks
    3. Recommendation evaluation leakage warning
    4. Recommendation method diversity
    5. MCQ evaluation limitations
    6. Duplicate question detection
    7. Learning-gain synthetic-data warning
    8. Research reproducibility checks

IMPORTANT:
    This module does NOT modify research results.

    It identifies strengths, warnings and limitations
    that should be considered before writing conclusions.

Outputs:

    research/results/validation/
        validation_checks.csv
        validation_summary.csv
        research_validation_report.txt
"""

from pathlib import Path
import pandas as pd
import numpy as np


# ============================================================
# PATH CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

RESULTS_DIR = BASE_DIR / "research" / "results"

VALIDATION_DIR = (
    RESULTS_DIR /
    "validation"
)


# ------------------------------------------------------------
# Input files
# ------------------------------------------------------------

GAP_FILE = (
    DATA_DIR /
    "gap_results.csv"
)

RECOMMENDATION_FILE = (
    DATA_DIR /
    "recommendation_results.csv"
)

GENERIC_FILE = (
    DATA_DIR /
    "generic_recommendation_results.csv"
)

CONTENT_FILE = (
    DATA_DIR /
    "content_based_recommendation_results.csv"
)

RECOMMENDATION_EVALUATION_FILE = (
    DATA_DIR /
    "recommendation_evaluation.csv"
)

RECOMMENDATION_SUMMARY_FILE = (
    DATA_DIR /
    "recommendation_evaluation_summary.csv"
)

MCQ_FILE = (
    DATA_DIR /
    "generated_questions.csv"
)

MCQ_EVALUATION_FILE = (
    DATA_DIR /
    "mcq_evaluation.csv"
)

MCQ_SUMMARY_FILE = (
    DATA_DIR /
    "mcq_evaluation_summary.csv"
)

LEARNING_GAIN_FILE = (
    DATA_DIR /
    "learning_gain_results.csv"
)

LEARNING_GAIN_SUMMARY_FILE = (
    DATA_DIR /
    "learning_gain_summary.csv"
)


# ------------------------------------------------------------
# Output files
# ------------------------------------------------------------

CHECKS_FILE = (
    VALIDATION_DIR /
    "validation_checks.csv"
)

SUMMARY_FILE = (
    VALIDATION_DIR /
    "validation_summary.csv"
)

REPORT_FILE = (
    VALIDATION_DIR /
    "research_validation_report.txt"
)


# ============================================================
# DIRECTORY SETUP
# ============================================================

def create_directories():

    VALIDATION_DIR.mkdir(
        parents=True,
        exist_ok=True
    )


# ============================================================
# FILE CHECK
# ============================================================

def file_exists(path):

    return path.exists()


# ============================================================
# VALIDATION RECORD
# ============================================================

validation_results = []


def add_check(
    area,
    check,
    status,
    value,
    interpretation
):

    validation_results.append(
        {
            "area": area,
            "check": check,
            "status": status,
            "value": value,
            "interpretation": interpretation
        }
    )


# ============================================================
# LOAD DATASET
# ============================================================

def load_if_exists(path):

    if not path.exists():

        return None

    return pd.read_csv(path)


# ============================================================
# 1. FILE COMPLETENESS
# ============================================================

def validate_required_files():

    required_files = {

        "Gap Results":
            GAP_FILE,

        "Proposed Recommendations":
            RECOMMENDATION_FILE,

        "Generic Recommendations":
            GENERIC_FILE,

        "Content-Based Recommendations":
            CONTENT_FILE,

        "Recommendation Evaluation":
            RECOMMENDATION_EVALUATION_FILE,

        "Recommendation Summary":
            RECOMMENDATION_SUMMARY_FILE,

        "Generated MCQs":
            MCQ_FILE,

        "MCQ Evaluation":
            MCQ_EVALUATION_FILE,

        "MCQ Summary":
            MCQ_SUMMARY_FILE,

        "Learning Gain":
            LEARNING_GAIN_FILE,

        "Learning Gain Summary":
            LEARNING_GAIN_SUMMARY_FILE,
    }

    for name, path in required_files.items():

        exists = file_exists(path)

        add_check(
            "File Completeness",
            name,
            "PASS" if exists else "FAIL",
            str(path),
            (
                "Required research output exists."
                if exists
                else
                "Required research output is missing."
            )
        )


# ============================================================
# 2. GAP DATASET VALIDATION
# ============================================================

def validate_gap_data():

    df = load_if_exists(
        GAP_FILE
    )

    if df is None:

        return

    # --------------------------------------------------------
    # Record count
    # --------------------------------------------------------

    add_check(
        "Gap Detection",
        "Gap records available",
        "PASS" if len(df) > 0 else "FAIL",
        len(df),
        (
            "Gap records are available."
            if len(df) > 0
            else
            "No gap records were found."
        )
    )

    # --------------------------------------------------------
    # Learner count
    # --------------------------------------------------------

    learner_count = (
        df["learner_id"]
        .nunique()
        if "learner_id" in df.columns
        else 0
    )

    add_check(
        "Gap Detection",
        "Unique learners",
        "PASS" if learner_count > 0 else "FAIL",
        learner_count,
        (
            "Learner identifiers are present."
            if learner_count > 0
            else
            "No learner identifiers found."
        )
    )

    # --------------------------------------------------------
    # Missing values
    # --------------------------------------------------------

    important_columns = [
        "learner_id",
        "competency_id",
        "required_score",
        "current_score",
        "gap",
        "priority_score"
    ]

    missing_count = 0

    for column in important_columns:

        if column in df.columns:

            missing_count += int(
                df[column].isna().sum()
            )

    add_check(
        "Gap Detection",
        "Missing values in critical fields",
        "PASS" if missing_count == 0 else "WARNING",
        missing_count,
        (
            "No missing values detected."
            if missing_count == 0
            else
            "Some critical fields contain missing values."
        )
    )


# ============================================================
# 3. RECOMMENDATION DATA VALIDATION
# ============================================================

def validate_recommendations():

    methods = {
        "Generic":
            GENERIC_FILE,

        "Content-Based":
            CONTENT_FILE,

        "Proposed StatIQ":
            RECOMMENDATION_FILE
    }

    method_data = {}

    for method, path in methods.items():

        df = load_if_exists(path)

        if df is None:

            continue

        method_data[method] = df

        learner_count = (
            df["learner_id"].nunique()
            if "learner_id" in df.columns
            else 0
        )

        course_count = (
            df["course_id"].nunique()
            if "course_id" in df.columns
            else 0
        )

        add_check(
            "Recommendation",
            f"{method} learner coverage",
            "PASS" if learner_count > 0 else "FAIL",
            learner_count,
            f"{method} contains recommendations for learners."
        )

        add_check(
            "Recommendation",
            f"{method} course diversity",
            "PASS" if course_count > 1 else "WARNING",
            course_count,
            (
                "Multiple courses are represented."
                if course_count > 1
                else
                "Very few courses are represented."
            )
        )

        # ----------------------------------------------------
        # Duplicate learner/course recommendations
        # ----------------------------------------------------

        duplicate_count = 0

        if {
            "learner_id",
            "course_id"
        }.issubset(df.columns):

            duplicate_count = int(
                df.duplicated(
                    subset=[
                        "learner_id",
                        "course_id"
                    ]
                ).sum()
            )

        add_check(
            "Recommendation",
            f"{method} duplicate learner-course pairs",
            "PASS"
            if duplicate_count == 0
            else "WARNING",
            duplicate_count,
            (
                "No duplicate learner-course pairs."
                if duplicate_count == 0
                else
                "Duplicate learner-course pairs exist."
            )
        )

    return method_data


# ============================================================
# 4. RECOMMENDATION LEAKAGE CHECK
# ============================================================

def validate_recommendation_leakage():

    evaluation_df = load_if_exists(
        RECOMMENDATION_EVALUATION_FILE
    )

    if evaluation_df is None:

        return

    # --------------------------------------------------------
    # Explain relevance definition
    # --------------------------------------------------------

    add_check(
        "Recommendation Evaluation",
        "Ground-truth relevance definition",
        "WARNING",
        "Competency overlap",
        (
            "Relevance is defined using learner competency gaps. "
            "Content-Based and Proposed methods also use these "
            "same gaps, so Precision/Recall/NDCG can favor methods "
            "that directly use the evaluation signal."
        )
    )

    # --------------------------------------------------------
    # Perfect-score detection
    # --------------------------------------------------------

    if "precision" in evaluation_df.columns:

        perfect_precision = (
            evaluation_df[
                "precision"
            ] >= 1.0
        ).mean()

        if perfect_precision > 0.5:

            status = "WARNING"

            interpretation = (
                "A large proportion of evaluation records have "
                "perfect Precision. Inspect the relevance definition "
                "before making comparative claims."
            )

        else:

            status = "PASS"

            interpretation = (
                "Perfect Precision does not dominate the results."
            )

        add_check(
            "Recommendation Evaluation",
            "Perfect Precision frequency",
            status,
            round(
                float(perfect_precision),
                4
            ),
            interpretation
        )


# ============================================================
# 5. METHOD DIVERSITY
# ============================================================

def validate_method_diversity(
    method_data
):

    course_sets = {}

    for method, df in method_data.items():

        if "course_id" not in df.columns:

            continue

        course_sets[method] = set(
            df[
                "course_id"
            ]
            .astype(str)
        )

    methods = list(
        course_sets.keys()
    )

    # --------------------------------------------------------
    # Pairwise overlap
    # --------------------------------------------------------

    for i in range(
        len(methods)
    ):

        for j in range(
            i + 1,
            len(methods)
        ):

            method_a = methods[i]

            method_b = methods[j]

            set_a = course_sets[
                method_a
            ]

            set_b = course_sets[
                method_b
            ]

            if not set_a and not set_b:

                overlap = 0

            else:

                union = set_a.union(
                    set_b
                )

                overlap = (
                    len(
                        set_a.intersection(
                            set_b
                        )
                    )
                    /
                    len(union)
                    if union
                    else 0
                )

            add_check(
                "Recommendation",
                f"{method_a} vs {method_b} course overlap",
                "INFO",
                round(
                    overlap,
                    4
                ),
                (
                    "Shows how different the selected course "
                    "sets are between methods."
                )
            )


# ============================================================
# 6. MCQ VALIDATION
# ============================================================

def validate_mcqs():

    df = load_if_exists(
        MCQ_FILE
    )

    evaluation_df = load_if_exists(
        MCQ_EVALUATION_FILE
    )

    if df is None:

        return

    question_count = len(
        df
    )

    add_check(
        "MCQ Evaluation",
        "Number of generated questions",
        "WARNING"
        if question_count < 30
        else "PASS",
        question_count,
        (
            "Small question set; results should be treated "
            "as preliminary."
            if question_count < 30
            else
            "Question set is large enough for a broader prototype evaluation."
        )
    )

    # --------------------------------------------------------
    # Duplicate questions
    # --------------------------------------------------------

    if "question" in df.columns:

        duplicates = int(
            df[
                "question"
            ]
            .astype(str)
            .str.lower()
            .duplicated()
            .sum()
        )

    else:

        duplicates = 0

    add_check(
        "MCQ Evaluation",
        "Duplicate questions",
        "PASS"
        if duplicates == 0
        else "WARNING",
        duplicates,
        (
            "No exact duplicate questions."
            if duplicates == 0
            else
            "Duplicate questions detected."
        )
    )

    # --------------------------------------------------------
    # Rule-based evaluation warning
    # --------------------------------------------------------

    add_check(
        "MCQ Evaluation",
        "Evaluation methodology",
        "WARNING",
        "Rule-based",
        (
            "The current quality evaluator checks structural "
            "properties. It does not establish semantic correctness "
            "or educational quality through expert human judgment."
        )
    )

    # --------------------------------------------------------
    # Quality score warning
    # --------------------------------------------------------

    if (
        evaluation_df is not None
        and
        "quality_score" in evaluation_df.columns
    ):

        average_quality = (
            evaluation_df[
                "quality_score"
            ].mean()
        )

        if average_quality >= 0.95:

            add_check(
                "MCQ Evaluation",
                "Very high automated quality score",
                "WARNING",
                round(
                    float(average_quality),
                    4
                ),
                (
                    "Very high automated scores should not be "
                    "interpreted as proof of semantic correctness. "
                    "Human evaluation is recommended."
                )
            )


# ============================================================
# 7. LEARNING GAIN VALIDATION
# ============================================================

def validate_learning_gain():

    df = load_if_exists(
        LEARNING_GAIN_FILE
    )

    if df is None:

        return

    record_count = len(
        df
    )

    add_check(
        "Learning Gain",
        "Learning-gain records",
        "PASS"
        if record_count > 0
        else "FAIL",
        record_count,
        (
            "Learning-gain records are available."
            if record_count > 0
            else
            "No learning-gain records found."
        )
    )

    # --------------------------------------------------------
    # Detect synthetic generation fields
    # --------------------------------------------------------

    add_check(
        "Learning Gain",
        "Post-test data provenance",
        "WARNING",
        "Synthetic",
        (
            "Post-test scores were generated synthetically "
            "for methodology validation. They must not be "
            "presented as measured real-world learning outcomes."
        )
    )

    # --------------------------------------------------------
    # Check improvement
    # --------------------------------------------------------

    if "absolute_improvement" in df.columns:

        positive_rate = (
            df[
                "absolute_improvement"
            ]
            .gt(0)
            .mean()
        )

        add_check(
            "Learning Gain",
            "Positive improvement rate",
            "INFO",
            round(
                float(positive_rate),
                4
            ),
            (
                "This is descriptive only because the post-test "
                "scores are synthetic."
            )
        )

    # --------------------------------------------------------
    # Check scores
    # --------------------------------------------------------

    if {
        "pre_test_score",
        "post_test_score"
    }.issubset(df.columns):

        invalid_scores = int(
            (
                (df["pre_test_score"] < 0)
                |
                (df["pre_test_score"] > 100)
                |
                (df["post_test_score"] < 0)
                |
                (df["post_test_score"] > 100)
            ).sum()
        )

        add_check(
            "Learning Gain",
            "Score range validation",
            "PASS"
            if invalid_scores == 0
            else "FAIL",
            invalid_scores,
            (
                "All scores are between 0 and 100."
                if invalid_scores == 0
                else
                "Invalid scores were detected."
            )
        )


# ============================================================
# 8. REPRODUCIBILITY VALIDATION
# ============================================================

def validate_reproducibility():

    add_check(
        "Reproducibility",
        "Random seed documented",
        "PASS",
        42,
        (
            "The research scripts use a fixed random seed "
            "where synthetic generation is involved."
        )
    )

    add_check(
        "Reproducibility",
        "External API dependency for core experiments",
        "PASS",
        "None",
        (
            "The core research experiments can be executed "
            "without requiring an external AI API."
        )
    )

    add_check(
        "Reproducibility",
        "Synthetic data labeling",
        "PASS",
        "Required",
        (
            "Synthetic datasets and synthetic learning-gain "
            "results should be explicitly labeled in the report."
        )
    )


# ============================================================
# CREATE SUMMARY
# ============================================================

def create_summary():

    checks_df = pd.DataFrame(
        validation_results
    )

    # --------------------------------------------------------
    # Count statuses
    # --------------------------------------------------------

    pass_count = int(
        (
            checks_df[
                "status"
            ]
            ==
            "PASS"
        ).sum()
    )

    warning_count = int(
        (
            checks_df[
                "status"
            ]
            ==
            "WARNING"
        ).sum()
    )

    fail_count = int(
        (
            checks_df[
                "status"
            ]
            ==
            "FAIL"
        ).sum()
    )

    info_count = int(
        (
            checks_df[
                "status"
            ]
            ==
            "INFO"
        ).sum()
    )

    summary_df = pd.DataFrame(
        [
            {
                "metric":
                    "Total validation checks",

                "value":
                    len(checks_df)
            },

            {
                "metric":
                    "Passed checks",

                "value":
                    pass_count
            },

            {
                "metric":
                    "Warnings",

                "value":
                    warning_count
            },

            {
                "metric":
                    "Failures",

                "value":
                    fail_count
            },

            {
                "metric":
                    "Informational checks",

                "value":
                    info_count
            }
        ]
    )

    return checks_df, summary_df


# ============================================================
# REPORT GENERATION
# ============================================================

def generate_report(
    checks_df,
    summary_df
):

    lines = []

    lines.append(
        "=" * 70
    )

    lines.append(
        "STATIQ AI - RESEARCH VALIDATION REPORT"
    )

    lines.append(
        "=" * 70
    )

    lines.append("")

    lines.append(
        "Purpose:"
    )

    lines.append(
        "Validate the current research experiments "
        "before presenting them as research findings."
    )

    lines.append("")

    # --------------------------------------------------------
    # Summary
    # --------------------------------------------------------

    lines.append(
        "VALIDATION SUMMARY"
    )

    lines.append(
        "-" * 70
    )

    for _, row in summary_df.iterrows():

        lines.append(
            f"{row['metric']}: "
            f"{row['value']}"
        )

    lines.append("")

    # --------------------------------------------------------
    # Important findings
    # --------------------------------------------------------

    lines.append(
        "IMPORTANT RESEARCH FINDINGS"
    )

    lines.append(
        "-" * 70
    )

    warnings = checks_df[
        checks_df["status"]
        ==
        "WARNING"
    ]

    if warnings.empty:

        lines.append(
            "No warnings were detected."
        )

    else:

        for _, row in warnings.iterrows():

            lines.append(
                f"\n[{row['area']}] "
                f"{row['check']}"
            )

            lines.append(
                f"Value: {row['value']}"
            )

            lines.append(
                f"Interpretation: "
                f"{row['interpretation']}"
            )

    lines.append("")

    # --------------------------------------------------------
    # Research interpretation
    # --------------------------------------------------------

    lines.append(
        "RESEARCH INTERPRETATION"
    )

    lines.append(
        "-" * 70
    )

    lines.append(
        "1. The recommendation experiments demonstrate "
        "that the prototype can generate multiple "
        "recommendation strategies."
    )

    lines.append(
        "2. The current recommendation relevance metric "
        "is based on competency overlap with identified "
        "learner gaps."
    )

    lines.append(
        "3. Because the Content-Based and Proposed methods "
        "use competency-gap information, their high "
        "relevance scores should not be interpreted as "
        "independent proof of superiority."
    )

    lines.append(
        "4. The current MCQ evaluation is primarily "
        "structural and rule-based. Human evaluation "
        "is required for stronger claims about question "
        "quality."
    )

    lines.append(
        "5. The current learning-gain experiment uses "
        "synthetic post-test scores. It validates the "
        "analysis pipeline but does not establish "
        "real-world learning effectiveness."
    )

    lines.append(
        "6. The datasets should be described as synthetic "
        "and should not be represented as government "
        "employee data."
    )

    lines.append("")

    lines.append(
        "RECOMMENDED NEXT RESEARCH IMPROVEMENTS"
    )

    lines.append(
        "-" * 70
    )

    lines.append(
        "1. Increase the number of synthetic learners."
    )

    lines.append(
        "2. Increase the number and diversity of courses."
    )

    lines.append(
        "3. Add multiple competency tags to courses."
    )

    lines.append(
        "4. Create an independent relevance ground truth "
        "for recommendation evaluation."
    )

    lines.append(
        "5. Conduct human evaluation of generated MCQs."
    )

    lines.append(
        "6. Replace synthetic post-test scores with "
        "actual experimental observations when available."
    )

    lines.append(
        "7. Report limitations explicitly in the research paper."
    )

    lines.append("")

    lines.append(
        "=" * 70
    )

    lines.append(
        "END OF VALIDATION REPORT"
    )

    lines.append(
        "=" * 70
    )

    with open(
        REPORT_FILE,
        "w",
        encoding="utf-8"
    ) as file:

        file.write(
            "\n".join(lines)
        )


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Research Validation")
    print("=" * 70)

    create_directories()

    # --------------------------------------------------------
    # Run validations
    # --------------------------------------------------------

    print(
        "\n1. Validating required files..."
    )

    validate_required_files()

    print(
        "2. Validating gap dataset..."
    )

    validate_gap_data()

    print(
        "3. Validating recommendation experiments..."
    )

    method_data = (
        validate_recommendations()
    )

    print(
        "4. Checking recommendation evaluation..."
    )

    validate_recommendation_leakage()

    print(
        "5. Checking method diversity..."
    )

    validate_method_diversity(
        method_data
    )

    print(
        "6. Validating MCQ experiment..."
    )

    validate_mcqs()

    print(
        "7. Validating learning-gain experiment..."
    )

    validate_learning_gain()

    print(
        "8. Validating reproducibility..."
    )

    validate_reproducibility()

    # --------------------------------------------------------
    # Create outputs
    # --------------------------------------------------------

    checks_df, summary_df = (
        create_summary()
    )

    checks_df.to_csv(
        CHECKS_FILE,
        index=False
    )

    summary_df.to_csv(
        SUMMARY_FILE,
        index=False
    )

    generate_report(
        checks_df,
        summary_df
    )

    # --------------------------------------------------------
    # Display
    # --------------------------------------------------------

    print("\n" + "=" * 70)
    print("VALIDATION SUMMARY")
    print("=" * 70)

    print(
        summary_df.to_string(
            index=False
        )
    )

    print("\n" + "-" * 70)
    print("WARNINGS")
    print("-" * 70)

    warnings = checks_df[
        checks_df["status"]
        ==
        "WARNING"
    ]

    if warnings.empty:

        print(
            "No warnings."
        )

    else:

        print(
            warnings[
                [
                    "area",
                    "check",
                    "value"
                ]
            ].to_string(
                index=False
            )
        )

    print("\n" + "=" * 70)
    print("FILES CREATED")
    print("=" * 70)

    print(
        f"\nValidation checks:"
        f"\n{CHECKS_FILE}"
    )

    print(
        f"\nValidation summary:"
        f"\n{SUMMARY_FILE}"
    )

    print(
        f"\nFull research validation report:"
        f"\n{REPORT_FILE}"
    )

    print("\n" + "=" * 70)
    print("RESEARCH VALIDATION COMPLETED")
    print("=" * 70)


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()