import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb, hasDb } from "../src/db/client";
import {
  organizations,
  departments,
  competencyCategories,
  competencies,
  jobRoles,
  roleCompetencies,
  employees,
  employeeCompetencies,
  courses,
  courseCompetencies,
  trainingProgrammes,
  assessments,
  questions,
  assessmentQuestions,
  enrollments,
  learningProgress,
  users,
  userProfiles,
} from "../src/db/schema";
import {
  organization as demoOrg,
  departments as demoDepts,
  categories as demoCats,
  competencies as demoComps,
  jobRoles as demoRoles,
  roleCompetencies as demoRoleComps,
  employees as demoEmps,
  employeeCompetencies as demoEmpComps,
  courses as demoCourses,
  courseCompetencies as demoCourseComps,
  programmes as demoProgrammes,
  assessments as demoAssessments,
  questions as demoQuestions,
  enrollments as demoEnrollments,
} from "../src/db/seed/demo-data";
import { randomUUID } from "crypto";

async function seedFrac() {
  if (!hasDb()) {
    console.error("DATABASE_URL is not set. MySQL connection is required.");
    process.exit(1);
  }

  const db = getDb();
  console.log("=== SEEDING FRAC & DOMAIN DATA TO MYSQL ===");

  // 1. Organization
  console.log("Seeding organization...");
  await db
    .insert(organizations)
    .values({
      id: demoOrg.id,
      name: demoOrg.name,
      code: demoOrg.code,
    })
    .onDuplicateKeyUpdate({
      set: { name: demoOrg.name },
    });

  // 2. Departments
  console.log("Seeding departments...");
  for (const dept of demoDepts) {
    await db
      .insert(departments)
      .values({
        id: dept.id,
        organizationId: demoOrg.id,
        name: dept.name,
        code: dept.code,
      })
      .onDuplicateKeyUpdate({
        set: { name: dept.name, code: dept.code },
      });
  }

  // 3. Competency Categories
  console.log("Seeding competency categories...");
  const catDomainMap: Record<string, string> = {
    "cat-stat": "STATISTICAL",
    "cat-tech": "TECHNICAL",
    "cat-gov": "DIGITAL_GOVERNANCE",
    "cat-beh": "BEHAVIOURAL_MANAGERIAL",
  };

  for (const cat of demoCats) {
    await db
      .insert(competencyCategories)
      .values({
        id: cat.id,
        name: cat.name,
        domain: catDomainMap[cat.id] || "STATISTICAL",
        description: cat.description,
      })
      .onDuplicateKeyUpdate({
        set: { name: cat.name, description: cat.description },
      });
  }

  // 4. Competencies
  console.log("Seeding competencies...");
  for (const comp of demoComps) {
    const domain = catDomainMap[comp.categoryId] || "STATISTICAL";
    await db
      .insert(competencies)
      .values({
        id: comp.id,
        categoryId: comp.categoryId,
        name: comp.name,
        domain,
        description: comp.description,
        measurementMethod: comp.measurementMethod,
        defaultTargetLevel: comp.defaultTargetLevel || 70,
        askType: comp.emerging ? "SKILL" : "KNOWLEDGE",
      })
      .onDuplicateKeyUpdate({
        set: {
          name: comp.name,
          description: comp.description,
          defaultTargetLevel: comp.defaultTargetLevel || 70,
        },
      });
  }

  // 5. Job Roles
  console.log("Seeding job roles...");
  for (const role of demoRoles) {
    await db
      .insert(jobRoles)
      .values({
        id: role.id,
        organizationId: demoOrg.id,
        title: role.name,
        description: role.description,
        level: role.family,
      })
      .onDuplicateKeyUpdate({
        set: {
          title: role.name,
          description: role.description,
          level: role.family,
        },
      });
  }

  // 6. Role Competencies
  console.log("Seeding role competencies...");
  for (const rc of demoRoleComps) {
    await db
      .insert(roleCompetencies)
      .values({
        id: `${rc.roleId}_${rc.competencyId}`,
        jobRoleId: rc.roleId,
        competencyId: rc.competencyId,
        requiredLevel: rc.requiredScore,
        weight: String(rc.weight.toFixed(3)),
        isCritical: rc.organizationalPriority >= 1 ? 1 : 0,
      })
      .onDuplicateKeyUpdate({
        set: {
          requiredLevel: rc.requiredScore,
          weight: String(rc.weight.toFixed(3)),
          isCritical: rc.organizationalPriority >= 1 ? 1 : 0,
        },
      });
  }

  // 7. Users & Employees link
  console.log("Linking demo users to employees...");
  // Check learner user
  const [learnerUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, "learner@statiq.demo"))
    .limit(1);

  const [trainerUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, "trainer@statiq.demo"))
    .limit(1);

  for (const emp of demoEmps) {
    let linkedUserId = emp.userId;
    if (emp.id === "emp-ananya" && learnerUser) {
      linkedUserId = learnerUser.id;
    } else if (emp.id === "emp-ravi" && trainerUser) {
      linkedUserId = trainerUser.id;
    } else {
      // Create user if not present
      const [existing] = await db.select().from(users).where(eq(users.id, emp.userId)).limit(1);
      if (!existing) {
        const dummyHash = await hash("demo123", 10);
        await db
          .insert(users)
          .values({
            id: emp.userId,
            email: `${emp.id}@statiq.demo`,
            passwordHash: dummyHash,
            role: "LEARNER",
            organizationId: demoOrg.id,
            username: emp.id,
            status: "ACTIVE",
            isActive: true,
            emailVerified: true,
          })
          .onDuplicateKeyUpdate({ set: { status: "ACTIVE" } });
      }
    }

    await db
      .insert(employees)
      .values({
        id: emp.id,
        userId: linkedUserId,
        organizationId: demoOrg.id,
        departmentId: emp.departmentId,
        jobRoleId: emp.jobRoleId,
        fullName: emp.name,
        designation: emp.designation,
        education: { degree: emp.education },
        workExperienceYears: String(emp.experienceYears),
        careerGoal: emp.careerGoal,
        preferredLanguage: emp.preferredLanguage || "en",
        isSynthetic: true,
      })
      .onDuplicateKeyUpdate({
        set: {
          userId: linkedUserId,
          departmentId: emp.departmentId,
          jobRoleId: emp.jobRoleId,
          fullName: emp.name,
          designation: emp.designation,
          careerGoal: emp.careerGoal,
        },
      });
  }

  // 8. Employee Competencies
  console.log("Seeding employee competencies...");
  for (const ec of demoEmpComps) {
    await db
      .insert(employeeCompetencies)
      .values({
        id: `${ec.employeeId}_${ec.competencyId}`,
        employeeId: ec.employeeId,
        competencyId: ec.competencyId,
        currentScore: ec.score,
        targetLevel: ec.targetLevel || 70,
        confidenceScore: String((ec.confidence || 0.75).toFixed(3)),
        trend: "STABLE",
        lastAssessedAt: new Date(ec.lastAssessedAt || Date.now()),
      })
      .onDuplicateKeyUpdate({
        set: {
          currentScore: ec.score,
          targetLevel: ec.targetLevel || 70,
          confidenceScore: String((ec.confidence || 0.75).toFixed(3)),
          lastAssessedAt: new Date(ec.lastAssessedAt || Date.now()),
        },
      });
  }

  // 9. Courses
  console.log("Seeding courses...");
  const difficultyMap: Record<string, string> = {
    easy: "BEGINNER",
    medium: "INTERMEDIATE",
    hard: "ADVANCED",
  };

  for (const crs of demoCourses) {
    await db
      .insert(courses)
      .values({
        id: crs.id,
        title: crs.title,
        description: crs.description,
        provider: crs.provider.toUpperCase(),
        externalId: crs.externalId || crs.id,
        durationHours: String(crs.durationHours.toFixed(2)),
        difficulty: difficultyMap[crs.difficulty] || "INTERMEDIATE",
        language: crs.language,
        sourceUrl: crs.sourceUrl,
        deliveryMode: "SELF_PACED",
        qualityScore: String(crs.qualityScore.toFixed(3)),
        isAvailable: true,
      })
      .onDuplicateKeyUpdate({
        set: {
          title: crs.title,
          description: crs.description,
          provider: crs.provider.toUpperCase(),
          qualityScore: String(crs.qualityScore.toFixed(3)),
        },
      });
  }

  // 10. Course Competencies
  console.log("Seeding course competencies...");
  for (const cc of demoCourseComps) {
    await db
      .insert(courseCompetencies)
      .values({
        id: `${cc.courseId}_${cc.competencyId}`,
        courseId: cc.courseId,
        competencyId: cc.competencyId,
        coverageWeight: String(cc.coverage.toFixed(3)),
      })
      .onDuplicateKeyUpdate({
        set: {
          coverageWeight: String(cc.coverage.toFixed(3)),
        },
      });
  }

  // 11. Training Programmes
  console.log("Seeding training programmes...");
  for (const prog of demoProgrammes) {
    await db
      .insert(trainingProgrammes)
      .values({
        id: prog.id,
        source: prog.provider.toUpperCase(),
        externalId: prog.id,
        title: prog.title,
        description: prog.description,
        trainingType: prog.topic,
        targetDesignation: prog.targetDesignation,
        durationDays: prog.durationDays,
        deliveryMode: prog.deliveryMode === "in-person" ? "IN_PERSON" : "BLENDED",
        sourceUrl: prog.sourceUrl,
        status: "APPROVED",
      })
      .onDuplicateKeyUpdate({
        set: {
          title: prog.title,
          description: prog.description,
          targetDesignation: prog.targetDesignation,
        },
      });
  }

  // 12. Assessments
  console.log("Seeding assessments...");
  for (const asm of demoAssessments) {
    await db
      .insert(assessments)
      .values({
        id: asm.id,
        title: asm.title,
        description: asm.title,
        competencyId: asm.competencyId,
        isAdaptive: asm.adaptive || false,
        timeLimitMinutes: 15,
        passingScore: 60,
      })
      .onDuplicateKeyUpdate({
        set: {
          title: asm.title,
          competencyId: asm.competencyId,
          isAdaptive: asm.adaptive || false,
        },
      });
  }

  // 13. Questions
  console.log("Seeding questions...");
  for (const q of demoQuestions) {
    await db
      .insert(questions)
      .values({
        id: q.id,
        questionType: "MCQ",
        prompt: q.prompt,
        options: q.options,
        correctOptionId: String(q.correctIndex),
        explanation: q.explanation,
        difficulty:
          q.difficulty === "easy"
            ? "BEGINNER"
            : q.difficulty === "hard"
            ? "ADVANCED"
            : "INTERMEDIATE",
        competencyId: q.competencyId,
        source: "MANUAL",
        reviewStatus: "APPROVED",
      })
      .onDuplicateKeyUpdate({
        set: {
          prompt: q.prompt,
          options: q.options,
          correctOptionId: String(q.correctIndex),
          explanation: q.explanation,
        },
      });

    // Assessment Question link
    const asmId = q.assessmentId || (q.id.startsWith("q-sql") ? "asm-sql" : "asm-sampling");
    await db
      .insert(assessmentQuestions)
      .values({
        id: `${asmId}_${q.id}`,
        assessmentId: asmId,
        questionId: q.id,
        orderIndex: 0,
      })
      .onDuplicateKeyUpdate({
        set: { questionId: q.id },
      });
  }

  // 14. Enrollments & Progress
  console.log("Seeding enrollments...");
  for (const enr of demoEnrollments) {
    await db
      .insert(enrollments)
      .values({
        id: enr.id,
        employeeId: enr.employeeId,
        courseId: enr.courseId,
        status: enr.status === "completed" ? "COMPLETED" : "IN_PROGRESS",
        enrolledAt: new Date(enr.enrolledAt),
        completedAt: enr.completedAt ? new Date(enr.completedAt) : null,
      })
      .onDuplicateKeyUpdate({
        set: {
          status: enr.status === "completed" ? "COMPLETED" : "IN_PROGRESS",
        },
      });

    await db
      .insert(learningProgress)
      .values({
        id: `lp_${enr.id}`,
        enrollmentId: enr.id,
        completionPercent: enr.progressPercent,
        learningHours: String(enr.learningHours),
        lastAccessedAt: new Date(),
      })
      .onDuplicateKeyUpdate({
        set: {
          completionPercent: enr.progressPercent,
          learningHours: String(enr.learningHours),
        },
      });
  }

  console.log("\n✅ ALL FRAC & DOMAIN DATA SEEDED SUCCESSFULLY TO MYSQL!");
  process.exit(0);
}

seedFrac().catch((err) => {
  console.error("FRAC Seeding failed:", err);
  process.exit(1);
});
