from pathlib import Path
import asyncio
import json
import logging
import os
import hmac
import math
import re
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit
from typing import Any

import pandas as pd
import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator, model_validator

from live_recommendations import generate_live_recommendations
from intelligence.domain_policy import build_grounded_messages, refusal_for, validate_generation_context

# The deployed image packages this exact original research algorithm module.
_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))
from research.algorithms.gap_detection import calculate_live_gaps

logger = logging.getLogger("statiq.nextgen")
ENGINE_API_TOKEN = os.environ.get("ENGINE_API_TOKEN", "")
try:
    LLM_TIMEOUT_SECONDS = float(os.environ.get("LLM_TIMEOUT_SECONDS", "120"))
except ValueError as error:
    raise RuntimeError("LLM_TIMEOUT_SECONDS must be a positive number") from error
if not math.isfinite(LLM_TIMEOUT_SECONDS) or not 0 < LLM_TIMEOUT_SECONDS <= 120:
    raise RuntimeError("LLM_TIMEOUT_SECONDS must be between 0 and 120 seconds")

DATA_PROVENANCE = "synthetic_research_prototype"
DATA_NOTICE = "Research prototype records are synthetic and do not represent real employees or measured production outcomes."
MAX_CHAT_BODY_BYTES = 64 * 1024
MAX_CHAT_MESSAGES = 20
def configured_int(name: str, default: int, minimum: int, maximum: int) -> int:
    try:
        value = int(os.environ.get(name, str(default)))
    except ValueError as error:
        raise RuntimeError(f"{name} must be an integer") from error
    if not minimum <= value <= maximum:
        raise RuntimeError(f"{name} must be between {minimum} and {maximum}")
    return value


MAX_CHAT_MESSAGE_CHARS = configured_int("QWEN_MAX_INPUT_CHARS", 32768, 256, 131072)
MAX_CHAT_TOTAL_CHARS = MAX_CHAT_MESSAGE_CHARS
MAX_CHAT_OUTPUT_TOKENS = configured_int("QWEN_MAX_OUTPUT_TOKENS", 1024, 16, 1024)
DEFAULT_CHAT_OUTPUT_TOKENS = 768
MAX_LLM_RESPONSE_BYTES = 1024 * 1024
MAX_LOCAL_LLM_CONCURRENT = configured_int("QWEN_MAX_CONCURRENT_REQUESTS", 1, 1, 4)
MAX_LOCAL_LLM_PENDING = configured_int("QWEN_MAX_PENDING_REQUESTS", 1, 0, 8)
MAX_LOCAL_LLM_INFLIGHT = MAX_LOCAL_LLM_CONCURRENT + MAX_LOCAL_LLM_PENDING
if MAX_LOCAL_LLM_INFLIGHT > 12:
    raise RuntimeError("QWEN concurrency settings exceed the supported bounds")
_local_llm_lock = asyncio.Lock()
_local_llm_inflight = 0
_local_llm_active = 0
_local_llm_pending = 0
_local_llm_slots = asyncio.Semaphore(MAX_LOCAL_LLM_CONCURRENT)
_qwen_status: dict[str, Any] = {"status": "unloaded", "loaded": False}
_qwen_last_activity = time.monotonic()


# ============================================================
# PROJECT PATHS
# ============================================================

ENGINE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = ENGINE_DIR.parent
RESEARCH_DIR = PROJECT_ROOT / "research"
DATA_DIR = RESEARCH_DIR / "data"


# ============================================================
# DATA FILES
# ============================================================

LEARNERS_FILE = DATA_DIR / "learners.csv"
COMPETENCIES_FILE = DATA_DIR / "competencies.csv"
ASSESSMENTS_FILE = DATA_DIR / "assessments.csv"
GAP_RESULTS_FILE = DATA_DIR / "gap_results.csv"
COURSES_FILE = DATA_DIR / "courses.csv"


# ============================================================
# FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="StatIQ AI Next Gen Engine",
    description=(
        "Research-backed competency analysis and personalized "
        "learning engine for StatIQ AI."
    ),
    version="1.0.0",
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.environ.get(
    "CORS_ORIGINS", ""
    ).split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def require_internal_token(request: Request, call_next):
    """Protect engine routes and fail closed if production auth is not configured."""
    if request.url.path not in {"/", "/health"}:
        if not ENGINE_API_TOKEN and (
            os.environ.get("RAILWAY_ENVIRONMENT") == "production"
            or os.environ.get("NODE_ENV") == "production"
        ):
            return JSONResponse(status_code=503, content={"detail": "Engine authentication is not configured"})
        if not ENGINE_API_TOKEN:
            return await call_next(request)
        provided_token = request.headers.get("authorization", "").removeprefix("Bearer ")
        if not hmac.compare_digest(provided_token, ENGINE_API_TOKEN):
            return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
    return await call_next(request)


# ============================================================
# DATA HELPERS
# ============================================================

def load_csv(path: Path) -> pd.DataFrame:
    """
    Load a CSV file and raise a clear error if it does not exist.
    """

    if not path.exists():
        raise FileNotFoundError(
            f"Required research file was not found: {path}"
        )

    return pd.read_csv(path)


def clean_value(value: Any) -> Any:
    """
    Convert pandas/numpy values into JSON-safe Python values.
    """

    if pd.isna(value):
        return None

    if hasattr(value, "item"):
        try:
            return value.item()
        except Exception:
            pass

    return value


