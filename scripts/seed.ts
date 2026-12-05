/**
 * Seeds the database with demo accounts and a sample test.
 * Run with: npm run db:seed   (safe to run more than once)
 */
import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { tests, users } from "../src/db/schema";
import { SAMPLE_TEST } from "../src/lib/sample-test";
import { testContentSchema } from "../src/lib/test-schema";

const db = drizzle(createClient({ url: process.env.DATABASE_URL ?? "file:./data/ielts.db" }));

const DEMO_USERS = [
  { name: "Admin", email: "admin@ielts.local", password: "admin123", role: "admin" as const },
  { name: "Teacher Demo", email: "teacher@ielts.local", password: "teacher123", role: "teacher" as const },
  { name: "Student Demo", email: "student@ielts.local", password: "student123", role: "student" as const },
];

async function main() {
  let adminId: number | undefined;
  for (const u of DEMO_USERS) {
    const [existing] = await db.select().from(users).where(eq(users.email, u.email));
    if (existing) {
      console.log(`• ${u.email} already exists`);
      if (u.role === "admin") adminId = existing.id;
      continue;
    }
    const [row] = await db
      .insert(users)
      .values({ name: u.name, email: u.email, role: u.role, passwordHash: await bcrypt.hash(u.password, 10) })
      .returning({ id: users.id });
    if (u.role === "admin") adminId = row.id;
    console.log(`✓ created ${u.role}: ${u.email} / ${u.password}`);
  }

  const title = "Sample Mock Test 1";
  const [existingTest] = await db.select().from(tests).where(eq(tests.title, title));
  if (!existingTest) {
    await db.insert(tests).values({
      title,
      description: "A short demo test: Listening Part 1, Reading Passage 1 and both Writing tasks.",
      content: testContentSchema.parse(SAMPLE_TEST),
      published: true,
      createdBy: adminId,
    });
    console.log(`✓ created test: ${title}`);
  } else {
    console.log(`• test "${title}" already exists`);
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
