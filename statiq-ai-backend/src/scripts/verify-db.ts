import "dotenv/config";
import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import { mysqlConnectionOptions } from "../../../src/db/mysql-tls";

async function verify() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const connection = await mysql.createConnection(mysqlConnectionOptions(connectionString));

  try {
    const start = Date.now();
    const [metadataRows] = await connection.query<RowDataPacket[]>(
      "SELECT 1 AS connectionOk, DATABASE() AS databaseName, VERSION() AS serverVersion",
    );
    const metadata = metadataRows[0];
    const latencyMs = Date.now() - start;

    if (Number(metadata?.connectionOk) !== 1 || !metadata?.databaseName) {
      throw new Error("SELECT 1 failed or the connection did not select a database");
    }

    const [tableRows] = await connection.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS tableCount FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'",
    );

    console.log("MySQL connection: PASS");
    console.log(`Selected database: ${metadata.databaseName}`);
    console.log(`Server version: ${metadata.serverVersion}`);
    console.log(`SELECT 1 latency: ${latencyMs}ms`);
    console.log(`Base table count: ${Number(tableRows[0]?.tableCount ?? 0)}`);
  } catch (error) {
    console.error("Read-only database verification failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

verify();
