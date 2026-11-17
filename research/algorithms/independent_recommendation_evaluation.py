from pathlib import Path
import math
import pandas as pd


# ============================================================
# PATHS
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "research" / "data"
RESULTS_DIR = BASE_DIR / "research" / "results"


GROUND_TRUTH_FILE = (
    DATA_DIR / "independent_relevance_ground_truth.csv"
)

GENERIC_FILE = (
    DATA_DIR / "generic_recommendation_results.csv"
)

CONTENT_BASED_FILE = (
    DATA_DIR / "content_based_recommendation_results.csv"
)

PROPOSED_FILE = (
    DATA_DIR / "recommendation_results.csv"
)

OUTPUT_FILE = (
    RESULTS_DIR / "independent_recommendation_evaluation.csv"
)

SUMMARY_FILE = (
    RESULTS_DIR
    / "independent_recommendation_evaluation_summary.csv"
)


# ============================================================
# CONFIGURATION
# ============================================================

METHOD_FILES = {
    "Generic": GENERIC_FILE,
    "Content-Based": CONTENT_BASED_FILE,
    "Proposed StatIQ": PROPOSED_FILE,
}

K_VALUES = [1, 3, 5]


# ============================================================
# LOAD GROUND TRUTH
# ============================================================

def load_ground_truth():
    """Load and validate independent relevance ground truth."""

    if not GROUND_TRUTH_FILE.exists():
        raise FileNotFoundError(
            f"Ground truth file not found:\n"
            f"{GROUND_TRUTH_FILE}"
        )

    df = pd.read_csv(GROUND_TRUTH_FILE)

    required_columns = {
        "learner_id",
        "course_id",
        "relevant",
    }

    missing = required_columns - set(df.columns)

    if missing:
        raise ValueError(
            "Independent ground truth is missing columns: "
            f"{sorted(missing)}"
        )

    df["learner_id"] = df["learner_id"].astype(str)
    df["course_id"] = df["course_id"].astype(str)
    df["relevant"] = df["relevant"].astype(int)

    return df


# ============================================================
# LOAD RECOMMENDATIONS
# ============================================================

def load_recommendations(file_path, method_name):
    """Load and normalize a recommendation output."""

    if not file_path.exists():
        raise FileNotFoundError(
            f"{method_name} recommendation file not found:\n"
            f"{file_path}"
        )

    df = pd.read_csv(file_path)

    required_columns = {
        "learner_id",
        "course_id",
    }

    missing = required_columns - set(df.columns)

    if missing:
        raise ValueError(
            f"{method_name} recommendation file is missing "
            f"columns: {sorted(missing)}"
        )

    df["learner_id"] = df["learner_id"].astype(str)
    df["course_id"] = df["course_id"].astype(str)

    # Use recommendation_rank when available.
    if "recommendation_rank" in df.columns:
        df["recommendation_rank"] = pd.to_numeric(
            df["recommendation_rank"],
            errors="coerce",
        )

        df = df.sort_values(
            ["learner_id", "recommendation_rank"]
        )

    # If recommendation_rank is unavailable, preserve
    # the existing order within each learner.
    else:
        df["_recommendation_order"] = (
            df.groupby("learner_id")
            .cumcount()
            + 1
        )

        df["recommendation_rank"] = (
            df["_recommendation_order"]
        )

    return df


# ============================================================
# NDCG
# ============================================================

def dcg(relevances):
    """Calculate Discounted Cumulative Gain."""

    total = 0.0

    for rank, relevance in enumerate(relevances, start=1):
        total += (
            (2 ** relevance - 1)
            / math.log2(rank + 1)
        )

    return total


def ndcg_at_k(relevances, total_relevant, k):
    """
    Calculate NDCG@K.

    The ideal ranking contains all available relevant
    documents first.
    """

    actual = dcg(relevances[:k])

    ideal_relevances = [
        1 if i < min(total_relevant, k) else 0
        for i in range(k)
    ]

    ideal = dcg(ideal_relevances)

    if ideal == 0:
        return 0.0

    return actual / ideal


# ============================================================
# METRIC CALCULATION
# ============================================================