def dataframe_to_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    """
    Convert a DataFrame to JSON-safe dictionaries.
    """

    records = df.to_dict(orient="records")

    cleaned = []

    for record in records:
        cleaned_record = {
            key: clean_value(value)
            for key, value in record.items()
        }

        cleaned.append(cleaned_record)

    return cleaned


# ============================================================
# DATA VALIDATION
# ============================================================

def validate_research_files() -> dict[str, Any]:
    """
    Check whether the research dataset required by this engine exists.
    """

    files = {
        "learners": LEARNERS_FILE,
        "competencies": COMPETENCIES_FILE,
        "assessments": ASSESSMENTS_FILE,
        "gap_results": GAP_RESULTS_FILE,
        "courses": COURSES_FILE,
    }

    status = {}

    for name, path in files.items():
        status[name] = {
            "exists": path.exists(),
        }

    return status


# ============================================================
# HEALTH
# ============================================================

@app.get("/")
def root():
    return {
        "service": "StatIQ AI Next Gen Engine",
        "status": "running",
        "version": "1.0.0",
    }


@app.get("/health")
def health():
    files = validate_research_files()

    all_available = all(
        item["exists"]
        for item in files.values()
    )

    return {
        "status": "healthy" if all_available else "degraded",
        "service": "statiq-nextgen-engine",
        "research_data_available": all_available,
        "data_provenance": DATA_PROVENANCE,
        "local_model_status": get_local_model_status(),
        "datasets": {name: item["exists"] for name, item in files.items()},
    }


# ============================================================
# LEARNERS
# ============================================================

@app.get("/api/v1/learners")
def get_learners():
    """
    Return the synthetic learners available to the research prototype.
    """

    try:
        learners = load_csv(LEARNERS_FILE)

        return {
            "count": len(learners),
            "learners": dataframe_to_records(learners),
            "data_provenance": DATA_PROVENANCE,
            "notice": DATA_NOTICE,
        }

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail="A required research dataset is unavailable.",
        )


@app.get("/api/v1/learners/{learner_id}")
def get_learner(learner_id: str):
    """
    Return a single learner profile.
    """

    try:
        learners = load_csv(LEARNERS_FILE)

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail="A required research dataset is unavailable.",
        )

    if "learner_id" not in learners.columns:
        raise HTTPException(
            status_code=500,
            detail="learners.csv does not contain learner_id.",
        )

    learner = learners[
        learners["learner_id"].astype(str) == str(learner_id)
    ]

    if learner.empty:
        raise HTTPException(
            status_code=404,
            detail=f"Learner '{learner_id}' was not found.",
        )

    return {
        "learner": dataframe_to_records(learner)[0],
        "data_provenance": DATA_PROVENANCE,
        "notice": DATA_NOTICE,
    }


# ============================================================
# COMPETENCY PROFILE
# ============================================================

@app.get("/api/v1/competencies/{learner_id}")
def get_competencies(learner_id: str):
    """
    Return the competency profile of a learner.

    Current competency values are derived from the learner's
    pre-assessment results.

    Required competency values and role weights are derived
    from the role competency mapping.
    """

    try:
        learners = load_csv(LEARNERS_FILE)
        competencies = load_csv(COMPETENCIES_FILE)
        assessments = load_csv(ASSESSMENTS_FILE)
        gaps = load_csv(GAP_RESULTS_FILE)

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail="A required research dataset is unavailable.",
        )

    # --------------------------------------------------------
    # Find learner
    # --------------------------------------------------------

    if "learner_id" not in learners.columns:
        raise HTTPException(
            status_code=500,
            detail="learners.csv does not contain learner_id.",
        )

    learner_rows = learners[
        learners["learner_id"].astype(str) == str(learner_id)
    ]

    if learner_rows.empty:
        raise HTTPException(
            status_code=404,
            detail=f"Learner '{learner_id}' was not found.",
        )

    learner = learner_rows.iloc[0]

    role = (
        str(learner["role"])
        if "role" in learner.index
        else None
    )

    # --------------------------------------------------------
    # Determine learner assessments
    # --------------------------------------------------------

    learner_assessments = assessments[
        assessments["learner_id"].astype(str) == str(learner_id)
    ].copy()

    if "assessment_type" in learner_assessments.columns:
        learner_assessments = learner_assessments[
            learner_assessments["assessment_type"]
            .astype(str)
            .str.lower()
            == "pre"
        ]

    # --------------------------------------------------------
    # Use gap results as authoritative requirement information
    # --------------------------------------------------------

    learner_gaps = gaps[
        gaps["learner_id"].astype(str) == str(learner_id)
    ].copy()

    # --------------------------------------------------------
    # Prepare competency names
    # --------------------------------------------------------

    competency_name_map = {}

    if {
        "competency_id",
        "name",
    }.issubset(competencies.columns):

        competency_name_map = dict(
            zip(
                competencies["competency_id"].astype(str),
                competencies["name"].astype(str),
            )
        )

    # --------------------------------------------------------
    # Build profile
    # --------------------------------------------------------

    profile = []

    competency_ids = set()

    if "competency_id" in learner_assessments.columns:
        competency_ids.update(
            learner_assessments["competency_id"]
            .astype(str)
            .tolist()
        )

    if "competency_id" in learner_gaps.columns:
        competency_ids.update(
            learner_gaps["competency_id"]
            .astype(str)
            .tolist()
        )

    for competency_id in sorted(competency_ids):

        assessment_rows = learner_assessments[
            learner_assessments["competency_id"].astype(str)
            == competency_id
        ]

        gap_rows = learner_gaps[
            learner_gaps["competency_id"].astype(str)
            == competency_id
        ]

        current_score = None

        if not assessment_rows.empty and "score" in assessment_rows.columns:
            current_score = float(
                assessment_rows.iloc[-1]["score"]
            )

        required_score = None
        gap = None
        priority_score = None
        priority = None
        role_weight = None
        importance = None

        if not gap_rows.empty:

            row = gap_rows.iloc[0]

            if "required_score" in gap_rows.columns:
                required_score = clean_value(
                    row["required_score"]
                )

            if "gap" in gap_rows.columns:
                gap = clean_value(row["gap"])

            if "priority_score" in gap_rows.columns:
                priority_score = clean_value(
                    row["priority_score"]
                )

            if "priority" in gap_rows.columns:
                priority = clean_value(row["priority"])

            if "role_weight" in gap_rows.columns:
                role_weight = clean_value(
                    row["role_weight"]
                )

            if "competency_importance" in gap_rows.columns:
                importance = clean_value(
                    row["competency_importance"]
                )

        if required_score is None and current_score is not None and gap is not None:
            required_score = current_score + float(gap)

        if gap is None and current_score is not None and required_score is not None:
            gap = max(
                0,
                float(required_score) - float(current_score),
            )

        if priority is None and gap is not None:
            if gap >= 80:
                priority = "High"
            elif gap >= 40:
                priority = "Medium"
            elif gap > 0:
                priority = "Low"
            else:
                priority = "No Gap"

        profile.append(
            {
                "competency_id": competency_id,
                "competency": competency_name_map.get(
                    competency_id,
                    competency_id,
                ),
                "current_score": current_score,
                "required_score": required_score,
                "gap": gap,
                "priority": priority,
                "priority_score": priority_score,
                "role_weight": role_weight,
                "importance": importance,
            }
        )

    return {
        "learner_id": str(learner_id),
        "role": role,
        "competency_count": len(profile),
        "competencies": profile,
        "data_provenance": DATA_PROVENANCE,
        "notice": DATA_NOTICE,
    }


