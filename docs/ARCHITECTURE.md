# StatIQ AI architecture

## Service map

```mermaid
flowchart LR
  Browser --> Web[statiq-web\nNext.js at repository root]
  Web --> API[statiq-api\nNext.js at statiq-ai-backend/]
  Web --> Engine[nextgen-engine\nFastAPI]
  API --> MySQL[(Railway MySQL)]
  Web --> Chroma[(ChromaDB private service)]
  API -. optional integration .-> MCP[MoSPI MCP\nesankhyiki-mcp]
  Engine -. optional local development .-> LLM[llama.cpp / configured LLM]
  Web --> Research[research/data CSVs]
  Engine --> Research
```

| Path | Role and entry points | Runtime/dependencies | Deployment status |
|---|---|---|---|
| `src/` | Root Next.js UI, app routes, API routes, Drizzle access, AI integrations | Node 22, npm lockfile, MySQL, optional Chroma/Gemini/Groq/engine | Dockerfile at `/Dockerfile`; root is the web service |
| `public/` | Static frontend assets | Copied into root Next image | Included by root build |
| `statiq-ai-backend/` | Independent Next.js API, auth, MySQL schemas, MoSPI/UnitData integrations, MCP client | Node 22, its own npm lockfile and MySQL | `statiq-ai-backend/Dockerfile`; production readiness blocked by its failing typecheck and schema ownership uncertainty |
| `nextgen-engine/` | FastAPI research recommendation engine (`main:app`); optional explicit RAG ingestion under `rag/` | Python 3.11; minimal API requirements; research CSV data | Root-context Dockerfile at `/nextgen-engine/Dockerfile`; excludes binaries and local Chroma data |
| `esankhyiki-mcp/` | MoSPI MCP server source, schemas, metadata and Docker setup | Python / FastMCP; source is present in this checkout | Blocked: parent tracks a gitlink but has no `.gitmodules`, so clean GitHub clones cannot fetch the source |
| `Api/` | API/data-source inventory and mapping documentation | Documentation only | Not a runtime package |
| `drizzle/` | Root Drizzle schema metadata and PostgreSQL-era migration records | Root schema uses MySQL config, but journal and SQL migrations conflict | No automated production migration is configured |
| `scripts/` | DB tooling, data sync, seed and schema inspection scripts | Root Node/TypeScript and MySQL | Review each script before use; no production DB commands in deploy builds |
| `research/` | Research notes, algorithms, CSVs used by the engine | Engine reads `research/data` at runtime | Included in engine image; not copied into frontend image |
| `scratch/` | Prototypes and temporary experiments | No production dependency identified | Excluded from image contexts; no source files deleted |
| `docs/` | Architecture, operations, deployment and progress records | Markdown | Repository documentation |

## Runtime dependency direction

- Browser traffic enters the root web service. Same-origin root API routes proxy backend and AI calls where implemented.
- Root and backend are separate Node installations; do not share `node_modules` or lockfiles.
- The Python service uses `research/data` shipped into its image. It does not connect to MySQL today.
- ChromaDB is an optional remote dependency for RAG. The app now reads only an existing collection; ingestion is an explicit operator command.
- MoSPI MCP remains an optional backend integration until its submodule metadata is repaired and the service origin is verifiable.
- MySQL schema ownership is unresolved. Neither service should run a production migration during image build or startup.

## Port and URL conventions

All application containers bind `0.0.0.0` and honor Railway `PORT`. Internal Railway calls use private DNS at runtime. Local defaults remain available for development. Use `NEXTGEN_ENGINE_URL`, `CHROMA_HOST`/`CHROMA_PORT`, `MOSPI_MCP_URL`, and `BACKEND_URL`; never put private service URLs in `NEXT_PUBLIC_*` variables.

## Preserved data and local tooling

The tracked Windows llama.cpp executable/DLLs, local Chroma SQLite/vector files, and learner/research source data remain in the repository. Docker ignores exclude local executables, Chroma stores, environments, caches, and scratch content without deleting the originals. Do not use the local Chroma stores as a production backup or migration source without an explicit, verified export/import plan.
# Existing Railway topology (30 November 2026)

The active project is `helpful-inspiration` in the `production` environment. It contains an existing offline `statiq-api` service and an online private MySQL service with persistent volume. Their IDs and exact status are recorded in [TASK_2_REPORT.md](TASK_2_REPORT.md). There is not yet a `statiq-web` service in this project. The API's repository/root/database/auth settings are staged and have not been deployed.

The repository has two separate Next.js apps: the root web application and `statiq-ai-backend`. Both contain direct MySQL database clients and Drizzle schemas. The root app also uses an in-memory demo data store for several modules. Setting `DATABASE_URL` alone therefore does not establish that all web workflows are persistent or backed by the API. Keep service ownership explicit and resolve the duplicated schema/migration histories before production traffic.\n