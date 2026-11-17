"""
StatIQ AI - MCQ Quality Evaluation

Evaluates generated MCQs using reproducible rule-based
quality checks.

Metrics:
    1. Correct answer validity
    2. Option uniqueness
    3. Distractor quality
    4. Question relevance
    5. Difficulty distribution
    6. Duplicate rate
    7. Source traceability

Input:
    research/data/generated_questions.csv

Output:
    research/data/mcq_evaluation.csv
    research/data/mcq_evaluation_summary.csv
"""

from pathlib import Path
import re
import pandas as pd


# ============================================================
# PATH CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

INPUT_FILE = (
    DATA_DIR /
    "generated_questions.csv"
)

OUTPUT_FILE = (
    DATA_DIR /
    "mcq_evaluation.csv"
)

SUMMARY_FILE = (
    DATA_DIR /
    "mcq_evaluation_summary.csv"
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
# TEXT NORMALIZATION
# ============================================================

def normalize_text(text):

    text = str(text).lower()

    text = re.sub(
        r"\s+",
        " ",
        text
    )

    return text.strip()


# ============================================================
# CORRECT ANSWER VALIDITY
# ============================================================

def check_correct_answer(row):

    correct_option = str(
        row["correct_answer"]
    ).strip().upper()

    valid_options = {
        "A",
        "B",
        "C",
        "D"
    }

    return (
        correct_option in valid_options
    )


# ============================================================
# OPTION UNIQUENESS
# ============================================================

def check_option_uniqueness(row):

    options = [
        normalize_text(row["option_a"]),
        normalize_text(row["option_b"]),
        normalize_text(row["option_c"]),
        normalize_text(row["option_d"])
    ]

    return len(
        set(options)
    ) == 4


# ============================================================
# DISTRACTOR QUALITY
# ============================================================

def check_distractor_quality(row):

    answer = normalize_text(
        row["answer_text"]
    )

    distractors = [
        normalize_text(row["option_a"]),
        normalize_text(row["option_b"]),
        normalize_text(row["option_c"]),
        normalize_text(row["option_d"])
    ]

    # Remove the correct answer
    distractors = [
        option
        for option in distractors
        if option != answer
    ]

    if len(distractors) != 3:

        return 0.0

    # Basic quality score
    #
    # A distractor receives 1 point when:
    # - it is not the correct answer
    # - it is not empty
    # - it is not a generic placeholder

    score = 0

    for distractor in distractors:

        if not distractor:
            continue

        if distractor in {
            "option 1",
            "option 2",
            "option 3",
            "option 4"
        }:
            continue

        score += 1

    return score / 3


# ============================================================
# QUESTION RELEVANCE
# ============================================================

def check_relevance(row):

    question = normalize_text(
        row["question"]
    )

    source = normalize_text(
        row["source_sentence"]
    )

    answer = normalize_text(
        row["answer_text"]
    )

    # The question should have:
    # - meaningful question text
    # - source material
    # - answer connected to source

    if len(question) < 20:
        return 0.0

    if len(source) < 20:
        return 0.0

    if not answer:
        return 0.0

    if answer in source:
        return 1.0

    return 0.5


# ============================================================
# SOURCE TRACEABILITY
# ============================================================

def check_source_traceability(row):

    source_sentence = str(
        row["source_sentence"]
    ).strip()

    source_id = str(
        row["source_id"]
    ).strip()

    if (
        len(source_sentence) >= 20
        and
        len(source_id) >= 6
    ):

        return 1.0

    return 0.0


# ============================================================
# DUPLICATE DETECTION
# ============================================================

def calculate_duplicate_flags(dataframe):

    normalized_questions = (
        dataframe["question"]
        .apply(normalize_text)
    )

    duplicate_flags = (
        normalized_questions
        .duplicated(
            keep=False
        )
    )

    return duplicate_flags


# ============================================================
# DIFFICULTY DISTRIBUTION
# ============================================================

def calculate_difficulty_distribution(
    dataframe
):

    distribution = (
        dataframe["difficulty"]
        .value_counts()
        .to_dict()
    )

    return distribution


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - MCQ Quality Evaluation")
    print("=" * 70)

    # --------------------------------------------------------
    # Validate input
    # --------------------------------------------------------

    validate_file(
        INPUT_FILE
    )

    # --------------------------------------------------------
    # Load generated questions
    # --------------------------------------------------------

    questions_df = pd.read_csv(
        INPUT_FILE
    )

    print(
        f"\nQuestions loaded: "
        f"{len(questions_df)}"
    )

    # --------------------------------------------------------
    # Validate columns
    # --------------------------------------------------------

    validate_columns(
        questions_df,
        [
            "question_id",
            "question",
            "option_a",
            "option_b",
            "option_c",
            "option_d",
            "correct_answer",
            "answer_text",
            "difficulty",
            "source_sentence",
            "source_id"
        ],
        "generated_questions.csv"
    )

    # --------------------------------------------------------
    # Duplicate detection
    # --------------------------------------------------------

    questions_df[
        "is_duplicate"
    ] = calculate_duplicate_flags(
        questions_df
    )

    # --------------------------------------------------------
    # Evaluate every question
    # --------------------------------------------------------

    evaluation_rows = []

    for _, row in questions_df.iterrows():

        correct_valid = (
            check_correct_answer(row)
        )

        options_unique = (
            check_option_uniqueness(row)
        )

        distractor_score = (
            check_distractor_quality(row)
        )

        relevance_score = (
            check_relevance(row)
        )

        traceability_score = (
            check_source_traceability(row)
        )

        duplicate = bool(
            row["is_duplicate"]
        )

        # ----------------------------------------------------
        # Overall quality score
        # ----------------------------------------------------

        quality_score = (
            (
                float(correct_valid)
                +
                float(options_unique)
                +
                distractor_score
                +
                relevance_score
                +
                traceability_score
            )
            / 5
        )

        # ----------------------------------------------------
        # Quality category
        # ----------------------------------------------------

        if quality_score >= 0.80:

            quality_category = "High"

        elif quality_score >= 0.60:

            quality_category = "Medium"

        else:

            quality_category = "Needs Review"

        evaluation_rows.append(
            {
                "question_id":
                    row["question_id"],

                "difficulty":
                    row["difficulty"],

                "correct_answer_valid":
                    int(correct_valid),

                "options_unique":
                    int(options_unique),

                "distractor_quality":
                    round(
                        distractor_score,
                        4
                    ),

                "relevance_score":
                    round(
                        relevance_score,
                        4
                    ),

                "source_traceability":
                    round(
                        traceability_score,
                        4
                    ),

                "is_duplicate":
                    int(duplicate),

                "quality_score":
                    round(
                        quality_score,
                        4
                    ),

                "quality_category":
                    quality_category
            }
        )

    # --------------------------------------------------------
    # Evaluation DataFrame
    # --------------------------------------------------------

    evaluation_df = pd.DataFrame(
        evaluation_rows
    )

    # --------------------------------------------------------
    # Save detailed results
    # --------------------------------------------------------

    evaluation_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # --------------------------------------------------------
    # Summary metrics
    # --------------------------------------------------------

    total_questions = len(
        evaluation_df
    )

    if total_questions == 0:

        print(
            "\nNo questions available."
        )

        return

    correctness = (
        evaluation_df[
            "correct_answer_valid"
        ].mean()
    )

    option_quality = (
        evaluation_df[
            "options_unique"
        ].mean()
    )

    distractor_quality = (
        evaluation_df[
            "distractor_quality"
        ].mean()
    )

    relevance = (
        evaluation_df[
            "relevance_score"
        ].mean()
    )

    traceability = (
        evaluation_df[
            "source_traceability"
        ].mean()
    )

    duplicate_rate = (
        evaluation_df[
            "is_duplicate"
        ].mean()
    )

    average_quality = (
        evaluation_df[
            "quality_score"
        ].mean()
    )

    # --------------------------------------------------------
    # Difficulty distribution
    # --------------------------------------------------------

    difficulty_distribution = (
        calculate_difficulty_distribution(
            questions_df
        )
    )

    easy_count = difficulty_distribution.get(
        "Easy",
        0
    )

    medium_count = difficulty_distribution.get(
        "Medium",
        0
    )

    hard_count = difficulty_distribution.get(
        "Hard",
        0
    )

    # --------------------------------------------------------
    # Quality categories
    # --------------------------------------------------------

    high_count = (
        evaluation_df[
            "quality_category"
        ]
        .eq("High")
        .sum()
    )

    medium_quality_count = (
        evaluation_df[
            "quality_category"
        ]
        .eq("Medium")
        .sum()
    )

    review_count = (
        evaluation_df[
            "quality_category"
        ]
        .eq("Needs Review")
        .sum()
    )

    # --------------------------------------------------------
    # Summary DataFrame
    # --------------------------------------------------------

    summary_df = pd.DataFrame(
        [
            {
                "metric":
                    "Total Questions",

                "value":
                    total_questions
            },

            {
                "metric":
                    "Correct Answer Validity",

                "value":
                    round(
                        correctness,
                        4
                    )
            },

            {
                "metric":
                    "Option Uniqueness",

                "value":
                    round(
                        option_quality,
                        4
                    )
            },

            {
                "metric":
                    "Average Distractor Quality",

                "value":
                    round(
                        distractor_quality,
                        4
                    )
            },

            {
                "metric":
                    "Average Relevance",

                "value":
                    round(
                        relevance,
                        4
                    )
            },

            {
                "metric":
                    "Source Traceability",

                "value":
                    round(
                        traceability,
                        4
                    )
            },

            {
                "metric":
                    "Duplicate Rate",

                "value":
                    round(
                        duplicate_rate,
                        4
                    )
            },

            {
                "metric":
                    "Average Quality Score",

                "value":
                    round(
                        average_quality,
                        4
                    )
            },

            {
                "metric":
                    "Easy Questions",

                "value":
                    easy_count
            },

            {
                "metric":
                    "Medium Questions",

                "value":
                    medium_count
            },

            {
                "metric":
                    "Hard Questions",

                "value":
                    hard_count
            },

            {
                "metric":
                    "High Quality Questions",

                "value":
                    high_count
            },

            {
                "metric":
                    "Medium Quality Questions",

                "value":
                    medium_quality_count
            },

            {
                "metric":
                    "Questions Needing Review",

                "value":
                    review_count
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

    # --------------------------------------------------------
    # Display results
    # --------------------------------------------------------

    print("\n" + "=" * 70)
    print("MCQ QUALITY RESULTS")
    print("=" * 70)

    print(
        f"\nTotal questions:"
        f" {total_questions}"
    )

    print(
        f"Correct answer validity:"
        f" {correctness:.2%}"
    )

    print(
        f"Option uniqueness:"
        f" {option_quality:.2%}"
    )

    print(
        f"Distractor quality:"
        f" {distractor_quality:.2%}"
    )

    print(
        f"Relevance:"
        f" {relevance:.2%}"
    )

    print(
        f"Source traceability:"
        f" {traceability:.2%}"
    )

    print(
        f"Duplicate rate:"
        f" {duplicate_rate:.2%}"
    )

    print(
        f"Average quality score:"
        f" {average_quality:.2%}"
    )

    print("\nDifficulty distribution:")

    print(
        f"Easy       : {easy_count}"
    )

    print(
        f"Medium     : {medium_count}"
    )

    print(
        f"Hard       : {hard_count}"
    )

    print("\nQuality categories:")

    print(
        f"High       : {high_count}"
    )

    print(
        f"Medium     : {medium_quality_count}"
    )

    print(
        f"Needs Review: {review_count}"
    )

    print("\n" + "=" * 70)
    print("FILES CREATED")
    print("=" * 70)

    print(
        f"\nDetailed evaluation:"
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