# ============================================================
# SKILL GAPS
# ============================================================

@app.get("/api/v1/skill-gaps/{learner_id}")
def get_skill_gaps(learner_id: str):
    """
    Return prioritized competency gaps for a learner.
    """

    try:
        learners = load_csv(LEARNERS_FILE)
        competencies = load_csv(COMPETENCIES_FILE)
        gaps = load_csv(GAP_RESULTS_FILE)

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail="A required research dataset is unavailable.",
        )

    learner_exists = (
        learners["learner_id"]
        .astype(str)
        .eq(str(learner_id))
        .any()
    )

    if not learner_exists:
        raise HTTPException(
            status_code=404,
            detail=f"Learner '{learner_id}' was not found.",
        )

    learner_gaps = gaps[
        gaps["learner_id"].astype(str) == str(learner_id)
    ].copy()

    if learner_gaps.empty:
        return {
            "learner_id": str(learner_id),
            "count": 0,
            "gaps": [],
            "data_provenance": DATA_PROVENANCE,
            "notice": DATA_NOTICE,
        }

    # --------------------------------------------------------
    # Competency name mapping
    # --------------------------------------------------------

    competency_name_map = {}

    if {
        "competency_id",
        "name",
    }.issubset(competencies.columns):

        competency_name_map = dict(
            zip(
                competencies["competency_id"].astype(str),
                competencies["name"].astype(str),
            )
        )

    # --------------------------------------------------------
    # Add readable competency names
    # --------------------------------------------------------

    learner_gaps["competency"] = (
        learner_gaps["competency_id"]
        .astype(str)
        .map(competency_name_map)
        .fillna(
            learner_gaps["competency_id"].astype(str)
        )
    )

    # --------------------------------------------------------
    # Sort by priority score
    # --------------------------------------------------------

    if "priority_score" in learner_gaps.columns:

        learner_gaps["priority_score"] = pd.to_numeric(
            learner_gaps["priority_score"],
            errors="coerce",
        )

        learner_gaps = learner_gaps.sort_values(
            "priority_score",
            ascending=False,
        )

    # --------------------------------------------------------
    # Return only useful fields when available
    # --------------------------------------------------------

    preferred_columns = [
        "competency_id",
        "competency",
        "current_score",
        "required_score",
        "gap",
        "priority_score",
        "priority",
        "role_weight",
        "competency_importance",
    ]

    available_columns = [
        column
        for column in preferred_columns
        if column in learner_gaps.columns
    ]

    result = learner_gaps[available_columns].copy()

    return {
        "learner_id": str(learner_id),
        "count": len(result),
        "gaps": dataframe_to_records(result),
        "data_provenance": DATA_PROVENANCE,
        "notice": DATA_NOTICE,
    }


# ============================================================
# PERSONALIZED RECOMMENDATIONS
# ============================================================

RECOMMENDATION_RESULTS_FILE = (
    DATA_DIR / "recommendation_results.csv"
)


