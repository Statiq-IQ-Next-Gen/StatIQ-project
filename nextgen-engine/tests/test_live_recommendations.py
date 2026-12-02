import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from live_recommendations import generate_live_recommendations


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
