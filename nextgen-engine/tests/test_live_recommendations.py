import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import pandas as pd
from fastapi.testclient import TestClient
from pydantic import ValidationError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main
from live_recommendations import generate_live_recommendations
from research.algorithms.gap_detection import build_current_competencies, calculate_live_gaps
from main import LiveRecommendationRequest, LiveSkillGapRequest


class ResearchGapBaselineTests(unittest.TestCase):
    def test_current_score_averages_pre_assessment_scores(self):
        result = build_current_competencies([
            {"assessment_type": "PRE", "learner_id": "learner-1", "competency_id": "STAT001", "score": 40},
            {"assessment_type": "pre", "learner_id": "learner-1", "competency_id": "STAT001", "score": 60},
            {"assessment_type": "POST", "learner_id": "learner-1", "competency_id": "STAT001", "score": 95},
        ])
        self.assertEqual(result["learner-1"]["STAT001"], 50)

    def test_original_priority_formula_and_threshold_are_used_for_live_input(self):
        result = calculate_live_gaps("learner-1", "role-1", "Data Analyst", [{
            "competency_id": "app-survey",
            "research_competency_id": "STAT001",
            "name": "Survey Design",
            "current_score": 45,
            "required_score": 80,
            "role_weight": 1,
            "importance": 5,
        }])
        item = result["gaps"][0]
        self.assertEqual(item["gap"], 35)
        self.assertEqual(item["priority_score"], 175)
        self.assertEqual(item["priority_level"], "High")
        self.assertEqual(result["status"], "calculated")
        self.assertEqual(len(result["positive_gaps"]), 1)
        self.assertEqual(result["role_readiness"], 56.25)

    def test_missing_score_stays_unassessed_and_does_not_become_zero(self):
        result = calculate_live_gaps("learner-1", "role-1", "Data Analyst", [{
            "competency_id": "app-survey", "name": "Survey Design",
            "current_score": None, "required_score": 80,
            "role_weight": 1, "importance": 5,
        }])
        self.assertIsNone(result["gaps"][0]["gap"])
        self.assertIsNone(result["gaps"][0]["priority_score"])
        self.assertIsNone(result["role_readiness"])
        self.assertEqual(result["assessment_coverage"], {
            "assessed": 0, "unassessed": 1, "total": 1, "percentage": 0.0,
        })
        self.assertEqual(result["status"], "awaiting_assessment")
        self.assertEqual(len(result["unassessed_competencies"]), 1)

    def test_missing_importance_preserves_gap_without_fabricating_priority(self):
        result = calculate_live_gaps("learner-1", "role-1", "Data Analyst", [{
            "competency_id": "app-survey", "name": "Survey Design",
            "current_score": 45, "required_score": 80, "role_weight": 1,
            "importance": None,
        }])
        item = result["gaps"][0]
        self.assertEqual(item["gap"], 35)
        self.assertIsNone(item["priority_score"])
        self.assertIsNone(item["priority_level"])


