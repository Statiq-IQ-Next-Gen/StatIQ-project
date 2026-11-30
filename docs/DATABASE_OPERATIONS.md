# Database operations

## Ownership and runtime

The root package owns MySQL migrations: `src/db/schema/index.ts`, `drizzle/mysql/`, and `scripts/database/cli.ts`. The API schema is a runtime subset and its migration/status commands delegate to root. PostgreSQL-era histories remain archived and are not runnable by this workflow. Application startup does not auto-migrate.

Commands require `DATABASE_URL` from the environment (Railway injects it; a physical production `.env` file is not needed):

```text
npm run db:health       # SELECT 1, selected DB, server version, latency
npm run db:inventory    # information_schema tables, columns, indexes, foreign keys
npm run db:validate     # currently checks canonical table and column names
npm run db:plan         # read-only diff and migration file list
npm run db:migrate      # advisory lock, canonical ordered migrations, presence check
npm run db:status       # canonical marker and Drizzle migration records
npm run db:repair       # dry-run plan only; no auto-repair
```

`db:push` and `db:setup` intentionally fail closed. `db:validate` currently does not compare data types, defaults, nullability, primary/unique keys, indexes, foreign keys, charset, collation, or table engine. The 91-table root schema declares zero foreign-key constraints. Treat “PASS” as table/column presence only.

## Existing database protection

`db:migrate` accepts an empty database or an already canonical database with the ownership marker. It refuses an unowned non-empty database. It does not baseline, repair, drop, or infer schema changes. Local `statiq_ai` is non-empty and unmarked; the 28 missing tables mean it is not ready for migration. Railway is not runtime-verified and its schema is unknown. No migration has been applied to either.

For an existing database: capture a verified backup; run read-only health/inventory/plan; compare all DDL and application requirements; rehearse an additive forward migration on a sanitized clone; verify backup restoration; obtain explicit production authorization; apply during a controlled window; then run health/validate/status. MySQL DDL may implicitly commit, so restore is the recovery method for interrupted DDL. Do not use local production-like records as migration test data.

## Local verification evidence

- `db:health`: PASS, `SELECT 1`, database `statiq_ai`, server version `26.7.0`, 9 ms.
- `db:status`: NOT INITIALIZED; no `__drizzle_migrations` table.
- `db:plan`: 28 missing expected tables, no extra tables/columns; no SQL executed.
- `db:validate`: FAIL by design on the same 28 missing tables; no column-name differences among present tables.
- Railway private DNS, authentication, schema, and `SELECT 1`: not verified from a Railway runtime. The connected Railway plugin has no private SQL shell/query action; its fork-exec requires an existing fork and no fork-create tool is connected. Automatic review rejected a one-shot production diagnostic function that would bind the private database reference. Explicit approval is required before that specific temporary production action.
