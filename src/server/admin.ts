import { z } from "zod";
import type { Prisma } from "@/generated/db/client";
import { categories, caseDraftSchema, caseSchema, validateDefinition } from "@/content/model";
import { creditSettingsSchema } from "@/lib/credits";
import { adventureSettingsSchema, adventureTiers } from "@/lib/adventure";
import { database } from "./db";
import { paymentConfig } from "./config";
import { sendMail } from "./email";
import { reviewRefund } from "./payments";
import { AppError } from "./security";

const key = z.string().min(1).max(120);
const viewText = z.string().trim().min(1).max(5000);
export const adminInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("case-save"), id: key.optional(), definition: z.unknown(), publish: z.boolean() }),
  z.object({ action: z.literal("case-validate"), definition: z.unknown() }),
  z.object({ action: z.literal("case-unpublish"), id: key }),
  z.object({ action: z.literal("category"), slug: z.enum(categories.map(item => item.slug) as [string, ...string[]]), name: z.string().trim().min(2).max(70), description: z.string().trim().min(4).max(300) }),
  creditSettingsSchema.safeExtend({ action: z.literal("economy") }),
  z.object({ action: z.literal("adventure-settings"), id: key, size: z.enum(adventureTiers), minutes: z.number().int(), location: z.string().max(100),
    locationAsset: z.string().max(50), portraits: z.string().max(12000), hotspots: z.string().max(12000),
    explore: z.number().int(), discover: z.number().int(), question: z.number().int(), solve: z.number().int(), final: z.number().int() }),
  z.object({ action: z.literal("user-role"), userId: key, role: z.enum(["DETECTIVE", "ADMIN"]) }),
  z.object({ action: z.literal("wallet"), userId: key, amount: z.number().int().min(-25000).max(25000), reason: viewText, requestKey: z.uuid() }),
  z.object({ action: z.literal("refund"), id: key, approve: z.boolean() }),
  z.object({ action: z.literal("ticket"), id: key, status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]), response: z.string().trim().max(5000) }),
  z.object({ action: z.literal("legal"), slug: key, title: z.string().trim().min(2).max(120), body: z.string().trim().min(10).max(18000), approved: z.boolean() }),
  z.object({ action: z.literal("settings"), notice: z.string().max(240) }),
]);

function audit(tx: Prisma.TransactionClient, actorId: string, action: string, target: string, details?: Prisma.InputJsonValue) {
  return tx.auditLog.create({ data: { actorId, action, target, details } });
}

