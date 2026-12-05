import { asc, count, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Badge, cx, formatDate, PageHeader, ui } from "@/components/ui";
import { db } from "@/db";
import { attempts, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { CreateUserForm, UserActions } from "./UserForms";

export const metadata: Metadata = { title: "Users" };

const ROLE_TONE = { admin: "red", teacher: "blue", student: "gray" } as const;

export default async function UsersPage() {
  const me = await requireUser(["admin", "teacher"]);
  const rows = await db
    .select({ user: users, attempts: count(attempts.id) })
    .from(users)
    .leftJoin(attempts, eq(attempts.userId, users.id))
    .groupBy(users.id)
    .orderBy(asc(users.role), asc(users.name));

  return (
    <>
      <PageHeader
        title="Users"
        description={me.role === "admin" ? "Manage staff and student accounts." : "Manage student accounts."}
      />
      <div className="grid gap-8 xl:grid-cols-[1fr_22rem]">
        <div className={cx(ui.card, "overflow-x-auto")}>
          <table className="w-full">
            <thead className="border-b border-slate-100 bg-slate-50/70">
              <tr>
                <th className={ui.th}>Name</th>
                <th className={ui.th}>Role</th>
                <th className={cx(ui.th, "text-center")}>Tests</th>
                <th className={ui.th}>Joined</th>
                <th className={ui.th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ user: u, attempts: n }) => {
                const canManage = u.id !== me.id && (me.role === "admin" || u.role === "student");
                return (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className={ui.td}>
                      <p className="font-medium text-slate-900">
                        {u.name} {u.id === me.id && <span className="text-xs font-normal text-slate-400">(you)</span>}
                      </p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className={ui.td}>
                      <Badge tone={ROLE_TONE[u.role]}>{u.role}</Badge>
                    </td>
                    <td className={cx(ui.td, "text-center tabular-nums")}>{n}</td>
                    <td className={cx(ui.td, "whitespace-nowrap text-slate-500")}>{formatDate(u.createdAt)}</td>
                    <td className={cx(ui.td, "text-right")}>{canManage && <UserActions userId={u.id} name={u.name} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <CreateUserForm canCreateStaff={me.role === "admin"} />
      </div>
    </>
  );
}
