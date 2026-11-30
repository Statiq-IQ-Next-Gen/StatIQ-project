import mysql from "mysql2/promise";
import { mysqlConnectionOptions } from "../src/db/mysql-tls";

async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL must be provided explicitly; no fallback credentials are allowed.");

  const connection = await mysql.createConnection(mysqlConnectionOptions(dbUrl));

  const [dbNameRows]: any = await connection.query("SELECT DATABASE() as db");
  const currentDb = dbNameRows[0]?.db;
  console.log("\nCurrent Database:", currentDb);

  const [tables]: any = await connection.query("SHOW TABLES");
  console.log(`\nFound ${tables.length} tables in database \`${currentDb}\`:`);
  
  const tableNames: string[] = [];
  for (const row of tables) {
    const tableName = Object.values(row)[0] as string;
    tableNames.push(tableName);
  }
  tableNames.sort();
  console.log(tableNames.join(", "));

  const [columns]: any = await connection.query(`
    SELECT 
      TABLE_NAME, 
      COLUMN_NAME, 
      COLUMN_TYPE, 
      IS_NULLABLE, 
      COLUMN_DEFAULT,
      COLUMN_KEY
    FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
    ORDER BY TABLE_NAME, ORDINAL_POSITION
  `);

  console.log(`\nTotal columns across all tables: ${columns.length}`);

  // Row counts for each table
  console.log("\nRow counts per table:");
  for (const t of tableNames) {
    try {
      const [countRows]: any = await connection.query(`SELECT COUNT(*) as cnt FROM \`${t}\``);
      console.log(` - ${t}: ${countRows[0]?.cnt} rows`);
    } catch (err: any) {
      console.log(` - ${t}: error reading count (${err.message})`);
    }
  }

  await connection.end();
}

main().catch((err) => {
  console.error("Database inspection error:", err);
  process.exit(1);
});
