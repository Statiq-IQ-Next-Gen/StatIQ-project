import "dotenv/config";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";
import { mysqlConnectionOptions } from "../../../src/db/mysql-tls";

declare global {
  // eslint-disable-next-line no-var
  var __statiq_mysql_pool: mysql.Pool | undefined;
}

export function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const pool = (global.__statiq_mysql_pool ??= mysql.createPool({
      ...mysqlConnectionOptions(connectionString),
      waitForConnections: true,
      connectionLimit: process.env.NODE_ENV === "production" ? 5 : 2,
      queueLimit: 0,
      connectTimeout: 10_000,
    }));

  return drizzle({ client: pool, schema, mode: "default" });
}

/** Prefer getDb() — kept for existing imports */
export const db = new Proxy({} as ReturnType<typeof getDb>, {
  get(_target, prop, receiver) {
    return Reflect.get(getDb() as object, prop, receiver);
  },
});

export { schema };
