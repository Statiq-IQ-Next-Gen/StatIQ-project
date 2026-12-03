import { getDb, hasDb } from "../src/db/client";
import { ensurePublicLearningCatalogue } from "../src/lib/recommendations/public-learning-catalogue";
import { ensureApprovedQuestionBankAndCourseMappings } from "../src/lib/assessment/question-bank";
import { PUBLIC_LEARNER_ORGANIZATION } from "../src/lib/auth/public-learner";
import { organizations } from "../src/db/schema";
import { eq, or, sql } from "drizzle-orm";

async function main() {
  if (!hasDb()) {
    throw new Error("DATABASE_URL must be configured.");
  }
  const database = getDb();
  const result = await database.transaction(async (tx) => {
    const [existingOrg] = await tx
      .select({ id: organizations.id })
      .from(organizations)
      .where(or(eq(organizations.id, PUBLIC_LEARNER_ORGANIZATION.id), eq(organizations.code, PUBLIC_LEARNER_ORGANIZATION.code)))
      .limit(1);

    if (!existingOrg) {
      await tx
        .insert(organizations)
        .values(PUBLIC_LEARNER_ORGANIZATION)
        .onDuplicateKeyUpdate({ set: { code: sql`code` } });
    }

    const catalogue = await ensurePublicLearningCatalogue(tx, PUBLIC_LEARNER_ORGANIZATION.id);
    const bank = await ensureApprovedQuestionBankAndCourseMappings(tx, { force: true });
    return { catalogue, bank };
  });

  console.log(JSON.stringify({ ok: true, ...result }, null, 2));
}

main().catch((err) => {
  console.error("Failed to initialize reference catalogue:", err instanceof Error ? err.message : err);
  process.exit(1);
});
