import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  // Preserve the historical PostgreSQL migrations in ./drizzle. New canonical
  // MySQL migrations have their own journal and never mix dialects.
  out: "./drizzle/mysql",
  dialect: "mysql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