@app.get("/api/v1/recommendations/{learner_id}")
def get_recommendations(
    learner_id: str,
    limit: int = 5,
):
    """
    Return personalized course recommendations generated
    by the validated StatIQ AI research recommendation model.
    """

    try:
        learners = load_csv(LEARNERS_FILE)
        recommendations = load_csv(
            RECOMMENDATION_RESULTS_FILE
        )

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail="A required research dataset is unavailable.",
        )

    # --------------------------------------------------------
    # Validate learner
    # --------------------------------------------------------

    learner_exists = (
        learners["learner_id"]
        .astype(str)
        .eq(str(learner_id))
        .any()
    )

    if not learner_exists:
        raise HTTPException(
            status_code=404,
            detail=f"Learner '{learner_id}' was not found.",
        )

    # --------------------------------------------------------
    # Validate recommendation dataset
    # --------------------------------------------------------

    required_columns = {
        "learner_id",
        "course_id",
        "course_title",
        "competency",
        "gap_score",
        "final_score",
    }

    missing_columns = required_columns.difference(
        recommendations.columns
    )

    if missing_columns:
        raise HTTPException(
            status_code=500,
            detail=(
                "recommendation_results.csv is missing "
                f"columns: {sorted(missing_columns)}"
            ),
        )

    # --------------------------------------------------------
    # Filter learner
    # --------------------------------------------------------

    learner_recommendations = recommendations[
        recommendations["learner_id"].astype(str)
        == str(learner_id)
    ].copy()

    if learner_recommendations.empty:
        return {
            "learner_id": str(learner_id),
            "count": 0,
            "recommendations": [],
            "data_provenance": DATA_PROVENANCE,
            "notice": DATA_NOTICE,
        }

    # --------------------------------------------------------
    # Sort by recommendation rank when available
    # --------------------------------------------------------

    if "recommendation_rank" in learner_recommendations.columns:

        learner_recommendations[
            "recommendation_rank"
        ] = pd.to_numeric(
            learner_recommendations[
                "recommendation_rank"
            ],
            errors="coerce",
        )

        learner_recommendations = (
            learner_recommendations.sort_values(
                "recommendation_rank"
            )
        )

    elif "final_score" in learner_recommendations.columns:

        learner_recommendations[
            "final_score"
        ] = pd.to_numeric(
            learner_recommendations[
                "final_score"
            ],
            errors="coerce",
        )

        learner_recommendations = (
            learner_recommendations.sort_values(
                "final_score",
                ascending=False,
            )
        )

    # --------------------------------------------------------
    # Limit results
    # --------------------------------------------------------

    limit = max(1, min(limit, 20))

    learner_recommendations = (
        learner_recommendations.head(limit)
    )

    # --------------------------------------------------------
    # Build product-friendly response
    # --------------------------------------------------------

    result = []

    for index, row in learner_recommendations.iterrows():

        rank = (
            clean_value(row["recommendation_rank"])
            if "recommendation_rank"
            in learner_recommendations.columns
            else len(result) + 1
        )

        result.append(
            {
                "rank": rank,
                "course_id": clean_value(
                    row["course_id"]
                ),
                "course_title": clean_value(
                    row["course_title"]
                ),
                "competency": clean_value(
                    row["competency"]
                ),
                "gap_score": clean_value(
                    row["gap_score"]
                ),
                "final_score": clean_value(
                    row["final_score"]
                ),
            }
        )

    return {
        "learner_id": str(learner_id),
        "count": len(result),
        "recommendations": result,
        "source": "StatIQ AI research recommendation engine",
        "data_provenance": DATA_PROVENANCE,
        "notice": DATA_NOTICE,
    }

# ============================================================
# RESEARCH DATA INFORMATION
# ============================================================

# ============================================================
# LIVE PERSONALIZED RECOMMENDATIONS
# ============================================================

