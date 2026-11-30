# Database migration plan — Task 3

## Ownership

The root package is the sole migration owner. `src/db/schema/index.ts` is the canonical schema, `drizzle/mysql/` is the canonical MySQL migration directory, and root `scripts/database/cli.ts` is the only migration runner. The API package's `db:migrate` and `db:status` scripts delegate to root. API-local schema remains a runtime subset whose shared contracts are reconciled against root. PostgreSQL histories and custom SQL remain unchanged for traceability and are not invoked.

## Fresh database

`drizzle/mysql/0000_mysql_initial.sql` creates the 91 root-defined tables. `0001_unitdata_format_widening.sql` changes `unitdata_files.format` from `varchar(20)` to `varchar(50)`, matching the root and API contract and observed local physical width. GitHub Actions run [46399272188](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46399272188) on MySQL 8.4.13 passed the fresh migration, table/column presence validation, repeat migration with a synthetic user preserved, and refusal of an unowned non-empty database without schema changes.

The root schema declares zero foreign keys. Fresh installs consequently cannot claim enforced relational foreign keys until those constraints are designed and migration safety is proven.

## Existing databases

The runner fails closed on any non-empty database without the canonical ownership marker. It does not baseline existing schemas or mark old migrations as applied. Local `statiq_ai` is non-empty, has 63 tables, 28 missing canonical tables, no canonical migration history, and no ownership marker; migration was not attempted. Railway state is unknown. Neither database is eligible for automatic migration.

The CI rehearsal also creates a synthetic, disposable unowned database and asserts that the runner refuses it without changing its marker table. This is a safety test, not an upgrade path. Existing-database baseline and partial-DDL recovery remain unimplemented until an authorized physical inventory, backup/restore rehearsal, and reviewed forward-only reconciliation exist. MySQL DDL may commit implicitly; restore from a verified backup is the recovery strategy for interrupted DDL.

## Commands and safety

- `db:health`, `db:inventory`, `db:validate`, `db:plan`, `db:status` inspect runtime connection or metadata.
- `db:migrate` applies only the canonical migration set to an empty database or a database already carrying the canonical marker.
- `db:repair` only prints a plan; it does not mutate schema.
- `db:push` and `db:setup` deliberately refuse.
- Demo seeds refuse production mode.

The local `db:health` check passed (`SELECT 1`, selected database `statiq_ai`, 9 ms). `db:status` reported `NOT INITIALIZED`. `db:plan` and `db:validate` reported the same 28 missing tables. No migration was run. The Railway private connection, backup state, data counts, and schema are unverified; do not deploy a migration or enable a Railway pre-deploy migration command yet.

Task 4 authorized a bounded private Railway diagnostic. Its MySQL TLS handshake failed certificate verification before any SQL completed. The diagnostic function was removed; production migration history, ownership marker, table inventory, and backup state remain unknown. Do not baseline or migrate production until the TLS path is supported, schema is inventoried, and recovery is rehearsed.
# Task 5 production migration gate (30 November 2026)

The canonical runner remains at the repository root. No Railway database migration was run: production SQL and schema ownership are unverified because strict certificate identity validation fails for the current MySQL certificate. The Railway `statiq-api` patch remains staged, and its backend-root deployment package does not establish availability of canonical root migrations. Do not set a pre-deploy migration command or run migrations before trusted identity, physical inventory, backup evidence, and an isolated rehearsal are complete. See [MYSQL_TLS_CONFIGURATION.md](MYSQL_TLS_CONFIGURATION.md) and [TASK_5_REPORT.md](TASK_5_REPORT.md).
