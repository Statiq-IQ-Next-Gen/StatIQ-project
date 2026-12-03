package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const maxRequestBytes = 64 << 10
const maxResponseBytes = 1 << 20

type message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type chatRequest struct {
	Model          string    `json:"model"`
	Messages       []message `json:"messages"`
	Temperature    float64   `json:"temperature"`
	MaxTokens      int       `json:"max_tokens"`
	ResponseFormat struct {
		Type string `json:"type"`
	} `json:"response_format"`
}

type ollamaRequest struct {
	Model     string    `json:"model"`
	Messages  []message `json:"messages"`
	Stream    bool      `json:"stream"`
	Think     bool      `json:"think"`
	KeepAlive string    `json:"keep_alive"`
	Format    string    `json:"format,omitempty"`
	Options   struct {
		Temperature float64 `json:"temperature"`
		TopP        float64 `json:"top_p"`
		RepeatPenalty float64 `json:"repeat_penalty"`
		RepeatLastN   int     `json:"repeat_last_n"`
		NumPredict  int     `json:"num_predict"`
		NumCtx      int     `json:"num_ctx"`
	} `json:"options"`
}

type ollamaResponse struct {
	Model           string  `json:"model"`
	Message         message `json:"message"`
	Thinking        string  `json:"thinking"`
	Done            bool    `json:"done"`
	DoneReason      string  `json:"done_reason"`
	PromptEvalCount int     `json:"prompt_eval_count"`
	EvalCount       int     `json:"eval_count"`
	TotalDuration   int64   `json:"total_duration"`
	LoadDuration    int64   `json:"load_duration"`
	EvalDuration    int64   `json:"eval_duration"`
}

type app struct {
	token         string
	model         string
	keepAlive     string
	ollamaURL     string
	client        *http.Client
	admission     chan struct{}
	inference     chan struct{}
	idleGrace     time.Duration
	contextLength int
	maxConcurrent int
	maxInputChars int
	maxOutput     int
	maxDuration   time.Duration
	maxPerMinute  int
	maxUserDaily  int
	maxGlobalDaily int
	ledgerPath    string
	maxPending    int
	stateMu       sync.Mutex
	quotaMu       sync.Mutex
	lastUse       time.Time
	loading       bool
	loaded        bool
	generating    bool
	userMinute    map[string][]time.Time
}

type usageLedger struct {
	Day   string         `json:"day"`
	Total int            `json:"total"`
	Users map[string]int `json:"users"`
}

func main() {
	a, err := newApp()
	if err != nil {
		log.Fatal(err)
	}
	if err := startOllama(a); err != nil {
		log.Fatal(err)
	}
	server := &http.Server{Addr: ":8080", Handler: a.routes(), ReadHeaderTimeout: 5 * time.Second}
	log.Printf("private Qwen gateway listening on :8080; model=%s", a.model)
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal("gateway server stopped")
	}
}

func newApp() (*app, error) {
	token := os.Getenv("LLM_SERVICE_TOKEN")
	model := os.Getenv("OLLAMA_MODEL")
	if len(token) < 32 {
		return nil, errors.New("LLM_SERVICE_TOKEN must contain at least 32 characters")
	}
	if !validModelName(model) {
		return nil, errors.New("OLLAMA_MODEL must be a configured local model name")
	}
	idleSeconds := envInt("QWEN_IDLE_UNLOAD_SECONDS", 60, 10, 3600)
	keepAlive := fmt.Sprintf("%ds", idleSeconds)
	contextLength := envInt("OLLAMA_CONTEXT_LENGTH", 4096, 1024, 32768)
	maxConcurrent := envInt("QWEN_MAX_CONCURRENT_REQUESTS", 1, 1, 4)
	maxPending := envInt("QWEN_MAX_PENDING_REQUESTS", 1, 0, 8)
	maxInputChars := envInt("QWEN_MAX_INPUT_CHARS", 32768, 256, 131072)
	maxOutputTokens := envInt("QWEN_MAX_OUTPUT_TOKENS", 1024, 16, 1024)
	maxDurationSeconds := envInt("QWEN_MAX_INFERENCE_SECONDS", 120, 10, 120)
	maxPerMinute := envInt("QWEN_USER_REQUESTS_PER_MINUTE", 5, 1, 60)
	maxUserDaily := envInt("QWEN_USER_DAILY_LIMIT", 10, 1, 1000)
	maxGlobalDaily := envInt("QWEN_GLOBAL_DAILY_LIMIT", 40, 1, 100000)
	ledgerPath := os.Getenv("QWEN_USAGE_LEDGER_PATH")
	if ledgerPath == "" {
		ledgerPath = "/models/.statiq-usage.json"
	}
	return &app{
		token: token, model: model, keepAlive: keepAlive, idleGrace: time.Duration(idleSeconds) * time.Second, contextLength: contextLength, maxConcurrent: maxConcurrent, maxPending: maxPending, maxInputChars: maxInputChars, maxOutput: maxOutputTokens, maxDuration: time.Duration(maxDurationSeconds) * time.Second, maxPerMinute: maxPerMinute, maxUserDaily: maxUserDaily, maxGlobalDaily: maxGlobalDaily, ledgerPath: ledgerPath, userMinute: make(map[string][]time.Time), ollamaURL: "http://127.0.0.1:11434",
		client:    &http.Client{Timeout: 125 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }},
		admission: make(chan struct{}, maxConcurrent+maxPending), inference: make(chan struct{}, maxConcurrent),
	}, nil
}

