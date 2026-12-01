import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main


class NextGenRuntimeTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.token_patch = patch.object(main, "ENGINE_API_TOKEN", "test-engine-token")
        self.token_patch.start()
        self.environment_patch = patch.dict(os.environ, {"NODE_ENV": "production"})
        self.environment_patch.start()

    def tearDown(self):
        self.environment_patch.stop()
        self.token_patch.stop()

    def test_health_is_public_and_does_not_disclose_paths_or_keys(self):
        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "healthy")
        self.assertEqual(body["data_provenance"], "synthetic_research_prototype")
        self.assertEqual(body["ai_provider_status"], "not_configured")
        self.assertNotIn("path", json.dumps(body).lower())
        self.assertNotIn("llm_api_key", json.dumps(body).lower())

    def test_research_records_require_internal_token_and_are_labelled_synthetic(self):
        denied = self.client.get("/api/v1/learners")
        allowed = self.client.get(
            "/api/v1/learners",
            headers={"Authorization": "Bearer test-engine-token"},
        )

        self.assertEqual(denied.status_code, 401)
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.json()["data_provenance"], "synthetic_research_prototype")

    def test_static_learner_outputs_are_explicitly_synthetic(self):
        headers = {"Authorization": "Bearer test-engine-token"}
        paths = [
            "/api/v1/learners/L0001",
            "/api/v1/competencies/L0001",
            "/api/v1/skill-gaps/L0001",
            "/api/v1/recommendations/L0001",
        ]
        for path in paths:
            with self.subTest(path=path):
                response = self.client.get(path, headers=headers)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["data_provenance"], "synthetic_research_prototype")
                self.assertIn("synthetic", response.json()["notice"].lower())

    def test_tutor_reports_missing_provider_as_not_configured(self):
        with patch.dict(os.environ, {"LLM_API_KEY": "", "LLM_BASE_URL": "", "LLM_MODEL": ""}):
            response = self.client.post(
                "/api/v1/tutor/chat",
                headers={"Authorization": "Bearer test-engine-token"},
                json={"messages": [{"role": "user", "content": "Explain sampling."}]},
            )

        self.assertEqual(response.status_code, 503)
        self.assertIn("not configured", response.json()["detail"].lower())

    def test_tutor_validates_messages_before_provider_call(self):
        with patch.dict(
            os.environ,
            {
                "LLM_API_KEY": "test-provider-key",
                "LLM_BASE_URL": "https://llm.example/v1",
                "LLM_MODEL": "test-model",
            },
        ):
            response = self.client.post(
                "/api/v1/tutor/chat",
                headers={"Authorization": "Bearer test-engine-token"},
                json={"messages": [{"role": "tool", "content": "unexpected"}]},
            )

        self.assertEqual(response.status_code, 400)

    def test_tutor_calls_openai_compatible_external_provider_with_bearer_auth(self):
        provider_response = {"model": "test-model", "choices": [{"message": {"content": "A verified answer."}}]}
        mock_response = unittest.mock.Mock()
        mock_response.__enter__ = lambda _self: _self
        mock_response.__exit__ = lambda *_args: False
        mock_response.read.return_value = json.dumps(provider_response).encode("utf-8")
        mock_opener = unittest.mock.Mock()
        mock_opener.open.return_value = mock_response

        with (
            patch.dict(
                os.environ,
                {
                    "LLM_API_KEY": "test-provider-key",
                    "LLM_BASE_URL": "https://llm.example/openai/v1/",
                    "LLM_MODEL": "test-model",
                },
            ),
            patch("main.urllib.request.build_opener", return_value=mock_opener),
        ):
            response = self.client.post(
                "/api/v1/tutor/chat",
                headers={"Authorization": "Bearer test-engine-token"},
                json={"messages": [{"role": "user", "content": "Explain sampling."}]},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["choices"][0]["message"]["content"], "A verified answer.")
        request = mock_opener.open.call_args.args[0]
        self.assertEqual(request.full_url, "https://llm.example/openai/v1/chat/completions")
        self.assertEqual(request.get_header("Authorization"), "Bearer test-provider-key")

    def test_tutor_handles_provider_timeout_and_oversized_response(self):
        with patch.dict(os.environ, {
            "LLM_API_KEY": "test-provider-key",
            "LLM_BASE_URL": "https://llm.example/v1",
            "LLM_MODEL": "test-model",
        }):
            for opener in (
                unittest.mock.Mock(open=unittest.mock.Mock(side_effect=TimeoutError())),
                unittest.mock.Mock(open=unittest.mock.Mock(return_value=type("Response", (), {
                    "__enter__": lambda self: self,
                    "__exit__": lambda self, *_args: False,
                    "read": lambda self, _limit: b"x" * (main.MAX_LLM_RESPONSE_BYTES + 1),
                })())),
            ):
                with patch("main.urllib.request.build_opener", return_value=opener):
                    response = self.client.post(
                        "/api/v1/tutor/chat",
                        headers={"Authorization": "Bearer test-engine-token"},
                        json={"messages": [{"role": "user", "content": "Explain sampling."}]},
                    )
                self.assertEqual(response.status_code, 503)

    def test_provider_redirects_are_rejected(self):
        handler = main.RejectProviderRedirects()
        request = unittest.mock.Mock()
        self.assertIsNone(handler.redirect_request(request, None, 302, "Found", {}, "https://other.example"))


if __name__ == "__main__":
    unittest.main()
