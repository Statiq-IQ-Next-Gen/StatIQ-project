import mysql from "mysql2/promise";
import * as schema from "../src/db/schema";
import { getTableName, is } from "drizzle-orm";
import { MySqlTable } from "drizzle-orm/mysql-core";
import { mysqlConnectionOptions } from "../src/db/mysql-tls";

async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL must be provided explicitly; no fallback credentials are allowed.");
  const connection = await mysql.createConnection(mysqlConnectionOptions(dbUrl));

  const [dbNameRows]: any = await connection.query("SELECT DATABASE() as db");
  const currentDb = dbNameRows[0]?.db;

  // 1. Get all tables in MySQL
  const [dbTables]: any = await connection.query("SHOW TABLES");
  const mysqlTableNames = new Set<string>();
  for (const row of dbTables) {
    mysqlTableNames.add(Object.values(row)[0] as string);
  }

  // 2. Get all tables in Drizzle schema
  const drizzleTables: Record<string, MySqlTable> = {};
  for (const [key, val] of Object.entries(schema)) {
    if (is(val, MySqlTable)) {
      const tableName = getTableName(val);
      drizzleTables[tableName] = val;
    }
  }

  console.log(`\n======================================================`);
  console.log(`DATABASE AUDIT: ${currentDb}`);
  console.log(`MySQL tables count: ${mysqlTableNames.size}`);
  console.log(`Drizzle defined tables count: ${Object.keys(drizzleTables).length}`);
  console.log(`======================================================\n`);

  // Category A: Existing in MySQL and in Drizzle
  const existingAndMatching: string[] = [];
  // Category B: Defined in Drizzle schema but MISSING in MySQL
  const missingInMysql: string[] = [];
  // Category C: In MySQL but not in Drizzle schema (legacy or extra tables)
  const extraInMysql: string[] = [];

  for (const [tableName, tableObj] of Object.entries(drizzleTables)) {
    if (mysqlTableNames.has(tableName)) {
      existingAndMatching.push(tableName);
    } else {
      missingInMysql.push(tableName);
    }
  }

  for (const tableName of mysqlTableNames) {
    if (!drizzleTables[tableName]) {
      extraInMysql.push(tableName);
    }
  }

  console.log(`[A] Existing and matching tables (${existingAndMatching.length}):`);
  console.log(existingAndMatching.sort().join(", "));

  console.log(`\n[B] MISSING in MySQL (${missingInMysql.length} tables):`);
  console.log(missingInMysql.sort().join("\n"));

  console.log(`\n[C] In MySQL but not in Drizzle schema (${extraInMysql.length} tables):`);
  console.log(extraInMysql.sort().join(", "));

  // Inspect columns for existing tables
  console.log(`\n======================================================`);
  console.log(`COLUMN INSPECTION FOR MISSING TABLES`);
  console.log(`======================================================\n`);
  for (const tableName of missingInMysql) {
    const tableObj = drizzleTables[tableName];
    // Drizzle table columns:
    const cols = Object.keys((tableObj as any)[Symbol.for("drizzle:Columns")] || {});
    console.log(`Table \`${tableName}\` (${cols.length} columns defined in schema):`);
    console.log(`  Columns: ${cols.join(", ")}`);
  }

  await connection.end();
}

main().catch((err) => {
  console.error("Audit error:", err);
  process.exit(1);
});
