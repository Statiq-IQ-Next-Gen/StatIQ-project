import "dotenv/config";
import { db } from "@/db";
import {
  organizations,
  departments,
  jobRoles,
  users,
  employees,
  competencyCategories,
  competencies,
  roleCompetencies,
  employeeCompetencies,
  activities,
  activityCompetencies,
  courses,
  courseCompetencies,
  dataSourceRegistry,
} from "@/db/schema";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";

const COMPETENCY_TAXONOMY: Record<string, { domain: string; items: string[] }> = {
  Statistical: {
    domain: "STATISTICAL",
    items: [
      "Survey Design",
      "Sampling",
      "National Accounts",
      "Price Statistics",
      "Labour Statistics",
      "Agricultural Statistics",
      "Industrial Statistics",
      "SDG Indicators",
      "Metadata Standards",
      "Data Quality Frameworks",
    ],
  },
  Technical: {
    domain: "TECHNICAL",
    items: [
      "Python",
      "R",
      "SQL",
      "Stata",
      "SPSS",
      "SAS",
      "GIS",
      "Data Visualization",
      "AI/ML",
      "Cloud Computing",
      "APIs",
      "Open Data",
    ],
  },
  "Digital Governance": {
    domain: "DIGITAL_GOVERNANCE",
    items: ["Cybersecurity", "Data Privacy", "Digital Signatures", "Government Cloud", "Digital Public Infrastructure"],
  },
  "Behavioural & Managerial": {
    domain: "BEHAVIOURAL_MANAGERIAL",
    items: ["Leadership", "Communication", "Project Management", "Ethics", "Decision Making", "Change Management"],
  },
};

