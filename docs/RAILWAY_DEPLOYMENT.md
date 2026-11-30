# Railway deployment status and preparation

Railway project `helpful-inspiration` (ID `a879b412-bf38-4466-912b-48e2b51b728a`), production environment (ID `d0fcaf3a-07af-40c8-b19b-7c77a665d34f`), already contains `statiq-api` (ID `b09520ee-8d38-4bba-b52a-92375ea339f4`) and `MySQL` (ID `7a2cb51d-a4cf-4f85-bd78-e4e56183bea9`). The MySQL volume `mysql-volume` (ID `b90c2d22-27d9-4a82-abd4-5052b16e5e97`) is mounted at `/var/lib/mysql`; do not replace it. The database deployment is online. The API is offline and has no successful deployment. No `statiq-web` service or public web URL exists in this project.

A non-destructive staged Railway patch on `statiq-api` configures the existing GitHub repository, `main` branch, `/statiq-ai-backend` root, and server-side `DATABASE_URL`, `NODE_ENV`, and `AUTH_SECRET`. The database URL is a Railway reference to `MySQL.MYSQL_URL`. The patch is staged only and has not been accepted because source checks fail and production schema readiness is unknown. No Railway deployment was triggered. The service already has private networking; no database TCP proxy or public internal service was created.

