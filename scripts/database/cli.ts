import { readdir } from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { getTableName, is } from "drizzle-orm";
import { MySqlTable, getTableConfig } from "drizzle-orm/mysql-core";
import * as schema from "../../src/db/schema";

type MetadataRow = RowDataPacket & Record<string, unknown>;

function databaseUrl() {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error("DATABASE_URL must be supplied by the runtime environment.");
  const parsed = new URL(value);
  if (parsed.protocol !== "mysql:" && parsed.protocol !== "mysql2:") {
    throw new Error("DATABASE_URL must use the MySQL protocol.");
  }
  return value;
}

const tables = (Object.values(schema) as unknown[]).flatMap((value) =>
  is(value, MySqlTable) ? [getTableConfig(value)] : [],
);
const canonical = new Map(tables.map((table) => [table.name, table]));

async function withConnection<T>(fn: (connection: mysql.Connection) => Promise<T>) {
  const connection = await mysql.createConnection(databaseUrl());
  try {
    return await fn(connection);
  } finally {
    await connection.end();
  }
}

async function databaseTables(connection: mysql.Connection) {
  const [rows] = await connection.query<MetadataRow[]>(
    "SELECT TABLE_NAME AS tableName FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME",
  );
  return rows.map((row) => String(row.tableName));
}

