import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/db/client";
import { definitions } from "@/content/cases";
import { gameAction, GameRuleError, gameView, mergeProgress, newProgress, progressSchema, type Action, type GameView, type Progress } from "@/features/game/engine";
import type { CaseDefinition } from "@/content/model";
import { database } from "./db";
import { getCase } from "./catalog";
import { AppError } from "./security";

const devKey = randomBytes(32).toString("hex");
const claimsSchema = z.object({ slug: z.string(), version: z.string(), expires: z.number(), state: progressSchema });
const key = () => process.env.AUTH_SECRET ?? devKey;
const signature = (value: string) => createHmac("sha256", key()).update(`guest-progress:${value}`).digest();

function encode(slug: string, version: string, state: Progress) {
  const value = Buffer.from(JSON.stringify({ slug, version, state, expires: Date.now() + 30 * 86400000 })).toString("base64url");
  return `${value}.${signature(value).toString("base64url")}`;
}

function decode(token: string | undefined, slug: string, version: string) {
  if (!token || token.length > 95000) return null;
  try {
    const [value, signed, extra] = token.split(".");
    if (!value || !signed || extra) return null;
    const bytes = Buffer.from(signed, "base64url");
    if (bytes.length !== 32 || !timingSafeEqual(bytes, signature(value))) return null;
    const claims = claimsSchema.parse(JSON.parse(Buffer.from(value, "base64url").toString("utf8")));
    return claims.slug === slug && claims.version === version && claims.expires > Date.now() ? claims.state : null;
  } catch { return null; }
}

export async function award(tx: Prisma.TransactionClient, userId: string, caseId: string, definition: CaseDefinition, state: Pick<Progress, "evidence" | "tries" | "marked">) {
  const first = await tx.caseCompletion.createMany({ data: { userId, caseId }, skipDuplicates: true });
  if (!first.count) return;
  await tx.xPTransaction.create({ data: { userId, event: `case:${caseId}`, amount: definition.xp } });
  const eligible = ["first-case", `case-${definition.slug}`];
  if (state.evidence.length === definition.evidence.length) eligible.push("evidence-expert");
  if (state.tries === 1) eligible.push("perfect-deduction");
  if (state.marked.length) eligible.push("observant-detective");
  if (definition.category === "ancient-secrets") eligible.push("ancient-explorer");
  if (definition.puzzles.some(item => item.type === "Timeline reconstruction")) eligible.push("timeline-master");
  if (definition.puzzles.some(item => item.type === "Substitution cipher")) eligible.push("cipher-specialist");
  const completions = await tx.caseCompletion.findMany({ where: { userId }, select: { mysteryCase: { select: { slug: true } } } });
  const completed = new Set(completions.map(item => item.mysteryCase.slug));
  if (definitions.filter(item => item.tier !== "free").every(item => completed.has(item.slug))) eligible.push("complete-season");
  if (definitions.filter(item => item.puzzles.some(puzzle => puzzle.type === "Substitution cipher")).every(item => completed.has(item.slug))) eligible.push("master-decoder");
  if (await tx.userEntitlement.count({ where: { userId } }) >= 5) eligible.push("mystery-collector");
  const available = await tx.achievement.findMany({ where: { id: { in: eligible } }, select: { id: true } });
  await tx.userAchievement.createMany({ data: available.map(badge => ({ userId, achievementId: badge.id })), skipDuplicates: true });
  return true;
}

export async function runGame(slug: string, userId: string | undefined, action: Action, token?: string): Promise<{ view: GameView; feedback?: string; correct?: boolean; token?: string }> {
  try {
    if (userId) return await database().$transaction(async tx => {
      // Serialize progress updates and purchases for this user across requests.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const item = await getCase(slug, userId, tx);
      if (!item) throw new AppError("Case not found.", 404);
      if (!item.owned) throw new AppError("Open the visual adventure to play this case.", 403);
      const record = await tx.caseProgress.findUnique({ where: { userId_caseId: { userId, caseId: item.id } } });
      const saved = record ? progressSchema.parse(record.state) : newProgress();
      const guest = decode(token, slug, item.versionId);
      const combined = guest ? mergeProgress(saved, guest) : saved;
      const initial = !item.owned && combined.chapter > 0 ? newProgress() : combined;
      const result = gameAction(item.definition, initial, item.owned, action);
      const row = await tx.caseProgress.upsert({
        where: { userId_caseId: { userId, caseId: item.id } },
        create: { userId, caseId: item.id, versionId: item.versionId, state: result.state },
        update: { state: result.state },
      });
      if (action.type === "solve") await tx.puzzleAttempt.create({ data: { progressId: row.id, puzzleId: action.id, correct: result.correct === true } });
      if (action.type === "deduce") await tx.investigationSubmission.create({ data: { progressId: row.id, deduction: action, correct: result.correct === true } });
      if (result.state.finished) await award(tx, userId, item.id, item.definition, result.state);
      if (action.type === "load" && !record) await analytics(tx, userId, "preview_started", slug);
      if (action.type === "advance" && result.state.completed.length > saved.completed.length) await analytics(tx, userId, result.state.completed.length === 1 ? "preview_completed" : "chapter_completed", slug);
      if (action.type === "deduce" && !saved.finished && result.state.finished) await analytics(tx, userId, "case_solved", slug);
      return { view: gameView(item.definition, result.state, item.owned), feedback: result.feedback, correct: result.correct };
    }, { timeout: 12000 });
    const item = await getCase(slug);
    if (!item) throw new AppError("Case not found.", 404);
    if (!item.owned) throw new AppError("Open the visual adventure to play this case.", 403);
    const state = decode(token, slug, item.versionId) ?? newProgress();
    const result = gameAction(item.definition, state, item.owned, action);
    return { view: gameView(item.definition, result.state, item.owned), feedback: result.feedback, correct: result.correct,
      token: encode(slug, item.versionId, result.state) };
  } catch (error) {
    if (error instanceof GameRuleError) throw new AppError(error.message, error.status);
    throw error;
  }
}

async function analytics(tx: Prisma.TransactionClient, userId: string, event: string, caseSlug: string) {
  if ((await tx.userPreference.findUnique({ where: { userId } }))?.analytics) {
    await tx.analyticsEvent.create({ data: { event, caseSlug } });
  }
}

export async function exhibitImage(slug: string, id: string, userId?: string, token?: string) {
  const item = await getCase(slug, userId);
  if (!item) throw new AppError("Image not found.", 404);
  const record = userId ? await database().caseProgress.findUnique({ where: { userId_caseId: { userId, caseId: item.id } } }) : null;
  const progress = record ? progressSchema.parse(record.state) : decode(token, slug, item.versionId);
  const chapter = item.definition.chapters.find(entry => entry.evidence.includes(id));
  if (!progress?.evidence.includes(id) || !chapter || (!chapter.free && !item.owned)) throw new AppError("Image not found.", 404);
  const image = item.definition.evidence.find(entry => entry.id === id)?.imageAsset;
  if (!image) throw new AppError("Image not found.", 404);
  return image;
}
