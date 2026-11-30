import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "@/db/schema";
import { mysqlConnectionOptions } from "@/db/mysql-tls";

declare global {
  // eslint-disable-next-line no-var
  var __statiq_mysql_pool: mysql.Pool | undefined;
}

export function hasDb() {
  return Boolean(process.env.DATABASE_URL);
}

/** @deprecated Use hasDb() instead */
export function hasPostgres() {
  return hasDb();
}

export function getDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Set a MySQL connection URL in .env");
  }

  const pool = (global.__statiq_mysql_pool ??= mysql.createPool({
      ...mysqlConnectionOptions(process.env.DATABASE_URL),
      waitForConnections: true,
      connectionLimit: process.env.NODE_ENV === "production" ? 10 : 2,
      queueLimit: 0,
      connectTimeout: 10_000,
    }));

  return drizzle({ client: pool, schema, mode: "default" });
}
