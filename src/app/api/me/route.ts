import { z } from "zod";
import { currentUser, requireUser } from "@/server/identity";
import { database } from "@/server/db";
import { apiError, AppError, hashPassword, jsonBody, limit, verifyOrigin, verifyPassword } from "@/server/security";
import { currencies } from "@/lib/pricing";
import { strongPassword } from "@/server/registration";

const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("currency"), currency: z.enum(currencies) }),
  z.object({ action: z.literal("tour"), step: z.number().int().min(0).max(11), completed: z.boolean() }),
  z.object({ action: z.literal("bookmark"), slug: z.string().max(100), saved: z.boolean() }),
  z.object({ action: z.literal("preferences"), name: z.string().trim().min(2).max(60), currency: z.enum(currencies), marketing: z.boolean(), analytics: z.boolean() }),
  z.object({ action: z.literal("password"), password: z.string().min(1).max(128), nextPassword: strongPassword }),
  z.object({ action: z.literal("delete"), password: z.string().min(1).max(128), confirm: z.literal(true) }),
  z.object({ action: z.literal("event"), event: z.enum(["homepage_visit", "case_viewed", "return_visit"]), slug: z.string().max(100).optional() }),
]);

export async function POST(request: Request) {
  try {
    verifyOrigin(request);
    const input = requestSchema.parse(await jsonBody(request, 4000));
    const user = await currentUser();
    if (!user) {
      if (input.action === "currency" || input.action === "event") return Response.json({});
      throw new AppError("Sign in to manage your account.", 401);
    }
    await limit(`account-change:${user.id}`, 60, 60);
    const db = database();
    const userId = user.id;
    if (input.action === "currency") {
      await db.userPreference.upsert({ where: { userId }, create: { userId, currency: input.currency }, update: { currency: input.currency } });
    } else if (input.action === "tour") {
      await db.$transaction(async tx => {
        const prior = await tx.tourProgress.findUnique({ where: { userId } });
        const value = { step: input.step, completed: input.completed };
        await tx.tourProgress.upsert({ where: { userId }, create: { ...value, userId }, update: value });
        if (user.preference?.analytics && (!prior || (input.completed && !prior.completed))) {
          await tx.analyticsEvent.create({ data: { event: input.completed ? "tour_completed" : "tour_started" } });
        }
      });
    } else if (input.action === "bookmark") {
      const item = await db.mysteryCase.findFirst({ where: { slug: input.slug, archived: false, publishedVersionId: { not: null } } });
      if (!item) throw new AppError("Case not found.", 404);
      if (input.saved) await db.savedCase.upsert({ where: { userId_caseId: { userId, caseId: item.id } }, create: { userId, caseId: item.id }, update: {} });
      else await db.savedCase.deleteMany({ where: { userId, caseId: item.id } });
    } else if (input.action === "preferences") {
      const preferences = { currency: input.currency, marketing: input.marketing, analytics: input.analytics };
      await db.$transaction([
        db.user.update({ where: { id: userId }, data: { name: input.name } }),
        db.userPreference.upsert({ where: { userId }, create: { userId, ...preferences }, update: preferences }),
        db.consentRecord.createMany({ data: [{ userId, purpose: "marketing", granted: input.marketing }, { userId, purpose: "analytics", granted: input.analytics }] }),
      ]);
      const cookie = `mv-currency=${input.currency}; Path=/; Max-Age=31536000; SameSite=Lax${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`;
      return Response.json({ message: "Preferences saved." }, { headers: { "Set-Cookie": cookie } });
    } else if (input.action === "event") {
      if (user.preference?.analytics) await db.analyticsEvent.create({ data: { event: input.event, caseSlug: input.slug } });
    } else {
      const record = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
      if (!(await verifyPassword(input.password, record?.passwordHash))) throw new AppError("Current password is incorrect.", 403);
      if (input.action === "password") {
        const passwordHash = await hashPassword(input.nextPassword);
        const updated = await db.user.updateMany({ where: { id: userId, sessionVersion: user.sessionVersion }, data: { passwordHash, sessionVersion: { increment: 1 } } });
        if (!updated.count) throw new AppError("Sign in again before changing your password.", 409);
        return Response.json({ url: "/login", message: "Password changed." });
      }
      await db.$transaction(async tx => {
        const locked = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "User" WHERE "id" = ${userId} AND "sessionVersion" = ${user.sessionVersion} FOR UPDATE`;
        if (!locked.length) throw new AppError("Sign in again before deleting your account.", 409);
        if (await tx.order.count({ where: { userId, status: { in: ["PENDING", "REFUND_PENDING", "DISPUTED"] } } })) throw new AppError("Resolve pending orders, refunds or disputes before deleting your account.", 409);
        await tx.supportTicket.updateMany({ where: { userId }, data: { email: "removed-account@invalid.example" } });
        await tx.verificationToken.deleteMany({ where: { email: user.email } });
        await tx.user.delete({ where: { id: userId } });
      });
      return Response.json({ url: "/", message: "Account deleted." });
    }
    return Response.json({ message: "Saved." });
  } catch (error) { return apiError(error); }
}

export async function GET(request: Request) {
  try {
    if (new URL(request.url).searchParams.get("export") !== "1") throw new AppError("Export was not selected.", 400);
    const user = await requireUser();
    await limit(`export:${user.id}`, 4, 3600);
    const data = await database().user.findUnique({ where: { id: user.id }, select: {
      name: true, email: true, emailVerified: true, createdAt: true, preference: true, progress: true, completions: true,
      entitlements: true, stages: true, bookmarks: true, wallet: true, walletTransactions: true, orders: { include: { items: true, refunds: true } },
      achievements: true, xp: true, tour: true, consents: true, legalAcceptances: true, tickets: { include: { messages: true } },
    } });
    return Response.json(data, { headers: { "Content-Disposition": 'attachment; filename="mysteryvault-data.json"', "Cache-Control": "private, no-store" } });
  } catch (error) { return apiError(error); }
}
