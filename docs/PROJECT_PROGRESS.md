# StatIQ AI project checkpoint

## Task 5 checkpoint (30 November 2026)

Task 5 remains PARTIAL. Root and backend strict MySQL TLS plumbing, certificate-negative regression coverage, bounded backend JSON body handling, and dependency upgrades are implemented locally. Local validation passed root lint/typecheck, 82 tests, root build, backend typecheck, and backend build. The Railway CA chain verifies, but the server certificate has no SAN for `mysql.railway.internal`; no production SQL, schema inventory, backup restore, migrations, deployment, or public URL is verified. The authenticated CLI cannot currently reach Railway due DNS, while the connected Railway read interface confirms the production MySQL volume is live and the API patch remains staged. See [TASK_5_REPORT.md](TASK_5_REPORT.md) and [MYSQL_TLS_CONFIGURATION.md](MYSQL_TLS_CONFIGURATION.md).

**Checkpoint date:** 26 November 2026
**Scope:** Repository audit and safe continuation checkpoint
**Evidence source:** Working tree, package/configuration files, routes, services, migrations, and local baseline commands. This document does not assert production behavior where a live authorized database or runtime was unavailable.

## Repository state and evidence

- The working tree is on `main` at `67d85cf` (`addd ollama model`), tracking `origin/main`.
- At audit start, the user already had a modified `nextgen-engine/chroma/chroma.sqlite3` and untracked `scripts/check-columns.ts`, `scripts/compare-schema.ts`, and `scripts/inspect-db.ts`. These were preserved and not edited.
- No repository or parent `AGENTS.md` was found.
- The repository has a Next.js frontend at the root and a second Next.js package under `statiq-ai-backend/`. Both package manifests and source trees are present; they are not one unified service package.
- The root and backend Drizzle configs use the MySQL dialect, and both database clients use `mysql2`. The root README and root Docker Compose still describe/start PostgreSQL, while `.env.example` and the database clients describe MySQL. The README/Compose instructions therefore do not establish a verified runnable database setup.
- A read-only metadata comparison was completed against local MySQL `statiq_ai`. It found 63 database tables versus 91 root Drizzle tables, with 28 missing expected tables and no database-only tables. The column check only confirms expected column names exist on the 63 existing tables; it does not validate types, defaults, keys, indexes, or extra columns.
- The root Drizzle config says `dialect: "mysql"`, but the root `drizzle/meta/_journal.json` records `dialect: "postgresql"`, and both checked-in migration SQL files contain PostgreSQL DDL. The separate `scripts/mysql_schema.sql` is another DDL source. The migration history is not safe to run as-is against the configured MySQL database.

## Requirement status

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Repository inventory and baseline | PARTIAL | Stack/package/config/routes inspected; local commands recorded below. Runtime and authorized DB inventory remain pending. |
| MySQL as the application database | PARTIAL | Both Drizzle clients/configs use MySQL. Root README and Compose still use PostgreSQL; database topology and package ownership need reconciliation. Local configured MySQL responds only to metadata queries. |
| Central migration/repair workflow | BLOCKED | Root MySQL schema, PostgreSQL migration journal/SQL, legacy MySQL DDL, and backend migration history are separate/contradictory. The database is missing 28 tables expected by the root schema. No migration was applied; the authoritative schema/history must be selected and a reviewed data-preserving migration prepared. |
| Trainer navigation and routes | VERIFIED (route presence only) | `src/components/app-shell.tsx` links to trainer courses, quiz, assignments, interventions, learners, cohorts, attendance, certifications, calendar, reports, and microdata; corresponding pages exist under `src/app/trainer/`. Page/API permission behavior was not end-to-end verified. |
| Attendance management | PARTIAL | Trainer and learner pages, trainer APIs, services, and unit tests exist. Service code includes in-memory state plus MySQL synchronization. Persistence, transaction safety, scope isolation, date semantics, and aggregates were not verified against MySQL. |
| Certification and compliance | PARTIAL | Trainer pages/APIs, eligibility service, certificate records, and tests exist. The service contains unverified fixed thresholds and synthetic fallback values (including 75% attendance, 70% assessment, and fallback rates); policy evidence and fail-closed handling need review before treating decisions as authoritative. |
| Maintenance page | NOT APPLICABLE (current product evidence) | No maintenance route/page was found. The repository describes a statistical training and data platform; a maintenance workflow is not established. |
| Security-deposit refund page | NOT APPLICABLE (current product evidence) | No refund/deposit route, page, or related financial model was found. No financial workflow will be invented. |
| Trainer dashboard | PARTIAL | A trainer dashboard page/view and analytics APIs exist. Real-data behavior, loading/error states, role/ownership checks, and responsive interaction were not fully verified. |
| MoSPI integration | PARTIAL | Root `.env.example` and source include MoSPI integration code. No credentials were read or exposed; token contract, refresh, runtime, and upstream behavior remain unverified. |
| Production readiness | BLOCKED | DB topology/schema and authorization checks are unresolved; backend typecheck has errors and production build outcome is pending. No deployment performed. |