class LiveRecommendationMappingTests(unittest.TestCase):
    def test_accepts_verified_research_mapping_for_mysql_competency_id(self):
        result = generate_live_recommendations(
            learner_id="employee-1",
            competencies=[{
                "competencyId": "7ad5fdb9-7bc4-4f56-93cb-04247e24fc4a",
                "competency": "Survey Design",
                "researchCompetencyId": "STAT001",
                "currentScore": 20,
                "requiredScore": 80,
                "roleWeight": 1,
            }],
            learning_history=[],
            courses_df=pd.DataFrame([{
                "course_id": "C001",
                "title": "Survey Design Fundamentals",
                "competency_tags": "STAT001",
                "level": "Beginner",
            }]),
            competency_metadata_df=pd.DataFrame([{
                "competency_id": "STAT001",
                "name": "Survey Design",
                "importance": 5,
            }]),
        )

        self.assertEqual(result["recommendations"][0]["research_competency_id"], "STAT001")
        self.assertEqual(result["recommendations"][0]["application_competency_id"], "7ad5fdb9-7bc4-4f56-93cb-04247e24fc4a")

    def test_live_catalog_accepts_unmapped_competency_and_real_course_ids(self):
        app_competency = "c-gis"
        completed_course = "c0e3d368-9de3-4ac5-bd7c-02e35a8ff00e"
        available_course = "crs-gis-intro"
        result = generate_live_recommendations(
            learner_id="employee-1",
            target_role_id="role-analytics",
            competencies=[{
                "competency_id": app_competency,
                "competency": "Geospatial Analysis",
                "current_score": 45,
                "required_score": 80,
                "role_weight": 1,
                "importance": None,
                "assessed": True,
            }],
            learning_history=[
                {"course_id": completed_course, "status": "COMPLETED", "progress_percent": 100},
                {"course_id": available_course, "status": "IN_PROGRESS", "progress_percent": 20},
            ],
            courses_df=pd.DataFrame(),
            competency_metadata_df=pd.DataFrame(),
            live_courses=[
                {"course_id": completed_course, "title": "GIS Intro Complete", "difficulty": "Beginner",
                 "competency_mappings": [{"competency_id": app_competency, "coverage_weight": 1}]},
                {"course_id": available_course, "title": "GIS Intro", "difficulty": "Beginner",
                 "competency_mappings": [{"competency_id": app_competency, "coverage_weight": 1}]},
            ],
        )
        self.assertEqual(result["target_role_id"], "role-analytics")
        self.assertEqual([item["course_id"] for item in result["recommendations"]], [available_course])
        self.assertEqual(result["recommendations"][0]["application_competency_id"], app_competency)
        self.assertIsNone(result["recommendations"][0]["gap_priority_score"])
        self.assertEqual(result["recommendations"][0]["gap_priority"], "Unavailable")

    def test_original_weighted_recommendation_score_is_89(self):
        result = generate_live_recommendations(
            learner_id="employee-1",
            competencies=[
                {"competencyId": "comp-target", "competency": "Survey Design", "currentScore": 45,
                 "requiredScore": 55, "roleWeight": 1, "importance": 5},  # priority 50
                {"competencyId": "comp-min", "competency": "Sampling", "currentScore": 45,
                 "requiredScore": 55, "roleWeight": 1, "importance": 1},  # priority 10
                {"competencyId": "comp-max", "competency": "Inference", "currentScore": 45,
                 "requiredScore": 57, "roleWeight": 1, "importance": 5},  # priority 60
            ],
            learning_history=[],
            courses_df=pd.DataFrame(),
            competency_metadata_df=pd.DataFrame(),
            live_courses=[{
                "course_id": "actual-course-1", "title": "Survey Design", "difficulty": "Beginner",
                "competency_mappings": [{"competency_id": "comp-target", "coverage_weight": 1}],
            }],
        )
        self.assertEqual(result["recommendations"][0]["gap_priority_normalized"], 0.8)
        self.assertEqual(result["recommendations"][0]["final_score"], 89.0)


class LiveRequestContractTests(unittest.TestCase):
    def test_live_recommendation_contract_accepts_app_ids_and_normalizes_difficulty(self):
        payload = LiveRecommendationRequest.model_validate({
            "learner_id": "employee-1",
            "target_role_id": "role-1",
            "competencies": [{
                "competencyId": "c-gis", "competency": "Geospatial Analysis",
                "currentScore": 45, "requiredScore": 80, "roleWeight": 1,
                "importance": None, "assessed": True,
            }],
            "courses": [{
                "id": "course-uuid", "title": "GIS Fundamentals", "difficulty": "easy",
                "competencyMappings": [{"competencyId": "c-gis", "coverageWeight": 1}],
            }],
            "learning_history": [], "limit": 5,
        })
        self.assertEqual(payload.courses[0].course_id, "course-uuid")
        self.assertEqual(payload.courses[0].difficulty, "Beginner")

    def test_live_contract_rejects_duplicate_ids_invalid_scores_and_foreign_mappings(self):
        base = {
            "learner_id": "employee-1", "target_role_id": "role-1",
            "competencies": [{"competencyId": "c-gis", "competency": "GIS", "currentScore": 45,
                              "requiredScore": 80, "roleWeight": 1, "importance": None}],
            "courses": [{"id": "course-1", "title": "GIS", "difficulty": "beginner",
                         "competencyMappings": [{"competencyId": "c-gis", "coverageWeight": 1}]}],
        }
        duplicate = {**base, "competencies": base["competencies"] * 2}
        self.assertRaises(ValidationError, LiveRecommendationRequest.model_validate, duplicate)
        foreign_mapping = {**base, "courses": [{**base["courses"][0], "competencyMappings": [
            {"competencyId": "c-unknown", "coverageWeight": 1}]}]}
        self.assertRaises(ValidationError, LiveRecommendationRequest.model_validate, foreign_mapping)
        invalid_score = {"learner_id": "employee-1", "target_role_id": "role-1", "target_role": "Analyst",
                         "competencies": [{"competency_id": "c-gis", "name": "GIS", "current_score": -1,
                                           "required_score": 80, "role_weight": 1}]}
        self.assertRaises(ValidationError, LiveSkillGapRequest.model_validate, invalid_score)


