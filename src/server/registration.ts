import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { database } from "./db";
import { paymentConfig, siteUrl } from "./config";
import { sendMail } from "./email";
import { AppError, hashPassword } from "./security";
import { storeSettings } from "./economy";

const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const strongPassword = z.string().min(12).max(128);
export const accountInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("register"), email: emailSchema, name: z.string().trim().min(2).max(60), password: strongPassword, age: z.literal(true), terms: z.literal(true), analytics: z.boolean().optional() }),
  z.object({ action: z.literal("forgot"), email: emailSchema }),
  z.object({ action: z.literal("resend"), email: emailSchema }),
  z.object({ action: z.literal("reset"), token: z.string().regex(/^[A-Za-z0-9_-]{40,60}$/), password: strongPassword }),
  z.object({ action: z.literal("verify"), token: z.string().regex(/^[A-Za-z0-9_-]{40,60}$/) }),
]);

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

async function sendToken(email: string, purpose: "verify" | "reset") {
  const token = randomBytes(32).toString("base64url");
  await database().verificationToken.create({ data: { digest: digest(token), email, purpose, expiresAt: new Date(Date.now() + 3600000) } });
  const link = new URL(purpose === "verify" ? "/verify-email" : "/reset-password", siteUrl());
  link.searchParams.set("token", token);
  const emailed = await sendMail(email, purpose === "verify" ? "Verify your email" : "Reset your password",
    `${purpose === "verify" ? "Welcome to the MysteryVault archive. Verify your address" : "Reset your MysteryVault password"} with this one-hour link:\n${link}`);
  if (!emailed && purpose === "verify" && paymentConfig().simulation && ["localhost", "127.0.0.1"].includes(link.hostname)) return link.pathname + link.search;
}

export async function processAccount(input: z.infer<typeof accountInput>) {
  if (input.action === "register") {
    const passwordHash = await hashPassword(input.password);
    try {
      const terms = await database().legalDocument.findUnique({ where: { slug: "terms" } });
      await database().$transaction(async tx => {
        await tx.user.create({ data: {
          name: input.name, email: input.email, passwordHash, welcomeEligible: true, wallet: { create: {} }, preference: { create: { analytics: input.analytics ?? false } },
          legalAcceptances: { create: { document: "terms", version: terms?.version ?? 1 } },
          consents: { create: { purpose: "analytics", granted: input.analytics ?? false } },
        } });
        if (input.analytics) await tx.analyticsEvent.create({ data: { event: "registration" } });
      });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") throw new AppError("Use sign in or password recovery for an existing account.", 409);
      throw error;
    }
    const developmentVerification = await sendToken(input.email, "verify").catch(() => undefined);
    return { message: "Account created. Check your inbox for the verification link.", developmentVerification };
  }
  if (input.action === "forgot" || input.action === "resend") {
    const user = await database().user.findUnique({ where: { email: input.email }, select: { emailVerified: true } });
    if (user && (input.action === "forgot" || !user.emailVerified)) await sendToken(input.email, input.action === "forgot" ? "reset" : "verify").catch(() => undefined);
    return { message: "If an eligible account exists, an email will arrive shortly." };
  }
  const key = digest(input.token);
  const newHash = input.action === "reset" ? await hashPassword(input.password) : null;
  const welcome = await database().$transaction(async tx => {
    const entry = await tx.verificationToken.findUnique({ where: { digest: key } });
    if (!entry || entry.purpose !== input.action || entry.expiresAt <= new Date()) throw new AppError("This link has expired or was already used.");
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "email" = ${entry.email} FOR UPDATE`;
    const deleted = await tx.verificationToken.deleteMany({ where: { digest: key } });
    if (deleted.count !== 1) throw new AppError("This link has already been used.");
    const prior = await tx.user.findUniqueOrThrow({ where: { email: entry.email }, select: { welcomeEligible: true, emailVerified: true } });
    const user = await tx.user.update({ where: { email: entry.email }, data: newHash
      ? { passwordHash: newHash, sessionVersion: { increment: 1 } } : { emailVerified: new Date(), welcomeEligible: false } });
    await tx.verificationToken.deleteMany({ where: { email: entry.email, purpose: input.action } });
    if (input.action !== "verify" || !prior.welcomeEligible || prior.emailVerified) return 0;
    const amount = (await storeSettings(tx)).welcome;
    if (!amount) return 0;
    const granted = await tx.walletTransaction.createMany({ data: { userId: user.id, amount, kind: "WELCOME_GRANT", reference: user.id,
      idempotencyKey: `welcome:${user.id}`, reason: "Complimentary credit for verified account" }, skipDuplicates: true });
    if (!granted.count) return 0;
    await tx.wallet.upsert({ where: { userId: user.id }, create: { userId: user.id, balance: amount }, update: { balance: { increment: amount } } });
    return amount;
  });
  return { message: input.action === "verify" ? "Email verified." : "Password updated. Sign in with your new password.", welcome };
}
