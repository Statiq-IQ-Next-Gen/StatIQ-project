#!/usr/bin/env node
// Administrator-only CLI, never exposed as an HTTP route. Verify account ownership first.
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";
import { hash } from "bcryptjs";
import { mysqlConnectionOptions } from "../src/db/mysql-tls.ts";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes("@") || process.argv.length !== 3 || process.stdin.isTTY) {
  console.error("Usage: pass a new password securely via stdin to node scripts/reset-user-password.mjs <verified-email>.");
  process.exit(1);
}
const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
  console.error("New password must be at least 12 characters and at most 72 UTF-8 bytes.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required. Run from the authorized application environment.");
  process.exit(1);
}

let connection;
try {
  connection = await mysql.createConnection(mysqlConnectionOptions(process.env.DATABASE_URL));
  const passwordHash = await hash(password, 12);
  await connection.beginTransaction();
  const [users] = await connection.execute(
    "SELECT id, status, is_active FROM users WHERE email = ? FOR UPDATE",
    [email],
  );
  if (users.length !== 1 || users[0].status !== "ACTIVE" || !users[0].is_active) {
    throw new Error("Exactly one active account is required.");
  }
  const userId = users[0].id;
  const [result] = await connection.execute(
    "UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [passwordHash, userId],
  );
  if (result.affectedRows !== 1) throw new Error("Password update did not affect exactly one user.");
  await connection.execute("DELETE FROM sessions WHERE user_id = ?", [userId]);
  await connection.commit();
  console.log("Password reset successfully; existing sessions revoked.");
} catch {
  if (connection) await connection.rollback().catch(() => {});
  console.error("Password reset failed; no success confirmed. Verify the account and database connection.");
  process.exitCode = 1;
} finally {
  if (connection) await connection.end().catch(() => {});
}
