import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { tests } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { TestEditor } from "../TestEditor";

export const metadata: Metadata = { title: "Edit test" };

export default async function EditTestPage({ params }: PageProps<"/admin/tests/[testId]">) {
  await requireUser(["admin", "teacher"]);
  const { testId } = await params;
  const [test] = await db.select().from(tests).where(eq(tests.id, Number(testId))).limit(1);
  if (!test) notFound();
  return (
    <>
      <BackLink href="/admin/tests">Tests</BackLink>
      <PageHeader title={test.title} description="Edit the test. Changes apply to new attempts and to marking." />
      <TestEditor
        test={{
          id: test.id,
          title: test.title,
          description: test.description,
          published: test.published,
          showAnswers: test.showAnswers,
          content: JSON.stringify(test.content, null, 2),
        }}
      />
    </>
  );
}
