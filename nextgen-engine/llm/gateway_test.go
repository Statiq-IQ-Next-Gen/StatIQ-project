package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func setGatewayEnv(t *testing.T, values map[string]string) {
	t.Helper()
	for key, value := range values {
		previous, existed := os.LookupEnv(key)
		if err := os.Setenv(key, value); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() {
			if existed {
				_ = os.Setenv(key, previous)
			} else {
				_ = os.Unsetenv(key)
			}
		})
	}
}

func TestNewAppRequiresStrongTokenAndShortKeepAlive(t *testing.T) {
	setGatewayEnv(t, map[string]string{"LLM_SERVICE_TOKEN": "short", "OLLAMA_MODEL": "qwen3.5:0.8b-q8_0", "OLLAMA_KEEP_ALIVE": "5m"})
	if _, err := newApp(); err == nil {
		t.Fatal("expected short service token to be rejected")
	}
	setGatewayEnv(t, map[string]string{"LLM_SERVICE_TOKEN": strings.Repeat("t", 48), "OLLAMA_KEEP_ALIVE": "-1"})
	if _, err := newApp(); err == nil {
		t.Fatal("expected indefinite model residency to be rejected")
	}
}

func TestGatewayRequiresBearerToken(t *testing.T) {
	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0"}
	request := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(`{}`))
	recorder := httptest.NewRecorder()
	a.chat(recorder, request)
	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", recorder.Code)
	}
}

func TestGatewayMapsBoundedChatToOllamaAndBack(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/chat" {
			t.Fatalf("unexpected upstream path: %s", r.URL.Path)
		}
		var body ollamaRequest
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Fatal(err)
		}
		if body.Model != "qwen3.5:0.8b-q8_0" || body.KeepAlive != "5m" || body.Options.NumCtx != 4096 || body.Options.NumPredict != 120 {
			t.Fatalf("unexpected Ollama request: %+v", body)
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(ollamaResponse{Model: body.Model, Message: message{Role: "assistant", Content: "Sample answer."}, DoneReason: "stop", PromptEvalCount: 8, EvalCount: 3})
	}))
	defer server.Close()

	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0", keepAlive: "5m", ollamaURL: server.URL, client: server.Client(), admission: make(chan struct{}, 2), inference: make(chan struct{}, 1)}
	request := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(`{"model":"qwen3.5:0.8b-q8_0","messages":[{"role":"user","content":"Explain a sample."}],"temperature":0.2,"max_tokens":120}`))
	request.Header.Set("Authorization", "Bearer "+a.token)
	recorder := httptest.NewRecorder()
	a.chat(recorder, request)
	if recorder.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", recorder.Code, recorder.Body.String())
	}
	var response struct {
		Choices []struct {
			Message message `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	if len(response.Choices) != 1 || response.Choices[0].Message.Content != "Sample answer." {
		t.Fatalf("unexpected response: %+v", response)
	}
}

func TestGatewayRejectsUnexpectedInputFields(t *testing.T) {
	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0", admission: make(chan struct{}, 2), inference: make(chan struct{}, 1)}
	request := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(`{"model":"qwen3.5:0.8b-q8_0","messages":[{"role":"user","content":"Hello"}],"temperature":0.2,"max_tokens":10,"tools":[{}]}`))
	request.Header.Set("Authorization", "Bearer "+a.token)
	recorder := httptest.NewRecorder()
	a.chat(recorder, request)
	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d", recorder.Code)
	}
}

func TestGatewayRejectsRequestsWhenActiveAndQueueSlotsAreFull(t *testing.T) {
	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0", admission: make(chan struct{}, 2), inference: make(chan struct{}, 1)}
	a.admission <- struct{}{}
	a.admission <- struct{}{}
	request := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(`{"model":"qwen3.5:0.8b-q8_0","messages":[{"role":"user","content":"Hello"}],"temperature":0.2,"max_tokens":10}`))
	request.Header.Set("Authorization", "Bearer "+a.token)
	recorder := httptest.NewRecorder()
	a.chat(recorder, request)
	if recorder.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 503, got %d", recorder.Code)
	}
}