def calculate_metrics_for_method(
    recommendations,
    ground_truth,
    method_name,
    k,
):
    """
    Calculate Precision@K, Recall@K, NDCG@K and
    relevant-course coverage for one recommendation method.
    """

    # Build:
    #
    # learner_id -> {course_id: relevance}
    #
    relevance_map = {}

    for _, row in ground_truth.iterrows():

        learner_id = row["learner_id"]
        course_id = row["course_id"]

        if learner_id not in relevance_map:
            relevance_map[learner_id] = {}

        relevance_map[learner_id][course_id] = (
            int(row["relevant"])
        )

    precisions = []
    recalls = []
    ndcgs = []

    # Number of learners for which recommendations exist.
    recommendation_learners = set(
        recommendations["learner_id"].unique()
    )

    # Only evaluate learners that have ground truth.
    ground_truth_learners = set(
        ground_truth["learner_id"].unique()
    )

    learners = sorted(
        recommendation_learners.intersection(
            ground_truth_learners
        )
    )

    for learner_id in learners:

        learner_recommendations = recommendations[
            recommendations["learner_id"] == learner_id
        ].sort_values("recommendation_rank")

        # Remove duplicate course recommendations.
        learner_recommendations = (
            learner_recommendations
            .drop_duplicates(
                subset=["course_id"],
                keep="first",
            )
        )

        top_k = learner_recommendations.head(k)

        recommended_courses = (
            top_k["course_id"]
            .tolist()
        )

        relevance_lookup = relevance_map.get(
            learner_id,
            {},
        )

        relevances = [
            relevance_lookup.get(course_id, 0)
            for course_id in recommended_courses
        ]

        relevant_recommended = sum(relevances)

        total_relevant = sum(
            relevance_lookup.values()
        )

        precision = (
            relevant_recommended / k
            if k > 0
            else 0.0
        )

        recall = (
            relevant_recommended / total_relevant
            if total_relevant > 0
            else 0.0
        )

        ndcg = ndcg_at_k(
            relevances,
            total_relevant,
            k,
        )

        precisions.append(precision)
        recalls.append(recall)
        ndcgs.append(ndcg)

    if not learners:
        raise ValueError(
            f"No overlapping learners found for {method_name}."
        )

    precision_mean = sum(precisions) / len(precisions)
    recall_mean = sum(recalls) / len(recalls)
    ndcg_mean = sum(ndcgs) / len(ndcgs)

    # --------------------------------------------------------
    # Course coverage
    #
    # Fraction of all independent relevant courses that were
    # surfaced by the recommendation method at least once.
    # --------------------------------------------------------

    relevant_courses = set(
        ground_truth.loc[
            ground_truth["relevant"] == 1,
            "course_id",
        ]
    )

    recommended_courses = set(
        recommendations[
            recommendations["learner_id"].isin(learners)
        ]
        .sort_values(
            ["learner_id", "recommendation_rank"]
        )
        .groupby("learner_id")
        .head(k)["course_id"]
    )

    surfaced_relevant_courses = (
        relevant_courses.intersection(
            recommended_courses
        )
    )

    coverage = (
        len(surfaced_relevant_courses)
        / len(relevant_courses)
        if relevant_courses
        else 0.0
    )

    return {
        "method": method_name,
        "k": k,
        "precision": precision_mean,
        "recall": recall_mean,
        "ndcg": ndcg_mean,
        "relevant_course_coverage": coverage,
        "evaluated_learners": len(learners),
    }


# ============================================================
# EVALUATE ALL METHODS
# ============================================================

def evaluate_all_methods(
    ground_truth,
    recommendation_data,
):
    """Evaluate all recommendation strategies."""

    results = []

    for method_name, recommendations in recommendation_data.items():

        print()
        print(f"Evaluating {method_name}...")

        print(
            f"  Recommendation learners: "
            f"{recommendations['learner_id'].nunique()}"
        )

        for k in K_VALUES:

            metrics = calculate_metrics_for_method(
                recommendations,
                ground_truth,
                method_name,
                k,
            )

            results.append(metrics)

            print(
                f"  K={k} | "
                f"Precision={metrics['precision']:.4f} | "
                f"Recall={metrics['recall']:.4f} | "
                f"NDCG={metrics['ndcg']:.4f} | "
                f"Coverage={metrics['relevant_course_coverage']:.4f}"
            )

    return pd.DataFrame(results)


# ============================================================
# SUMMARY
# ============================================================

