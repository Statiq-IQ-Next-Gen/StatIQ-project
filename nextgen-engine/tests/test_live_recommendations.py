import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from live_recommendations import generate_live_recommendations
from research.algorithms.gap_detection import build_current_competencies, calculate_live_gaps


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


if __name__ == "__main__":
    unittest.main()
