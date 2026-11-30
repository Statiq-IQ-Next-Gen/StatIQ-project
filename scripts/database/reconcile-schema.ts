import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import { getTableConfig, MySqlTable } from "drizzle-orm/mysql-core";
import { is } from "drizzle-orm";
import * as rootSchema from "../../src/db/schema";
import * as backendSchema from "../../statiq-ai-backend/src/db/schema";
import { mysqlConnectionOptions } from "../../src/db/mysql-tls";

type Row = RowDataPacket & Record<string, unknown>;

function collectTables(namespace: Record<string, unknown>) {
  const result = new Map<string, ReturnType<typeof getTableConfig>>();
  for (const value of Object.values(namespace) as unknown[]) {
    if (is(value, MySqlTable)) {
      const config = getTableConfig(value);
      result.set(config.name, config);
    }
  }
  return result;
}

function collectOwners() {
  const result = new Map<string, string>();
  for (const name of collectTables(rootSchema).keys()) result.set(name, "src/db/schema/index.ts");
  return result;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL must be supplied explicitly.");
  const connection = await mysql.createConnection(mysqlConnectionOptions(url));
  try {
    const root = collectTables(rootSchema);
    const backend = collectTables(backendSchema);
    const owners = collectOwners();
    const [databaseRows] = await connection.query<Row[]>(
      "SELECT DATABASE() AS databaseName, VERSION() AS serverVersion, @@version_comment AS serverComment",
    );
    const [tableRows] = await connection.query<Row[]>(
      "SELECT TABLE_NAME AS tableName FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'",
    );
    const [columnRows] = await connection.query<Row[]>(
      `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName, COLUMN_TYPE AS columnType,
              IS_NULLABLE AS isNullable, COLUMN_DEFAULT AS columnDefault, COLUMN_KEY AS columnKey,
              EXTRA AS extra, ORDINAL_POSITION AS ordinalPosition
         FROM information_schema.columns WHERE TABLE_SCHEMA = DATABASE()
        ORDER BY TABLE_NAME, ORDINAL_POSITION`,
    );
    const [indexRows] = await connection.query<Row[]>(
      `SELECT TABLE_NAME AS tableName, INDEX_NAME AS indexName, NON_UNIQUE AS nonUnique,
              SEQ_IN_INDEX AS sequenceNumber, COLUMN_NAME AS columnName
         FROM information_schema.statistics WHERE TABLE_SCHEMA = DATABASE()
        ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX`,
    );
    const [foreignKeyRows] = await connection.query<Row[]>(
      `SELECT TABLE_NAME AS tableName, CONSTRAINT_NAME AS constraintName, COLUMN_NAME AS columnName,
              REFERENCED_TABLE_NAME AS referencedTable, REFERENCED_COLUMN_NAME AS referencedColumn
         FROM information_schema.key_column_usage WHERE TABLE_SCHEMA = DATABASE()
           AND REFERENCED_TABLE_NAME IS NOT NULL
        ORDER BY TABLE_NAME, CONSTRAINT_NAME, ORDINAL_POSITION`,
    );

    const physical = new Set(tableRows.map((row) => String(row.tableName)));
    const apiContractDifferences = [...backend.entries()].flatMap(([name, api]) => {
      const canonical = root.get(name);
      if (!canonical) return [{ table: name, kind: "table-missing-from-root" }];
      const canonicalColumns = new Map(canonical.columns.map((column) => [column.name, column.getSQLType()]));
      const apiColumns = new Map(api.columns.map((column) => [column.name, column.getSQLType()]));
      const differences = [
        ...[...canonicalColumns.keys()].filter((column) => !apiColumns.has(column)).map((column) => `API missing column ${column}`),
        ...[...apiColumns.keys()].filter((column) => !canonicalColumns.has(column)).map((column) => `API extra column ${column}`),
        ...[...apiColumns.entries()].filter(([column, type]) => canonicalColumns.has(column) && canonicalColumns.get(column) !== type)
          .map(([column, type]) => `type ${column}: root=${canonicalColumns.get(column)}, api=${type}`),
      ];
      return differences.length ? [{ table: name, kind: "column-contract", differences }] : [];
    });
    const matrix = [...root.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, config]) => {
      const actualColumns = columnRows.filter((row) => row.tableName === name);
      const expectedColumns = new Set(config.columns.map((column) => column.name));
      const physicalColumnNames = new Set(actualColumns.map((row) => String(row.columnName)));
      return {
        table: name,
        ownerModule: owners.get(name) ?? "unmapped",
        rootSchema: "yes",
        backendSchema: backend.has(name) ? "yes" : "no",
        localDatabase: physical.has(name) ? "yes" : "no",
        mysqlMigrationCoverage: "new canonical migration only; prior journals are PostgreSQL dialect",
        definedColumns: config.columns.length,
        missingPhysicalColumns: physical.has(name)
          ? [...expectedColumns].filter((column) => !physicalColumnNames.has(column))
          : "table absent",
        extraPhysicalColumns: physical.has(name)
          ? [...physicalColumnNames].filter((column) => !expectedColumns.has(column))
          : "table absent",
        localColumns: actualColumns,
        localIndexes: indexRows.filter((row) => row.tableName === name),
        localForeignKeys: foreignKeyRows.filter((row) => row.tableName === name),
        declaredForeignKeyCount: config.foreignKeys.length,
      declaredIndexNames: [
        ...config.indexes.map((index) => index.config.name),
        ...config.uniqueConstraints.map((constraint) => constraint.name),
      ],
      };
    });

    const conciseMatrix = matrix.map((item) => ({
      table: item.table,
      ownerModule: item.ownerModule,
      backendSchema: item.backendSchema,
      localDatabase: item.localDatabase,
      definedColumns: item.definedColumns,
      missingPhysicalColumns: item.missingPhysicalColumns,
      extraPhysicalColumns: item.extraPhysicalColumns,
      physicalIndexNames: [...new Set(item.localIndexes.map((row) => String(row.indexName)))],
      declaredIndexNames: item.declaredIndexNames,
      physicalForeignKeyCount: item.localForeignKeys.length,
      declaredForeignKeyCount: item.declaredForeignKeyCount,
    }));
    if (process.argv.includes("--contracts")) {
      console.log(JSON.stringify({ summary: { rootTables: root.size, backendTables: backend.size }, apiSchemaContractDifferences: apiContractDifferences }, null, 2));
      return;
    }
    console.log(JSON.stringify({
      database: databaseRows[0]?.databaseName,
      serverVersion: databaseRows[0]?.serverVersion,
      serverComment: databaseRows[0]?.serverComment,
      summary: {
        rootTables: root.size,
        backendTables: backend.size,
        physicalTables: physical.size,
        missingPhysicalTables: [...root.keys()].filter((name) => !physical.has(name)),
        tablesNotDefinedInRoot: [...physical].filter((name) => !root.has(name)),
        rootTablesWithNoDeclaredForeignKeys: [...root.entries()].filter(([, config]) => config.foreignKeys.length === 0).length,
        apiSchemaContractDifferences: apiContractDifferences.length,
      },
      apiSchemaContractDifferences: apiContractDifferences,
      tables: process.argv.includes("--full")
        ? matrix
        : process.argv.includes("--missing")
          ? conciseMatrix.filter((item) => item.localDatabase === "no")
          : conciseMatrix,
    }, null, 2));
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error("Read-only schema reconciliation failed:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