Do not create a second project, MySQL service, or volume. Before accepting the staged API patch, publish an approved deployment branch with passing required checks and resolve the database and backend blockers in [TASK_2_REPORT.md](TASK_2_REPORT.md). After API verification, create the web service in this existing project and configure its server-side API connection. Railway deployment settings are managed in the existing service/dashboard; current Railway guidance: [Config as Code](https://docs.railway.com/config-as-code), [Infrastructure as Code](https://docs.railway.com/infrastructure-as-code/reference), [monorepo deployments](https://docs.railway.com/deployments/monorepo).

## Application service setup

Use a separate Railway service for each code package. Connect the repository and choose Dockerfile builder. Exact source roots and Dockerfiles:

| Service | Railway root directory | Dockerfile path | Container port / health |
|---|---|---|---|
| `statiq-web` | `/` | `/Dockerfile` | `$PORT` (default 3000); add `/` health check after confirming UI readiness semantics |
| `statiq-api` | `/statiq-ai-backend` | `/Dockerfile` | `$PORT` (default 4000); `/api/health` |
| `nextgen-engine` | `/` | `/nextgen-engine/Dockerfile` | `$PORT` (default 8000); `/health` |
| `mospi-mcp` | Not deployable from a clean clone yet | Existing Dockerfile is inside a local submodule checkout | Restore `.gitmodules` with a verified URL and pin/update the gitlink before configuring. |

The engine intentionally uses repository root as its build context so the Dockerfile can copy `research/data`. `.dockerignore` excludes local Chroma stores, Windows model executables/DLLs, environments, caches and scratch files.

Set each service's health check path in its Railway service settings. Bind to `0.0.0.0`; the Dockerfiles honor `$PORT`. Do not add a public domain to API, engine, MCP, MySQL, or Chroma unless a reviewed product requirement calls for it. Use Railway private networking for internal calls. Railway volumes are persistent runtime mounts, not build-time files; see [private networking](https://docs.railway.com/networking/private-networking/how-it-works) and [volumes](https://docs.railway.com/volumes).

## Data services

1. Reuse the existing Railway MySQL. Keep it private. `statiq-api` has a staged `DATABASE_URL` reference to `MySQL.MYSQL_URL`; do not use `NEXT_PUBLIC_DATABASE_URL`. Railway documents the provided MySQL variables in [MySQL](https://docs.railway.com/databases/mysql).
2. Do not enable deployment-time migrations. Complete the ownership and migration plan in [DATABASE_OPERATIONS.md](DATABASE_OPERATIONS.md) first.
3. If RAG is enabled, add a private Chroma service with a persistent volume mounted to its documented persistence path. Pin an official Chroma image version and verify that the checked-in TypeScript client and Python ingestion client are compatible with it. Chroma's official release page publishes container tags: [Chroma releases](https://github.com/chroma-core/chroma/releases). Do not expose its HTTP port publicly.
4. Choose a supported service health path/image and establish authenticated access restrictions before putting production documents in Chroma. The current app/client has no Chroma auth header configured.

## Variables and dependency order

1. Provision MySQL and Chroma (if RAG is in scope), with private networking and persistence configured.
2. Set MySQL URL references and service secrets, without running schema mutations.
3. Deploy API, then engine and MCP only after their independent readiness gates pass.
4. Set `BACKEND_URL`, `NEXTGEN_ENGINE_URL`, `CHROMA_HOST`/`CHROMA_PORT`, and `MOSPI_MCP_URL` on the services that call them.
5. Deploy the web service and smoke-test authorized workflows in a non-production environment.

Private DNS resolves at runtime, not while Docker images are built. The root app's Next rewrite destination is currently configured by `BACKEND_URL` at build time; build the web image with the target API hostname/port or replace the rewrite with a runtime proxy before changing the API's Railway service name.

## GitHub deployment gate

The included CI workflow validates the web, API, and Python engine. Configure Railway's Wait for CI for every code service and watch paths so each service deploys only for its source plus shared build inputs. Include `research/data/**` for the engine; include root `Dockerfile`, `.dockerignore`, root lock/config files for root-context builds. Shared schema/migration changes should trigger both web and API. Do not enable automatic production deployment until required CI checks are green.

## Current pre-deployment blockers

Task 5 retrieved and validated the public MySQL CA, but the current MySQL server certificate has no SAN matching `mysql.railway.internal`; strict identity verification fails. The CA chain alone is not sufficient to enable the application connection. See [MYSQL_TLS_CONFIGURATION.md](MYSQL_TLS_CONFIGURATION.md). The API's six configuration changes are still staged, not deployed. Production query, schema, backup/restore, and migration readiness remain unverified. Do not accept the staged patch or deploy while these gates are open.

- MCP submodule has a gitlink but no `.gitmodules`; clean clones cannot retrieve it.
- Root and backend MySQL migration histories do not provide a single safe authoritative workflow; root local schema is missing 28 defined tables.
- Backend `npm run typecheck` currently fails with numerous Drizzle/MySQL type errors.
- Existing authentication, dashboard, attendance/certification, AI, database, Chroma and MoSPI flows were not end-to-end tested against Railway services.
- Chroma collection data/compatibility and access controls are not yet production-validated.

See [TASK_2_REPORT.md](TASK_2_REPORT.md) for inspected service state, staged patch, CI results, and deployment decision.
## Task 3 runtime status (30 November 2026)

The existing `statiq-api` service is still sourced from `main` at `/statiq-ai-backend`; it has no deployment. Its six-field configuration patch remains staged and unapplied. The existing MySQL 8.4.13 service and 5 GB `mysql-volume` remain live. `statiq-web` does not exist and no public URL is configured. No Railway deployment or database migration was performed.

The API patch must not be accepted until the recovery branch passes GitHub CI and the database has an authorized read-only runtime inventory plus a reviewed, rehearsed migration plan. The current Railway connection offers no private SQL execution/query action; configured `${{MySQL.MYSQL_URL}}` is not proof of DNS, authentication, `SELECT 1`, or schema readiness. Automatic review rejected creating a one-shot production diagnostic function to run these checks; explicit approval is required for that specific action. Do not configure `db:migrate` as a Railway pre-deploy command while the production database remains uninspected.
# Task 4 production verification update (30 November 2026)

The current Railway production environment is `production` in project `helpful-inspiration`. The existing `MySQL` service remains live with its 5 GB `mysql-volume` mounted at `/var/lib/mysql`. The `statiq-api` service remains offline with six staged changes; do not accept or deploy that patch until production schema, migration safety, and the backend build are verified. No `statiq-web` service or public URL exists.

An explicitly authorized, temporary non-HTTP diagnostic function was created using the existing private `MySQL.MYSQL_URL` reference. It could not complete a query because TLS peer verification rejected the MySQL self-signed certificate chain. A change that disabled verification was blocked by security review, and the diagnostic function was deleted. No Railway query, migration, backup, or deployment succeeded. Do not disable certificate verification; obtain a supported CA configuration before retrying. Details are in [TASK_4_REPORT.md](TASK_4_REPORT.md).
