import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competencies, competencyCategories, jobRoles, roleCompetencies } from "@/db/schema";

export const PUBLIC_RESEARCH_PROVENANCE =
  "Research-derived prototype definitions from research/data/competencies.csv and research/data/role_competencies.csv; not an official government standard.";

export const PUBLIC_COMPETENCIES = [
  { researchId: "STAT001", name: "Survey Design", domain: "Statistical", importance: 5 },
  { researchId: "STAT002", name: "Sampling", domain: "Statistical", importance: 5 },
  { researchId: "STAT003", name: "National Accounts", domain: "Statistical", importance: 4 },
  { researchId: "STAT004", name: "Price Statistics", domain: "Statistical", importance: 4 },
  { researchId: "STAT005", name: "Labour Statistics", domain: "Statistical", importance: 4 },
  { researchId: "STAT006", name: "Data Quality", domain: "Statistical", importance: 5 },
  { researchId: "TECH001", name: "Python", domain: "Technical", importance: 5 },
  { researchId: "TECH002", name: "R", domain: "Technical", importance: 4 },
  { researchId: "TECH003", name: "SQL", domain: "Technical", importance: 5 },
  { researchId: "TECH004", name: "Data Visualization", domain: "Technical", importance: 4 },
  { researchId: "TECH005", name: "Machine Learning", domain: "Technical", importance: 3 },
  { researchId: "TECH006", name: "APIs", domain: "Technical", importance: 3 },
  { researchId: "DIG001", name: "Cybersecurity", domain: "Digital Governance", importance: 4 },
  { researchId: "DIG002", name: "Data Privacy", domain: "Digital Governance", importance: 5 },
  { researchId: "DIG003", name: "Digital Public Infrastructure", domain: "Digital Governance", importance: 4 },
  { researchId: "BEH001", name: "Communication", domain: "Behavioural", importance: 4 },
  { researchId: "BEH002", name: "Leadership", domain: "Behavioural", importance: 3 },
  { researchId: "BEH003", name: "Project Management", domain: "Behavioural", importance: 4 },
  { researchId: "BEH004", name: "Decision Making", domain: "Behavioural", importance: 4 },
] as const;

export const PUBLIC_ROLE_DEFINITIONS = [
  { title: "Data Analyst", requirements: [["TECH001", 80, 1], ["TECH003", 85, 1], ["TECH004", 75, 0.9], ["TECH005", 70, 0.8], ["STAT006", 75, 0.9]] },
  { title: "Research Officer", requirements: [["STAT003", 75, 1], ["STAT005", 75, 0.9], ["STAT006", 80, 1], ["TECH002", 65, 0.7], ["BEH004", 75, 0.8]] },
  { title: "Statistical Officer", requirements: [["STAT001", 80, 1], ["STAT002", 80, 1], ["STAT003", 70, 0.9], ["STAT004", 70, 0.9], ["STAT006", 80, 1]] },
  { title: "Survey Officer", requirements: [["STAT001", 85, 1], ["STAT002", 85, 1], ["STAT005", 75, 0.9], ["STAT006", 80, 1], ["BEH001", 75, 0.8]] },
  { title: "Technical Analyst", requirements: [["TECH001", 85, 1], ["TECH003", 85, 1], ["TECH004", 80, 0.9], ["TECH006", 80, 0.9], ["DIG001", 75, 0.8]] },
] as const;

