# Task 2 report: Railway, MySQL, and CI/CD

**Date:** 30 November 2026 (Asia/Calcutta)
**Scope:** Existing Railway project inspection, connection configuration, source/CI audit, and safe deployment preparation.

## Infrastructure

| Resource | Verified state |
|---|---|
| Railway project | `helpful-inspiration`, `a879b412-bf38-4466-912b-48e2b51b728a` |
| Environment | `production`, `d0fcaf3a-07af-40c8-b19b-7c77a665d34f` |
| Existing API | `statiq-api`, `b09520ee-8d38-4bba-b52a-92375ea339f4`; offline, no successful deployment |
| Existing MySQL | `MySQL`, `7a2cb51d-a4cf-4f85-bd78-e4e56183bea9`; online on MySQL 8.4.13, ready on 3306 |
| Database volume | `mysql-volume`, `b90c2d22-27d9-4a82-abd4-5052b16e5e97`; mounted at `/var/lib/mysql`, 5000 MB; preserved |
| Web service | No `statiq-web` service exists in this project; no public HTTPS URL generated |
| API private network | Private networking is configured; internal service hostname is `statiq-ai` |
| Other candidate projects | `grand-illumination` has a failed legacy `StatIQ-project` deploy; `resilient-strength` contains an unrelated/orphan volume. Neither was changed. |

No services, projects, databases, volumes, or public internal endpoints were created. No paid plan change was made. No backend deploy was triggered.

## Database connection and migrations

- The MySQL service is healthy at the process level. Its logs report version 8.4.13 and ready connections on port 3306.
- A non-destructive staged patch on `statiq-api` configures repository `Statiq-IQ-Next-Gen/StatIQ-project`, branch `main`, root `/statiq-ai-backend`, `DATABASE_URL=${{MySQL.MYSQL_URL}}`, `NODE_ENV=production`, and a newly generated server-side `AUTH_SECRET`. Secret values are not recorded here.
- The patch remains staged and is not live. It is not evidence of a working application connection. No Railway runtime was available for private DNS/authentication/`SELECT 1` testing, and the Railway database metadata tools did not support this MySQL service type. No credential or public TCP proxy was exposed.
- The database's persistent volume was not changed. No rows, schema, migrations, or seeds were applied.
- Schema readiness remains blocked: the local read-only inventory found 63 tables while root Drizzle defines 91 (28 absent). Root migration metadata/SQL is PostgreSQL while Drizzle is configured for MySQL; `scripts/mysql_schema.sql` and backend migrations form additional independent schema histories. Existing schema types, keys, indexes, and application data were not comprehensively validated.
- Both app clients require `DATABASE_URL`; pool caching/connection timeout handling was corrected. Backend production auth now requires an explicit strong secret instead of falling back to a known development secret.

## Source and CI/CD

- GitHub repository: `Statiq-IQ-Next-Gen/StatIQ-project`, default branch `main`, latest verified SHA `67d85cf6c6d3ff12662baa1a7ab9283fb5fa0cdf`.
- The local working branch is `chore/railway-monorepo-readiness`; task changes are not pushed. Existing local changes, including `nextgen-engine/chroma/chroma.sqlite3` and the user's schema-inspection scripts, were preserved.
- GitHub Actions workflow exists locally at `.github/workflows/ci.yml` and includes manual dispatch plus separate web, API, and Python jobs. No Actions run is available because the workflow has not been pushed.
- Railway repository access is connected and the API source configuration is staged. The previous “Auto deploy unavailable” report is not currently confirmed on the target `statiq-api`; automatic deployment and Wait for CI have not been validated end to end.
- The repository tracks `esankhyiki-mcp` as a gitlink but has no `.gitmodules`, so a clean GitHub checkout cannot resolve that source. No URL was guessed.

## Quality checks

| Check | Result |
|---|---|
| Root lint | PASS (previous verified run) |
| Root TypeScript | PASS (previous verified run) |
| Root tests | PASS: 15 files, 67 tests (previous verified run) |
| Root production build | PASS (previous verified run; Chroma dynamic dependency warning remains) |
| Backend TypeScript, rerun during Task 2 | FAIL: MySQL Drizzle does not support existing `.returning()`, PostgreSQL conflict methods, and one result query is typed incorrectly; multiple diagnostics remain after schema callback repairs |
| Backend production build | Not run after Task 2 edits; typecheck failure already prevents verified build |
| Python engine | Previous syntax compilation and host `pip check` passed; no Railway runtime test |
| Docker image builds | Not run; Docker unavailable in the workspace |
| Railway database `SELECT 1` / auth | NOT VERIFIED |
| Migration dry run / apply | NOT RUN; history conflict and no isolated copy/verified backup |
| Deployed health, auth, dashboards, persistence | NOT VERIFIED; no deployed API/web |

No tests or migration were run against production. CI has no disposable MySQL job yet.

## Deployment decision and next work

The API patch was deliberately not accepted because it would launch a backend whose typecheck currently fails and whose canonical schema/migration path is unresolved. The source changes also remain local, so Railway cannot deploy the verified working tree commit. This follows the user's constraints against deploying unverified source and bypassing failed checks.

Next work, in order:

1. Select the authoritative app package/table ownership; reconcile MySQL schema and migration tracking with a full metadata comparison and verified backup/recovery plan.
2. Repair backend MySQL query APIs and compile/build errors, then run API tests and safe disposable-MySQL integration checks.
3. Push an explicitly reviewed deployment-preparation branch with scoped files; verify GitHub Actions and Railway Wait for CI/native deploy configuration.
4. Only after schema and CI gates pass, accept the staged API patch, verify private MySQL connection and `/api/health`, and then create/deploy `statiq-web` with a public HTTPS domain.
5. Test authentication, role boundaries, persistence, and primary learner/trainer/admin workflows with safe test accounts.

Task 3 should focus on restoring the MCP submodule URL, validating Python API startup, selecting a compatible private persistent Chroma service, and configuring hosted AI providers only after core API/web deployment is stable.
