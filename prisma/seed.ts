import "dotenv/config";
import { isDeepStrictEqual } from "node:util";
import { definitions } from "../src/content/cases";
import { caseSchema, categories, validateDefinition } from "../src/content/model";
import { legalPages } from "../src/content/legal";
import { achievements } from "../src/lib/pricing";
import { creditProduct } from "../src/lib/credits";
import { database } from "../src/server/db";
import { hashPassword } from "../src/server/security";

const db = database();

async function seed() {
  const retiredNames: Partial<Record<string, string>> = { "ancient-secrets": "Ancient Secrets", "spy-missions": "Spy Missions",
    "paranormal-mysteries": "Paranormal Mysteries", "treasure-investigations": "Treasure Investigations" };
  for (const category of categories) {
    await db.category.upsert({ where: { slug: category.slug }, create: category, update: {} });
    if (retiredNames[category.slug]) await db.category.updateMany({ where: { slug: category.slug, name: retiredNames[category.slug] }, data: { name: category.name } });
  }
  for (const [id, name, description] of achievements) await db.achievement.upsert({ where: { id }, create: { id, name, description }, update: {} });
  for (const definition of definitions) {
    const checked = validateDefinition(definition);
    if (!checked.value) throw new Error(`${definition.title} · ${checked.errors.join(" ")}`);
    await db.$transaction(async tx => {
      const item = await tx.mysteryCase.upsert({
        where: { slug: definition.slug }, update: {},
        create: { slug: definition.slug, code: definition.code, title: definition.title, categorySlug: definition.category, draft: definition },
      });
      const initial = await tx.caseVersion.findUnique({ where: { caseId_version: { caseId: item.id, version: 1 } } });
      if (!initial) {
        const version = await tx.caseVersion.create({ data: { caseId: item.id, version: 1, definition } });
        await tx.mysteryCase.update({ where: { id: item.id }, data: { publishedVersionId: version.id } });
      }
      if (definition.slug === "the-midnight-heist" && initial && item.publishedVersionId === initial.id) {
        const old = caseSchema.safeParse(initial.definition);
        const priorEdition = { ...definition, characters: definition.characters.slice(0, 3) };
        if (old.success && isDeepStrictEqual(old.data, caseSchema.parse(priorEdition))) {
          const version = await tx.caseVersion.create({ data: { caseId: item.id, version: 2, definition } });
          const priorDraft = caseSchema.safeParse(item.draft);
          await tx.mysteryCase.update({ where: { id: item.id }, data: { publishedVersionId: version.id,
            draft: priorDraft.success && isDeepStrictEqual(priorDraft.data, old.data) ? definition : undefined } });
        }
      }
      const badge = { id: `case-${definition.slug}`, name: definition.badge, description: `Complete ${definition.title}.` };
      await tx.achievement.upsert({ where: { id: badge.id }, create: badge, update: {} });
    });
  }
  await db.product.upsert({ where: { id: creditProduct }, update: {}, create: {
    id: creditProduct, kind: "CREDITS", title: "Investigation Credits", description: "Credits for unlocking mystery adventure stages.", caseSlugs: [],
  } });
  for (const doc of legalPages) {
    await db.legalDocument.upsert({ where: { slug: doc.slug }, create: doc, update: {} });
    if (["terms", "refunds", "digital-delivery", "credits"].includes(doc.slug)) {
      await db.legalDocument.updateMany({ where: { slug: doc.slug, approved: false, version: 1, body: { not: doc.body } }, data: { body: doc.body, version: 2 } });
    }
  }
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 12) throw new Error("SEED_ADMIN_PASSWORD must contain at least 12 characters.");
    const passwordHash = await hashPassword(password);
    await db.user.upsert({ where: { email }, create: { email, name: "Archive Administrator", emailVerified: new Date(), passwordHash, role: "ADMIN" }, update: {} });
  }
  console.log(`Seeded and validated ${definitions.length} investigations.`);
}

seed().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