type Database = ReturnType<typeof getDb>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export function stableReferenceId(kind: string, key: string) {
  const bytes = createHash("sha256").update(`statiq-public-learning:${kind}:${key}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const COMPATIBLE_DOMAINS: Record<string, ReadonlySet<string>> = {
  statistical: new Set(["statistical"]),
  technical: new Set(["technical"]),
  "digital governance": new Set(["digital governance", "digital_governance"]),
  behavioural: new Set(["behavioural", "behavioural_managerial", "behavioral", "behavioral_managerial"]),
};

export function domainsMatch(existingDomain: string, expectedDomain: string) {
  const existingNorm = existingDomain.trim().toLocaleLowerCase("en");
  const expectedNorm = expectedDomain.trim().toLocaleLowerCase("en");
  if (existingNorm === expectedNorm) return true;
  return COMPATIBLE_DOMAINS[expectedNorm]?.has(existingNorm) ?? false;
}

export type CatalogueInitializationResult = {
  alreadyComplete: boolean;
  competenciesAdded: number;
  rolesAdded: number;
  requirementsAdded: number;
};

/** Adds only missing fixed public-learning definitions. Existing definitions are never overwritten. */
export async function ensurePublicLearningCatalogue(
  tx: Transaction,
  organizationId: string,
): Promise<CatalogueInitializationResult> {
  const existingRoles = await tx.select({ id: jobRoles.id, title: jobRoles.title })
    .from(jobRoles).where(eq(jobRoles.organizationId, organizationId));
  const rolesByTitle = new Map<string, typeof existingRoles>();
  for (const role of existingRoles) rolesByTitle.set(role.title, [...(rolesByTitle.get(role.title) ?? []), role]);
  for (const definition of PUBLIC_ROLE_DEFINITIONS) {
    if ((rolesByTitle.get(definition.title)?.length ?? 0) > 1) {
      throw new Error(`Public learning catalogue has duplicate role titles: ${definition.title}`);
    }
  }

  const roleIds = new Map<string, string>();
  let rolesAdded = 0;
  for (const definition of PUBLIC_ROLE_DEFINITIONS) {
    const found = rolesByTitle.get(definition.title)?.[0];
    if (found) {
      roleIds.set(definition.title, found.id);
      continue;
    }
    const id = stableReferenceId("role", `${organizationId}:${definition.title}`);
    await tx.insert(jobRoles).values({
      id,
      organizationId,
      title: definition.title,
      description: PUBLIC_RESEARCH_PROVENANCE,
    });
    roleIds.set(definition.title, id);
    rolesAdded += 1;
  }

  const categoryIds = new Map<string, string>();
  for (const competency of PUBLIC_COMPETENCIES) {
    if (categoryIds.has(competency.domain)) continue;
    const [category] = await tx.select({ id: competencyCategories.id })
      .from(competencyCategories)
      .where(and(eq(competencyCategories.name, competency.domain), eq(competencyCategories.domain, competency.domain)))
      .limit(1);
    const id = category?.id ?? stableReferenceId("category", competency.domain);
    if (!category) {
      await tx.insert(competencyCategories).values({
        id,
        name: competency.domain,
        domain: competency.domain,
        description: PUBLIC_RESEARCH_PROVENANCE,
      });
    }
    categoryIds.set(competency.domain, id);
  }

  const competencyIds = new Map<string, string>();
  let competenciesAdded = 0;
  for (const competency of PUBLIC_COMPETENCIES) {
    const [existing] = await tx.select({ id: competencies.id, domain: competencies.domain, categoryId: competencies.categoryId })
      .from(competencies).where(eq(competencies.name, competency.name)).limit(1);
    if (existing) {
      if (!domainsMatch(existing.domain, competency.domain)) {
        throw new Error(`Public competency definition conflicts with existing domain: ${competency.name}`);
      }
      competencyIds.set(competency.researchId, existing.id);
      continue;
    }
    const id = stableReferenceId("competency", competency.researchId);
    await tx.insert(competencies).values({
      id,
      categoryId: categoryIds.get(competency.domain)!,
      name: competency.name,
      domain: competency.domain,
      description: PUBLIC_RESEARCH_PROVENANCE,
      defaultTargetLevel: 70,
    });
    competencyIds.set(competency.researchId, id);
    competenciesAdded += 1;
  }

  let requirementsAdded = 0;
  for (const role of PUBLIC_ROLE_DEFINITIONS) {
    const jobRoleId = roleIds.get(role.title)!;
    const existingRequirements = await tx.select({
      competencyId: roleCompetencies.competencyId,
      requiredLevel: roleCompetencies.requiredLevel,
      weight: roleCompetencies.weight,
    }).from(roleCompetencies).where(eq(roleCompetencies.jobRoleId, jobRoleId));
    const byCompetency = new Map(existingRequirements.map((item) => [item.competencyId, item]));
    for (const [researchId, requiredLevel, weight] of role.requirements) {
      const competencyId = competencyIds.get(researchId);
      if (!competencyId) throw new Error(`Missing public research competency: ${researchId}`);
      const existing = byCompetency.get(competencyId);
      if (existing) {
        if (existing.requiredLevel !== requiredLevel || Number(existing.weight).toFixed(3) !== Number(weight).toFixed(3)) {
          throw new Error(`Public role requirement conflicts with an existing definition: ${role.title}/${researchId}`);
        }
        continue;
      }
      await tx.insert(roleCompetencies).values({
        id: stableReferenceId("role-competency", `${jobRoleId}:${competencyId}`),
        jobRoleId,
        competencyId,
        requiredLevel,
        weight: weight.toFixed(3),
        isCritical: 0,
      });
      requirementsAdded += 1;
    }
  }

  return {
    alreadyComplete: rolesAdded === 0 && competenciesAdded === 0 && requirementsAdded === 0,
    competenciesAdded,
    rolesAdded,
    requirementsAdded,
  };
}
