# Task 4 execution report

**Status: PARTIAL — production release is blocked.** This report records the verified state on 30 November 2026. The recovery branch remains `fix/mysql-drizzle-railway-readiness`; PR [#1](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/pull/1) is open, draft, and unmerged. Its head is `c27fac862e1baa8119d555633bb6f7bbddeb25ab`, base is `main`, and GitHub reports it mergeable. There are no submitted reviews or inline review threads. Latest Actions run [46401237935](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46401237935) completed successfully with all four jobs on that head.

## Security audit and updates

Fresh npm audits initially reported 23 root findings (13 moderate, 7 high, 3 critical) and 18 backend findings (8 moderate, 8 high, 2 critical). Semver-compatible lockfile updates reduced these to 11 root findings (5 moderate, 4 high, 2 critical) and 8 backend findings (5 moderate, 3 high, no critical). Production findings fell from 8 to 4 in root and 14 to 4 in backend.

The updates patched root Next.js and Zod, and backend Next.js and MCP SDK. The root and backend lockfiles changed; package manifests were not widened and no `--force` major upgrade was used. Remaining production high findings include Drizzle ORM in both apps, the root Chroma embedding/sharp chain, and backend PostCSS/Zod. npm did not offer a non-breaking fix for those Drizzle, Chroma/sharp, or backend Zod findings. Full details and release risk are in [DEPENDENCY_SECURITY.md](DEPENDENCY_SECURITY.md).

Root lint, TypeScript validation, 67 tests, and production build passed after the lockfile updates. Backend TypeScript validation passed. Backend production build did not pass locally: the normal script resolved Next.js 16.4.6 and failed in Turbopack due to a missing Next asset; invoking the locked Next.js 15.5.29 binary directly then failed loading the local SWC binary, and the host could not fetch its replacement. A clean backend install/build remains unverified. Do not treat the passing earlier CI run as validation of these newer lockfile changes; they have not been pushed and CI has not run on them.

## Railway MySQL diagnostic

With explicit user authorization, a temporary non-HTTP function `statiq-db-diagnostic-once` was created only in production and bound to the existing `MySQL.MYSQL_URL` reference. It had no public endpoint. It was restricted to `SELECT 1`, server/database identity, `SHOW TABLES`, INFORMATION_SCHEMA columns and foreign keys, and conditional reads of the migration history and canonical ownership marker.

The function could not complete a database query: mysql2 reported `HANDSHAKE_SSL_ERROR` because the MySQL server certificate chain was self-signed. The Railway security review rejected the proposed change that would remove certificate verification. The function was then deleted immediately. No production `SELECT` succeeded, no application records were queried, and no database writes, migrations, or schema changes occurred. No physical schema facts are claimed here.

## Current release and infrastructure status

| Area | Verified status |
|---|---|
| PR #1 | Open, draft, unmerged; mergeable; head `c27fac862e1baa8119d555633bb6f7bbddeb25ab` |
| Latest CI | Run 46401237935 passed all four jobs on the current PR head; lockfile changes are not included |
| Railway MySQL | Service `MySQL` is live with its existing 5 GB volume mounted at `/var/lib/mysql`; production query, server version, selected database, and schema remain unverified |
| Diagnostic function | Deleted after TLS verification failure; no diagnostic service remains |
| Backend | `statiq-api` is offline/not deployed; six existing staged changes remain unapplied |
| Frontend | No `statiq-web` service and no public HTTPS URL |
| Migrations/backups | No Railway migration or backup verification performed |
| Working tree | Preserve existing `next-env.d.ts`, Chroma SQLite data, build info, and three inspection scripts |

## Release blockers and next actions

1. Provide a supported CA chain/configuration for the Railway MySQL private connection, or another Railway-supported method that preserves TLS peer verification. Do not disable certificate verification. Then rerun only the bounded read-only diagnostic and delete the function immediately.
2. Review the remaining production high advisories and prepare compatible major-version upgrades where needed. Until resolved or proven non-exploitable with documented evidence, the Task 4 release gate remains closed.
3. Restore a clean backend dependency install and run its production build. The current host could not fetch missing SWC artifacts.
4. Rehearse existing-database reconciliation, backup/restore, migration ownership, and data preservation only after the physical production schema is inventoried and reviewed. No migration is currently safe to apply.
5. Re-run CI after the security lockfile updates are finalized. Keep PR #1 draft and unmerged until the gates pass; no Railway deploy was attempted.

Task 5 can continue in local isolated development, but production-facing NextGen FastAPI, MCP, ChromaDB, RAG, and LLM integration must remain separate from the unverified production database and deployment path.
