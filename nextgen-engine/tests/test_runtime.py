import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main


class MockModelStream:
    def __init__(self, payload, status_code=200, headers=None):
        self.payload = payload
        self.status_code = status_code
        self.headers = headers or {}

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False

    async def aiter_bytes(self):
        yield self.payload


class MockModelClient:
    def __init__(self, payload, error=None, status_code=200, headers=None):
        self.payload = payload
        self.error = error
        self.status_code = status_code
        self.headers = headers or {}
        self.kwargs = None
        self.request = None

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False

    def stream(self, method, url, *, json, headers):
        self.request = {"method": method, "url": url, "json": json, "headers": headers}
        if self.error:
            raise self.error
        return MockModelStream(self.payload, self.status_code, self.headers)


class MockGatewayResponse:
    status_code = 200

    def json(self):
        return {"status": "ready", "loaded": True}


class MockGatewayClient:
    def __init__(self):
        self.request = None

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False

    async def post(self, url, *, headers):
        self.request = {"method": "POST", "url": url, "headers": headers}
        return MockGatewayResponse()

    async def delete(self, url, *, headers):
        self.request = {"method": "DELETE", "url": url, "headers": headers}
        return MockGatewayResponse()


class NextGenRuntimeTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.token_patch = patch.object(main, "ENGINE_API_TOKEN", "test-engine-token")
        self.token_patch.start()
        self.environment_patch = patch.dict(os.environ, {
            "NODE_ENV": "production",
            "LLM_SERVICE_TOKEN": "",
            "LLM_SERVICE_URL": "",
            "LLM_TRANSPORT": "instabox_private",
            "INSTABOX_PORT_TOKEN": "test-port-token",
            "INSTABOX_ENDPOINT_HOSTNAME": "qwen.private.instabox.sh",
            "QWEN_MODEL": "",
        })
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
        self.assertEqual(body["local_model_status"], "not_configured")
        self.assertNotIn("path", json.dumps(body).lower())
        self.assertNotIn("llm_service_token", json.dumps(body).lower())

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

    def test_live_skill_gaps_require_internal_authentication(self):
        payload = {
            "learner_id": "employee-test",
            "target_role_id": "role-test",
            "target_role": "Data Analyst",
            "competencies": [{
                "competency_id": "app-survey",
                "research_competency_id": "STAT001",
                "name": "Survey Design",
                "current_score": 45,
                "required_score": 80,
                "role_weight": 1,
                "importance": 5,
                "assessment_evidence": [{"reference": "controlled-diagnostic"}],
            }],
        }
        denied = self.client.post("/api/v1/live-skill-gaps", json=payload)
        allowed = self.client.post(
            "/api/v1/live-skill-gaps",
            headers={"Authorization": "Bearer test-engine-token"},
            json=payload,
        )
        self.assertEqual(denied.status_code, 401)
        self.assertEqual(allowed.status_code, 200)
        result = allowed.json()
        self.assertEqual(result["gaps"][0]["gap"], 35)
        self.assertEqual(result["gaps"][0]["priority_score"], 175)
        self.assertEqual(result["gaps"][0]["priority_level"], "High")

    def test_live_skill_gaps_reject_invalid_or_extra_input(self):
        headers = {"Authorization": "Bearer test-engine-token"}
        invalid = self.client.post("/api/v1/live-skill-gaps", headers=headers, json={
            "learner_id": "employee-test", "target_role_id": "role-test",
            "target_role": "Data Analyst", "untrusted_employee_id": "other",
            "competencies": [{"competency_id": "c1", "name": "SQL", "current_score": 101,
                "required_score": 80, "role_weight": 1, "importance": 5}],
        })
        self.assertEqual(invalid.status_code, 422)

    def test_tutor_reports_missing_local_model_as_not_configured(self):
        with patch.dict(os.environ, {"LLM_SERVICE_TOKEN": "", "LLM_SERVICE_URL": "",
            "LLM_TRANSPORT": "instabox_private",
            "INSTABOX_PORT_TOKEN": "test-port-token",
            "INSTABOX_ENDPOINT_HOSTNAME": "qwen.private.instabox.sh", "QWEN_MODEL": ""}):
            response = self.client.post(
                "/api/v1/tutor/chat",
                headers={"Authorization": "Bearer test-engine-token", "X-StatIQ-User-Key": "a" * 64},
                json={"messages": [{"role": "user", "content": "Explain sampling."}]},
            )

        self.assertEqual(response.status_code, 503)
        self.assertIn("not configured", response.json()["detail"].lower())

    def test_tutor_validates_messages_before_local_model_call(self):
        with patch.dict(os.environ, {
            "LLM_SERVICE_TOKEN": "test-local-token",
            "LLM_SERVICE_URL": "https://qwen.private.instabox.sh",
            "QWEN_MODEL": "qwen3.5:0.8b-q8_0",
        }):
            response = self.client.post(
                "/api/v1/tutor/chat",
                headers={"Authorization": "Bearer test-engine-token"},
                json={"messages": [{"role": "tool", "content": "unexpected"}]},
            )

        self.assertEqual(response.status_code, 400)

    def test_tutor_output_defaults_to_768_and_allows_a_bounded_1024_maximum(self):
        body = {"messages": [{"role": "user", "content": "Explain filtering."}]}
        with patch.object(main, "MAX_CHAT_OUTPUT_TOKENS", 1024):
            self.assertEqual(main.validate_chat_payload(body)["max_tokens"], 768)
            self.assertEqual(main.validate_chat_payload({**body, "max_tokens": 768})["max_tokens"], 768)
            self.assertEqual(main.validate_chat_payload({**body, "max_tokens": 1024})["max_tokens"], 1024)
            with self.assertRaises(main.HTTPException):
                main.validate_chat_payload({**body, "max_tokens": 1025})
        with patch.object(main, "MAX_CHAT_OUTPUT_TOKENS", 768):
            self.assertEqual(main.validate_chat_payload(body)["max_tokens"], 768)
            with self.assertRaises(main.HTTPException):
                main.validate_chat_payload({**body, "max_tokens": 769})

    def test_tutor_calls_private_qwen_gateway_with_service_auth(self):
        provider_response = {"model": "test-model", "choices": [{"message": {"content": "A verified answer."}, "finish_reason": "length"}], "usage": {"prompt_tokens": 10, "completion_tokens": 768, "total_tokens": 778}}
        mock_client = MockModelClient(json.dumps(provider_response).encode("utf-8"))

        with (
            patch.dict(
                os.environ,
                {
                    "LLM_SERVICE_TOKEN": "test-local-token",
                    "LLM_SERVICE_URL": "https://qwen.private.instabox.sh/v1",
                    "QWEN_MODEL": "qwen3.5:0.8b-q8_0",
                },
            ),
            patch("main.httpx.AsyncClient", return_value=mock_client) as async_client,
        ):
            response = self.client.post(
                "/api/v1/tutor/chat",
                headers={"Authorization": "Bearer test-engine-token", "X-StatIQ-User-Key": "a" * 64},
                json={"messages": [{"role": "user", "content": "Explain sampling."}]},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["choices"][0]["message"]["content"], "A verified answer.")
        self.assertEqual(response.json()["choices"][0]["finish_reason"], "length")
        self.assertEqual(response.json()["usage"]["completion_tokens"], 768)
        self.assertEqual(mock_client.request["url"], "https://qwen.private.instabox.sh/v1/chat/completions")
        self.assertEqual(mock_client.request["headers"]["Authorization"], "Bearer test-port-token")
        self.assertEqual(mock_client.request["headers"]["X-StatIQ-LLM-Token"], "test-local-token")
        self.assertEqual(mock_client.request["headers"]["X-StatIQ-User-Key"], "a" * 64)
        self.assertEqual(mock_client.request["json"]["model"], "qwen3.5:0.8b-q8_0")
        self.assertFalse(async_client.call_args.kwargs["follow_redirects"])

    def test_tutor_handles_local_model_timeout_and_oversized_response(self):
        with patch.dict(os.environ, {
            "LLM_SERVICE_TOKEN": "test-local-token",
            "LLM_SERVICE_URL": "https://qwen.private.instabox.sh",
            "QWEN_MODEL": "qwen3.5:0.8b-q8_0",
        }):
            for mock_client in (
                MockModelClient(b"", error=httpx.ReadTimeout("slow model")),
                MockModelClient(b"x" * (main.MAX_LLM_RESPONSE_BYTES + 1)),
            ):
                with patch("main.httpx.AsyncClient", return_value=mock_client):
                    response = self.client.post(
                        "/api/v1/tutor/chat",
                        headers={"Authorization": "Bearer test-engine-token", "X-StatIQ-User-Key": "a" * 64},
                        json={"messages": [{"role": "user", "content": "Explain sampling."}]},
                    )
                self.assertEqual(response.status_code, 503)

    def test_local_model_url_rejects_public_hosts_and_url_credentials(self):
        for url in (
            "http://qwen.private.instabox.sh",
            "https://example.com",
            "https://qwen.private.instabox.sh.evil.example",
            "https://user:secret@qwen.private.instabox.sh",
            "https://qwen.private.instabox.sh/path",
        ):
            with self.subTest(url=url), patch.dict(os.environ, {
                "LLM_SERVICE_TOKEN": "test-local-token",
                "LLM_SERVICE_URL": url,
                "QWEN_MODEL": "qwen3.5:0.8b-q8_0",
            }):
                with self.assertRaises(main.HTTPException):
                    main.configured_local_llm_endpoint()

    def test_ci_transport_is_only_accepted_inside_ci(self):
        config = {
            "LLM_TRANSPORT": "ci_local",
            "LLM_SERVICE_URL": "http://statiq-llm.railway.internal:8080",
            "LLM_SERVICE_TOKEN": "test-local-token",
            "INSTABOX_PORT_TOKEN": "test-port-token",
            "QWEN_MODEL": "qwen3.5:0.8b-q4_0",
        }
        with patch.dict(os.environ, {**config, "CI": "false"}):
            with self.assertRaises(main.HTTPException):
                main.configured_local_llm_endpoint()
        with patch.dict(os.environ, {**config, "CI": "true"}):
            self.assertEqual(
                main.configured_local_llm_endpoint()[0],
                "http://statiq-llm.railway.internal:8080/v1/chat/completions",
            )

    def test_model_status_is_authenticated_and_reports_missing_configuration(self):
        with patch.dict(os.environ, {"LLM_SERVICE_TOKEN": "", "LLM_SERVICE_URL": "",
            "LLM_TRANSPORT": "instabox_private",
            "INSTABOX_PORT_TOKEN": "test-port-token",
            "INSTABOX_ENDPOINT_HOSTNAME": "qwen.private.instabox.sh", "QWEN_MODEL": ""}):
            denied = self.client.get("/api/v1/model/status")
            allowed = self.client.get(
                "/api/v1/model/status",
                headers={"Authorization": "Bearer test-engine-token"},
            )

        self.assertEqual(denied.status_code, 401)
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.json(), {"status": "not_configured", "model": None})

    def test_model_status_rejects_public_endpoint_without_network_request(self):
        with (
            patch.dict(os.environ, {
                "LLM_SERVICE_TOKEN": "test-local-token",
                "LLM_SERVICE_URL": "https://example.com",
                "QWEN_MODEL": "qwen3.5:0.8b-q8_0",
            }),
            patch("main.httpx.AsyncClient") as async_client,
        ):
            response = self.client.get(
                "/api/v1/model/status",
                headers={"Authorization": "Bearer test-engine-token"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "unavailable", "model": None})
        async_client.assert_not_called()

    def test_model_status_does_not_probe_or_wake_private_inference_service(self):
        with (
            patch.dict(os.environ, {
                "LLM_SERVICE_TOKEN": "test-local-token",
                "LLM_SERVICE_URL": "https://qwen.private.instabox.sh",
                "QWEN_MODEL": "qwen3.5:0.8b-q8_0",
            }),
            patch("main.httpx.AsyncClient") as async_client,
        ):
            response = self.client.get("/api/v1/model/status", headers={"Authorization": "Bearer test-engine-token"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["availability"], "not_probed_to_preserve_serverless_idle")
        async_client.assert_not_called()

    def test_tutor_requires_authenticated_user_context_before_waking_gateway(self):
        with (
            patch.dict(os.environ, {
                "LLM_SERVICE_TOKEN": "test-local-token",
                "LLM_SERVICE_URL": "https://qwen.private.instabox.sh",
                "QWEN_MODEL": "qwen3.5:0.8b-q8_0",
            }),
            patch("main.httpx.AsyncClient") as async_client,
        ):
            response = self.client.post(
                "/api/v1/tutor/chat",
                headers={"Authorization": "Bearer test-engine-token"},
                json={"messages": [{"role": "user", "content": "Explain sampling."}]},
            )

        self.assertEqual(response.status_code, 401)
        async_client.assert_not_called()


if __name__ == "__main__":
    unittest.main()
