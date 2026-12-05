import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { type Role, type User, users } from "@/db/schema";
import { homeFor, SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from "./session-token";

export type CurrentUser = Pick<User, "id" | "name" | "email" | "role">;

/** The signed-in user, re-read from the database so deleted users and role changes take effect. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(eq(users.id, session.uid))
    .limit(1);
  return user ?? null;
}

/** Use at the top of every protected page and server action. */
export async function requireUser(roles?: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}

export async function startSession(user: Pick<User, "id" | "role">) {
  const token = await signSession({ uid: user.id, role: user.role });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