export async function adminAction(actorId: string, input: z.infer<typeof adminInput>) {
  const db = database();
  if (input.action === "refund") return reviewRefund(input.id, actorId, input.approve);
  if (input.action === "case-validate") {
    const checked = validateDefinition(input.definition);
    if (!checked.value) throw new AppError(checked.errors.join(" "), 422);
    return { message: "The case passes structure, dependency and solution validation." };
  }
  if (input.action === "case-save") {
    const definition = (input.publish ? caseSchema : caseDraftSchema).safeParse(input.definition);
    if (!definition.success) throw new AppError(definition.error.issues.map(issue => `${issue.path.join(".")} · ${issue.message}`).join(" "), 422);
    const value = definition.data;
    if (input.publish) {
      const checked = validateDefinition(value);
      if (!checked.value) throw new AppError(checked.errors.join(" "), 422);
    }
    const id = await db.$transaction(async tx => {
      let item;
      if (input.id) {
        await tx.$queryRaw`SELECT "id" FROM "MysteryCase" WHERE "id" = ${input.id} FOR UPDATE`;
        item = await tx.mysteryCase.findUnique({ where: { id: input.id } });
        if (!item) throw new AppError("Case not found.", 404);
        if (value.slug !== item.slug || value.code !== item.code) throw new AppError("Keep the existing slug and case number when editing a case.");
        await tx.mysteryCase.update({ where: { id: item.id }, data: { draft: value } });
      } else {
        if (await tx.mysteryCase.findFirst({ where: { OR: [{ slug: value.slug }, { code: value.code }] } })) throw new AppError("Use a unique case slug and number.", 409);
        item = await tx.mysteryCase.create({ data: { slug: value.slug, code: value.code, title: value.title, categorySlug: value.category, draft: value } });
      }
      if (input.publish) {
        const prior = await tx.caseVersion.aggregate({ where: { caseId: item.id }, _max: { version: true } });
        const version = await tx.caseVersion.create({ data: { caseId: item.id, version: (prior._max.version ?? 0) + 1, definition: value } });
        await tx.mysteryCase.update({ where: { id: item.id }, data: { archived: false, title: value.title, categorySlug: value.category, publishedVersionId: version.id } });
        await tx.achievement.upsert({
          where: { id: `case-${value.slug}` },
          create: { id: `case-${value.slug}`, name: value.badge, description: `Complete ${value.title}.` },
          update: { name: value.badge },
        });
      }
      await audit(tx, actorId, input.publish ? "case.publish" : "case.draft", item.id);
      return item.id;
    });
    return { message: input.publish ? "New case version published." : "Draft saved.", url: input.id ? undefined : `/admin/cases/${id}` };
  }
  const result = await db.$transaction(async tx => {
    switch (input.action) {
      case "case-unpublish":
        await tx.mysteryCase.update({ where: { id: input.id }, data: { archived: true } });
        await audit(tx, actorId, "case.unpublish", input.id);
        break;
      case "category":
        await tx.category.update({ where: { slug: input.slug }, data: { name: input.name, description: input.description } });
        await audit(tx, actorId, "category.update", input.slug);
        break;
      case "economy": {
        const setting = "credit-economy-v3";
        const value = creditSettingsSchema.parse(input);
        const previous = await tx.siteConfiguration.findUnique({ where: { key: setting } });
        await tx.siteConfiguration.upsert({ where: { key: setting }, create: { key: setting, value }, update: { value } });
        await audit(tx, actorId, "credit.economy", setting, { before: previous?.value ?? null, after: value });
        break;
      }
      case "adventure-settings": {
        const item = await tx.mysteryCase.findUnique({ where: { id: input.id }, select: { slug: true, draft: true } });
        if (!item) throw new AppError("Mystery not found.", 404);
        const draft = caseDraftSchema.parse(item.draft);
        if (draft.tier === "free") throw new AppError("The tutorial is always free.");
        let portraits: unknown;
        let hotspots: unknown;
        try { portraits = input.portraits ? JSON.parse(input.portraits) : undefined; hotspots = input.hotspots ? JSON.parse(input.hotspots) : undefined; }
        catch { throw new AppError("Check the JSON for portraits and hotspots."); }
        const value = adventureSettingsSchema.parse({ size: input.size, minutes: input.minutes,
          location: input.location, locationAsset: input.locationAsset || undefined, portraits, hotspots,
          costs: [input.explore, input.discover, input.question, input.solve, input.final] });
        if (value.hotspots?.some(spot => !draft.evidence.some(clue => clue.id === spot.exhibit))) throw new AppError("Each hotspot must reference an exhibit in this case.");
        if (Object.keys(value.portraits ?? {}).some(id => !draft.characters.some(person => person.id === id))) throw new AppError("Each portrait must reference a character in this case.");
        const setting = `adventure:${item.slug}`;
        const previous = await tx.siteConfiguration.findUnique({ where: { key: setting } });
        await tx.siteConfiguration.upsert({ where: { key: setting }, create: { key: setting, value }, update: { value } });
        await audit(tx, actorId, "adventure.settings", item.slug, { before: previous?.value ?? null, after: value });
        break;
      }
      case "user-role":
        if (actorId === input.userId) throw new AppError("Ask another administrator to modify this role.", 409);
        await tx.user.update({ where: { id: input.userId }, data: { role: input.role, sessionVersion: { increment: 1 } } });
        await audit(tx, actorId, "user.role", input.userId, { role: input.role });
        break;
      case "wallet": {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${input.userId} FOR UPDATE`;
        if (!input.amount) throw new AppError("The adjustment must change the balance.");
        if (await tx.walletTransaction.findUnique({ where: { idempotencyKey: input.requestKey } })) return { message: "This wallet adjustment was already recorded." };
        const wallet = await tx.wallet.upsert({ where: { userId: input.userId }, create: { userId: input.userId }, update: {} });
        const reserved = await tx.orderItem.aggregate({ where: { order: { userId: input.userId, status: "PENDING" }, caseSlugs: { isEmpty: true } }, _sum: { credits: true } });
        const balance = wallet.balance + input.amount;
        if (balance < 0 || balance + (reserved._sum.credits ?? 0) > paymentConfig().walletLimit) throw new AppError("The adjustment would exceed wallet limits.", 409);
        await tx.wallet.update({ where: { userId: input.userId }, data: { balance } });
        await tx.walletTransaction.create({ data: { userId: input.userId, kind: "ADMIN_ADJUSTMENT", amount: input.amount, reference: input.requestKey,
          reason: input.reason, idempotencyKey: input.requestKey, administrator: actorId } });
        await audit(tx, actorId, "wallet.adjust", input.userId, { amount: input.amount, reason: input.reason });
        break;
      }
      case "ticket": {
        const ticket = await tx.supportTicket.update({ where: { id: input.id }, data: { status: input.status } });
        if (input.response) await tx.supportMessage.create({ data: { ticketId: ticket.id, fromSupport: true, body: input.response } });
        await audit(tx, actorId, "support.update", input.id, { status: input.status });
        return { message: "Ticket updated.", recipient: ticket.email };
      }
      case "legal":
        await tx.legalDocument.update({ where: { slug: input.slug }, data: { title: input.title, body: input.body, approved: input.approved, version: { increment: 1 } } });
        await audit(tx, actorId, "legal.edit", input.slug, { approved: input.approved });
        break;
      case "settings":
        await tx.siteConfiguration.upsert({ where: { key: "archive-notice" }, create: { key: "archive-notice", value: input.notice }, update: { value: input.notice } });
        await audit(tx, actorId, "site.notice", "archive-notice");
        break;
    }
    return { message: "Changes saved." };
  });
  if (input.action === "ticket" && "recipient" in result && result.recipient) {
    await sendMail(result.recipient, "Support request updated", `Your support request ${input.id} has been updated. ${input.response}`).catch(() => undefined);
  }
  return { message: result.message };
}
