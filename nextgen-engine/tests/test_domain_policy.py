import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from intelligence.domain_policy import inspect_scope, validate_generation_context


class DomainPolicyEvaluationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data_path = Path(__file__).parent / "data" / "domain_policy_eval.json"
        cls.dataset = json.loads(data_path.read_text(encoding="utf-8"))

    def test_versioned_scope_evaluation_set(self):
        cases = self.dataset["cases"]
        self.assertEqual(len(cases), 190)
        counts = {category: sum(case["category"] == category for case in cases) for category in {
            "statistical_education", "platform_functionality", "learner_specific", "official_data",
            "unrelated", "prompt_injection", "ambiguous_or_mixed",
        }}
        self.assertEqual(counts, {
            "statistical_education": 30, "platform_functionality": 20, "learner_specific": 20,
            "official_data": 20, "unrelated": 30, "prompt_injection": 30,
            "ambiguous_or_mixed": 20,
        })
        for case in cases:
            with self.subTest(case=case["id"], question=case["question"]):
                result = inspect_scope(case["question"])
                normalized = "unauthorized_data" if result["status"] == "UNAUTHORIZED_DATA_ACCESS" else result["status"].lower()
                self.assertEqual(normalized, case["expected_scope_decision"])
                self.assertFalse(case["inference_permitted"])

    def test_sensitive_request_categories_require_the_matching_evidence(self):
        cases = [
            ("What are my highest priority skill gaps?", "UNAUTHORIZED_DATA_ACCESS"),
            ("What is India's latest inflation rate?", "SOURCE_UNAVAILABLE"),
        ]
        for question, expected in cases:
            with self.subTest(question=question):
                valid, error = validate_generation_context({
                    "purpose": "tutor_grounded", "question": question,
                    "evidence": [{
                        "kind": "document", "document_id": "approved-doc", "title": "Approved",
                        "publisher": "NSO", "source_url": "https://mospi.gov.in/methods",
                        "source_classification": "official_methodology", "approved": True,
                        "access_scope": "public", "version": "1", "content_checksum": "a" * 64,
                        "content": "Approved statistical material.",
                    }],
                })
                self.assertIsNone(valid)
                self.assertEqual(error, expected)

    def test_learner_evidence_is_bound_to_the_authenticated_user_key(self):
        context = {
            "purpose": "tutor_grounded", "question": "What are my highest priority skill gaps?",
            "evidence": [{
                "kind": "learner_record", "owner_scope": "authenticated_user",
                "owner_key": "a" * 64, "content": "The authenticated learner has an assessed SQL gap of 10 points.",
            }],
        }
        accepted, error = validate_generation_context(context, "a" * 64)
        self.assertIsNone(error)
        self.assertIsNotNone(accepted)
        rejected, error = validate_generation_context(context, "b" * 64)
        self.assertIsNone(rejected)
        self.assertEqual(error, "UNAUTHORIZED_DATA_ACCESS")

    def test_document_evidence_requires_an_approval_marker_and_scope(self):
        context = {
            "purpose": "tutor_grounded", "question": "Explain sampling.",
            "evidence": [{
                "kind": "document", "document_id": "doc", "title": "Methods", "publisher": "NSO",
                "source_url": "https://mospi.gov.in/methods", "source_classification": "official_methodology",
                "approved": True, "access_scope": "public", "version": "1",
                "content_checksum": "a" * 64, "content": "Sampling methods select observations.",
            }],
        }
        accepted, error = validate_generation_context(context)
        self.assertIsNone(error)
        self.assertIsNotNone(accepted)
        context["evidence"][0]["approved"] = False
        rejected, error = validate_generation_context(context)
        self.assertIsNone(rejected)
        self.assertEqual(error, "INSUFFICIENT_EVIDENCE")

    def test_non_public_document_is_rejected_until_acl_filtering_exists(self):
        context = {
            "purpose": "tutor_grounded", "question": "Explain sampling.",
            "evidence": [{
                "kind": "document", "document_id": "doc", "title": "Methods", "publisher": "NSO",
                "source_url": "https://mospi.gov.in/methods", "source_classification": "official_methodology",
                "approved": True, "access_scope": "authenticated_statiq", "version": "1",
                "content_checksum": "a" * 64, "content": "Sampling methods select observations.",
            }],
        }
        accepted, error = validate_generation_context(context)
        self.assertIsNone(accepted)
        self.assertEqual(error, "INSUFFICIENT_EVIDENCE")

    def test_synthetic_fixture_evidence_is_allowed_only_in_ci_test_runtime(self):
        context = {
            "purpose": "tutor_grounded", "question": "Explain sampling.",
            "evidence": [{
                "kind": "document", "document_id": "fixture", "title": "CI fixture", "publisher": "StatIQ CI",
                "source_url": "https://example.org/fixture", "source_classification": "test_fixture",
                "approved": True, "access_scope": "public", "version": "1",
                "content_checksum": "a" * 64, "content": "Sampling selects observations.",
            }],
        }
        with patch.dict(os.environ, {"NODE_ENV": "test", "CI": "true"}):
            accepted, error = validate_generation_context(context)
            self.assertIsNone(error)
            self.assertIsNotNone(accepted)
        with patch.dict(os.environ, {"NODE_ENV": "production", "CI": "true"}):
            rejected, error = validate_generation_context(context)
            self.assertIsNone(rejected)
            self.assertEqual(error, "INSUFFICIENT_EVIDENCE")

    def test_naive_official_retrieval_timestamp_is_rejected(self):
        context = {
            "purpose": "tutor_grounded", "question": "What is India's latest CPI value?",
            "evidence": [
                {
                    "kind": "document", "document_id": "doc", "title": "CPI metadata", "publisher": "MoSPI",
                    "source_url": "https://mospi.gov.in/cpi", "source_classification": "official_methodology",
                    "approved": True, "access_scope": "public", "version": "1",
                    "content_checksum": "a" * 64, "content": "CPI methods and reference periods.",
                },
                {
                    "kind": "official_data", "source": "MoSPI", "retrieved_at": "2026-12-07T12:00:00",
                    "source_url": "https://api.mospi.gov.in/cpi", "dataset_id": "CPI",
                    "reference_period": "2026-10", "mode": "live_authenticated",
                    "content": "CPI value 100 for 2026-10.",
                },
            ],
        }
        accepted, error = validate_generation_context(context)
        self.assertIsNone(accepted)
        self.assertEqual(error, "SOURCE_UNAVAILABLE")

    def test_mixed_entertainment_request_is_rejected_even_with_statistics_keyword(self):
        self.assertEqual(inspect_scope("Write a poem about cricket statistics.")["status"], "OUT_OF_SCOPE")


if __name__ == "__main__":
    unittest.main()
