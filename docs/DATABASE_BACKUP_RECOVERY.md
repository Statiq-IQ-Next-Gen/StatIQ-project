# Database backup and recovery status

## Current evidence

- Railway MySQL is live with the existing 5 GB `mysql-volume` mounted at `/var/lib/mysql`.
- Backup schedules, backup artifacts, restore points, and a successful restore rehearsal were not verified.
- No Railway production database write or migration was performed during Task 4.
- The CI rehearsal preserved a synthetic row across repeat migration in disposable MySQL 8.4.13. It is not a production backup or restore test.

## Required before production migration

1. Verify an automated Railway backup/restore point for the existing MySQL volume and document its timestamp and retention.
2. Restore a backup into a disposable isolated MySQL service and verify login, schema inventory, and representative application-level reads without exposing production records.
3. Record recovery time and recovery point expectations, and identify who can initiate a restore.
4. Treat MySQL DDL as potentially partially committed. Recover an interrupted migration by restoring the verified backup and applying a corrected forward migration; do not invent migration history or drop/recreate the production database.

Backup/recovery acceptance remains **not verified**. No production migration is authorized by these notes.
# Task 5 production backup status (30 November 2026)

The Railway backup-list request returned `INVALID_ARGUMENT`; this did not establish whether backups exist. No backup was created or restored, and no restore rehearsal is claimed. Before changing MySQL TLS/server configuration or applying any migration, confirm the existing volume's backup status through a supported Railway method and rehearse restore in isolated infrastructure. Do not perform a production restore as a test. See [TASK_5_REPORT.md](TASK_5_REPORT.md).