const MOCK_COURSES = [
  { title: "Python for Data Analysis", competency: "Python", hours: 12, difficulty: "BEGINNER" },
  { title: "SQL for Statisticians", competency: "SQL", hours: 8, difficulty: "BEGINNER" },
  { title: "GIS Fundamentals for Survey Data", competency: "GIS", hours: 10, difficulty: "INTERMEDIATE" },
  { title: "Machine Learning for Official Statistics", competency: "AI/ML", hours: 16, difficulty: "ADVANCED" },
  { title: "Cloud Computing for Government Services", competency: "Cloud Computing", hours: 6, difficulty: "BEGINNER" },
  { title: "Data Privacy & Digital Public Infrastructure", competency: "Data Privacy", hours: 5, difficulty: "BEGINNER" },
  { title: "Introduction to National Accounts", competency: "National Accounts", hours: 14, difficulty: "INTERMEDIATE" },
  { title: "Sampling Theory in Practice", competency: "Sampling", hours: 9, difficulty: "INTERMEDIATE" },
];

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Synthetic demo seed data is disabled in production.");
  }
  console.log("Seeding StatIQ AI — synthetic demo data in MySQL...");

  let orgs = await db.select().from(organizations).where(eq(organizations.code, "MOSPI")).limit(1);
  let orgId = orgs[0]?.id;
  if (!orgId) {
    orgId = randomUUID();
    await db.insert(organizations).values({
      id: orgId,
      name: "Ministry of Statistics & Programme Implementation",
      code: "MOSPI",
    });
  }

  let depts = await db.select().from(departments).where(eq(departments.code, "DIID")).limit(1);
  let deptId = depts[0]?.id;
  if (!deptId) {
    deptId = randomUUID();
    await db.insert(departments).values({
      id: deptId,
      organizationId: orgId,
      name: "Data Informatics & Innovation Division",
      code: "DIID",
    });
  }

  let juniorRoles = await db.select().from(jobRoles).where(eq(jobRoles.title, "Assistant Director (Statistics)")).limit(1);
  let juniorRoleId = juniorRoles[0]?.id;
  if (!juniorRoleId) {
    juniorRoleId = randomUUID();
    await db.insert(jobRoles).values({
      id: juniorRoleId,
      organizationId: orgId,
      title: "Assistant Director (Statistics)",
      level: "Mid",
      description: "Handles survey data collection, processing and quality checks.",
    });
  }

  let seniorRoles = await db.select().from(jobRoles).where(eq(jobRoles.title, "Deputy Director (Data Science)")).limit(1);
  let seniorRoleId = seniorRoles[0]?.id;
  if (!seniorRoleId) {
    seniorRoleId = randomUUID();
    await db.insert(jobRoles).values({
      id: seniorRoleId,
      organizationId: orgId,
      title: "Deputy Director (Data Science)",
      level: "Senior",
      description: "Leads statistical modelling, AI adoption and workforce data initiatives.",
    });
  }

  // --- Competency taxonomy ---
  const competencyIdByName = new Map<string, string>();
  for (const [categoryName, { domain, items }] of Object.entries(COMPETENCY_TAXONOMY)) {
    let catRecord = await db.select().from(competencyCategories).where(eq(competencyCategories.name, categoryName)).limit(1);
    let catId = catRecord[0]?.id;
    if (!catId) {
      catId = randomUUID();
      await db.insert(competencyCategories).values({
        id: catId,
        name: categoryName,
        domain,
      });
    }

    for (const name of items) {
      let comp = await db.select().from(competencies).where(eq(competencies.name, name)).limit(1);
      let compId = comp[0]?.id;
      if (!compId) {
        compId = randomUUID();
        await db.insert(competencies).values({
          id: compId,
          categoryId: catId,
          name,
          domain,
          defaultTargetLevel: 70,
        });
      }
      competencyIdByName.set(name, compId);
    }
  }

  // --- Demo users + employees ---
  const passwordHash = await bcrypt.hash("demo123", 10);

  const demoAccounts = [
    { email: "learner@statiq.demo", role: "LEARNER", name: "Ananya Sharma", roleId: juniorRoleId },
    { email: "trainer@statiq.demo", role: "TRAINER", name: "Ravi Menon", roleId: seniorRoleId },
    { email: "admin@statiq.demo", role: "ORG_ADMIN", name: "Kavita Iyer", roleId: seniorRoleId },
  ];

  for (const acc of demoAccounts) {
    let existingUser = await db.select().from(users).where(eq(users.email, acc.email)).limit(1);
    let userId = existingUser[0]?.id;
    if (!userId) {
      userId = randomUUID();
      await db.insert(users).values({
        id: userId,
        email: acc.email,
        passwordHash,
        role: acc.role,
        organizationId: orgId,
      });
    }

    let existingEmp = await db.select().from(employees).where(eq(employees.userId, userId)).limit(1);
    let empId = existingEmp[0]?.id;
    if (!empId) {
      empId = randomUUID();
      await db.insert(employees).values({
        id: empId,
        userId,
        organizationId: orgId,
        departmentId: deptId,
        jobRoleId: acc.roleId,
        fullName: acc.name,
        designation: acc.roleId === juniorRoleId ? "Assistant Director (Statistics)" : "Deputy Director (Data Science)",
        isSynthetic: true,
      });

      const starterScores: [string, number][] =
        acc.roleId === juniorRoleId
          ? [
              ["Survey Design", 45],
              ["Sampling", 55],
              ["SQL", 30],
            ]
          : [
              ["AI/ML", 40],
              ["Python", 50],
              ["Leadership", 60],
            ];

      for (const [name, score] of starterScores) {
        const competencyId = competencyIdByName.get(name);
        if (!competencyId) continue;
        await db.insert(employeeCompetencies).values({
          id: randomUUID(),
          employeeId: empId,
          competencyId,
          currentScore: score,
          lastAssessedAt: new Date(),
        });
      }
    }
  }

  // --- Internal course catalogue ---
  for (const c of MOCK_COURSES) {
    let existingCourse = await db.select().from(courses).where(eq(courses.title, c.title)).limit(1);
    let courseId = existingCourse[0]?.id;
    if (!courseId) {
      courseId = randomUUID();
      await db.insert(courses).values({
        id: courseId,
        title: c.title,
        provider: "INTERNAL",
        durationHours: String(c.hours),
        difficulty: c.difficulty,
        source: "StatIQ seed",
        retrievedAt: new Date(),
      });

      const competencyId = competencyIdByName.get(c.competency);
      if (competencyId) {
        await db.insert(courseCompetencies).values({
          id: randomUUID(),
          courseId,
          competencyId,
          coverageWeight: "1.000",
        });
      }
    }
  }

  console.log("MySQL Seed completed successfully.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