class LiveSkillGapCompetency(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    competency_id: str = Field(min_length=1, max_length=128)
    research_competency_id: str | None = Field(default=None, max_length=32)
    name: str = Field(min_length=1, max_length=200)
    domain: str | None = Field(default=None, max_length=100)
    current_score: float | None = Field(default=None, ge=0, le=100)
    required_score: float = Field(ge=0, le=100)
    role_weight: float = Field(ge=0, le=10)
    importance: float | None = Field(default=None, ge=0, le=10)
    assessment_evidence: list[dict[str, Any]] = Field(default_factory=list, max_length=20)


class LiveSkillGapRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    learner_id: str = Field(min_length=1, max_length=128)
    target_role_id: str = Field(min_length=1, max_length=128)
    target_role: str = Field(min_length=1, max_length=200)
    competencies: list[LiveSkillGapCompetency] = Field(min_length=1, max_length=200)

    @model_validator(mode="after")
    def reject_duplicate_competencies(self):
        ids = [item.competency_id for item in self.competencies]
        if len(ids) != len(set(ids)):
            raise ValueError("competency identifiers must be unique")
        return self


class LiveSkillGapResultRow(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    competency_id: str
    research_competency_id: str | None = None
    name: str
    domain: str | None = None
    current_score: float | None = None
    required_score: float
    gap: float | None = None
    role_weight: float
    importance: float | None = None
    priority_score: float | None = None
    priority_level: str | None = None
    assessed: bool
    assessment_evidence: list[dict[str, Any]]


class LiveSkillGapResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    learner_id: str
    target_role_id: str
    target_role: str
    status: str
    gaps: list[LiveSkillGapResultRow]
    positive_gaps: list[LiveSkillGapResultRow]
    strengths: list[LiveSkillGapResultRow]
    unassessed_competencies: list[LiveSkillGapResultRow]
    assessment_coverage: dict[str, int | float]
    role_readiness: float | None
    source: str


class LiveRecommendationCompetency(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, populate_by_name=True)

    competency_id: str = Field(validation_alias=AliasChoices("competencyId", "competency_id"), min_length=1, max_length=128)
    competency: str = Field(validation_alias=AliasChoices("competency", "name"), min_length=1, max_length=200)
    current_score: float | None = Field(default=None, validation_alias=AliasChoices("currentScore", "current_score"), ge=0, le=100)
    required_score: float = Field(default=0, validation_alias=AliasChoices("requiredScore", "required_score"), ge=0, le=100)
    role_weight: float = Field(default=0, validation_alias=AliasChoices("roleWeight", "role_weight"), ge=0, le=10)
    importance: float | None = Field(default=None, ge=0, le=10)
    research_competency_id: str | None = Field(default=None, validation_alias=AliasChoices("researchCompetencyId", "research_competency_id"), max_length=32)
    assessed: bool | None = None


class LiveRecommendationCourseMapping(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, populate_by_name=True)

    competency_id: str = Field(validation_alias=AliasChoices("competencyId", "competency_id"), min_length=1, max_length=128)
    coverage_weight: float = Field(default=1, validation_alias=AliasChoices("coverageWeight", "coverage_weight"), gt=0, le=1)


class LiveRecommendationCourse(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, populate_by_name=True)

    course_id: str = Field(validation_alias=AliasChoices("id", "course_id"), min_length=1, max_length=128)
    title: str = Field(min_length=1, max_length=500)
    difficulty: str = Field(min_length=1, max_length=32)
    duration_hours: float | None = Field(default=None, validation_alias=AliasChoices("durationHours", "duration_hours"), ge=0, le=2000)
    prerequisites: list[str] = Field(default_factory=list, max_length=50)
    competency_mappings: list[LiveRecommendationCourseMapping] = Field(default_factory=list, validation_alias=AliasChoices("competencyMappings", "competency_mappings"), max_length=200)

    @field_validator("difficulty")
    @classmethod
    def validate_difficulty(cls, value: str) -> str:
        normalized = value.strip().casefold()
        normalized = {"easy": "beginner", "medium": "intermediate", "hard": "advanced"}.get(normalized, normalized)
        if normalized not in {"beginner", "intermediate", "advanced", "unknown"}:
            raise ValueError("difficulty must be a supported course level or unknown")
        return normalized.title()


class LiveRecommendationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, populate_by_name=True)

    learner_id: str = Field(min_length=1, max_length=128)
    target_role_id: str | None = Field(default=None, validation_alias=AliasChoices("targetRoleId", "target_role_id"), max_length=128)
    competencies: list[LiveRecommendationCompetency] = Field(min_length=1, max_length=200)
    learning_history: list[dict[str, Any]] = Field(default_factory=list, validation_alias=AliasChoices("learningHistory", "learning_history"), max_length=2000)
    courses: list[LiveRecommendationCourse] | None = Field(default=None, max_length=500)
    limit: int = Field(default=5, ge=1, le=20)

    @model_validator(mode="after")
    def reject_duplicate_ids(self):
        competency_ids = [item.competency_id for item in self.competencies]
        if len(competency_ids) != len(set(competency_ids)):
            raise ValueError("competency identifiers must be unique")
        if self.courses is not None:
            course_ids = [item.course_id for item in self.courses]
            if len(course_ids) != len(set(course_ids)):
                raise ValueError("course identifiers must be unique")
            known = set(competency_ids)
            for course in self.courses:
                if any(mapping.competency_id not in known for mapping in course.competency_mappings):
                    raise ValueError("course mappings must reference a submitted competency")
        return self


class LiveRecommendationResultItem(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    course_id: str
    course_title: str
    competency: str
    competency_name: str
    research_competency_id: str | None = None
    application_competency_id: str
    relevant_competency_id: str
    current_score: float
    required_score: float
    gap_score: float
    gap_priority_score: float | None
    gap_priority: str
    competency_match: float
    gap_priority_normalized: float
    difficulty_match: float
    learning_history_score: float
    final_score: float
    history_reason: str
    recommendation_reason: str
    reason: str
    difficulty_level: str | None = None
    duration_hours: float | None = None
    prerequisites: list[str] = Field(default_factory=list)
    progress_percent: float = 0.0
    rank: int


class LiveRecommendationResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    learner_id: str
    target_role_id: str | None = None
    status: str
    count: int
    recommendations: list[LiveRecommendationResultItem]
    source: str
    methodology: dict[str, float] | None = None
    gap_count: int = 0
    uncovered_gaps: list[dict[str, Any]] = Field(default_factory=list)
    message: str | None = None


@app.post("/api/v1/live-readiness", response_model=LiveSkillGapResponse)
def get_live_readiness(payload: LiveSkillGapRequest):
    """Calculate role readiness from authenticated MySQL-derived inputs."""
    try:
        return calculate_live_gaps(
            learner_id=payload.learner_id,
            target_role_id=payload.target_role_id,
            role_name=payload.target_role,
            competencies=[item.model_dump() for item in payload.competencies],
        )
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/v1/live-skill-gaps", response_model=LiveSkillGapResponse)
def get_live_skill_gaps(payload: LiveSkillGapRequest):
    """Run the original gap formula on authenticated MySQL-derived inputs."""
    try:
        return calculate_live_gaps(
            learner_id=payload.learner_id,
            target_role_id=payload.target_role_id,
            role_name=payload.target_role,
            competencies=[item.model_dump() for item in payload.competencies],
        )
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

@app.post("/api/v1/live-recommendations", response_model=LiveRecommendationResponse)
def get_live_recommendations(payload: LiveRecommendationRequest):
    """
    Generate personalized recommendations from the authenticated
    application's current competency state.

    This endpoint does not modify any research CSV files.
    It applies the same deterministic recommendation methodology
    used by the research recommendation engine to live learner data.
    """

    try:
        if payload.courses is None:
            courses = load_csv(COURSES_FILE)
            competency_metadata = load_csv(COMPETENCIES_FILE)
            live_courses = None
        else:
            courses = pd.DataFrame()
            competency_metadata = pd.DataFrame()
            live_courses = [item.model_dump(by_alias=False) for item in payload.courses]

        result = generate_live_recommendations(
            learner_id=payload.learner_id,
            competencies=[item.model_dump(by_alias=False) for item in payload.competencies],
            learning_history=payload.learning_history,
            courses_df=courses,
            competency_metadata_df=competency_metadata,
            limit=payload.limit,
            live_courses=live_courses,
            target_role_id=payload.target_role_id,
        )

        return result

    except HTTPException:
        raise

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail="A required research dataset is unavailable.",
        )

    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail="Live recommendation input is invalid.") from error
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail="Live recommendation generation failed.",
        )


