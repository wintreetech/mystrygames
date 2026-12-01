import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/db/client";
import { adventureState, adventureView, applyAdventure, beginAdventure, type AdventureAction, type AdventureState, type AdventureView } from "@/features/game/adventure";
import { GameRuleError, newProgress, progressSchema } from "@/features/game/engine";
import { stageCost, stageNames } from "@/lib/adventure";
import { AppError } from "./security";
import { database } from "./db";
import { award } from "./game";
import { getCase } from "./catalog";
import { caseSettings } from "./economy";
import { bundledExhibit } from "./exhibit-art";

const temporarySecret = randomBytes(32);
const tokenSchema = z.object({ slug: z.string(), version: z.string(), expires: z.number(), state: adventureState });
const signature = (payload: string) => createHmac("sha256", process.env.AUTH_SECRET ?? temporarySecret).update(`adventure:${payload}`).digest();

function guestToken(slug: string, version: string, state: AdventureState) {
  const payload = Buffer.from(JSON.stringify({ slug, version, state, expires: Date.now() + 30 * 86400000 })).toString("base64url");
  return `${payload}.${signature(payload).toString("base64url")}`;
}

function guestProgress(token: string | undefined, slug: string, version: string) {
  if (!token || token.length > 18000) return null;
  try {
    const [payload, seal, extra] = token.split(".");
    if (!payload || !seal || extra) return null;
    const proof = Buffer.from(seal, "base64url");
    if (proof.length !== 32 || !timingSafeEqual(proof, signature(payload))) return null;
    const value = tokenSchema.parse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    return value.slug === slug && value.version === version && value.expires >= Date.now() ? value.state : null;
  } catch { return null; }
}

type AdventureResult = { view: AdventureView; feedback?: string; correct?: boolean; token?: string; charged?: number; shortfall?: number };

function withArtwork(slug: string, view: AdventureView) {
  return { ...view, clues: view.clues.map(clue => ({
    ...clue, image: Boolean(clue.text && (clue.image || bundledExhibit(slug, clue.id))),
  })) };
}

function progressionAllowed(stage: number, unlocks: { stage: number }[]) {
  return Array.from({ length: Math.min(stage, 5) }, (_, index) => index + 1).every(required => unlocks.some(row => row.stage === required));
}

export async function currentAdventure(slug: string, userId?: string) {
  const item = await getCase(slug, userId);
  if (!item) return null;
  const settings = await caseSettings(slug, item.definition.tier);
  return { item, settings };
}

export async function runAdventure(slug: string, userId: string | undefined, action: AdventureAction, token?: string): Promise<AdventureResult> {
  try {
    if (!userId) {
      const initial = await currentAdventure(slug);
      if (!initial) throw new AppError("Mystery not found.", 404);
      const { item, settings } = initial;
      const free = item.definition.tier === "free";
      if (!free && action.type !== "load") throw new AppError("Sign in to unlock the next scene.", 401);
      const state = free ? guestProgress(token, slug, item.versionId) ?? beginAdventure() : beginAdventure();
      const result = applyAdventure(item.definition, settings, state, action);
      return { ...result, view: withArtwork(slug, adventureView(item.definition, settings, result.state, item.owned, [], null)),
        token: free ? guestToken(slug, item.versionId, result.state) : undefined };
    }
    return await database().$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      return runAccountAdventure(tx, slug, userId, action, token);
    }, { timeout: 15000 });
  } catch (error) {
    if (error instanceof GameRuleError) throw new AppError(error.message, error.status);
    throw error;
  }
}

