"""
StatIQ AI - Competency-Based MCQ Generator

Purpose:
    Generate a larger, competency-linked MCQ dataset for
    research evaluation.

Input:
    research/data/competencies.csv
    research/data/courses.csv

Output:
    research/data/generated_questions.csv

The generator creates deterministic synthetic learning
material for each competency and generates multiple MCQs.

IMPORTANT:
    These questions are synthetic and require human review.
"""

from pathlib import Path
import hashlib
import random
import re

import pandas as pd


# ============================================================
# CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]

DATA_DIR = BASE_DIR / "research" / "data"

COMPETENCIES_FILE = (
    DATA_DIR /
    "competencies.csv"
)

COURSES_FILE = (
    DATA_DIR /
    "courses.csv"
)

OUTPUT_FILE = (
    DATA_DIR /
    "generated_questions.csv"
)

RANDOM_SEED = 42

QUESTIONS_PER_COMPETENCY = 4

random.seed(
    RANDOM_SEED
)


# ============================================================
# COMPETENCY MATERIAL
# ============================================================

COMPETENCY_MATERIAL = {

    "Survey Design": [
        (
            "Survey design defines how data will be collected "
            "from a target population."
        ),
        (
            "A survey design specifies the population, sampling "
            "approach, data collection method and measurement "
            "procedures."
        ),
        (
            "A well-designed survey helps collect information "
            "systematically from the target population."
        ),
        (
            "Survey design decisions influence the quality and "
            "usefulness of collected statistical data."
        )
    ],

    "Sampling": [
        (
            "Sampling is the process of selecting a subset of "
            "units from a population to estimate characteristics "
            "of the entire population."
        ),
        (
            "A simple random sample gives every unit in the "
            "population an equal probability of being selected."
        ),
        (
            "Stratified sampling divides a population into "
            "homogeneous groups called strata and selects "
            "samples from each stratum."
        ),
        (
            "The sampling method affects how well a sample "
            "represents the target population."
        )
    ],

    "National Accounts": [
        (
            "National accounts provide a systematic framework "
            "for measuring economic activity within an economy."
        ),
        (
            "Gross domestic product measures the value of final "
            "goods and services produced within an economy."
        ),
        (
            "National accounts organize information about "
            "production, income and expenditure in an economy."
        ),
        (
            "Economic aggregates are used to describe the "
            "overall performance of an economy."
        )
    ],

    "Price Statistics": [
        (
            "Price statistics measure changes in prices of "
            "goods and services over time."
        ),
        (
            "A price index summarizes changes in the prices of "
            "a selected basket of goods and services."
        ),
        (
            "Consumer price statistics are commonly used to "
            "study changes in prices faced by households."
        ),
        (
            "Price indices can be used to measure changes in "
            "the general price level."
        )
    ],

    "Labour Statistics": [
        (
            "Labour statistics provide information about "
            "employment, unemployment and participation in "
            "the labour market."
        ),
        (
            "The labour force generally includes people who are "
            "employed and people who are actively seeking work."
        ),
        (
            "Employment statistics help describe the condition "
            "of the labour market."
        ),
        (
            "Labour statistics can be used to analyze changes "
            "in employment patterns over time."
        )
    ],

    "Data Quality": [
        (
            "Data quality refers to the degree to which data is "
            "accurate, complete, consistent, timely, valid and "
            "fit for its intended purpose."
        ),
        (
            "Accuracy indicates how closely data represents the "
            "true value being measured."
        ),
        (
            "Completeness measures whether required information "
            "is available in a dataset."
        ),
        (
            "Timeliness describes whether data is available "
            "when it is needed."
        )
    ],

    "Python": [
        (
            "Python is a programming language commonly used "
            "for data analysis, statistics and machine learning."
        ),
        (
            "Python provides libraries that support data "
            "processing, analysis and visualization."
        ),
        (
            "Pandas is commonly used in Python for working "
            "with structured tabular data."
        ),
        (
            "Python can be used to automate data processing "
            "and statistical analysis tasks."
        )
    ],

    "R": [
        (
            "R is a programming language and environment "
            "commonly used for statistical computing."
        ),
        (
            "R provides packages for statistical analysis "
            "and data visualization."
        ),
        (
            "R is widely used for statistical modelling "
            "and data analysis."
        ),
        (
            "Statistical methods can be implemented and "
            "visualized using the R environment."
        )
    ],

    "SQL": [
        (
            "SQL is used to store, retrieve and manipulate "
            "data in relational databases."
        ),
        (
            "The SELECT statement is commonly used to retrieve "
            "records from a relational database."
        ),
        (
            "SQL queries can filter database records using "
            "conditions."
        ),
        (
            "Relational databases organize data using tables "
            "containing rows and columns."
        )
    ],

    "Data Visualization": [
        (
            "Data visualization presents information using "
            "charts, graphs and other visual representations."
        ),
        (
            "Bar charts are commonly used to compare values "
            "across different categories."
        ),
        (
            "Line charts can be used to show changes or trends "
            "over time."
        ),
        (
            "Effective visualization helps users identify "
            "patterns and relationships in data."
        )
    ],

    "Machine Learning": [
        (
            "Machine learning enables computer systems to learn "
            "patterns from data."
        ),
        (
            "Supervised learning uses labelled data to learn "
            "a relationship between inputs and outputs."
        ),
        (
            "Classification assigns observations to predefined "
            "categories."
        ),
        (
            "A model should be evaluated using appropriate "
            "data that was not used for training."
        )
    ],

    "APIs": [
        (
            "An API provides a defined interface through which "
            "software systems can communicate."
        ),
        (
            "REST APIs commonly use HTTP methods to interact "
            "with resources."
        ),
        (
            "An API response can contain structured data such "
            "as JSON."
        ),
        (
            "APIs allow applications to exchange data and "
            "services programmatically."
        )
    ],

    "Cybersecurity": [
        (
            "Cybersecurity protects information systems and "
            "data from unauthorized access and attacks."
        ),
        (
            "Authentication verifies the identity of a user "
            "or system."
        ),
        (
            "Authorization determines which resources an "
            "authenticated user can access."
        ),
        (
            "Strong security practices help reduce the risk "
            "of unauthorized access to information systems."
        )
    ],

    "Data Privacy": [
        (
            "Data privacy concerns the appropriate collection, "
            "use, storage and sharing of personal information."
        ),
        (
            "Personal data should be handled according to "
            "applicable privacy requirements."
        ),
        (
            "Data minimization means collecting only the "
            "information necessary for a defined purpose."
        ),
        (
            "Access controls can help prevent unauthorized "
            "use of sensitive information."
        )
    ],

    "Digital Public Infrastructure": [
        (
            "Digital public infrastructure provides shared "
            "digital systems that support public services."
        ),
        (
            "Digital public infrastructure can enable secure "
            "and scalable delivery of public services."
        ),
        (
            "Interoperability allows different digital systems "
            "to exchange and use information."
        ),
        (
            "Shared digital infrastructure can support "
            "multiple public-service applications."
        )
    ],

    "Communication": [
        (
            "Effective communication helps people exchange "
            "information clearly and accurately."
        ),
        (
            "Clear communication reduces ambiguity when "
            "explaining information to stakeholders."
        ),
        (
            "Active listening involves paying attention to "
            "information provided by another person."
        ),
        (
            "Communication is important when presenting "
            "statistical findings to different audiences."
        )
    ],

    "Leadership": [
        (
            "Leadership involves guiding people toward "
            "shared objectives."
        ),
        (
            "Effective leaders communicate goals and "
            "coordinate team activities."
        ),
        (
            "Leadership can involve supporting team members "
            "and resolving challenges."
        ),
        (
            "Good leadership encourages collaboration toward "
            "organizational objectives."
        )
    ],

    "Project Management": [
        (
            "Project management involves planning, organizing "
            "and controlling activities to achieve objectives."
        ),
        (
            "A project schedule helps organize tasks and "
            "their expected completion times."
        ),
        (
            "Risk management identifies and addresses "
            "potential problems affecting a project."
        ),
        (
            "Project management helps coordinate resources "
            "and activities within defined constraints."
        )
    ],

    "Decision Making": [
        (
            "Decision making involves selecting an appropriate "
            "course of action from available alternatives."
        ),
        (
            "Evidence-based decisions use relevant information "
            "to support the selection of an option."
        ),
        (
            "Decision making can involve comparing alternatives "
            "against defined criteria."
        ),
        (
            "Reliable data can support more informed decisions "
            "in organizational settings."
        )
    ]
}


