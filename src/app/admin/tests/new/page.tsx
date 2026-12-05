import type { Metadata } from "next";
import { BackLink, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { TestEditor } from "../TestEditor";

export const metadata: Metadata = { title: "New test" };

export default async function NewTestPage() {
  await requireUser(["admin", "teacher"]);
  return (
    <>
      <BackLink href="/admin/tests">Tests</BackLink>
      <PageHeader title="New test" description="Upload your test as a Word or PDF file, set the time for each section, and save." />
      <TestEditor />
    </>
  );
}
