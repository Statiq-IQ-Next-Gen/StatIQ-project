from pathlib import Path
import random
import pandas as pd

# =========================================================
# Configuration
# =========================================================

RANDOM_SEED = 42
random.seed(RANDOM_SEED)

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"

LEARNERS_FILE = DATA_DIR / "learners.csv"
ROLE_COMPETENCIES_FILE = DATA_DIR / "role_competencies.csv"
COMPETENCIES_FILE = DATA_DIR / "competencies.csv"

OUTPUT_FILE = DATA_DIR / "assessments.csv"


# =========================================================
# Score generation
# =========================================================

def generate_score(required_score, experience_years):
    """
    Generate a synthetic pre-assessment score.

    Experience influences the distribution slightly, but
    does not guarantee a high score.
    """

    experience_bonus = min(experience_years * 0.8, 12)

    base_score = random.gauss(
        required_score - 25 + experience_bonus,
        15
    )

    score = max(20, min(95, round(base_score)))

    return score


# =========================================================
# Main generation
# =========================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Synthetic Assessment Generator")
    print("=" * 70)

    # -----------------------------------------------------
    # Load datasets
    # -----------------------------------------------------

    learners = pd.read_csv(LEARNERS_FILE)
    role_comp = pd.read_csv(ROLE_COMPETENCIES_FILE)
    competencies = pd.read_csv(COMPETENCIES_FILE)

    print("\nLearners:", len(learners))
    print("Role competency mappings:", len(role_comp))
    print("Competencies:", len(competencies))

    # -----------------------------------------------------
    # Validation
    # -----------------------------------------------------

    required_learner_columns = {
        "learner_id",
        "role",
        "department",
        "experience_years",
    }

    required_role_columns = {
        "role",
        "competency_id",
        "required_score",
        "role_weight",
    }

    required_comp_columns = {
        "competency_id",
        "category",
        "name",
    }

    if not required_learner_columns.issubset(learners.columns):
        raise ValueError(
            "learners.csv is missing required columns."
        )

    if not required_role_columns.issubset(role_comp.columns):
        raise ValueError(
            "role_competencies.csv is missing required columns."
        )

    if not required_comp_columns.issubset(competencies.columns):
        raise ValueError(
            "competencies.csv is missing required columns."
        )

    # -----------------------------------------------------
    # Create competency lookup
    # -----------------------------------------------------

    competency_lookup = (
        competencies
        .set_index("competency_id")
        .to_dict("index")
    )

    # -----------------------------------------------------
    # Generate assessments
    # -----------------------------------------------------

    assessments = []

    assessment_number = 1

    for _, learner in learners.iterrows():

        learner_id = learner["learner_id"]
        role = learner["role"]
        experience_years = learner["experience_years"]

        role_requirements = role_comp[
            role_comp["role"] == role
        ]

        if role_requirements.empty:
            print(
                f"Warning: No competency mapping for role: {role}"
            )
            continue

        for _, requirement in role_requirements.iterrows():

            competency_id = requirement["competency_id"]
            required_score = requirement["required_score"]

            competency_info = competency_lookup.get(
                competency_id
            )

            if competency_info is None:
                continue

            current_score = generate_score(
                required_score,
                experience_years
            )

            assessment_id = f"A{assessment_number:05d}"

            assessments.append(
                {
                    "assessment_id": assessment_id,
                    "learner_id": learner_id,
                    "competency_id": competency_id,
                    "competency": competency_info["name"],
                    "category": competency_info["category"],
                    "assessment_type": "pre",
                    "score": current_score,
                    "required_score": required_score,
                    "role_weight": requirement["role_weight"],
                }
            )

            assessment_number += 1

    # -----------------------------------------------------
    # Create DataFrame
    # -----------------------------------------------------

    df = pd.DataFrame(assessments)

    # -----------------------------------------------------
    # Remove accidental duplicates
    # -----------------------------------------------------

    df = df.drop_duplicates(
        subset=[
            "learner_id",
            "competency_id",
            "assessment_type",
        ]
    )

    # -----------------------------------------------------
    # Sort
    # -----------------------------------------------------

    df = df.sort_values(
        ["learner_id", "competency_id"]
    ).reset_index(drop=True)

    # -----------------------------------------------------
    # Save
    # -----------------------------------------------------

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # -----------------------------------------------------
    # Validation output
    # -----------------------------------------------------

    print("\n" + "=" * 70)
    print("ASSESSMENT DATASET GENERATED")
    print("=" * 70)

    print("\nTotal assessments:", len(df))
    print(
        "Unique learners:",
        df["learner_id"].nunique()
    )
    print(
        "Unique competencies:",
        df["competency_id"].nunique()
    )

    print("\nAssessment type:")
    print(df["assessment_type"].value_counts())

    print("\nScore statistics:")
    print(df["score"].describe())

    print("\nAssessments by competency:")
    print(
        df["competency_id"]
        .value_counts()
        .to_string()
    )

    print("\nMissing values:")
    print(
        df.isnull()
        .sum()
        .to_string()
    )

    print("\nDuplicate learner/competency pairs:")

    duplicates = df.duplicated(
        subset=[
            "learner_id",
            "competency_id",
            "assessment_type",
        ]
    ).sum()

    print(duplicates)

    print("\nOutput:")
    print(OUTPUT_FILE)

    print("\nFirst 10 rows:")
    print(
        df.head(10)
        .to_string(index=False)
    )

    print("\nGeneration complete.")


if __name__ == "__main__":
    main()