# ============================================================
# TEXT UTILITIES
# ============================================================

STOPWORDS = {
    "the",
    "a",
    "an",
    "is",
    "are",
    "of",
    "to",
    "and",
    "in",
    "for",
    "from",
    "with",
    "on",
    "by",
    "as",
    "that",
    "this",
    "be",
    "its",
    "into",
    "used",
    "using",
    "which",
    "can",
    "how"
}


def normalize_text(text):

    return re.sub(
        r"\s+",
        " ",
        str(text)
    ).strip()


# ============================================================
# ANSWER EXTRACTION
# ============================================================

def identify_answer(
    sentence,
    competency_name
):

    # --------------------------------------------------------
    # Explicit competency name
    # --------------------------------------------------------

    if (
        competency_name.lower()
        in sentence.lower()
    ):

        return competency_name

    # --------------------------------------------------------
    # Common definition patterns
    # --------------------------------------------------------

    match = re.match(
        r"^([A-Z][A-Za-z-]+)\s+(?:is|are)\s+",
        sentence
    )

    if match:

        return match.group(1)

    # --------------------------------------------------------
    # Known terms
    # --------------------------------------------------------

    terms = re.findall(
        r"\b[A-Za-z][A-Za-z-]{3,}\b",
        sentence
    )

    for term in terms:

        if term.lower() not in STOPWORDS:

            return term

    return None


