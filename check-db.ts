import { getDb } from "./src/db/client";
import { sql } from "drizzle-orm";

async function run() {
  const db = getDb();
  const [c]: any = await db.execute(sql`SELECT count(*) as count from competencies;`);
  const [a]: any = await db.execute(sql`SELECT count(*) as count from assessments;`);
  const [q]: any = await db.execute(sql`SELECT count(*) as count from questions;`);
  console.log("Competencies:", c[0]?.count ?? 0);
  console.log("Assessments:", a[0]?.count ?? 0);
  console.log("Questions:", q[0]?.count ?? 0);
  process.exit(0);
}
run();
