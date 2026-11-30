import { defineConfig } from "drizzle-kit";
import "dotenv/config";

export default defineConfig({
  // Root src/db/schema is the sole migration definition. The API's local schema
  // remains a runtime subset until data access is consolidated.
  schema: "../src/db/schema/index.ts",
  out: "../drizzle/mysql",
  dialect: "mysql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: false,
});