async function runAccountAdventure(tx: Prisma.TransactionClient, slug: string, userId: string, action: AdventureAction, token?: string): Promise<AdventureResult> {
  const item = await getCase(slug, userId, tx);
  if (!item) throw new AppError("Mystery not found.", 404);
  const settings = await caseSettings(slug, item.definition.tier, tx);
  const key = { userId_caseId: { userId, caseId: item.id } };
  const saved = await tx.caseProgress.findUnique({ where: key });
  const unlocks = await tx.caseStageUnlock.findMany({ where: { userId, caseId: item.id } });
  let balance = (await tx.wallet.findUnique({ where: { userId } }))?.balance ?? 0;
  const stored = saved?.adventure ? adventureState.parse(saved.adventure) :
    item.definition.tier === "free" ? guestProgress(token, slug, item.versionId) ?? beginAdventure() : beginAdventure();
  const prior = item.owned || progressionAllowed(stored.stage, unlocks) ? stored : beginAdventure();
  const result = applyAdventure(item.definition, settings, prior, action);
  const show = (state: AdventureState) => withArtwork(slug, adventureView(item.definition, settings, state, item.owned, unlocks, balance));
  let charged = 0;
  if (action.type === "advance" && result.state.stage > prior.stage && !item.owned && !unlocks.some(row => row.stage === result.state.stage)) {
    const stage = result.state.stage;
    const cost = stageCost(settings, stage);
    if (action.price !== cost) return { view: show(prior), feedback: "The stage price changed. Review the updated cost before continuing." };
    if (cost > balance) return { view: show(prior), shortfall: cost - balance };
    if (cost) {
      const debited = await tx.wallet.updateMany({ where: { userId, balance: { gte: cost } }, data: { balance: { decrement: cost } } });
      if (!debited.count) throw new AppError("Your balance changed. Refresh your wallet and try again.", 409);
    }
    const unlock = await tx.caseStageUnlock.create({ data: { userId, caseId: item.id, stage, credits: cost } });
    if (cost) await tx.walletTransaction.create({ data: { userId, kind: "STAGE_UNLOCK", amount: -cost, reference: unlock.id,
      idempotencyKey: `stage:${userId}:${item.id}:${stage}`, reason: `${item.definition.title} · ${stageNames[stage]}` } });
    unlocks.push(unlock);
    balance -= cost;
    charged = cost;
  }
  const legacyState = saved ? progressSchema.parse(saved.state) : newProgress();
  if (result.state.finished && (!prior.finished || !saved?.adventure)) {
    result.state.rewarded = Boolean(await award(tx, userId, item.id, item.definition, { evidence: result.state.seen, tries: result.state.tries, marked: [] }));
  }
  const row = await tx.caseProgress.upsert({ where: key,
    create: { userId, caseId: item.id, versionId: item.versionId, adventure: result.state, state: legacyState },
    update: { adventure: result.state },
  });
  if (action.type === "solve") await tx.puzzleAttempt.create({ data: { progressId: row.id, puzzleId: action.id, correct: result.correct === true } });
  if (action.type === "deduce") await tx.investigationSubmission.create({ data: { progressId: row.id, deduction: action, correct: result.correct === true } });
  return { ...result, view: show(result.state), charged };
}

export async function adventureExhibit(slug: string, id: string, userId?: string, token?: string) {
  const item = await getCase(slug, userId);
  if (!item) throw new AppError("Clue artwork not found.", 404);
  const row = userId ? await database().caseProgress.findUnique({ where: { userId_caseId: { userId, caseId: item.id } } }) : null;
  const state = row?.adventure ? adventureState.parse(row.adventure) : item.definition.tier === "free" ? guestProgress(token, slug, item.versionId) : null;
  if (state && userId && !item.owned && !progressionAllowed(state.stage, await database().caseStageUnlock.findMany({ where: { userId, caseId: item.id } }))) throw new AppError("Clue artwork not found.", 404);
  const seen = state?.seen ?? [];
  const clue = item.definition.evidence.find(clue => clue.id === id && seen.includes(id));
  if (!clue) throw new AppError("Clue artwork not found.", 404);
  if (clue.imageAsset) return { kind: "stored", key: clue.imageAsset } as const;
  const asset = bundledExhibit(slug, id);
  if (!asset) throw new AppError("Clue artwork not found.", 404);
  return { kind: "bundled", key: asset } as const;
}