def create_summary(results):
    """
    Create a compact comparison containing K=5 results.
    """

    summary = results[
        results["k"] == 5
    ].copy()

    summary = summary[
        [
            "method",
            "precision",
            "recall",
            "ndcg",
            "relevant_course_coverage",
            "evaluated_learners",
        ]
    ]

    return summary


# ============================================================
# VALIDATION
# ============================================================

def validate_results(
    results,
    ground_truth,
):
    """Validate metric ranges and expected methods."""

    expected_methods = {
        "Generic",
        "Content-Based",
        "Proposed StatIQ",
    }

    actual_methods = set(
        results["method"].unique()
    )

    if actual_methods != expected_methods:
        raise ValueError(
            "Unexpected recommendation methods found.\n"
            f"Expected: {sorted(expected_methods)}\n"
            f"Actual:   {sorted(actual_methods)}"
        )

    expected_rows = (
        len(expected_methods) * len(K_VALUES)
    )

    if len(results) != expected_rows:
        raise ValueError(
            f"Expected {expected_rows} metric rows, "
            f"found {len(results)}."
        )

    metric_columns = [
        "precision",
        "recall",
        "ndcg",
        "relevant_course_coverage",
    ]

    for column in metric_columns:

        if results[column].isna().any():
            raise ValueError(
                f"NaN values found in {column}."
            )

        if (
            (results[column] < 0).any()
            or (results[column] > 1).any()
        ):
            raise ValueError(
                f"Values outside [0,1] found in {column}."
            )

    if ground_truth["relevant"].sum() == 0:
        raise ValueError(
            "Independent ground truth contains "
            "no relevant records."
        )


# ============================================================
# MAIN
# ============================================================

def main():

    print("=" * 70)
    print("StatIQ AI - Independent Recommendation Evaluation")
    print("=" * 70)

    RESULTS_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    # --------------------------------------------------------
    # Load ground truth
    # --------------------------------------------------------

    print()
    print("Loading independent ground truth...")

    ground_truth = load_ground_truth()

    print(
        f"Ground truth records: {len(ground_truth)}"
    )

    print(
        f"Ground truth learners: "
        f"{ground_truth['learner_id'].nunique()}"
    )

    print(
        f"Relevant records: "
        f"{int(ground_truth['relevant'].sum())}"
    )

    # --------------------------------------------------------
    # Load recommendation methods
    # --------------------------------------------------------

    recommendation_data = {}

    print()
    print("Loading recommendation experiments...")

    for method_name, file_path in METHOD_FILES.items():

        recommendations = load_recommendations(
            file_path,
            method_name,
        )

        recommendation_data[method_name] = (
            recommendations
        )

        print(
            f"{method_name}: "
            f"{len(recommendations)} rows | "
            f"{recommendations['learner_id'].nunique()} learners"
        )

    # --------------------------------------------------------
    # Evaluate
    # --------------------------------------------------------

    results = evaluate_all_methods(
        ground_truth,
        recommendation_data,
    )

    # --------------------------------------------------------
    # Validate
    # --------------------------------------------------------

    print()
    print("Validating evaluation results...")

    validate_results(
        results,
        ground_truth,
    )

    # --------------------------------------------------------
    # Summary
    # --------------------------------------------------------

    summary = create_summary(results)

    # --------------------------------------------------------
    # Save
    # --------------------------------------------------------

    results.to_csv(
        OUTPUT_FILE,
        index=False,
    )

    summary.to_csv(
        SUMMARY_FILE,
        index=False,
    )

    # --------------------------------------------------------
    # Display final comparison
    # --------------------------------------------------------

    print()
    print("=" * 70)
    print("INDEPENDENT RECOMMENDATION RESULTS")
    print("=" * 70)

    display_columns = [
        "method",
        "k",
        "precision",
        "recall",
        "ndcg",
        "relevant_course_coverage",
    ]

    print(
        results[display_columns].to_string(
            index=False
        )
    )

    print()
    print("=" * 70)
    print("K=5 COMPARISON")
    print("=" * 70)

    print(
        summary.to_string(
            index=False
        )
    )

    print()
    print("Output files:")
    print(OUTPUT_FILE)
    print(SUMMARY_FILE)

    print()
    print("=" * 70)
    print("INDEPENDENT RECOMMENDATION EVALUATION COMPLETED")
    print("=" * 70)


if __name__ == "__main__":
    main()