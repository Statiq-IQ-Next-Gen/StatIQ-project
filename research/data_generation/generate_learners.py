from pathlib import Path
import random
import pandas as pd

# ---------------------------------------------------------
# Configuration
# ---------------------------------------------------------

RANDOM_SEED = 42
NUMBER_OF_LEARNERS = 500

random.seed(RANDOM_SEED)

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"

OUTPUT_FILE = DATA_DIR / "learners.csv"


# ---------------------------------------------------------
# Roles used in role_competencies.csv
# ---------------------------------------------------------

ROLES = [
    "Statistical Officer",
    "Data Analyst",
    "Research Officer",
    "Survey Officer",
    "Technical Analyst",
]


# ---------------------------------------------------------
# Synthetic departments
# ---------------------------------------------------------

DEPARTMENTS = [
    "National Accounts Division",
    "Survey Design Division",
    "Data Analytics Division",
    "Economic Statistics Division",
    "Social Statistics Division",
    "IT and Digital Systems Division",
    "Field Operations Division",
    "Research and Training Division",
]


# ---------------------------------------------------------
# Generate learners
# ---------------------------------------------------------

def generate_learners():

    learners = []

    for i in range(1, NUMBER_OF_LEARNERS + 1):

        learner_id = f"L{i:04d}"

        role = random.choice(ROLES)

        department = random.choice(DEPARTMENTS)

        experience_years = random.randint(0, 20)

        learners.append(
            {
                "learner_id": learner_id,
                "role": role,
                "department": department,
                "experience_years": experience_years,
            }
        )

    df = pd.DataFrame(learners)

    return df


# ---------------------------------------------------------
# Validation
# ---------------------------------------------------------

def validate_dataset(df):

    print("\nDataset validation")
    print("-" * 60)

    print("Total learners:", len(df))

    print("\nRole distribution:")
    print(df["role"].value_counts())

    print("\nDepartment distribution:")
    print(df["department"].value_counts())

    print("\nExperience statistics:")
    print(df["experience_years"].describe())

    duplicates = df["learner_id"].duplicated().sum()

    print("\nDuplicate learner IDs:", duplicates)

    if duplicates > 0:
        raise ValueError("Duplicate learner IDs detected.")

    if len(df) != NUMBER_OF_LEARNERS:
        raise ValueError("Unexpected learner count.")

    print("\nValidation passed.")


# ---------------------------------------------------------
# Main
# ---------------------------------------------------------

def main():

    print("=" * 70)
    print("StatIQ AI - Synthetic Learner Dataset Generator")
    print("=" * 70)

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    df = generate_learners()

    validate_dataset(df)

    df.to_csv(OUTPUT_FILE, index=False)

    print("\nDataset generated successfully.")
    print("Output:", OUTPUT_FILE)
    print("Rows:", len(df))

    print("\nSample:")
    print(df.head(10).to_string(index=False))


if __name__ == "__main__":
    main()