async function readColumns(connection: mysql.Connection) {
  const [rows] = await connection.query<MetadataRow[]>(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName, COLUMN_TYPE AS columnType,
            IS_NULLABLE AS isNullable, COLUMN_DEFAULT AS columnDefault, COLUMN_KEY AS columnKey,
            EXTRA AS extra, ORDINAL_POSITION AS ordinalPosition
       FROM information_schema.columns
      WHERE TABLE_SCHEMA = DATABASE()
      ORDER BY TABLE_NAME, ORDINAL_POSITION`,
  );
  return rows;
}

async function health() {
  await withConnection(async (connection) => {
    const started = Date.now();
    const [rows] = await connection.query<MetadataRow[]>(
      "SELECT 1 AS connectionOk, DATABASE() AS databaseName, VERSION() AS serverVersion",
    );
    const row = rows[0];
    if (Number(row?.connectionOk) !== 1 || !row?.databaseName) {
      throw new Error("SELECT 1 failed or no database is selected.");
    }
    console.log("MySQL health: PASS");
    console.log(`Database: ${String(row.databaseName)}`);
    console.log(`Server version: ${String(row.serverVersion)}`);
    console.log(`SELECT 1 latency: ${Date.now() - started} ms`);
  });
}

async function inventory() {
  await withConnection(async (connection) => {
    const [dbRows] = await connection.query<MetadataRow[]>("SELECT DATABASE() AS databaseName, VERSION() AS serverVersion");
    const db = dbRows[0];
    const names = await databaseTables(connection);
    const columns = await readColumns(connection);
    const [indexes] = await connection.query<MetadataRow[]>(
      `SELECT TABLE_NAME AS tableName, INDEX_NAME AS indexName, NON_UNIQUE AS nonUnique,
              SEQ_IN_INDEX AS sequenceNumber, COLUMN_NAME AS columnName, INDEX_TYPE AS indexType
         FROM information_schema.statistics
        WHERE TABLE_SCHEMA = DATABASE()
        ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX`,
    );
    const [foreignKeys] = await connection.query<MetadataRow[]>(
      `SELECT TABLE_NAME AS tableName, CONSTRAINT_NAME AS constraintName,
              COLUMN_NAME AS columnName, REFERENCED_TABLE_NAME AS referencedTable,
              REFERENCED_COLUMN_NAME AS referencedColumn, ORDINAL_POSITION AS ordinalPosition
         FROM information_schema.key_column_usage
        WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL
        ORDER BY TABLE_NAME, CONSTRAINT_NAME, ORDINAL_POSITION`,
    );
    console.log(JSON.stringify({
      database: db?.databaseName,
      serverVersion: db?.serverVersion,
      tableCount: names.length,
      canonicalTableCount: canonical.size,
      tables: names.map((name) => ({
        name,
        columns: columns.filter((column) => column.tableName === name),
        indexes: indexes.filter((index) => index.tableName === name),
        foreignKeys: foreignKeys.filter((key) => key.tableName === name),
      })),
    }, null, 2));
  });
}

async function differences(connection: mysql.Connection) {
  const names = new Set((await databaseTables(connection)).filter((name) =>
    name !== "__drizzle_migrations" && name !== "statiq_migration_control",
  ));
  const actualColumns = await readColumns(connection);
  const missingTables = [...canonical.keys()].filter((name) => !names.has(name));
  const extraTables = [...names].filter((name) => !canonical.has(name));
  const missingColumns: string[] = [];
  const extraColumns: string[] = [];

  for (const [tableName, table] of canonical) {
    if (!names.has(tableName)) continue;
    const physical = new Set(actualColumns
      .filter((column) => column.tableName === tableName)
      .map((column) => String(column.columnName)));
    const expected = new Set(table.columns.map((column) => column.name));
    for (const column of expected) if (!physical.has(column)) missingColumns.push(`${tableName}.${column}`);
    for (const column of physical) if (!expected.has(column)) extraColumns.push(`${tableName}.${column}`);
  }
  return { missingTables, extraTables, missingColumns, extraColumns };
}

async function validate() {
  await withConnection(async (connection) => {
    const diff = await differences(connection);
    console.log(JSON.stringify(diff, null, 2));
    if (Object.values(diff).some((items) => items.length > 0)) {
      process.exitCode = 1;
      console.error("Schema validation: FAIL; see differences above. Types, defaults, indexes and constraints require separate review.");
      return;
    }
    console.log("Schema table/column presence: PASS. This check does not prove type, default, index, or constraint equivalence.");
  });
}

async function status() {
  await withConnection(async (connection) => {
    const [rows] = await connection.query<MetadataRow[]>(
      "SELECT TABLE_NAME AS tableName FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '__drizzle_migrations'",
    );
    if (!rows.length) {
      console.log("Canonical migration state: NOT INITIALIZED (__drizzle_migrations is absent)");
      return;
    }
    const [controlTable] = await connection.query<MetadataRow[]>(
      "SELECT TABLE_NAME AS tableName FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'statiq_migration_control'",
    );
    const [ownerRows] = controlTable.length
      ? await connection.query<MetadataRow[]>("SELECT owner, initialized_at AS initializedAt FROM statiq_migration_control WHERE id = 'canonical-mysql-v1'")
      : [[] as MetadataRow[]];
    const [migrations] = await connection.query<MetadataRow[]>(
      "SELECT id, hash, created_at AS createdAt FROM __drizzle_migrations ORDER BY id",
    );
    console.log(JSON.stringify({
      state: ownerRows.length ? "canonical" : "UNVERIFIED_HISTORY",
      owner: ownerRows[0]?.owner,
      initializedAt: ownerRows[0]?.initializedAt,
      appliedMigrations: migrations,
    }, null, 2));
  });
}

async function plan() {
  const files = (await readdir(path.resolve("drizzle/mysql"))).filter((name) => name.endsWith(".sql")).sort();
  await withConnection(async (connection) => {
    const diff = await differences(connection);
    console.log(JSON.stringify({ migrationFiles: files, schemaDiff: diff }, null, 2));
    console.log("Plan only: no SQL was executed. Existing schema drift needs a reviewed migration; db:plan never infers destructive changes.");
  });
}

async function runMigrations() {
  await withConnection(async (connection) => {
    const names = await databaseTables(connection);
    const hasOwnerTable = names.includes("statiq_migration_control");
    let hasCanonicalMarker = false;
    if (hasOwnerTable) {
      const [owners] = await connection.query<MetadataRow[]>(
        "SELECT owner FROM statiq_migration_control WHERE id = 'canonical-mysql-v1'",
      );
      hasCanonicalMarker = owners[0]?.owner === "StatIQ root MySQL Drizzle migrations";
    }
    if (names.length > 0 && !hasCanonicalMarker) {
      throw new Error(`Refusing to migrate or baseline a non-empty database (${names.length} tables found) without the canonical ownership marker. Use db:plan and reconcile it first.`);
    }
    const [lockRows] = await connection.query<MetadataRow[]>(
      "SELECT GET_LOCK('statiq-ai-canonical-migrations', 30) AS acquired",
    );
    if (Number(lockRows[0]?.acquired) !== 1) throw new Error("Could not acquire the canonical migration lock.");
    try {
      const db = drizzle({ client: connection });
      await migrate(db, { migrationsFolder: path.resolve("drizzle/mysql") });
      const postMigrationDiff = await differences(connection);
      if (Object.values(postMigrationDiff).some((items) => items.length > 0)) {
        throw new Error(`Post-migration schema validation failed: ${JSON.stringify(postMigrationDiff)}`);
      }
      await connection.query(
        `CREATE TABLE IF NOT EXISTS statiq_migration_control (
          id VARCHAR(64) NOT NULL PRIMARY KEY,
          owner VARCHAR(128) NOT NULL,
          initialized_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`,
      );
      await connection.query(
        "INSERT INTO statiq_migration_control (id, owner) VALUES ('canonical-mysql-v1', 'StatIQ root MySQL Drizzle migrations') ON DUPLICATE KEY UPDATE owner = 'StatIQ root MySQL Drizzle migrations'",
      );
      console.log("Canonical MySQL migrations applied successfully.");
    } finally {
      await connection.query("SELECT RELEASE_LOCK('statiq-ai-canonical-migrations')");
    }
  });
}

async function repair() {
  console.log("Repair runs in dry-run mode only.");
  await plan();
  console.log("No automatic repair is available. Convert reviewed drift into a forward-only migration and run it through db:migrate.");
}

async function refuseUnsafeCommand(command: string) {
  throw new Error(`${command} is disabled: use db:plan and reviewed canonical MySQL migrations. No schema changes were made.`);
}

const command = process.argv[2];
const commands: Record<string, () => Promise<void>> = {
  health,
  inventory,
  validate,
  plan,
  migrate: runMigrations,
  status,
  repair,
  push: () => refuseUnsafeCommand("db:push"),
  setup: () => refuseUnsafeCommand("db:setup"),
};

if (!command || !commands[command]) {
  console.error("Usage: npm run db:<health|inventory|validate|plan|migrate|status|repair>");
  process.exitCode = 2;
} else {
  commands[command]().catch((error: unknown) => {
    console.error(`Database ${command} failed:`, error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  });
}
