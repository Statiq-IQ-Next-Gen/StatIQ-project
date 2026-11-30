# Database reconciliation — Task 3

**Checked:** 30 November 2026. Local metadata inspection is read-only.

## Task 4 production note

Production Railway schema remains unknown. A separately authorized private diagnostic function used the existing Railway MySQL URL reference, but the TLS handshake failed because the self-signed certificate chain was not trusted. Security review rejected disabling certificate verification; the temporary function was deleted. No production SQL query or schema inspection succeeded. Existing local inventory results below are not evidence about Railway production.

## Sources and result

| Source | Finding |
|---|---|
| Canonical root schema | 91 MySQL tables in `src/db/schema/index.ts` |
| API runtime schema | 51 MySQL table definitions; shared table columns reconciled to the root definitions |
| Local `statiq_ai` | 63 tables, no database-only tables, 28 canonical tables physically absent |
| Railway MySQL | Not queried from an authorized Railway runtime; physical table state is unknown |
| Canonical migration | Fresh-install migrations contain the 91 canonical tables; not applied to either database |
| Legacy histories | Root and API PostgreSQL journals retained as historical artifacts and not used by the canonical runner |

The local server reported version `26.7.0` with server comment `MySQL Community Server - GPL`. This does not match Railway's observed MySQL `8.4.13`; the local result cannot stand in for a Railway compatibility check. The local schema has no canonical Drizzle history table and no migration ownership marker. The canonical runner therefore refuses to migrate it.

## The 28 previously reported gaps

Every row below is defined in the root canonical schema. “API” indicates whether the API runtime schema also defines the table. All rows are physically absent from local `statiq_ai`; Railway availability is unknown. The generated fresh-install migration covers each table but has not been run. Since the local database lacks these objects, they are classified as **missing physical table locally**, not missing ORM definition. No row data or identifiers were read.

| Table | Feature ownership | Root | API | Local | Railway | Fresh migration | Classification / resolution |
|---|---|---:|---:|---:|---:|---:|---|
| `assignment_activity_logs` | Assignments | Yes | No | Missing | Unknown | Yes | Missing physical table locally; preserve name and create only through reviewed migration |
| `assignment_allocations` | Assignments | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `assignment_submissions` | Assignments | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `assignments` | Assignments | Yes | Yes | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `attendance_correction_requests` | Attendance | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `attendance_policies` | Attendance | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `attendance_status_history` | Attendance | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `cohort_attendance` | Attendance | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `session_attendance` | Attendance | Yes | Yes | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `training_sessions` | Attendance / scheduling | Yes | Yes | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `certificate_approval_history` | Certification | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `certificate_eligibility_rules` | Certification | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `certificate_templates` | Certification | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `certificate_verification_logs` | Certification | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `certificates` | Certification | Yes | Yes | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `cohort_activity_logs` | Cohorts | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `cohort_assessments` | Cohorts | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `cohort_courses` | Cohorts | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `cohort_members` | Cohorts | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `cohorts` | Cohorts | Yes | Yes | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `intervention_activities` | Interventions | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `intervention_activity_progress` | Interventions | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `intervention_status_history` | Interventions | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `intervention_verifications` | Interventions | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `training_interventions` | Interventions | Yes | Yes | Missing | Unknown | Yes | Missing physical table locally; shared API columns aligned; same resolution |
| `notifications` | Notifications | Yes | Yes | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `trainer_announcements` | Trainer communications | Yes | No | Missing | Unknown | Yes | Missing physical table locally; same resolution |
| `training_schedules` | Scheduling | Yes | Yes | Missing | Unknown | Yes | Missing physical table locally; same resolution |

## Contract differences and limits

The API previously differed from the root contract in four places: `users` lacked seven root columns; `training_interventions` lacked 22 root columns; `unitdata_files.format` used `varchar(50)` in the API versus `varchar(20)` in root; and tutor messages used `source_metadata` versus `metadata`. The API schemas and tutor queries were aligned to the root names and widths. Root `unitdata_files.format` was widened to `varchar(50)` to match the existing local physical definition; migration `0001` applies that widening after a fresh baseline.

The canonical root schema declares **zero foreign-key constraints**. Drizzle relation declarations are query metadata and do not create database foreign keys. Local metadata also showed zero physical foreign keys. No constraints were invented because orphan checks and application ownership have not been verified. Index, type, default, collation, engine, and constraint equivalence are not proven by the current `db:validate`; it currently enforces table/column presence only.

No tables were created, renamed, dropped, or altered. No Railway inventory or data-preservation claim is made.
# Task 5 production reconciliation status (30 November 2026)

No Railway reconciliation was run. The server CA chain validates, but its server certificate has no SAN for `mysql.railway.internal`; strict TLS identity validation therefore blocks every SQL operation. Production table/column counts and ownership state remain unknown. Preserve the existing volume and do not run setup, repair, seed, push, or migration commands until the read-only inventory, backup, and reviewed plan gates pass. See [TASK_5_REPORT.md](TASK_5_REPORT.md).