## Baseline commands

Commands run from the repository root on 26 November 2026:

| Command | Result |
|---|---|
| `npm run lint` | PASS (exit 0) |
| `npm run typecheck` | PASS (exit 0) |
| `npm test -- --reporter=dot` | PASS: 15 test files, 67 tests |
| `npm run build` | PASS (exit 0): optimized build, TypeScript validation, and 117 static page generation completed. Next.js emitted a `chromadb` critical-dependency warning from `chromadb.mjs` via `src/lib/ai/chroma-rag.ts`. |
| `npm run typecheck --prefix statiq-ai-backend` | FAIL: many TypeScript errors, including PostgreSQL-style Drizzle methods (`returning`, `onConflictDoNothing`, `onConflictDoUpdate`) used with MySQL tables and incorrectly typed query results. Full diagnostics are available from the command; this is an application/tooling compatibility issue, not evidence of a DB connectivity failure. |
| `node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/compare-schema.ts` | PASS (read-only metadata query): database `statiq_ai`; 63 tables present, 91 defined in root Drizzle; 28 expected tables missing; 0 extra tables. |
| `node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/check-columns.ts` | PASS (read-only metadata query): expected column names were present on each existing table. This script does not compare database-only columns or column types/constraints. |

No tests were added. The two database commands queried only metadata; no row data, migration, or data mutation was performed. An initial sandboxed connection timed out; rerunning the metadata-only query with approved local access succeeded.

## Changed files and migration impact

- Added this checkpoint document.
- Added a read-only database schema comparison summary in `docs/DATABASE_SCHEMA_INVENTORY.md`.
- No application code, database records, migrations, or user-owned working-tree files were changed.
- No migration was applied or generated.

## Prioritized next steps

1. Select one authoritative MySQL schema and supported app package, then reconcile README, Docker Compose, Drizzle config, journal, migration SQL, and legacy SQL without altering records.
2. Prepare a forward-only migration plan for the 28 missing tables after reviewing foreign keys, unique constraints, indexes, charset/collation, and existing identifiers. Rehearse on a verified backup before any apply operation.
3. Repair the separate backend's MySQL/Drizzle type errors if that package remains in scope, then rerun its typecheck and build.
4. Trace attendance and certification writes end to end. Replace silent best-effort persistence with explicit errors where a database is authoritative; confirm locking, unique constraints, and trainer scope.
5. Resolve certification and attendance policy sources before changing thresholds. Remove unsupported fallback outcomes only after identifying compatibility impact.
6. Verify all trainer routes, permissions, dashboard data, responsive states, and relevant negative authorization cases.
7. Reassess production readiness after database, security, regression, and deployment checks.

## Decisions and unresolved items

- Keep existing user changes untouched.
- Do not access the configured database until its environment and authorization are confirmed; the repository contains contradictory PostgreSQL/MySQL setup signals.
- Do not invent maintenance, refund, attendance eligibility, or certificate policy.
- Do not deploy, apply migrations, or perform destructive database operations.

## Railway monorepo preparation update (30 November 2026)

**Branch:** `chore/railway-monorepo-readiness` (created from `67d85cf`). Existing user changes to the local Chroma SQLite file, schema inventory docs, and three inspection scripts remain preserved.

### Changes made

- Added independent Docker build definitions for root web, `statiq-ai-backend`, and `nextgen-engine`; the Python Dockerfile uses a root build context to include `research/data`.
- Added root `.dockerignore` rules excluding environments, caches, local Chroma data, Windows llama.cpp executables/DLLs, archives, models and scratch data from Docker contexts. No tracked assets were deleted.
- Reduced engine runtime requirements to its imported production API dependencies; moved RAG ingestion dependencies to a separate optional requirements file.
- Engine now accepts configured CORS origins and LLM timeout, and its health response reports dataset availability without disclosing filesystem paths.
- Chroma host/port are configurable. Retrieval no longer creates the collection or automatically writes an unverified static corpus on request; a missing/unreachable collection now surfaces as an error. Explicit ingestion uses configurable service/collection settings and deterministic IDs with upsert behavior.
- Added per-service environment examples, GitHub Actions checks, and architecture, environment, database operations, and Railway deployment guides.