# ============================================================
# DISTRACTOR GENERATION
# ============================================================

def generate_distractors(
    answer,
    competency_name,
    all_answers
):

    candidates = []

    # --------------------------------------------------------
    # Prefer answers from other competencies
    # --------------------------------------------------------

    for candidate in all_answers:

        if (
            candidate.lower()
            ==
            answer.lower()
        ):
            continue

        if (
            candidate.lower()
            not in [
                item.lower()
                for item in candidates
            ]
        ):

            candidates.append(
                candidate
            )

    random.shuffle(
        candidates
    )

    distractors = candidates[:3]

    # --------------------------------------------------------
    # Fallback generic distractors
    # --------------------------------------------------------

    fallback = [
        "Random Sampling",
        "Data Collection",
        "Statistical Analysis",
        "Database Management",
        "Data Processing",
        "Statistical Reporting"
    ]

    for item in fallback:

        if len(distractors) >= 3:
            break

        if (
            item.lower()
            != answer.lower()
        ):

            if item.lower() not in [
                x.lower()
                for x in distractors
            ]:

                distractors.append(
                    item
                )

    return distractors[:3]


# ============================================================
# DIFFICULTY
# ============================================================

def determine_difficulty(
    sentence,
    question_index
):

    word_count = len(
        sentence.split()
    )

    # Introduce controlled variety
    if question_index % 5 == 0:

        return "Hard"

    if (
        word_count >= 22
        or
        question_index % 3 == 0
    ):

        return "Medium"

    return "Easy"


# ============================================================
# CREATE QUESTION
# ============================================================