func envInt(name string, fallback, min, max int) int {
	value := os.Getenv(name)
	if value == "" {
		return fallback
	}
	parsed, err := strconv.Atoi(value)
	if err != nil || parsed < min || parsed > max {
		log.Fatalf("%s must be between %d and %d", name, min, max)
	}
	return parsed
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
	mux.HandleFunc("GET /v1/model/status", a.status)
	mux.HandleFunc("POST /v1/chat/completions", a.chat)
	return mux
}

func (a *app) authorized(r *http.Request) bool {
	provided := []byte(r.Header.Get("X-StatIQ-LLM-Token"))
	return len(provided) == len(a.token) && subtle.ConstantTimeCompare(provided, []byte(a.token)) == 1
}

func (a *app) ready(w http.ResponseWriter, r *http.Request) {
	if !a.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"detail": "Unauthorized"})
		return
	}
	writeJSON(w, http.StatusOK, a.lifecycleStatus())
}

func (a *app) lifecycleStatus() map[string]any {
	a.stateMu.Lock()
	defer a.stateMu.Unlock()
	status := "unloaded"
	loaded := (a.loaded && time.Since(a.lastUse) < a.idleGrace) || a.generating
	if a.loading {
		status = "initializing"
	} else if a.generating {
		status = "generating"
	} else if loaded {
		status = "ready"
	}
	return map[string]any{"status": status, "model": a.model, "loaded": loaded}
}

func (a *app) status(w http.ResponseWriter, r *http.Request) {
	if !a.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"detail": "Unauthorized"})
		return
	}
	writeJSON(w, http.StatusOK, a.lifecycleStatus())
}

func (a *app) touch() { a.stateMu.Lock(); a.lastUse = time.Now(); a.stateMu.Unlock() }

func (a *app) ensureModel(ctx context.Context) error {
	select {
	case a.inference <- struct{}{}:
		defer func() { <-a.inference }()
	case <-ctx.Done():
		return ctx.Err()
	}
	a.stateMu.Lock()
	if a.loaded {
		a.lastUse = time.Now()
		a.stateMu.Unlock()
		return nil
	}
	a.loading = true
	a.stateMu.Unlock()
	defer func() { a.stateMu.Lock(); a.loading = false; a.stateMu.Unlock() }()
	if err := a.waitForOllama(ctx); err != nil {
		return err
	}
	if !a.modelPresent(ctx) {
		return errors.New("configured local model is not installed")
	}
	return nil
}

