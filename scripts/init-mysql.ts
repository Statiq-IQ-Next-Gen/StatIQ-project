import mysql from "mysql2/promise";
import { mysqlConnectionOptions } from "../src/db/mysql-tls";

async function init() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL must be provided explicitly.");
  
  // Parse connection URL
  const parsed = new URL(dbUrl);
  const host = parsed.hostname || "127.0.0.1";
  const port = parseInt(parsed.port || "3306", 10);
  const user = parsed.username || "root";
  const password = parsed.password ? decodeURIComponent(parsed.password) : "";
  const database = (parsed.pathname || "/statiq_ai").replace(/^\//, "") || "statiq_ai";

  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error("db:init only creates a database on loopback. Use the reviewed migration workflow for remote servers.");
  }

  try {
    const connection = await mysql.createConnection({
      ...mysqlConnectionOptions(dbUrl),
      host,
      port,
      user,
      password,
      database: undefined,
    });

    console.log(`Creating local database \`${database}\` if it does not exist...`);
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );

    console.log(`Database \`${database}\` is ready.`);
    await connection.end();
  } catch (error: any) {
    if (error.code === "ECONNREFUSED") {
      console.error("\n❌ Could not connect to MySQL server on port 3306.");
      console.error("Please make sure the MySQL service is running on your machine.");
      console.error("To start it in an Administrator PowerShell, run:\n   net start MySQL267\n");
    } else {
      console.error("MySQL Init Error:", error.message || error);
    }
    process.exit(1);
  }
}

init();
