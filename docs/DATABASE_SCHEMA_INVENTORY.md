# Database schema inventory

**Inspection date:** 30 November 2026
**Target:** Local MySQL database `statiq_ai` on `127.0.0.1:3306`
**Scope:** Read-only metadata comparison of the root Drizzle schema with `INFORMATION_SCHEMA`/`SHOW TABLES`. No row values or counts were queried.

This inventory describes only the local database. Railway production was not inventoried: an explicitly authorized, private diagnostic reached a TLS certificate verification error before any SQL query completed. See [TASK_4_REPORT.md](TASK_4_REPORT.md). Do not treat the local server's version or table counts as production facts.

## Summary

| Check | Result |
|---|---:|
| Tables present in MySQL | 63 |
| Tables defined by root `src/db/schema` | 91 |
| Expected tables missing in MySQL | 28 |
| Tables in MySQL but absent from root Drizzle schema | 0 |
| Expected column names absent from existing tables | 0 reported |

The prior column check compared only schema-defined column names against database column names for tables that exist. Task 3 reconciliation also inventoried column/index/FK metadata but does not establish equivalence of types, defaults, nullability, keys, collation, engines, or orphaned relationships. The current `db:validate` still enforces table/column presence only. Those checks remain required before migration design.

## Existing tables

`activities`, `activity_competencies`, `ai_interactions`, `assessment_answers`, `assessment_attempts`, `assessment_integrity_events`, `assessment_questions`, `assessments`, `career_goals`, `competencies`, `competency_categories`, `course_competencies`, `courses`, `data_source_registry`, `data_sync_logs`, `datagovin_records`, `datagovin_resources`, `dataset_records`, `datasets`, `departments`, `document_chunks`, `document_embeddings`, `documents`, `email_verifications`, `employee_competencies`, `employees`, `enrollments`, `esankhyiki_datasets`, `esankhyiki_indicators`, `integration_sync_logs`, `job_roles`, `learner_profiles`, `learner_skills`, `learning_preferences`, `learning_progress`, `login_attempts`, `mospi_dataset_syncs`, `mospi_datasets`, `mospi_statistical_records`, `mospi_wpi_records`, `organizations`, `password_reset_tokens`, `programme_competencies`, `questions`, `recommendations`, `role_competencies`, `roles`, `sessions`, `training_programmes`, `translation_cache`, `tutor_conversations`, `tutor_messages`, `unitdata_access_logs`, `unitdata_activity_logs`, `unitdata_assignments`, `unitdata_datasets`, `unitdata_download_logs`, `unitdata_files`, `unitdata_search_logs`, `user_profiles`, `user_roles`, `users`.

## Tables expected by root schema but missing from MySQL

| Area | Missing tables |
|---|---|
| Assignments | `assignment_activity_logs`, `assignment_allocations`, `assignment_submissions`, `assignments` |
| Attendance | `attendance_correction_requests`, `attendance_policies`, `attendance_status_history`, `cohort_attendance`, `session_attendance`, `training_sessions` |
| Certifications | `certificate_approval_history`, `certificate_eligibility_rules`, `certificate_templates`, `certificate_verification_logs`, `certificates` |
| Cohorts | `cohort_activity_logs`, `cohort_assessments`, `cohort_courses`, `cohort_members`, `cohorts` |
| Interventions | `intervention_activities`, `intervention_activity_progress`, `intervention_status_history`, `intervention_verifications`, `training_interventions` |
| Scheduling and notifications | `notifications`, `trainer_announcements`, `training_schedules` |

All 28 are present in root Drizzle and the fresh canonical migration, and absent from local MySQL. Railway presence is unknown. See [DATABASE_RECONCILIATION.md](DATABASE_RECONCILIATION.md) for the table-by-table classification. Migrations were generated but not applied.

## Migration and schema-source findings

- Root `drizzle.config.ts` selects the MySQL dialect and `src/db/schema/index.ts` is its schema entry point.
- Root `drizzle/meta/_journal.json` records `dialect: "postgresql"` and two migrations. The corresponding SQL includes PostgreSQL-specific enum types, UUID defaults, JSONB/vector types, and PostgreSQL index syntax. Do not run this migration history against MySQL.
- `scripts/mysql_schema.sql` is a separate MySQL DDL source with a different table set from the current Drizzle schema and from the live database.
- `statiq-ai-backend/` has a separate Drizzle config, schema, migration directory, and package. It also selects MySQL, but its migration history must be reconciled independently if that package is retained.
- Task 3 designates root `drizzle/mysql/` as the only active migration history; the API delegates migration/status operations to root.
- Root `docker-compose.yml` starts PostgreSQL on port 5433, while the root app's DB client uses `mysql2`; the root README also still describes PostgreSQL. The actual product runtime/database ownership is unresolved.

## Inspection commands

- `node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/compare-schema.ts`
- `node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/check-columns.ts`

Both scripts used here execute `SHOW TABLES` and read `INFORMATION_SCHEMA` metadata only. The separate `scripts/inspect-db.ts` was not used because it also queries per-table row counts, which were outside this schema-only inventory scope.

## Required follow-up

1. Confirm the supported app process and one authoritative MySQL schema/migration source.
2. Extend the inventory to compare all columns and constraints, keys, indexes, engines, and collations for every table.
3. Review dependencies and existing identifiers before planning a forward migration for the 28 missing tables.
4. Verify backup/recovery on an authorized development copy and rehearse the migration there before considering an apply operation.
# Task 5 production status (30 November 2026)

The authorized production schema inventory is still pending. Strict MySQL hostname verification cannot validate the live certificate for `mysql.railway.internal`; no production SQL query or INFORMATION_SCHEMA read was completed. Do not treat local schema definitions or prior local MySQL inventory as evidence of Railway's physical schema. Continue only after an approved hostname-compatible server certificate is available. See [TASK_5_REPORT.md](TASK_5_REPORT.md).