@app.get("/api/v1/research/status")
def research_status():
    """
    Return basic information about the research datasets
    used by the Next Gen engine.
    """

    files = validate_research_files()

    dataset_info = {}

    for name, path in {
        "learners": LEARNERS_FILE,
        "competencies": COMPETENCIES_FILE,
        "assessments": ASSESSMENTS_FILE,
        "gap_results": GAP_RESULTS_FILE,
        "courses": COURSES_FILE,
    }.items():

        if path.exists():
            try:
                dataframe = pd.read_csv(path)

                dataset_info[name] = {
                    "exists": True,
                    "rows": len(dataframe),
                    "columns": list(dataframe.columns),
                }

            except Exception as error:
                dataset_info[name] = {
                    "exists": True,
                    "error": "dataset_unreadable",
                }

        else:
            dataset_info[name] = {
                "exists": False,
            }

    return {
        "data_provenance": DATA_PROVENANCE,
        "notice": "Research records are synthetic prototype inputs, not real employee records or measured production outcomes.",
        "datasets": dataset_info,
    }


def get_local_model_status() -> str:
    required = ("LLM_TRANSPORT", "LLM_SERVICE_URL", "LLM_SERVICE_TOKEN", "INSTABOX_PORT_TOKEN", "INSTABOX_ENDPOINT_HOSTNAME", "QWEN_MODEL")
    return "configured_unverified" if all(os.environ.get(name, "").strip() for name in required) else "not_configured"


def bounded_setting(name: str, default: int, minimum: int, maximum: int) -> int:
    try:
        value = int(os.environ.get(name, str(default)))
    except ValueError:
        return default
    return max(minimum, min(maximum, value))


def configured_local_llm_endpoint() -> tuple[str, str, str, str] | None:
    service_token = os.environ.get("LLM_SERVICE_TOKEN", "").strip()
    port_token = os.environ.get("INSTABOX_PORT_TOKEN", "").strip()
    service_url = os.environ.get("LLM_SERVICE_URL", "").strip().rstrip("/")
    transport = os.environ.get("LLM_TRANSPORT", "").strip()
    approved_host = os.environ.get("INSTABOX_ENDPOINT_HOSTNAME", "").strip().lower()
    model = os.environ.get("QWEN_MODEL", "").strip()
    if not all((service_token, port_token, service_url, transport, model)):
        return None

    try:
        parsed = urlsplit(service_url)
        instabox_url = (
            transport == "instabox_private"
            and bool(approved_host)
            and parsed.scheme == "https"
            and parsed.hostname is not None
            and not parsed.username
            and not parsed.password
            and not parsed.query
            and not parsed.fragment
            and parsed.path in {"", "/v1"}
            and parsed.port is None
            and parsed.hostname.lower() == approved_host
        )
        ci_url = (
            transport == "ci_local"
            and os.environ.get("CI", "").lower() == "true"
            and parsed.scheme == "http"
            and parsed.hostname == "statiq-llm.railway.internal"
            and parsed.port == 8080
            and parsed.path in {"", "/v1"}
            and not parsed.username
            and not parsed.password
            and not parsed.query
            and not parsed.fragment
        )
        valid_url = instabox_url or ci_url
    except ValueError:
        valid_url = False
    if not valid_url:
        raise HTTPException(status_code=503, detail="Configured private model service URL is invalid.")

    endpoint = service_url if service_url.endswith("/v1") else f"{service_url}/v1"
    return f"{endpoint}/chat/completions", port_token, service_token, model