func (a *app) waitForOllama(ctx context.Context) error {
	deadline := time.NewTimer(90 * time.Second)
	defer deadline.Stop()
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		req, _ := http.NewRequestWithContext(ctx, http.MethodGet, a.ollamaURL+"/api/version", nil)
		response, err := a.client.Do(req)
		if err == nil {
			response.Body.Close()
			if response.StatusCode == http.StatusOK {
				return nil
			}
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-deadline.C:
			return errors.New("local Ollama runtime did not become ready")
		case <-ticker.C:
		}
	}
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
	if input.Model != a.model || len(input.Messages) == 0 || len(input.Messages) > 20 || input.MaxTokens < 1 || input.MaxTokens > a.maxOutput || input.Temperature < 0 || input.Temperature > 2 || (input.ResponseFormat.Type != "" && input.ResponseFormat.Type != "json_object") {
		writeJSON(w, http.StatusBadRequest, map[string]string{"detail": "Chat request is outside the supported bounds"})
		return
	}
	chars := 0
	for _, item := range input.Messages {
		chars += len(item.Content)
		if item.Role != "system" && item.Role != "user" && item.Role != "assistant" || len(item.Content) == 0 || len(item.Content) > a.maxInputChars {
			writeJSON(w, http.StatusBadRequest, map[string]string{"detail": "Chat message is invalid"})
			return
		}
	}
	if chars > a.maxInputChars {
		writeJSON(w, http.StatusBadRequest, map[string]string{"detail": "Chat request exceeds the content limit"})
		return
	}
	userKey := r.Header.Get("X-StatIQ-User-Key")
	if !validUserKey(userKey) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"detail": "An authenticated user context is required"})
		return
	}
	select {
	case a.admission <- struct{}{}:
		defer func() { <-a.admission }()
	default:
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"detail": "The local model is busy; retry shortly"})
		return
	}
	if allowed, err := a.consumeQuota(userKey, time.Now()); err != nil {
		log.Printf("Qwen usage ledger unavailable (%T)", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "AI usage controls are unavailable; retry later"})
		return
	} else if !allowed {
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"detail": "AI usage limit reached; retry later"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), a.maxDuration)
	defer cancel()
	if err := a.ensureModel(ctx); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "The local model is initializing or unavailable"})
		return
	}
	select {
	case a.inference <- struct{}{}:
		defer func() { <-a.inference }()
	case <-ctx.Done():
		writeJSON(w, http.StatusRequestTimeout, map[string]string{"detail": "Request was canceled"})
		return
	}
	a.stateMu.Lock()
	a.generating = true
	a.loaded = true
	a.lastUse = time.Now()
	a.stateMu.Unlock()
	defer func() { a.stateMu.Lock(); a.generating = false; a.lastUse = time.Now(); a.stateMu.Unlock() }()

	ollamaBody := ollamaRequest{Model: a.model, Messages: input.Messages, Stream: false, Think: false, KeepAlive: a.keepAlive}
	if input.ResponseFormat.Type == "json_object" {
		ollamaBody.Format = "json"
	}
	ollamaBody.Options.Temperature = input.Temperature
	ollamaBody.Options.TopP = 0.9
	ollamaBody.Options.RepeatPenalty = 1.1
	ollamaBody.Options.RepeatLastN = 128
	ollamaBody.Options.NumPredict = input.MaxTokens
	ollamaBody.Options.NumCtx = a.contextLength
	encoded, _ := json.Marshal(ollamaBody)
	ollamaReq, _ := http.NewRequestWithContext(ctx, http.MethodPost, a.ollamaURL+"/api/chat", bytes.NewReader(encoded))
	ollamaReq.Header.Set("Content-Type", "application/json")
	response, err := a.client.Do(ollamaReq)
	if err != nil || response.StatusCode != http.StatusOK {
		if response != nil {
			payload, _ := io.ReadAll(io.LimitReader(response.Body, 2048))
			log.Printf("Ollama chat failed: status=%d body_bytes=%d", response.StatusCode, len(payload))
			response.Body.Close()
		}
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "The local model is initializing or unavailable"})
		a.finishGeneration(false)
		return
	}
	defer response.Body.Close()
	generatedBytes, err := io.ReadAll(io.LimitReader(response.Body, maxResponseBytes+1))
	if err != nil || len(generatedBytes) > maxResponseBytes {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "The local model returned an invalid response"})
		a.finishGeneration(true)
		return
	}
	var generated ollamaResponse
	if err := json.Unmarshal(generatedBytes, &generated); err != nil || len(generated.Message.Content) == 0 || !generated.Done {
		log.Printf("Ollama returned no complete response: decode_failed=%t done=%t content_bytes=%d thinking_bytes=%d done_reason=%q eval_count=%d", err != nil, generated.Done, len(generated.Message.Content), len(generated.Thinking), generated.DoneReason, generated.EvalCount)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"detail": "The local model returned an invalid response"})
		a.finishGeneration(true)
		return
	}
	log.Printf("Qwen generation complete: done_reason=%q prompt_tokens=%d output_tokens=%d total_ms=%d load_ms=%d generation_ms=%d", generated.DoneReason, generated.PromptEvalCount, generated.EvalCount, generated.TotalDuration/1e6, generated.LoadDuration/1e6, generated.EvalDuration/1e6)
	finishReason := generated.DoneReason
	if finishReason == "" {
		finishReason = "stop"
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"id": fmt.Sprintf("chatcmpl-%d", time.Now().UnixNano()), "object": "chat.completion", "created": time.Now().Unix(), "model": a.model,
		"choices": []any{map[string]any{"index": 0, "message": generated.Message, "finish_reason": finishReason}},
		"usage":   map[string]int{"prompt_tokens": generated.PromptEvalCount, "completion_tokens": generated.EvalCount, "total_tokens": generated.PromptEvalCount + generated.EvalCount},
	})
	a.finishGeneration(true)
}

