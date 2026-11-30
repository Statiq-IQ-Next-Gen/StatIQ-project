import mysql from "mysql2/promise";
import * as schema from "../src/db/schema";
import { getTableName, is } from "drizzle-orm";
import { MySqlTable } from "drizzle-orm/mysql-core";
import { mysqlConnectionOptions } from "../src/db/mysql-tls";

async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL must be provided explicitly; no fallback credentials are allowed.");
  const connection = await mysql.createConnection(mysqlConnectionOptions(dbUrl));

  const [columns]: any = await connection.query(`
    SELECT 
      TABLE_NAME, 
      COLUMN_NAME, 
      COLUMN_TYPE, 
      IS_NULLABLE, 
      COLUMN_DEFAULT
    FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE()
  `);

  const mysqlColsByTable: Record<string, Set<string>> = {};
  for (const row of columns) {
    if (!mysqlColsByTable[row.TABLE_NAME]) {
      mysqlColsByTable[row.TABLE_NAME] = new Set();
    }
    mysqlColsByTable[row.TABLE_NAME].add(row.COLUMN_NAME);
  }

  const drizzleTables: Record<string, MySqlTable> = {};
  for (const [key, val] of Object.entries(schema)) {
    if (is(val, MySqlTable)) {
      const tableName = getTableName(val);
      drizzleTables[tableName] = val;
    }
  }

  console.log("Checking columns for existing 63 tables in MySQL...");
  let differencesFound = 0;

  for (const [tableName, tableObj] of Object.entries(drizzleTables)) {
    if (!mysqlColsByTable[tableName]) continue; // Table is missing entirely

    const schemaCols = (tableObj as any)[Symbol.for("drizzle:Columns")] || {};
    const missingCols: string[] = [];

    for (const [colKey, colObj] of Object.entries(schemaCols)) {
      const colName = (colObj as any).name;
      if (!mysqlColsByTable[tableName].has(colName)) {
        missingCols.push(`${colKey} (db: ${colName})`);
      }
    }

    if (missingCols.length > 0) {
      differencesFound++;
      console.log(`\nTable \`${tableName}\` is MISSING ${missingCols.length} columns in MySQL:`);
      console.log(`  ` + missingCols.join(", "));
    }
  }

  if (differencesFound === 0) {
    console.log("✅ All existing 63 tables have matching columns in MySQL!");
  }

  await connection.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
