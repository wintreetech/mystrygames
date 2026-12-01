import type { Prisma } from "@/generated/db/client";
import { creditSettingsSchema, defaultCreditSettings } from "@/lib/credits";
import { adventureSettingsSchema, defaultAdventure } from "@/lib/adventure";
import { database } from "./db";
import { hasDatabase } from "./config";

export async function storeSettings(tx?: Prisma.TransactionClient) {
  if (!hasDatabase()) return defaultCreditSettings;
  const row = await (tx ?? database()).siteConfiguration.findUnique({ where: { key: "credit-economy-v3" } });
  return creditSettingsSchema.parse(row?.value ?? defaultCreditSettings);
}

export async function caseSettings(slug: string, tier: string, tx?: Prisma.TransactionClient) {
  if (tier === "free" || !hasDatabase()) return defaultAdventure(slug, tier);
  const row = await (tx ?? database()).siteConfiguration.findUnique({ where: { key: `adventure:${slug}` } });
  return adventureSettingsSchema.parse(row?.value ?? defaultAdventure(slug, tier));
}

export async function adventureOverrides() {
  if (!hasDatabase()) return new Map();
  const rows = await database().siteConfiguration.findMany({ where: { key: { startsWith: "adventure:" } } });
  return new Map(rows.map(row => [row.key.slice("adventure:".length), adventureSettingsSchema.parse(row.value)]));
}
