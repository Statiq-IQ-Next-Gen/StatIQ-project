package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"time"
)

const maxRequestBytes = 64 << 10
const maxResponseBytes = 1 << 20

type message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type chatRequest struct {
	Model       string    `json:"model"`
	Messages    []message `json:"messages"`
	Temperature float64   `json:"temperature"`
	MaxTokens   int       `json:"max_tokens"`
}

type ollamaRequest struct {
	Model     string    `json:"model"`
	Messages  []message `json:"messages"`
	Stream    bool      `json:"stream"`
	KeepAlive string    `json:"keep_alive"`
	Options   struct {
		Temperature float64 `json:"temperature"`
		NumPredict  int     `json:"num_predict"`
		NumCtx      int     `json:"num_ctx"`
	} `json:"options"`
}

type ollamaResponse struct {
	Model           string  `json:"model"`
	Message         message `json:"message"`
	DoneReason      string  `json:"done_reason"`
	PromptEvalCount int     `json:"prompt_eval_count"`
	EvalCount       int     `json:"eval_count"`
}

type app struct {
	token     string
	model     string
	keepAlive string
	ollamaURL string
	client    *http.Client
	admission chan struct{} // One active request plus one bounded waiter.
	inference chan struct{}
}

func main() {
	a, err := newApp()
	if err != nil {
		log.Fatal(err)
	}
	if err := startOllama(); err != nil {
		log.Fatal(err)
	}
	go a.pullModel()

	server := &http.Server{Addr: ":8080", Handler: a.routes(), ReadHeaderTimeout: 5 * time.Second}
	log.Printf("private Qwen gateway listening on :8080; model=%s", a.model)
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal("gateway server stopped")
	}
}

func newApp() (*app, error) {
	token := os.Getenv("LLM_SERVICE_TOKEN")
	model := os.Getenv("OLLAMA_MODEL")
	keepAlive := os.Getenv("OLLAMA_KEEP_ALIVE")
	if len(token) < 32 {
		return nil, errors.New("LLM_SERVICE_TOKEN must contain at least 32 characters")
	}
	if !validModelName(model) {
		return nil, errors.New("OLLAMA_MODEL must be a configured local model name")
	}
	if keepAlive == "" {
		keepAlive = "5m"
	}
	duration, err := time.ParseDuration(keepAlive)
	if err != nil || duration < time.Minute || duration > 30*time.Minute {
		return nil, errors.New("OLLAMA_KEEP_ALIVE must be between 1m and 30m")
	}
	return &app{
		token: token, model: model, keepAlive: duration.String(), ollamaURL: "http://127.0.0.1:11434",
		client:    &http.Client{Timeout: 125 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }},
		admission: make(chan struct{}, 2), inference: make(chan struct{}, 1),
	}, nil
}

func validModelName(value string) bool {
	if len(value) < 3 || len(value) > 120 || strings.ContainsAny(value, " \t\r\n/\\") {
		return false
	}
	return true
}

func (a *app) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "healthy"})
	})
	mux.HandleFunc("GET /readyz", a.ready)
	mux.HandleFunc("POST /v1/chat/completions", a.chat)
	return mux
}

func (a *app) authorized(r *http.Request) bool {
	header := r.Header.Get("Authorization")
	const prefix = "Bearer "
	if !strings.HasPrefix(header, prefix) {
		return false
	}
	provided := []byte(strings.TrimPrefix(header, prefix))
	return len(provided) == len(a.token) && subtle.ConstantTimeCompare(provided, []byte(a.token)) == 1
}

func (a *app) ready(w http.ResponseWriter, r *http.Request) {
	if !a.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"detail": "Unauthorized"})
		return
	}
	req, _ := http.NewRequestWithContext(r.Context(), http.MethodGet, a.ollamaURL+"/api/tags", nil)
	response, err := a.client.Do(req)
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "initializing"})
		return
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "initializing"})
		return
	}
	var result struct {
		Models []struct {
			Name string `json:"name"`
		} `json:"models"`
	}
	if json.NewDecoder(io.LimitReader(response.Body, 64<<10)).Decode(&result) != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "initializing"})
		return
	}
	for _, item := range result.Models {
		if item.Name == a.model {
			writeJSON(w, http.StatusOK, map[string]any{"status": "ready", "model": a.model, "loaded": a.modelLoaded(r.Context())})
			return
		}
	}
	writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "downloading_model"})
}

func (a *app) modelLoaded(ctx context.Context) bool {
	req, _ := http.NewRequestWithContext(ctx, http.MethodGet, a.ollamaURL+"/api/ps", nil)
	response, err := a.client.Do(req)
	if err != nil {
		return false
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return false
	}
	var result struct {
		Models []struct {
			Name string `json:"name"`
		} `json:"models"`
	}
	if json.NewDecoder(io.LimitReader(response.Body, 64<<10)).Decode(&result) != nil {
		return false
	}
	for _, model := range result.Models {
		if model.Name == a.model {
			return true
		}
	}
	return false
}