func (a *app) finishGeneration(loaded bool) {
	a.stateMu.Lock()
	a.generating = false
	a.loaded = loaded
	a.lastUse = time.Now()
	a.stateMu.Unlock()
}

func validUserKey(key string) bool {
	if len(key) != 64 {
		return false
	}
	_, err := hex.DecodeString(key)
	return err == nil
}

func (a *app) consumeQuota(userKey string, now time.Time) (bool, error) {
	a.quotaMu.Lock()
	defer a.quotaMu.Unlock()

	minuteStart := now.Add(-time.Minute)
	recent := a.userMinute[userKey][:0]
	for _, requestAt := range a.userMinute[userKey] {
		if requestAt.After(minuteStart) {
			recent = append(recent, requestAt)
		}
	}
	if len(recent) >= a.maxPerMinute {
		a.userMinute[userKey] = recent
		return false, nil
	}

	data, err := os.ReadFile(a.ledgerPath)
	ledger := usageLedger{Day: now.UTC().Format("2006-01-02"), Users: map[string]int{}}
	if err == nil {
		if json.Unmarshal(data, &ledger) != nil || ledger.Users == nil {
			return false, errors.New("usage ledger is invalid")
		}
		if ledger.Day != now.UTC().Format("2006-01-02") {
			ledger = usageLedger{Day: now.UTC().Format("2006-01-02"), Users: map[string]int{}}
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return false, err
	}
	if ledger.Users[userKey] >= a.maxUserDaily || ledger.Total >= a.maxGlobalDaily {
		return false, nil
	}
	ledger.Total++
	ledger.Users[userKey]++
	if err := os.MkdirAll(filepath.Dir(a.ledgerPath), 0750); err != nil {
		return false, err
	}
	encoded, err := json.Marshal(ledger)
	if err != nil {
		return false, err
	}
	temporary := a.ledgerPath + ".tmp"
	if err := os.WriteFile(temporary, encoded, 0600); err != nil {
		return false, err
	}
	if err := os.Rename(temporary, a.ledgerPath); err != nil {
		_ = os.Remove(temporary)
		return false, err
	}
	recent = append(recent, now)
	a.userMinute[userKey] = recent
	return true, nil
}

func (a *app) modelPresent(ctx context.Context) bool {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, a.ollamaURL+"/api/tags", nil)
	if err != nil {
		return false
	}
	response, err := a.client.Do(request)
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

func startOllama(a *app) error {
	if os.Getenv("OLLAMA_EXTERNAL") == "true" {
		return nil
	}
	cmd := exec.Command("ollama", "serve")
	modelsDir := os.Getenv("OLLAMA_MODELS")
	if modelsDir == "" {
		modelsDir = "/models"
	}
	cmd.Env = mergedEnvironment(map[string]string{
		"OLLAMA_HOST": "127.0.0.1:11434", "OLLAMA_MODELS": modelsDir, "OLLAMA_KEEP_ALIVE": a.keepAlive,
		"OLLAMA_NO_CLOUD": "1", "OLLAMA_NUM_PARALLEL": strconv.Itoa(a.maxConcurrent), "OLLAMA_MAX_LOADED_MODELS": "1",
	})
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

func mergedEnvironment(overrides map[string]string) []string {
	values := make(map[string]string)
	for _, entry := range os.Environ() {
		key, value, ok := strings.Cut(entry, "=")
		if ok {
			values[key] = value
		}
	}
	for key, value := range overrides {
		values[key] = value
	}
	keys := make([]string, 0, len(values))
	for key := range values {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	environment := make([]string, 0, len(values))
	for _, key := range keys {
		environment = append(environment, key+"="+values[key])
	}
	return environment
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
