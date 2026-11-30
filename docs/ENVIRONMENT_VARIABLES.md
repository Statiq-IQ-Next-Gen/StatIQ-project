# Environment variables

Set secrets in Railway service variables or a local untracked `.env`. Never commit credentials. The checked-in `.env.example` files contain placeholders and local defaults only.

| Variable | Service | Required | Purpose / production value |
|---|---|---:|---|
| `PORT` | Web, API, engine, MCP | Railway-provided | Listener port. Each container binds `0.0.0.0`. |
| Node/npm runtime | Root web | Node 24+, npm 12.0.2 | Root `package.json` pins this toolchain for lockfile reproducibility; backend remains a separate Node 22 package. |
| `DATABASE_URL` | Web and API | Yes for DB routes | MySQL URL. Railway may expose `MYSQL_URL`; map the managed MySQL service's private URL into `DATABASE_URL`. |
| `MYSQL_SSL_CA` | Web and API | Required in production | Trusted PEM CA/chain for strict MySQL TLS; use only one of the three `MYSQL_SSL_CA*` settings. |
| `MYSQL_SSL_CA_BASE64` | Web and API | Alternative | Base64-encoded trusted PEM bundle when multiline service variables are unsuitable. |
| `MYSQL_SSL_CA_FILE` | Web and API | Alternative | Protected path to a trusted PEM CA/chain mounted or provisioned at runtime. |
| `AUTH_SECRET` | Web/API as used | Yes | Long random secret; share only if both apps intentionally validate the same session format. |
| `BACKEND_URL` | Web | If backend proxies/rewrites are used | `http://statiq-api.railway.internal:4000` after API service exists. |
| `FRONTEND_ORIGIN` / `FRONTEND_URL` | API | If browser CORS is used | Web's public HTTPS origin. Avoid wildcard with credentials. |
| `NEXTGEN_ENGINE_URL` | Web | Optional feature | `http://nextgen-engine.railway.internal:<PORT>`; set its actual service port. |
| `CHROMA_HOST` | Web and ingestion operator | Optional RAG | `chroma.railway.internal` (service name) at runtime. |
| `CHROMA_PORT` | Web and ingestion operator | Optional RAG | Chroma internal port, normally `8000`. |
| `CHROMA_COLLECTION` | Web and ingestion operator | Optional RAG | Must name the same pre-ingested collection in both clients. Current default: `StatlQAi123` (legacy collection name). |
| `LLM_BASE_URL` | Engine | Optional local/self-hosted provider | OpenAI-compatible provider URL; do not point to a laptop from Railway. |
| `LLM_TIMEOUT_SECONDS` | Engine | Optional | Upstream request timeout, defaults to 30 seconds. |
| `CORS_ORIGINS` | Engine | Optional | Comma-separated browser origins. Keep internal server-to-server calls private and authenticated at the caller/service layer. |
| `MOSPI_MCP_URL` | API | Optional, blocked | `http://mospi-mcp.railway.internal:<PORT>/mcp` after the submodule/service is repairable. |
| `MOSPI_API_TOKEN`, `MOSPI_USERNAME`, `MOSPI_PASSWORD` | API | Integration-specific | Official credentials only. Store as Railway secrets; never in frontend variables. |
| `MOSPI_UNITDATA_API_KEY`, `UNITDATA_API_KEY`, `DATAGOV_API_KEY` | API | Integration-specific | Provider keys, set only when approved and available. |
| `GEMINI_API_KEY` / `GROQ_API_KEY` or existing provider-specific names | Web/API | Provider-specific | Current AI clients use provider-specific environment names; inspect each adapter before setting. No key is required to build. |
| `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY` | API | If object storage is enabled | S3-compatible object storage configuration. |

## Local examples

- Root web: root `.env.example`
- API: `statiq-ai-backend/.env.example`
- Engine: `nextgen-engine/.env.example`

Copy an example into an untracked `.env` file and replace development secrets. `NEXT_PUBLIC_*` values are exposed to browsers; never use them for credentials or private service endpoints. `NEXTGEN_ENGINE_URL` is preferred for server-side calls; the older `NEXT_PUBLIC_NEXTGEN_ENGINE_URL` is retained as a compatibility fallback.

## Railway references

Railway private service references resolve at runtime. Configure service DNS names and ports in the service variable UI; do not resolve private hostnames in Docker build steps. Attach the MySQL service's private connection URL by reference rather than copying credentials between dashboards.
| `NEXTGEN_ENGINE_TOKEN` / `ENGINE_API_TOKEN` | Web/API and engine | Required in Railway | Shared bearer token for private engine routes; set both to the same long random secret. Health remains unauthenticated for service health checks. |
| `GEMINI_API_KEY` / `GOOGLE_GENAI_API_KEY` | Web | Optional Gemini provider | Server-side Gemini key; never set `NEXT_PUBLIC_GEMINI_API_KEY`. |
| `GROQ_API_KEY`, `GROQ_MODEL` | Web/API | Optional Groq provider | Server-side Groq key and model selection. |
# Railway production note (30 November 2026)

The existing Railway project's `statiq-api` has a staged, not-yet-live `DATABASE_URL` reference to `MySQL.MYSQL_URL` and `NODE_ENV=production`. A strong `AUTH_SECRET` was generated and staged; never copy it into source control or documentation. The Railway changes remain uncommitted because API build and schema readiness gates fail. Do not treat these staged variables as runtime configuration. No frontend service currently exists in the Railway project. If one is created after the gates pass, `DATABASE_URL` must be server-side only; do not define `NEXT_PUBLIC_DATABASE_URL`.

# Task 3 database ownership note

The root migration commands require `DATABASE_URL` in the process environment and do not require a physical production `.env`. Railway should reference the private generated MySQL URL, currently staged for `statiq-api` as `${{MySQL.MYSQL_URL}}`; that patch remains unapplied and the resolved value must never be logged. The configured reference has not been tested from the Railway runtime.
