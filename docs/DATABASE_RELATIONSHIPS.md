# Database relationships and constraints

## Verified state

The canonical root Drizzle MySQL schema currently declares zero foreign keys. That is an application-schema fact; it does not establish the physical foreign-key count in either local MySQL or Railway. Local metadata review was read-only. Railway production metadata was not retrieved because TLS peer verification failed before a query completed.

Task 3 reconciliation aligns shared API table and column contracts with the root schema. It does not prove relational integrity, identify production orphan records, or establish that adding constraints would be safe.

## Design and migration gate

Do not add cascading deletes or apply FK DDL until the physical production schema and relevant parent/child records have been inventoried. For each proposed relationship, document the owning entity, key type and nullability, uniqueness, delete/update behavior, and expected handling of existing orphan rows. Prefer explicit application workflows for business deletion where cascades could remove user records. Test forward-only DDL and rollback-by-restore on a disposable MySQL copy before proposing a production migration.

Current production FK count: **unknown**. No FK migration has been applied.