def validate_chat_payload(body: Any) -> dict[str, Any]:
    if not isinstance(body, dict):
        raise HTTPException(status_code=400, detail="Request body must be a JSON object.")

    messages = body.get("messages")
    if not isinstance(messages, list) or not 1 <= len(messages) <= MAX_CHAT_MESSAGES:
        raise HTTPException(status_code=400, detail="messages must contain between 1 and 20 entries.")

    validated_messages = []
    total_chars = 0
    for message in messages:
        if not isinstance(message, dict) or message.get("role") not in {"system", "user", "assistant"}:
            raise HTTPException(status_code=400, detail="Each message must have a supported role and text content.")
        content = message.get("content")
        if not isinstance(content, str) or not content.strip() or len(content) > MAX_CHAT_MESSAGE_CHARS:
            raise HTTPException(status_code=400, detail="Message content must be non-empty text under 8192 characters.")
        total_chars += len(content)
        validated_messages.append({"role": message["role"], "content": content})

    if total_chars > MAX_CHAT_TOTAL_CHARS:
        raise HTTPException(status_code=400, detail="Total message content exceeds the request limit.")

    temperature = body.get("temperature", 0.3)
    if isinstance(temperature, bool) or not isinstance(temperature, (int, float)) or not 0 <= temperature <= 2:
        raise HTTPException(status_code=400, detail="temperature must be a number between 0 and 2.")

    max_tokens = body.get("max_tokens", DEFAULT_CHAT_OUTPUT_TOKENS)
    if isinstance(max_tokens, bool) or not isinstance(max_tokens, int) or not 1 <= max_tokens <= MAX_CHAT_OUTPUT_TOKENS:
        raise HTTPException(status_code=400, detail=f"max_tokens must be an integer between 1 and {MAX_CHAT_OUTPUT_TOKENS}.")

    response_format = body.get("response_format")
    if response_format is not None and response_format != {"type": "json_object"}:
        raise HTTPException(status_code=400, detail="response_format must be json_object when provided.")

    return {
        "messages": validated_messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        **({"response_format": response_format} if response_format else {}),
    }


def response_numbers_supported(answer: str, context: dict[str, Any]) -> bool:
    """Reject numeric claims not present in the current question or approved evidence."""
    if context["purpose"] == "quiz_generation":
        try:
            payload = json.loads(answer)
        except (TypeError, json.JSONDecodeError):
            return False
        questions = payload.get("questions") if isinstance(payload, dict) else None
        if not isinstance(questions, list) or not questions:
            return False
        answer = " ".join(
            text
            for item in questions if isinstance(item, dict)
            for text in [item.get("prompt"), *(item.get("options") if isinstance(item.get("options"), list) else []), item.get("explanation")]
            if isinstance(text, str)
        )
    evidence_text = " ".join(item["content"] for item in context["evidence"])
    source_text = f"{context['question']} {evidence_text}"
    number_pattern = re.compile(r"(?<![A-Za-z])[-+]?\d{1,3}(?:,\d{3})*(?:\.\d+)?%?(?![A-Za-z])")
    normalize = lambda value: value.replace(",", "").rstrip("%")
    supported = {normalize(value) for value in number_pattern.findall(source_text)}
    return all(normalize(value) in supported for value in number_pattern.findall(answer))