def create_question(
    question_id,
    competency_id,
    competency_name,
    sentence,
    answer,
    distractors,
    difficulty,
    source_index
):

    # --------------------------------------------------------
    # Replace answer
    # --------------------------------------------------------

    if (
        competency_name.lower()
        in sentence.lower()
    ):

        pattern = re.compile(
            re.escape(
                competency_name
            ),
            re.IGNORECASE
        )

        question_text = pattern.sub(
            "_____",
            sentence,
            count=1
        )

    else:

        pattern = re.compile(
            re.escape(answer),
            re.IGNORECASE
        )

        question_text = pattern.sub(
            "_____",
            sentence,
            count=1
        )

    # --------------------------------------------------------
    # If replacement did not happen
    # --------------------------------------------------------

    if question_text == sentence:

        question_text = (
            "Which option is correctly associated "
            "with the following statement?\n"
            + sentence
        )

    # --------------------------------------------------------
    # Options
    # --------------------------------------------------------

    options = [
        answer,
        *distractors
    ]

    # Ensure exactly four options
    options = options[:4]

    while len(options) < 4:

        options.append(
            f"Alternative {len(options) + 1}"
        )

    random.shuffle(
        options
    )

    labels = [
        "A",
        "B",
        "C",
        "D"
    ]

    option_map = dict(
        zip(
            labels,
            options
        )
    )

    correct_option = next(
        label
        for label, value
        in option_map.items()
        if value.lower()
        == answer.lower()
    )

    # --------------------------------------------------------
    # Source identifier
    # --------------------------------------------------------

    source_text = (
        f"{competency_id}|"
        f"{source_index}|"
        f"{sentence}"
    )

    source_id = hashlib.sha256(
        source_text.encode(
            "utf-8"
        )
    ).hexdigest()[:12]

    return {
        "question_id":
            question_id,

        "competency_id":
            competency_id,

        "competency":
            competency_name,

        "question":
            (
                "Which option correctly completes "
                "the statement?\n"
                + question_text
            ),

        "option_a":
            option_map["A"],

        "option_b":
            option_map["B"],

        "option_c":
            option_map["C"],

        "option_d":
            option_map["D"],

        "correct_answer":
            correct_option,

        "answer_text":
            answer,

        "difficulty":
            difficulty,

        "source_sentence":
            sentence,

        "source_id":
            source_id,

        "generation_method":
            "Competency-Based Rule-Based NLP",

        "quality_status":
            "Generated - Requires Human Review"
    }


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Competency-Based MCQ Generator")
    print("=" * 70)

    # --------------------------------------------------------
    # Validate files
    # --------------------------------------------------------

    if not COMPETENCIES_FILE.exists():

        raise FileNotFoundError(
            f"Missing file:\n{COMPETENCIES_FILE}"
        )

    # --------------------------------------------------------
    # Load competencies
    # --------------------------------------------------------

    competencies_df = pd.read_csv(
        COMPETENCIES_FILE
    )

    required_columns = [
        "competency_id",
        "name"
    ]

    missing = [
        column
        for column in required_columns
        if column not in competencies_df.columns
    ]

    if missing:

        raise ValueError(
            f"competencies.csv is missing: "
            f"{missing}"
        )

    print(
        f"\nCompetencies loaded:"
        f" {len(competencies_df)}"
    )

    # --------------------------------------------------------
    # Generate answer pool
    # --------------------------------------------------------

    answer_pool = []

    for competency_name in (
        competencies_df["name"]
        .astype(str)
    ):

        answer_pool.append(
            competency_name
        )

    # --------------------------------------------------------
    # Generate questions
    # --------------------------------------------------------

    questions = []

    question_number = 1

    for _, competency in (
        competencies_df.iterrows()
    ):

        competency_id = str(
            competency[
                "competency_id"
            ]
        ).strip()

        competency_name = str(
            competency[
                "name"
            ]
        ).strip()

        material = (
            COMPETENCY_MATERIAL
            .get(
                competency_name,
                []
            )
        )

        if not material:

            print(
                f"\nWARNING:"
                f" No material found for "
                f"{competency_name}"
            )

            continue

        # ----------------------------------------------------
        # Generate N questions
        # ----------------------------------------------------

        selected_material = material[
            :QUESTIONS_PER_COMPETENCY
        ]

        for index, sentence in enumerate(
            selected_material,
            start=1
        ):

            answer = identify_answer(
                sentence,
                competency_name
            )

            if not answer:

                continue

            distractors = (
                generate_distractors(
                    answer,
                    competency_name,
                    answer_pool
                )
            )

            difficulty = (
                determine_difficulty(
                    sentence,
                    index
                )
            )

            question = create_question(
                question_id=
                    f"GEN{question_number:03d}",

                competency_id=
                    competency_id,

                competency_name=
                    competency_name,

                sentence=
                    sentence,

                answer=
                    answer,

                distractors=
                    distractors,

                difficulty=
                    difficulty,

                source_index=
                    index
            )

            questions.append(
                question
            )

            question_number += 1

    # --------------------------------------------------------
    # Remove duplicate questions
    # --------------------------------------------------------

    unique_questions = {}

    for question in questions:

        key = normalize_text(
            question["question"]
        ).lower()

        if key not in unique_questions:

            unique_questions[key] = question

    questions = list(
        unique_questions.values()
    )

    # --------------------------------------------------------
    # DataFrame
    # --------------------------------------------------------

    questions_df = pd.DataFrame(
        questions
    )

    # --------------------------------------------------------
    # Save
    # --------------------------------------------------------

    questions_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # ========================================================
    # RESULTS
    # ========================================================

    print("\n" + "=" * 70)
    print("GENERATION RESULTS")
    print("=" * 70)

    print(
        f"\nQuestions generated:"
        f" {len(questions_df)}"
    )

    print(
        f"\nOutput:"
        f"\n{OUTPUT_FILE}"
    )

    if not questions_df.empty:

        print(
            "\nQuestions by competency:"
        )

        print(
            questions_df[
                "competency"
            ]
            .value_counts()
            .to_string()
        )

        print(
            "\nQuestions by difficulty:"
        )

        print(
            questions_df[
                "difficulty"
            ]
            .value_counts()
            .to_string()
        )

    print("\n" + "-" * 70)
    print("SAMPLE QUESTIONS")
    print("-" * 70)

    if not questions_df.empty:

        print(
            questions_df[
                [
                    "question_id",
                    "competency_id",
                    "competency",
                    "difficulty",
                    "correct_answer"
                ]
            ]
            .head(10)
            .to_string(
                index=False
            )
        )

    print("\n" + "=" * 70)
    print("MCQ GENERATION COMPLETED")
    print("=" * 70)


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":
    main()