func (a *app) chat(w http.ResponseWriter, r *http.Request) {
	if !a.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"detail": "Unauthorized"})
		return
	}
	if r.ContentLength > maxRequestBytes {
		writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"detail": "Request body is too large"})
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxRequestBytes)
	var input chatRequest
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"detail": "Invalid chat request"})
		return
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		writeJSON(w, http.StatusBadRequest, map[string]string{"detail": "Invalid chat request"})
		return
	}
	if input.Model != a.model || len(input.Messages) == 0 || len(input.Messages) > 20 || input.MaxTokens < 1 || input.MaxTokens > 2048 || input.Temperature < 0 || input.Temperature > 2 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"detail": "Chat request is outside the supported bounds"})
		return
	}
	chars := 0
	for _, item := range input.Messages {
		chars += len(item.Content)
		if item.Role != "system" && item.Role != "user" && item.Role != "assistant" || len(item.Content) == 0 || len(item.Content) > 8192 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"detail": "Chat message is invalid"})
			return
		}
	}
	if chars > 32768 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"detail": "Chat request exceeds the content limit"})
		return
	}
	select {
	case a.admission <- struct{}{}:
		defer func() { <-a.admission }()
	default:
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "The local model is busy; retry shortly"})
		return
	}
	select {
	case a.inference <- struct{}{}:
		defer func() { <-a.inference }()
	case <-r.Context().Done():
		writeJSON(w, http.StatusRequestTimeout, map[string]string{"detail": "Request was canceled"})
		return
	}

	ollamaBody := ollamaRequest{Model: a.model, Messages: input.Messages, Stream: false, KeepAlive: a.keepAlive}
	ollamaBody.Options.Temperature = input.Temperature
	ollamaBody.Options.NumPredict = input.MaxTokens
	ollamaBody.Options.NumCtx = 4096
	encoded, _ := json.Marshal(ollamaBody)
	ollamaReq, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, a.ollamaURL+"/api/chat", bytes.NewReader(encoded))
	ollamaReq.Header.Set("Content-Type", "application/json")
	response, err := a.client.Do(ollamaReq)
	if err != nil || response.StatusCode != http.StatusOK {
		if response != nil {
			response.Body.Close()
		}
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "The local model is initializing or unavailable"})
		return
	}
	defer response.Body.Close()
	generatedBytes, err := io.ReadAll(io.LimitReader(response.Body, maxResponseBytes+1))
	if err != nil || len(generatedBytes) > maxResponseBytes {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "The local model returned an invalid response"})
		return
	}
	var generated ollamaResponse
	if err := json.Unmarshal(generatedBytes, &generated); err != nil || len(generated.Message.Content) == 0 {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "The local model returned an invalid response"})
		return
	}
	finishReason := generated.DoneReason
	if finishReason == "" {
		finishReason = "stop"
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"id": fmt.Sprintf("chatcmpl-%d", time.Now().UnixNano()), "object": "chat.completion", "created": time.Now().Unix(), "model": a.model,
		"choices": []any{map[string]any{"index": 0, "message": generated.Message, "finish_reason": finishReason}},
		"usage":   map[string]int{"prompt_tokens": generated.PromptEvalCount, "completion_tokens": generated.EvalCount, "total_tokens": generated.PromptEvalCount + generated.EvalCount},
	})
}

func (a *app) pullModel() {
	deadline := time.Now().Add(5 * time.Minute)
	for time.Now().Before(deadline) {
		response, err := a.client.Get(a.ollamaURL + "/api/version")
		if err == nil {
			response.Body.Close()
			if response.StatusCode == http.StatusOK {
				break
			}
		}
		time.Sleep(time.Second)
	}
	if a.modelPresent() {
		log.Printf("configured local model is already present on persistent storage: %s", a.model)
		return
	}
	cmd := exec.Command("ollama", "pull", a.model)
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		log.Printf("model download failed; readiness remains unavailable (%T)", err)
		return
	}
	log.Printf("configured local model is present on persistent storage: %s", a.model)
}

func (a *app) modelPresent() bool {
	response, err := a.client.Get(a.ollamaURL + "/api/tags")
	if err != nil {
		return false
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return false
	}
	var result struct {
		Models []struct {
			Name string `json:"name"`
		} `json:"models"`
	}
	if json.NewDecoder(io.LimitReader(response.Body, 64<<10)).Decode(&result) != nil {
		return false
	}
	for _, model := range result.Models {
		if model.Name == a.model {
			return true
		}
	}
	return false
}

func startOllama() error {
	cmd := exec.Command("ollama", "serve")
	cmd.Env = append(os.Environ(), "OLLAMA_HOST=127.0.0.1:11434", "OLLAMA_MODELS=/models", "OLLAMA_NUM_PARALLEL=1", "OLLAMA_MAX_LOADED_MODELS=1")
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	if err := cmd.Start(); err != nil {
		return errors.New("could not start the local Ollama runtime")
	}
	go func() {
		if err := cmd.Wait(); err != nil {
			log.Printf("local Ollama runtime exited (%T)", err)
		}
	}()
	return nil
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