@app.post("/api/v1/tutor/chat")
async def tutor_chat(request: Request):
    """
    Send a bounded request to the authenticated private self-hosted Qwen gateway.
    """
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_CHAT_BODY_BYTES:
                raise HTTPException(status_code=413, detail="Request body is too large.")
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid Content-Length header.") from None

    try:
        body_bytes = bytearray()
        async for chunk in request.stream():
            body_bytes.extend(chunk)
            if len(body_bytes) > MAX_CHAT_BODY_BYTES:
                raise HTTPException(status_code=413, detail="Request body is too large.")
        body = json.loads(body_bytes)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")

    user_key = request.headers.get("x-statiq-user-key", "")
    if not re.fullmatch(r"[a-fA-F0-9]{64}", user_key):
        raise HTTPException(status_code=401, detail="An authenticated user context is required.")

    policy_context, policy_error = validate_generation_context(body.get("policy_context"), user_key)
    if policy_error:
        status_code = 403 if policy_error == "UNAUTHORIZED_DATA_ACCESS" else 422
        return JSONResponse(
            status_code=status_code,
            content={"status": policy_error, "message": refusal_for(policy_error)},
        )

    # Caller-provided system/history messages are validated for shape and size,
    # then discarded. NextGen owns the only system prompt and builds the model
    # context from the separately validated question and approved evidence.
    payload = validate_chat_payload(body)
    payload["messages"] = build_grounded_messages(policy_context)
    llm_config = configured_local_llm_endpoint()
    if not llm_config:
        raise HTTPException(
            status_code=503,
            detail="The local AI model is not configured or is unavailable.",
        )

    endpoint, port_token, service_token, llm_model = llm_config
    payload["model"] = llm_model
    global _local_llm_inflight, _local_llm_active, _local_llm_pending
    async with _local_llm_lock:
        if _local_llm_inflight >= MAX_LOCAL_LLM_INFLIGHT:
            raise HTTPException(status_code=503, detail="The local AI model is busy. Please retry shortly.")
        _local_llm_inflight += 1
        _local_llm_pending += 1

    pending_reserved = True
    slot_acquired = False
    active_started = False
    try:
        await asyncio.wait_for(_local_llm_slots.acquire(), timeout=LLM_TIMEOUT_SECONDS)
        slot_acquired = True
        async with _local_llm_lock:
            _local_llm_pending -= 1
            pending_reserved = False
            _local_llm_active += 1
            active_started = True
            _qwen_status.update({"status": "generating", "loaded": True, "model": llm_model})
    except asyncio.TimeoutError:
        async with _local_llm_lock:
            if pending_reserved:
                _local_llm_inflight -= 1
                _local_llm_pending -= 1
        if slot_acquired and not active_started:
            _local_llm_slots.release()
        raise HTTPException(status_code=503, detail="The local AI model queue timed out. Please retry shortly.") from None
    except asyncio.CancelledError:
        async with _local_llm_lock:
            if pending_reserved:
                _local_llm_inflight -= 1
                _local_llm_pending -= 1
        if slot_acquired and not active_started:
            _local_llm_slots.release()
        raise

    try:
        async with httpx.AsyncClient(timeout=LLM_TIMEOUT_SECONDS, follow_redirects=False) as client:
            async with client.stream(
                "POST",
                endpoint,
                json=payload,
                headers={"Accept": "application/json", "Authorization": f"Bearer {port_token}", "X-StatIQ-LLM-Token": service_token, "X-StatIQ-User-Key": user_key},
            ) as response:
                if response.status_code != 200:
                    logger.warning("Private model gateway returned HTTP %s", response.status_code)
                    raise HTTPException(status_code=503, detail="The local AI model is initializing or unavailable.")
                response_bytes = bytearray()
                async for chunk in response.aiter_bytes():
                    response_bytes.extend(chunk)
                    if len(response_bytes) > MAX_LLM_RESPONSE_BYTES:
                        raise HTTPException(status_code=503, detail="Local model response exceeded the size limit.")
        result = json.loads(response_bytes)
        if (
            not isinstance(result, dict)
            or not isinstance(result.get("choices"), list)
            or not result["choices"]
            or not isinstance(result["choices"][0], dict)
            or not isinstance(result["choices"][0].get("message"), dict)
            or not isinstance(result["choices"][0]["message"].get("content"), str)
        ):
            raise HTTPException(status_code=503, detail="Local model returned an unsupported response.")
        answer = result["choices"][0]["message"]["content"].strip()
        if not answer or len(answer) > 12_000:
            raise HTTPException(status_code=503, detail="Local model response did not pass safety validation.")
        if re.search(r"(?i)\b(?:Bearer\s+[A-Za-z0-9._~-]{20,}|(?:API[_ -]?KEY|LLM[_ -]?SERVICE[_ -]?TOKEN|PASSWORD)\s*[:=])", answer):
            raise HTTPException(status_code=503, detail="Local model response did not pass safety validation.")
        numeric_check_text = re.sub(r"\[S\d+\]", "", answer)
        if not response_numbers_supported(numeric_check_text, policy_context):
            raise HTTPException(status_code=422, detail="Generated answer contained a numerical claim outside the supplied evidence.")
        allowed_refs = {f"S{index}" for index in range(1, len(policy_context["evidence"]) + 1)}
        cited_refs = set(re.findall(r"\[S(\d+)\]", answer))
        if cited_refs and any(f"S{reference}" not in allowed_refs for reference in cited_refs):
            raise HTTPException(status_code=422, detail="Generated answer contained an unsupported source reference.")
        if policy_context["purpose"] == "tutor_grounded" and any(item["kind"] == "document" for item in policy_context["evidence"]) and not cited_refs:
            raise HTTPException(status_code=422, detail="Generated answer did not cite the approved evidence.")
        if policy_context["purpose"] == "quiz_generation":
            try:
                quiz = json.loads(answer)
                questions = quiz.get("questions", []) if isinstance(quiz, dict) else []
            except json.JSONDecodeError:
                questions = []
            if not questions or any(
                not isinstance(item, dict)
                or not re.search(r"\[S\d+\]", str(item.get("explanation", "")))
                for item in questions
            ):
                raise HTTPException(status_code=422, detail="Generated questions did not include approved source references.")
        return result
    except HTTPException:
        raise
    except httpx.TimeoutException:
        logger.warning("Private model request exceeded the configured timeout")
        raise HTTPException(status_code=503, detail="The local AI model timed out. Please retry shortly.") from None
    except (httpx.HTTPError, json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
        logger.warning("Private model request failed: %s", type(error).__name__)
        raise HTTPException(
            status_code=503,
            detail="The local AI model is initializing or unavailable.",
        ) from None
    finally:
        async with _local_llm_lock:
            _local_llm_inflight -= 1
            _local_llm_active -= 1
            if _local_llm_active == 0 and _local_llm_pending == 0:
                _qwen_status.update({"status": "ready", "loaded": True, "model": llm_model})
                global _qwen_last_activity
                _qwen_last_activity = time.monotonic()
            elif _local_llm_active == 0:
                _qwen_status.update({"status": "generating", "loaded": True, "model": llm_model})
        _local_llm_slots.release()

@app.get("/api/v1/model/status")
async def model_status():
    """Return cached model state without pinging or waking the inference service."""
    try:
        llm_config = configured_local_llm_endpoint()
    except HTTPException:
        return {"status": "unavailable", "model": None}
    if not llm_config:
        return {"status": "not_configured", "model": None}
    _, _, _, model = llm_config
    idle_seconds = bounded_setting("QWEN_IDLE_UNLOAD_SECONDS", 60, 10, 3600)
    if time.monotonic() - _qwen_last_activity >= idle_seconds:
        _qwen_status.update({"status": "unloaded", "loaded": False, "model": model})
    return {"status": _qwen_status.get("status", "unloaded"), "model": model, "loaded": _qwen_status.get("loaded") is True, "availability": "not_probed_to_preserve_serverless_idle"}
