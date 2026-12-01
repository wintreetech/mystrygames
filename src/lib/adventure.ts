import { z } from "zod";

export const stageNames = ["Story", "Explore", "Discover", "Question", "Solve", "Final Investigation", "Reveal"] as const;
export const adventureTiers = ["Quick", "Standard", "Extended"] as const;
const stagePrice = z.number().int().min(0).max(100);
const image = z.string().regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:png|jpg|webp)$/);
export const adventureSettingsSchema = z.object({
  size: z.enum(adventureTiers),
  minutes: z.number().int().min(5).max(90),
  costs: z.tuple([stagePrice, stagePrice, stagePrice, stagePrice, stagePrice]),
  location: z.string().trim().max(100).optional(),
  locationAsset: image.optional(),
  portraits: z.record(z.string().max(100), image).optional(),
  hotspots: z.array(z.object({ exhibit: z.string().regex(/^[a-z0-9-]+$/).max(100), x: z.number().min(7).max(93), y: z.number().min(13).max(87) })).max(25).optional(),
});
export type AdventureSettings = z.infer<typeof adventureSettingsSchema>;
const quick = new Set(["the-glass-key","the-empty-safe","the-unknown-caller","the-last-passenger","the-stolen-portrait","the-broken-compass"]);
const long = new Set(["the-final-archive","the-forgotten-mansion","secrets-beneath-cairo","the-lost-expedition","station-zero"]);

export function defaultAdventure(slug: string, tier: string): AdventureSettings {
  if (tier === "free") return { size: "Quick", minutes: 6, costs: [0, 0, 0, 0, 0] };
  if (quick.has(slug)) return { size: "Quick", minutes: 8, costs: [2, 2, 2, 2, 2] };
  if (long.has(slug)) return { size: "Extended", minutes: 35, costs: [10, 10, 10, 10, 10] };
  return { size: "Standard", minutes: slug === "room-307" ? 15 : 20, costs: [5, 5, 5, 5, 5] };
}

export function stageCost(settings: AdventureSettings, stage: number) {
  return settings.costs[stage - 1] ?? 0;
}

export function totalCredits(settings: AdventureSettings) {
  return settings.costs.reduce((total, cost) => total + cost, 0);
}
