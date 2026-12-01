import { definitions, publicCases } from "@/content/cases";
import { caseSchema, categories, summarize } from "@/content/model";
import { defaultAdventure } from "@/lib/adventure";
import { database } from "./db";
import { hasDatabase } from "./config";
import type { Prisma } from "@/generated/db/client";
import { adventureOverrides } from "./economy";

export async function listCategories() {
  return hasDatabase() ? database().category.findMany({ orderBy: { name: "asc" } }) : [...categories];
}

export async function archiveNotice() {
  const record = hasDatabase() ? await database().siteConfiguration.findUnique({ where: { key: "archive-notice" } }) : null;
  return typeof record?.value === "string" ? record.value : "";
}

export async function listCases(includeTutorial = false) {
  const cards = hasDatabase()
    ? (await database().mysteryCase.findMany({
        where: { archived: false, publishedVersionId: { not: null } },
        select: { publishedVersion: { select: { definition: true } } }, orderBy: { code: "asc" },
      })).flatMap(row => row.publishedVersion ? [summarize(caseSchema.parse(row.publishedVersion.definition))] : [])
    : publicCases;
  const overrides = await adventureOverrides();
  return cards.filter(item => includeTutorial || item.slug !== "the-first-clue").map(item => ({
    ...item, adventure: item.tier === "free" ? defaultAdventure(item.slug, item.tier) : overrides.get(item.slug) ?? defaultAdventure(item.slug, item.tier),
  }));
}

export async function getCase(slug: string, userId?: string, transaction?: Prisma.TransactionClient) {
  if (!hasDatabase()) {
    const definition = definitions.find(item => item.slug === slug);
    return definition ? { id: slug, versionId: `bundle-${slug}`, definition, owned: definition.tier === "free" } : null;
  }
  const db = transaction ?? database();
  const item = await db.mysteryCase.findUnique({
    where: { slug },
    select: { id: true, archived: true, publishedVersion: { select: { id: true, definition: true } },
      progress: { where: { userId: userId ?? "" }, include: { version: { select: { id: true, definition: true } } }, take: 1 },
      entitlements: { where: { userId: userId ?? "" }, select: { id: true }, take: 1 },
      stages: { where: { userId: userId ?? "" }, select: { id: true }, take: 1 } },
  });
  if (!item) return null;
  const owned = item.entitlements?.length === 1;
  if ((item.archived || !item.publishedVersion) && !owned && !item.stages.length) return null;
  const version = item.progress?.[0]?.version ?? item.publishedVersion ??
    await db.caseVersion.findFirst({ where: { caseId: item.id }, orderBy: { version: "desc" } });
  if (!version) return null;
  const definition = caseSchema.parse(version.definition);
  return { id: item.id, versionId: version.id, definition, owned: definition.tier === "free" || owned };
}

