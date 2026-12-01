import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { accountReady } from "./config";
import { database } from "./db";
import { AppError } from "./security";

export const currentUser = cache(async () => {
  if (!accountReady()) return null;
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await database().user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, emailVerified: true, role: true, sessionVersion: true, createdAt: true, preference: true, wallet: true },
  });
  return user?.sessionVersion === session.user.sessionVersion ? user : null;
});

export async function pageUser(next: string) {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireUser(admin = false) {
  const user = await currentUser();
  if (!user) throw new AppError("Sign in to continue.", 401);
  if (admin && user.role !== "ADMIN") throw new AppError("Administrator access is required.", 403);
  return user;
}
