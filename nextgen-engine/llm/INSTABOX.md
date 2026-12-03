# InstaBox local Qwen runtime

This machine uses the existing `statiq-ai` Free sandbox. Ollama stores the imported model under `/data/statiq-models/ollama`, listens only on `127.0.0.1:11434`, and unloads the model 60 seconds after generation. The authenticated Go gateway listens on port 8080; publish only that port as private.

## Persistent environment

Create `/data/statiq-models/gateway.env` as root with mode `0600`:

```ini
LLM_SERVICE_TOKEN=<independent random gateway token, at least 32 characters>
OLLAMA_MODEL=qwen3.5:0.8b-q4_0
QWEN_IDLE_UNLOAD_SECONDS=60
OLLAMA_CONTEXT_LENGTH=4096
QWEN_MAX_CONCURRENT_REQUESTS=1
QWEN_MAX_PENDING_REQUESTS=1
QWEN_MAX_INPUT_CHARS=32768
QWEN_MAX_OUTPUT_TOKENS=1024
QWEN_MAX_INFERENCE_SECONDS=100
QWEN_USER_REQUESTS_PER_MINUTE=5
QWEN_USER_DAILY_LIMIT=10
QWEN_GLOBAL_DAILY_LIMIT=40
QWEN_USAGE_LEDGER_PATH=/data/statiq-models/state/.statiq-usage.json
```

Keep this file and the private-port token out of Git. The user-level service cannot write anywhere except `/data/statiq-models`; systemd reads this root-owned environment file before starting the gateway.

## Service management

Create the service account, install the built gateway at `/usr/local/bin/statiq-llm`, and install this unit at `/etc/systemd/system/statiq-qwen-gateway.service`, then run:

```sh
sudo groupadd --system statiq-llm
sudo useradd --system --gid statiq-llm --home-dir /nonexistent --no-create-home --shell /usr/sbin/nologin statiq-llm
sudo install -d -o statiq-llm -g statiq-llm -m 0750 /data/statiq-models/state
sudo chown root:root /data/statiq-models/gateway.env
sudo chmod 0600 /data/statiq-models/gateway.env
sudo systemctl daemon-reload
sudo systemctl enable --now ollama.service statiq-qwen-gateway.service
sudo systemctl status ollama.service statiq-qwen-gateway.service --no-pager
sudo journalctl -u ollama.service -u statiq-qwen-gateway.service -n 100 --no-pager
```

Check the unloaded state without contacting Ollama:

```sh
curl -fsS http://127.0.0.1:8080/healthz
curl -fsS http://127.0.0.1:11434/api/ps
```

After an authenticated generation, verify unload and model persistence:

```sh
sleep 65
curl -fsS http://127.0.0.1:11434/api/ps
ollama ls
sha256sum /data/statiq-models/ollama/blobs/sha256-57d1997790d1744fba5b40a7317df71ea5e2acee28c47e78f0cce39c0703f8cf
```

Restart both services after a machine restart; model files and the quota ledger remain on `/data`:

```sh
sudo systemctl restart ollama.service statiq-qwen-gateway.service
```

The Free machine keeps its fixed automatic idle pause. An authorized request to the private port wakes it; unauthenticated requests receive 401 without waking it. Do not add periodic health traffic or activity leases.
