package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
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

func TestNewAppRequiresStrongTokenAndUsesConfiguredIdleGrace(t *testing.T) {
	setGatewayEnv(t, map[string]string{"LLM_SERVICE_TOKEN": "short", "OLLAMA_MODEL": "qwen3.5:0.8b-q8_0"})
	if _, err := newApp(); err == nil {
		t.Fatal("expected short service token to be rejected")
	}
	setGatewayEnv(t, map[string]string{"LLM_SERVICE_TOKEN": strings.Repeat("t", 48), "QWEN_IDLE_UNLOAD_SECONDS": "60"})
	if _, err := newApp(); err != nil {
		t.Fatalf("configured request-scoped unload should be accepted: %v", err)
	}
}

func TestCachedStatusDoesNotContactOllama(t *testing.T) {
	requests := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		requests++
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer server.Close()
	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0", ollamaURL: server.URL, client: server.Client()}
	request := httptest.NewRequest(http.MethodGet, "/v1/model/status", nil)
	request.Header.Set("Authorization", "Bearer "+a.token)
	recorder := httptest.NewRecorder()
	a.status(recorder, request)
	if recorder.Code != http.StatusOK || requests != 0 || !strings.Contains(recorder.Body.String(), `"status":"unloaded"`) {
		t.Fatalf("cached status must not contact the local model runtime: code=%d requests=%d body=%s", recorder.Code, requests, recorder.Body.String())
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

func TestGatewayRejectsMissingUserContextBeforeOllamaAccess(t *testing.T) {
	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0", maxOutput: 128, maxInputChars: 1024, admission: make(chan struct{}, 2), inference: make(chan struct{}, 1)}
	request := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(`{"model":"qwen3.5:0.8b-q8_0","messages":[{"role":"user","content":"Hello"}],"temperature":0.2,"max_tokens":10}`))
	request.Header.Set("Authorization", "Bearer "+a.token)
	recorder := httptest.NewRecorder()
	a.chat(recorder, request)
	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("missing authenticated user identity should fail before model access; got %d", recorder.Code)
	}
}

func TestGatewayMapsBoundedChatToOllamaAndBack(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/version":
			w.WriteHeader(http.StatusOK)
			return
		case "/api/tags":
			_ = json.NewEncoder(w).Encode(map[string]any{"models": []map[string]string{{"name": "qwen3.5:0.8b-q8_0"}}})
			return
		case "/api/chat":
		default:
			t.Fatalf("unexpected upstream path: %s", r.URL.Path)
		}
		var body ollamaRequest
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Fatal(err)
		}
		if body.Model != "qwen3.5:0.8b-q8_0" || body.KeepAlive != "60s" || body.Options.NumCtx != 4096 || body.Options.NumPredict != 120 {
			t.Fatalf("unexpected Ollama request: %+v", body)
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(ollamaResponse{Model: body.Model, Message: message{Role: "assistant", Content: "Sample answer."}, DoneReason: "stop", PromptEvalCount: 8, EvalCount: 3})
	}))
	defer server.Close()

	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0", keepAlive: "60s", ollamaURL: server.URL, client: server.Client(), admission: make(chan struct{}, 2), inference: make(chan struct{}, 1), contextLength: 4096, maxConcurrent: 1, maxOutput: 128, maxInputChars: 1024, maxDuration: 5 * time.Second, idleGrace: time.Minute, loaded: true, lastUse: time.Now(), ledgerPath: t.TempDir() + "/usage.json", maxPerMinute: 5, maxUserDaily: 20, maxGlobalDaily: 200, userMinute: make(map[string][]time.Time)}
	request := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(`{"model":"qwen3.5:0.8b-q8_0","messages":[{"role":"user","content":"Explain a sample."}],"temperature":0.2,"max_tokens":120}`))
	request.Header.Set("Authorization", "Bearer "+a.token)
	request.Header.Set("X-StatIQ-User-Key", strings.Repeat("a", 64))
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
	request.Header.Set("X-StatIQ-User-Key", strings.Repeat("a", 64))
	recorder := httptest.NewRecorder()
	a.chat(recorder, request)
	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d", recorder.Code)
	}
}

func TestConsumeQuotaDailyLimits(t *testing.T) {
	path := t.TempDir() + "/usage.json"
	a := &app{ledgerPath: path, maxPerMinute: 5, maxUserDaily: 2, maxGlobalDaily: 3, userMinute: make(map[string][]time.Time)}
	now := time.Date(2026, 12, 2, 10, 0, 0, 0, time.UTC)
	userA, userB := strings.Repeat("a", 64), strings.Repeat("b", 64)
	for i := 0; i < 2; i++ {
		allowed, err := a.consumeQuota(userA, now.Add(time.Duration(i)*time.Second))
		if err != nil || !allowed { t.Fatalf("expected per-user quota entry %d: allowed=%v err=%v", i, allowed, err) }
	}
	if allowed, err := a.consumeQuota(userA, now.Add(3*time.Second)); err != nil || allowed { t.Fatalf("daily user limit must reject: allowed=%v err=%v", allowed, err) }
	if allowed, err := a.consumeQuota(userB, now.Add(4*time.Second)); err != nil || !allowed { t.Fatalf("different user should have a separate daily limit: allowed=%v err=%v", allowed, err) }
	if allowed, err := a.consumeQuota(userB, now.Add(5*time.Second)); err != nil || !allowed { t.Fatalf("global limit should allow the last available request: allowed=%v err=%v", allowed, err) }
	if allowed, err := a.consumeQuota(userB, now.Add(6*time.Second)); err != nil || allowed { t.Fatalf("global daily limit must reject: allowed=%v err=%v", allowed, err) }
	b := &app{ledgerPath: path, maxPerMinute: 5, maxUserDaily: 2, maxGlobalDaily: 3, userMinute: make(map[string][]time.Time)}
	if allowed, err := b.consumeQuota(userA, now.Add(7*time.Second)); err != nil || allowed { t.Fatalf("daily quota must persist across gateway recreation: allowed=%v err=%v", allowed, err) }
}

