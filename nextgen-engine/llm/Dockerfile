FROM golang:1.25.4-bookworm@sha256:e17419604b6d1f9bc245694425f0ec9b1b53685c80850900a376fb10cb0f70cb AS build
WORKDIR /src
COPY nextgen-engine/llm/go.mod ./go.mod
COPY nextgen-engine/llm/gateway.go ./gateway.go
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o /statiq-llm .

FROM ollama/ollama:0.40.18@sha256:1cabd20e1762a7a8444bf4a7110b346d923cd77ab6c97c984434140638c913ec
LABEL org.opencontainers.image.title="StatIQ private Qwen inference gateway" \
      org.opencontainers.image.source="https://github.com/Statiq-IQ-Next-Gen/StatIQ-project"
USER root
RUN apt-get update \
    && apt-get install --no-install-recommends -y curl util-linux \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 statiq \
    && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin statiq \
    && install -d -o 10001 -g 10001 -m 0750 /models /app
COPY --from=build --chown=10001:10001 /statiq-llm /app/statiq-llm
COPY --chmod=0755 nextgen-engine/llm/entrypoint.sh /usr/local/bin/statiq-llm-entrypoint

ENV OLLAMA_MODELS=/models \
    OLLAMA_HOST=127.0.0.1:11434 \
    OLLAMA_KEEP_ALIVE=60s \
    OLLAMA_NO_CLOUD=1 \
    QWEN_IDLE_UNLOAD_SECONDS=60 \
    HOME=/models/home \
    OLLAMA_NUM_PARALLEL=1 \
    OLLAMA_MAX_LOADED_MODELS=1
VOLUME ["/models"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD curl --fail --silent http://127.0.0.1:8080/healthz >/dev/null || exit 1
ENTRYPOINT ["/usr/local/bin/statiq-llm-entrypoint"]
