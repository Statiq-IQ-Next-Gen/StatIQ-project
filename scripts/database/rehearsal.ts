import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import mysql from "mysql2/promise";
import { mysqlConnectionOptions } from "../../src/db/mysql-tls";

function rehearsalUrl() {
  if (process.env.CI_DATABASE_REHEARSAL !== "1" || process.env.CI !== "true") {
    throw new Error("Database rehearsal is restricted to the disposable GitHub Actions MySQL service.");
  }
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error("DATABASE_URL is required.");
  const parsed = new URL(value);
  if (!(["127.0.0.1", "localhost"].includes(parsed.hostname)) || parsed.pathname !== "/statiq_test") {
    throw new Error("Database rehearsal requires the isolated 127.0.0.1/statiq_test CI database.");
  }
  return parsed;
}

async function main() {
  const url = rehearsalUrl();
  const appDb = await mysql.createConnection(mysqlConnectionOptions(url.toString()));
  const probeDatabase = `statiq_existing_${randomUUID().replaceAll("-", "")}`;
  const serverUrl = new URL(url);
  serverUrl.pathname = "/";
  const server = await mysql.createConnection(mysqlConnectionOptions(serverUrl.toString()));
  try {
    const sentinelId = randomUUID();
    await appDb.execute(
      "INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)",
      [sentinelId, `${sentinelId}@example.invalid`, "synthetic-rehearsal-only", "LEARNER"],
    );
    execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/database/cli.ts", "migrate"], {
      cwd: process.cwd(),
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: url.toString() },
    });
    const [rows] = await appDb.execute<mysql.RowDataPacket[]>(
      "SELECT id, email FROM users WHERE id = ?",
      [sentinelId],
    );
    if (rows.length !== 1 || rows[0].email !== `${sentinelId}@example.invalid`) {
      throw new Error("Repeat migration did not preserve the synthetic user row.");
    }
    console.log("Repeat migration and synthetic data preservation: PASS");

    await server.execute(`CREATE DATABASE \`${probeDatabase}\``);
    await server.execute(`CREATE TABLE \`${probeDatabase}\`.\`preexisting_marker\` (id INT PRIMARY KEY)`);
    const existingUrl = new URL(url);
    existingUrl.pathname = `/${probeDatabase}`;
    let refusalOutput = "";
    try {
      execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/database/cli.ts", "migrate"], {
        cwd: process.cwd(),
        encoding: "utf8",
        env: { ...process.env, DATABASE_URL: existingUrl.toString() },
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      const result = error as { stdout?: string; stderr?: string };
      refusalOutput = `${result.stdout ?? ""}${result.stderr ?? ""}`;
    }
    if (!refusalOutput.includes("Refusing to migrate or baseline a non-empty database")) {
      throw new Error("Migration runner did not refuse an unowned non-empty database.");
    }
    const [probeTables] = await server.query<mysql.RowDataPacket[]>(
      "SELECT TABLE_NAME AS tableName FROM information_schema.tables WHERE TABLE_SCHEMA = ?",
      [probeDatabase],
    );
    if (probeTables.length !== 1 || probeTables[0].tableName !== "preexisting_marker") {
      throw new Error("Refused migration changed the unowned database schema.");
    }
    console.log("Unowned existing database refusal and preservation: PASS");
  } finally {
    await server.execute(`DROP DATABASE IF EXISTS \`${probeDatabase}\``);
    await appDb.end();
    await server.end();
  }
}

main().catch((error: unknown) => {
  console.error("Database rehearsal failed:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