### Remaining blockers and limits

- The MCP source directory is a tracked Git gitlink without `.gitmodules`; its upstream URL cannot be confirmed from local metadata. The on-disk source is present, but a clean Railway/GitHub clone cannot fetch it. No URL was invented.
- Root/backend migration histories conflict (MySQL config vs PostgreSQL root journal/SQL, plus separate MySQL SQL and backend schema). A read-only audit recorded 28 missing root-defined tables. No database mutation was performed.
- Backend TypeScript errors and API/database ownership need repair before treating that service as production-ready.
- No Railway project or service was created; no deployment occurred. Current Railway Config as Code is deprecated for new services, so the setup guide directs dashboard/IaC instead of adding obsolete TOML/JSON files.
- The Chroma server/client compatibility and production auth/persistence configuration still require an integration validation before production use.
- User-requested authenticated/end-to-end module verification is still outstanding; these local checks cannot prove live MySQL, auth, MoSPI, Chroma or Railway behavior.

### Verification results (30 November 2026)

| Check | Result |
|---|---|
| Root `npm run lint` | PASS |
| Root `npm run typecheck` | PASS |
| Root `npm test -- --reporter=dot` | PASS: 15 files, 67 tests |
| Root `npm run build` | PASS: 117 routes generated; warning remains from dynamic dependency loading in `chromadb.mjs` |
| Python `compileall` for engine and ingestion | PASS (host Python 3.14 syntax compilation only; deployment runtime targets Python 3.11) |
| Host `python -m pip check` | PASS for host-installed packages; does not substitute for installing the new Python 3.11 lock set |
| Backend `npm run typecheck` | FAIL: existing widespread MySQL/Drizzle API/type errors, including `.returning()` and Postgres conflict APIs |
| Backend `npm run build` | FAIL: same pre-existing Drizzle/MySQL type errors |
| Container builds | NOT RUN: Docker is not installed in the workspace |
| Runtime integration / auth / database / MoSPI / Chroma | NOT RUN: requires isolated service credentials and data setup; no production DB or Railway service was accessed |

The first root build attempt also exposed `next/font` build-time Google fetches under restricted network access. The app now loads the same fonts via CSS with local system fallbacks; the final root build passed without a build-time font fetch.

## Railway/MySQL/CI status (30 November 2026)

Task 2 inspected the connected Railway account and found the existing project `helpful-inspiration`, production API `statiq-api`, and online MySQL 8.4.13 with persistent `mysql-volume`. A non-destructive API configuration patch is staged with the current repository source, root, and private `DATABASE_URL=${{MySQL.MYSQL_URL}}` reference plus production auth configuration. It has not been accepted or deployed: the backend TypeScript check still fails on MySQL/Drizzle incompatibilities, and no authoritative data-preserving migration workflow exists. No MySQL changes, deployment, or web service creation occurred. The new CI workflow is local only and has not run on GitHub. Full findings and next steps are in [TASK_2_REPORT.md](TASK_2_REPORT.md).
## Task 3 status (30 November 2026)

Task 3 is **PARTIAL**. The backend MySQL/Drizzle type errors and production build are fixed. Root and backend clean validation passed locally. The root migration framework owns `drizzle/mysql/`; shared API schema drift is aligned. GitHub Actions run [46399272188](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46399272188) passed all four jobs and the disposable MySQL 8.4.13 rehearsal. No local or Railway migrations were applied. Railway schema/connectivity is still unverified from a private runtime, and neither app is deployed. See `TASK_3_REPORT.md`, `DATABASE_RECONCILIATION.md`, and `DATABASE_MIGRATION_PLAN.md`.

## Task 4 status (30 November 2026)

Task 4 is **PARTIAL — production blocked**. PR #1 remains open and draft. Security updates are recorded in `29b4eac537145f59522242a079593a70b81c890f`; run [46407830600](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46407830600) passed all four jobs. Follow-up documentation sync commit `178c99fcd7fbc9cb6529ff0c17bfb65769e14f4a` also passed all four jobs in [run 46408431968](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46408431968). Semver-compatible security lockfile updates reduced root findings from 23 to 11 and backend findings from 18 to 8, with remaining production high advisories. Root lint, typecheck, tests, and build passed locally; backend typecheck passed, while GitHub CI verified the backend build. An authorized temporary Railway diagnostic was deleted after TLS peer verification failed; production schema, version, migration state, and backup state remain unknown. The API is offline with six staged settings; no web service, URL, migrations, or deploy exist. See `TASK_4_REPORT.md` and `DEPENDENCY_SECURITY.md`.
