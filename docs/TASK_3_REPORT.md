# Task 3 execution report

**Status: PARTIAL — not production-ready.** Recovery branch `fix/mysql-drizzle-railway-readiness` is published; draft [PR #1](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/pull/1) is open. Green Actions run [46399272188](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46399272188) passed on commit `190ba0dac2fa53f1d8a967b9f8f1f186743c40fe`. It ran root web lint/typecheck/tests/build, API typecheck/build, Python checks, and the disposable MySQL 8.4.13 migration rehearsal. Earlier attempts exposed and fixed the optional CUDA install and an overlong synthetic test ID.

## Root causes and fixes

| Finding | Cause | Work completed | Verification |
|---|---|---|---|
| MySQL routes did not typecheck | PostgreSQL-only `.returning()` and `onConflict*` calls against MySQL Drizzle | Generate UUIDs before insert and use MySQL `onDuplicateKeyUpdate` where duplicate semantics apply; query MySQL insert results where needed | Backend typecheck and build passed locally after fixes |
| Tutor queries referenced a PostgreSQL-era field name | Backend used `source_metadata`, root used `metadata` | Aligned API schema and conversation/chat queries to `metadata` | Backend typecheck/build passed |
| Shared API schema drift | API `users`, `training_interventions`, and `unitdata_files` contracts did not match root | Added missing API fields/index; aligned interventions and widened root `format` to 50 to match existing DB/API; generated forward widening migration | Fresh CI migration and schema presence passed on MySQL 8.4.13; existing local validation remains fail-closed |
| Conflicting migration histories | Root MySQL config pointed to PostgreSQL journal/SQL; API had a separate PostgreSQL journal and custom SQL | Added isolated canonical `drizzle/mysql` migration history and root runner; API commands delegate to root; legacy files preserved | Fresh and repeat migrations passed on isolated MySQL 8.4.13; existing unowned schema was refused without changes |
| Authentication silently used demo state | Production login/register/session paths could fall back or trust signed token without DB session validation | Production auth fails closed on missing/unavailable DB and requires persisted session/account state; development fallback remains | Local app build/typecheck; full auth E2E not run |

Different Drizzle versions remain: root `drizzle-orm` `^0.44.5` and kit `^0.31.11`; API `drizzle-orm` `^0.36.0` and kit `^0.31.4`. The failing operations were unsupported MySQL methods and mismatched schema typing; no evidence showed version skew itself caused the errors. Both build with existing versions, so no speculative mass upgrade was made. PostgreSQL/vector dependencies are retained where isolated from the primary MySQL adapter.

## Database recovery

- 28 missing tables: all are defined in the canonical root schema and in the fresh migration; locally all 28 are physically absent. They are not missing ORM definitions. Per-table classification and API ownership are in [DATABASE_RECONCILIATION.md](DATABASE_RECONCILIATION.md).
- Canonical owner: root `src/db/schema/index.ts`, `drizzle/mysql/`, `scripts/database/cli.ts`.
- Local read-only health passed. Local schema status is uninitialized, `db:plan` and `db:validate` show 28 absent tables. No migration, baseline, row read, data write, or repair was performed.
- Railway database inventory/backup state is unknown. Railway `SELECT 1` has not succeeded from an authorized Railway runtime. The Railway plugin has no private SQL shell/query operation; its fork command requires an existing environment fork, and no fork-create tool is available. A proposed one-shot, non-HTTP Railway function was rejected by automatic approval review because it would create a live production function and bind the production database reference. Do not attempt another execution path without explicit user approval.
- Root schema currently declares zero FKs. Existing application data was not altered. Physical Railway data preservation is unverified.
- Docker is not installed on this host. The disposable MySQL 8.4 rehearsal is configured in GitHub Actions but is not verified until the branch is pushed and the workflow completes.

## Validation status

| Command | Latest local result |
|---|---|
| Root `npm run lint` | PASS |
| Root `npm run typecheck` | PASS |
| Root `npm test -- --reporter=dot` | PASS, 15 files / 67 tests |
| Root `npm run build` | PASS, 117 pages; existing dynamic `chromadb` dependency warning |
| Backend `npm run typecheck` | PASS |
| Backend `npm run build` | PASS, 26 routes |
| Root `npm ci` | PASS, 515 packages installed; npm reported 23 vulnerabilities (13 moderate, 7 high, 3 critical); install scripts for some packages were blocked by the host npm policy |
| Backend `npm ci` | PASS, 230 packages installed; npm reported 18 vulnerabilities (8 moderate, 8 high, 2 critical); install scripts for esbuild packages were blocked by the host npm policy |
| Disposable MySQL migration rehearsal | PASS in Actions run 46399272188 on MySQL 8.4.13: fresh migration, repeat/data preservation, unowned DB refusal/preservation, schema presence. Docker unavailable locally |
| Railway private MySQL check | NOT VERIFIED |

Verified source SHA: `190ba0dac2fa53f1d8a967b9f8f1f186743c40fe`. GitHub Actions URL: [run 46399272188](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46399272188). No Railway deployment was made. Existing `statiq-api` is OFFLINE/NOT DEPLOYED; `statiq-web` is NOT DEPLOYED and has no public URL. The staged API config remains unapplied.

## Remaining blockers and next steps

1. Complete clean installs, commit and push the reviewed recovery branch, then resolve any GitHub Actions failures and record the run URL/SHA.
2. Add/verify a disposable MySQL 8.4 run; Docker is absent locally.
3. Extend `db:validate` to compare types, defaults, keys, indexes, and constraints. Complete FK design only after data/orphan review.
4. Obtain authorized Railway runtime `SELECT 1` and read-only inventory plus backup/restore evidence. Current Railway tools do not offer a private SQL shell/query action. Automatic review rejected creating a one-shot production diagnostic function; explicit user approval is needed for that specific operation or the user can run equivalent read-only SQL from Railway's own private console.
5. Reconcile existing physical schema with a reviewed forward migration; the current runner correctly refuses unowned non-empty databases.
6. Only then stage/accept Railway API settings, deploy and verify backend, configure `statiq-web`, and run authenticated end-to-end smoke tests.

Task 4 readiness: **NO**. Database migration rehearsals, Railway connectivity, deployments, and production module tests remain incomplete.