class MathematicalAcceptanceAndPrerequisiteTests(unittest.TestCase):
    def test_mathematical_acceptance_case_and_priority_boundaries(self):
        result = calculate_live_gaps("learner-acc", "role-1", "Data Analyst", [
            # Exact math acceptance case: Current=28, Required=75, Weight=1, Importance=5 => Gap=47, Priority=235, High
            {"competency_id": "c-1", "name": "SQL", "current_score": 28, "required_score": 75, "role_weight": 1, "importance": 5},
            # Boundary: Priority = 80 => High
            {"competency_id": "c-high", "name": "Python", "current_score": 60, "required_score": 76, "role_weight": 1, "importance": 5},
            # Boundary: Priority = 79 => Medium
            {"competency_id": "c-med-top", "name": "R", "current_score": 60.25, "required_score": 80, "role_weight": 1, "importance": 4},
            # Boundary: Priority = 40 => Medium
            {"competency_id": "c-med-low", "name": "APIs", "current_score": 70, "required_score": 80, "role_weight": 1, "importance": 4},
            # Boundary: Priority = 39 => Low
            {"competency_id": "c-low", "name": "Leadership", "current_score": 67, "required_score": 80, "role_weight": 1, "importance": 3},
            # Explicit 0 score stays assessed=True (never becomes None)
            {"competency_id": "c-zero", "name": "Sampling", "current_score": 0, "required_score": 80, "role_weight": 1, "importance": 5},
            # Current >= Required => Gap = 0, No Gap
            {"competency_id": "c-met", "name": "Data Quality", "current_score": 90, "required_score": 75, "role_weight": 1, "importance": 5},
            # Null stays unassessed
            {"competency_id": "c-none", "name": "National Accounts", "current_score": None, "required_score": 70, "role_weight": 1, "importance": 4},
        ])
        by_id = {g["competency_id"]: g for g in result["gaps"]}
        self.assertEqual(by_id["c-1"]["gap"], 47)
        self.assertEqual(by_id["c-1"]["priority_score"], 235)
        self.assertEqual(by_id["c-1"]["priority_level"], "High")

        self.assertEqual(by_id["c-high"]["priority_score"], 80)
        self.assertEqual(by_id["c-high"]["priority_level"], "High")

        self.assertEqual(by_id["c-med-top"]["priority_score"], 79)
        self.assertEqual(by_id["c-med-top"]["priority_level"], "Medium")

        self.assertEqual(by_id["c-med-low"]["priority_score"], 40)
        self.assertEqual(by_id["c-med-low"]["priority_level"], "Medium")

        self.assertEqual(by_id["c-low"]["priority_score"], 39)
        self.assertEqual(by_id["c-low"]["priority_level"], "Low")

        self.assertTrue(by_id["c-zero"]["assessed"])
        self.assertEqual(by_id["c-zero"]["gap"], 80)

        self.assertEqual(by_id["c-met"]["gap"], 0)
        self.assertEqual(by_id["c-met"]["priority_level"], "No Gap")

        self.assertFalse(by_id["c-none"]["assessed"])
        self.assertIsNone(by_id["c-none"]["gap"])
        self.assertEqual(result["assessment_coverage"]["assessed"], 7)
        self.assertEqual(result["assessment_coverage"]["unassessed"], 1)

    def test_prerequisites_filtering_uncovered_gaps_and_tie_breakers(self):
        base_comps = [
            {"competency_id": "c-sql", "competency": "SQL", "current_score": 30, "required_score": 85, "role_weight": 1, "importance": 5, "assessed": True},
            {"competency_id": "c-ml", "competency": "Machine Learning", "current_score": 30, "required_score": 70, "role_weight": 0.8, "importance": 3, "assessed": True},
        ]
        courses = [
            {"course_id": "crs-sql-intro", "title": "SQL Essentials", "difficulty": "Beginner", "duration_hours": 10, "prerequisites": [], "competency_mappings": [{"competency_id": "c-sql", "coverage_weight": 1.0}]},
            {"course_id": "crs-sql-adv", "title": "SQL Tuning", "difficulty": "Beginner", "duration_hours": 8, "prerequisites": ["crs-sql-intro"], "competency_mappings": [{"competency_id": "c-sql", "coverage_weight": 1.0}]},
        ]
        # Before prerequisite completion: crs-sql-adv is gated out; c-ml has no course so it appears in uncovered_gaps
        before = generate_live_recommendations(
            learner_id="emp-1",
            competencies=base_comps,
            learning_history=[],
            courses_df=pd.DataFrame(),
            competency_metadata_df=pd.DataFrame(),
            live_courses=courses,
        )
        self.assertEqual([r["course_id"] for r in before["recommendations"]], ["crs-sql-intro"])
        self.assertEqual(before["recommendations"][0]["duration_hours"], 10)
        self.assertEqual([u["competency_id"] for u in before["uncovered_gaps"]], ["c-ml"])

        # After crs-sql-intro is completed: crs-sql-adv becomes eligible and crs-sql-intro is excluded
        after = generate_live_recommendations(
            learner_id="emp-1",
            competencies=base_comps,
            learning_history=[{"course_id": "crs-sql-intro", "status": "COMPLETED", "progress_percent": 100}],
            courses_df=pd.DataFrame(),
            competency_metadata_df=pd.DataFrame(),
            live_courses=courses,
        )
        self.assertEqual([r["course_id"] for r in after["recommendations"]], ["crs-sql-adv"])

    def test_fastapi_live_endpoints_require_token_and_serve_contracts(self):
        client = TestClient(main.app)
        payload = {
            "learner_id": "emp-api",
            "target_role_id": "role-da",
            "target_role": "Data Analyst",
            "competencies": [
                {"competency_id": "c-1", "name": "SQL", "current_score": 28, "required_score": 75, "role_weight": 1, "importance": 5},
            ],
        }
        with patch.object(main, "ENGINE_API_TOKEN", "unit-test-secret"):
            unauth = client.post("/api/v1/live-skill-gaps", json=payload)
            self.assertEqual(unauth.status_code, 401)

            headers = {"Authorization": "Bearer unit-test-secret"}
            gaps_resp = client.post("/api/v1/live-skill-gaps", json=payload, headers=headers)
            self.assertEqual(gaps_resp.status_code, 200)
            gaps_data = gaps_resp.json()
            self.assertEqual(gaps_data["gaps"][0]["priority_score"], 235)
            self.assertEqual(gaps_data["role_readiness"], round((28 / 75) * 100, 2))

            readiness_resp = client.post("/api/v1/live-readiness", json=payload, headers=headers)
            self.assertEqual(readiness_resp.status_code, 200)
            self.assertEqual(readiness_resp.json()["role_readiness"], gaps_data["role_readiness"])

            rec_resp = client.post(
                "/api/v1/live-recommendations",
                json={
                    "learner_id": "emp-api",
                    "target_role_id": "role-da",
                    "competencies": [
                        {"competencyId": "c-1", "competency": "SQL", "currentScore": 28, "requiredScore": 75, "roleWeight": 1, "importance": 5},
                    ],
                    "courses": [
                        {"id": "crs-1", "title": "SQL Bootcamp", "difficulty": "BEGINNER", "durationHours": 12, "prerequisites": [], "competencyMappings": [{"competencyId": "c-1", "coverageWeight": 1}]},
                    ],
                    "learning_history": [],
                    "limit": 5,
                },
                headers=headers,
            )
            self.assertEqual(rec_resp.status_code, 200)
            rec_data = rec_resp.json()
            self.assertEqual(rec_data["count"], 1)
            self.assertEqual(rec_data["recommendations"][0]["course_id"], "crs-1")
            self.assertEqual(rec_data["recommendations"][0]["duration_hours"], 12.0)


if __name__ == "__main__":
    unittest.main()
