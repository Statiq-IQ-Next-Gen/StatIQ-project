import mysql from "mysql2/promise";

async function init() {
  const dbUrl = process.env.DATABASE_URL || "mysql://root:123ewq@127.0.0.1:3306/statiq_ai";
  
  // Parse connection URL
  const parsed = new URL(dbUrl);
  const host = parsed.hostname || "127.0.0.1";
  const port = parseInt(parsed.port || "3306", 10);
  const user = parsed.username || "root";
  const password = parsed.password ? decodeURIComponent(parsed.password) : "";
  const database = (parsed.pathname || "/statiq_ai").replace(/^\//, "") || "statiq_ai";

  console.log(`Connecting to MySQL server at ${host}:${port} as ${user}...`);

  try {
    const connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
    });

    console.log(`Creating database \`${database}\` if it does not exist...`);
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