func TestConsumeQuotaSerializesConcurrentDailySpending(t *testing.T) {
	path := t.TempDir() + "/usage.json"
	a := &app{ledgerPath: path, maxPerMinute: 100, maxUserDaily: 10, maxGlobalDaily: 1, userMinute: make(map[string][]time.Time)}
	now := time.Date(2026, 12, 2, 10, 0, 0, 0, time.UTC)
	var workers sync.WaitGroup
	var outcomes sync.Mutex
	allowedCount := 0
	var failures []error
	for i := 0; i < 24; i++ {
		workers.Add(1)
		go func(index int) {
			defer workers.Done()
			userKey := strings.Repeat(string(rune('a'+index%26)), 64)
			allowed, err := a.consumeQuota(userKey, now.Add(time.Duration(index)*time.Millisecond))
			outcomes.Lock()
			defer outcomes.Unlock()
			if err != nil {
				failures = append(failures, err)
			} else if allowed {
				allowedCount++
			}
		}(i)
	}
	workers.Wait()
	if len(failures) != 0 || allowedCount != 1 {
		t.Fatalf("concurrent global daily quota must spend exactly once: allowed=%d errors=%v", allowedCount, failures)
	}
}

func TestGatewayRejectsRequestsWhenActiveAndQueueSlotsAreFull(t *testing.T) {
	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0", maxInputChars: 1024, maxOutput: 128, admission: make(chan struct{}, 2), inference: make(chan struct{}, 1)}
	a.admission <- struct{}{}
	a.admission <- struct{}{}
	request := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(`{"model":"qwen3.5:0.8b-q8_0","messages":[{"role":"user","content":"Hello"}],"temperature":0.2,"max_tokens":10}`))
	request.Header.Set("Authorization", "Bearer "+a.token)
	request.Header.Set("X-StatIQ-User-Key", strings.Repeat("a", 64))
	recorder := httptest.NewRecorder()
	a.chat(recorder, request)
	if recorder.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d", recorder.Code)
	}
}

func TestChatUsesRequestScopedOllamaKeepAliveAndAcceptsOnlyAuthenticatedUserContext(t *testing.T) {
	a := &app{token: strings.Repeat("t", 48), model: "qwen3.5:0.8b-q8_0", maxOutput: 128, maxInputChars: 1024, admission: make(chan struct{}, 2), inference: make(chan struct{}, 1)}
	request := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(`{"model":"qwen3.5:0.8b-q8_0","messages":[{"role":"user","content":"Hello"}],"temperature":0.2,"max_tokens":10}`))
	request.Header.Set("Authorization", "Bearer "+a.token)
	recorder := httptest.NewRecorder()
	a.chat(recorder, request)
	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("missing authenticated user identity must be rejected before model access; got %d", recorder.Code)
	}
}

func TestConsumeQuotaPersistsPerUserAndGlobalLimits(t *testing.T) {
	path := t.TempDir() + "/usage.json"
	a := &app{ledgerPath: path, maxPerMinute: 2, maxUserDaily: 2, maxGlobalDaily: 3, userMinute: make(map[string][]time.Time)}
	now := time.Date(2026, 12, 2, 10, 0, 0, 0, time.UTC)
	userA, userB := strings.Repeat("a", 64), strings.Repeat("b", 64)
	for i := 0; i < 2; i++ {
		allowed, err := a.consumeQuota(userA, now.Add(time.Duration(i)*time.Second))
		if err != nil || !allowed { t.Fatalf("expected user quota entry %d: allowed=%v err=%v", i, allowed, err) }
	}
	if allowed, err := a.consumeQuota(userA, now.Add(3*time.Second)); err != nil || allowed { t.Fatalf("daily user quota must reject: allowed=%v err=%v", allowed, err) }
	if allowed, err := a.consumeQuota(userB, now.Add(4*time.Second)); err != nil || !allowed { t.Fatalf("different user should have a separate daily limit: allowed=%v err=%v", allowed, err) }
	if allowed, err := a.consumeQuota(userB, now.Add(5*time.Second)); err != nil || allowed { t.Fatalf("global daily quota must reject: allowed=%v err=%v", allowed, err) }
	b := &app{ledgerPath: path, maxPerMinute: 2, maxUserDaily: 2, maxGlobalDaily: 3, userMinute: make(map[string][]time.Time)}
	if allowed, err := b.consumeQuota(userA, now.Add(6*time.Second)); err != nil || allowed { t.Fatalf("daily quota must persist across gateway recreation: allowed=%v err=%v", allowed, err) }
}
