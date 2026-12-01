import { z } from "zod";

export const categories = [
  { slug: "detective-mysteries", name: "Detective Mysteries", description: "Alibis, motives, and the details someone overlooked." },
  { slug: "ancient-secrets", name: "Ancient Mysteries", description: "Read the traces that history left behind." },
  { slug: "spy-missions", name: "Hidden Secrets", description: "Follow aliases, signals, and secret exchanges." },
  { slug: "paranormal-mysteries", name: "Strange Discoveries", description: "Look for an explanation after the lights go out." },
  { slug: "science-fiction", name: "Science Fiction", description: "Investigate signals, experiments, and futures out of order." },
  { slug: "treasure-investigations", name: "Adventure Mysteries", description: "Trace the route of expeditions and missing discoveries." },
] as const;

export const puzzleTypes = [
  "Substitution cipher", "Symbol matching", "Number sequence", "Timeline reconstruction",
  "Document comparison", "Hidden object", "Image fragments", "Pattern recognition",
  "Letter arrangement", "Logic grid", "Evidence matching", "Audio pattern", "Map navigation",
  "Color sequence", "Geometric rotation", "Mirror reflection", "Memory sequence",
  "Coordinate matching", "Contradictory statements", "Fictional combination",
] as const;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const copy = z.string().trim().min(1).max(5000);
const choice = z.object({ id: slug, label: copy, response: copy, evidence: slug.optional() });
const character = z.object({ id: slug, name: copy, role: copy, bio: copy, greeting: copy, choices: z.array(choice).min(1) });
export const assetKey = z.string().regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:png|jpg|webp)$/);
const evidence = z.object({ id: slug, title: copy, kind: z.enum(["Document", "Photograph", "Object", "Record", "Correspondence", "Audio"]), text: copy, requires: z.array(slug).default([]), imageAsset: assetKey.optional() });
const puzzle = z.object({ id: slug, title: copy, type: z.enum(puzzleTypes), prompt: copy, hint: copy,
  options: z.array(copy).max(12), mode: z.enum(["choice", "text", "order"]), answer: z.array(copy).min(1).max(12), evidence: z.array(slug).min(1) });
const chapter = z.object({ id: slug, title: copy, scene: copy, free: z.boolean(), evidence: z.array(slug).min(1), puzzle: slug });
const event = z.object({ id: slug, label: copy });

export const caseSchema = z.object({
  slug, code: z.string().regex(/^MV-\d{3}$/), title: copy, category: z.enum(categories.map(c => c.slug) as [string, ...string[]]),
  synopsis: copy, opening: copy, difficulty: z.enum(["Beginner", "Intermediate", "Advanced", "Expert"]),
  minutes: z.number().int().min(3).max(180), age: z.number().int().min(13).max(18), xp: z.number().int().min(0).max(1000),
  accent: z.string().regex(/^#[a-fA-F0-9]{6}$/), artwork: z.enum(["diamond","door","letter","frame","safe","train","book","clock","sun","key","radio","orbit","phone","mask","mansion","music","wave","station","island","archive","mountain","compass","map"]),
  badge: copy, tier: z.enum(["free", "short", "standard", "advanced", "cinematic"]), coverAsset: assetKey.optional(),
  chapters: z.array(chapter).min(3).max(50), evidence: z.array(evidence).min(8).max(180), characters: z.array(character).min(2).max(30),
  puzzles: z.array(puzzle).min(3).max(50), timeline: z.array(event).min(3).max(12),
  deduction: z.object({ suspect: slug, evidence: z.array(slug).min(2), reasoning: z.array(copy).min(2).max(8), correctReason: z.number().int().min(0), explanation: copy }),
});

export const caseDraftSchema = caseSchema.extend({
  chapters: z.array(chapter).max(50),
  evidence: z.array(evidence).max(180),
  characters: z.array(character).max(30),
  puzzles: z.array(puzzle).max(50),
  timeline: z.array(event).max(12),
  deduction: z.object({ suspect: slug.optional(), evidence: z.array(slug).max(24).optional(),
    reasoning: z.array(copy).max(8).optional(), correctReason: z.number().int().min(0).optional(), explanation: copy.optional() }),
});

export type CaseDefinition = z.infer<typeof caseSchema>;
export type CaseDraft = z.infer<typeof caseDraftSchema>;
export type Puzzle = z.infer<typeof puzzle>;
export type Character = z.infer<typeof character>;
export type PublicCase = Pick<CaseDefinition, "slug" | "code" | "title" | "category" | "synopsis" | "difficulty" | "minutes" | "age" | "accent" | "artwork" | "tier" | "badge" | "xp" | "coverAsset"> & {
  evidenceCount: number;
  chapterCount: number;
};

export function summarize(definition: CaseDefinition): PublicCase {
  const { slug, code, title, category, synopsis, difficulty, minutes, age, accent, artwork, tier, badge, xp, coverAsset } = definition;
  return { slug, code, title, category, synopsis, difficulty, minutes, age, accent, artwork, tier, badge, xp, coverAsset,
    evidenceCount: definition.evidence.length, chapterCount: definition.chapters.length };
}

export const normalizeAnswer = (value: string) => value.normalize("NFKC").trim().toLocaleLowerCase("en").replace(/\s+/g, " ");

export function matchesPuzzle(puzzle: Puzzle, answers: string[]) {
  return answers.length === puzzle.answer.length && answers.every((answer, index) =>
    normalizeAnswer(answer) === normalizeAnswer(puzzle.answer[index]));
}

export function validateDefinition(input: unknown) {
  const parsed = caseSchema.safeParse(input);
  if (!parsed.success) return { errors: parsed.error.issues.map(issue => `${issue.path.join(".")} · ${issue.message}`) };
  const value = parsed.data;
  const errors: string[] = [];
  const groups = [value.chapters, value.evidence, value.characters, value.puzzles, value.timeline];
  if (groups.some(group => new Set(group.map(item => item.id)).size !== group.length)) errors.push("IDs must be unique within each collection.");
  if (!value.chapters[0].free || value.chapters.some((item, index) => item.free !== (value.tier === "free" || index === 0))) errors.push("The first chapter must be free. Paid cases may expose only the first chapter.");
  const found = new Set<string>();
  const usedPuzzles = new Set<string>();
  for (const chapter of value.chapters) {
    for (const id of chapter.evidence) {
      const clue = value.evidence.find(item => item.id === id);
      if (found.has(id) || !clue || clue.requires.some(requirement => !found.has(requirement))) errors.push(`${chapter.id} includes unreachable or duplicate evidence ${id}.`);
      found.add(id);
    }
    const puzzle = value.puzzles.find(item => item.id === chapter.puzzle);
    if (!puzzle || usedPuzzles.has(chapter.puzzle) || puzzle.evidence.some(id => !found.has(id))) errors.push(`${chapter.id} has an unreachable or duplicate puzzle.`);
    if (puzzle?.mode === "choice" && (puzzle.answer.length !== 1 || !puzzle.options.includes(puzzle.answer[0]))) errors.push(`${puzzle.id} has an invalid choice solution.`);
    if (puzzle?.mode === "text" && puzzle.answer.length !== 1) errors.push(`${puzzle.id} needs one text solution.`);
    if (puzzle?.mode === "order" && (new Set(puzzle.options).size !== puzzle.options.length || new Set(puzzle.answer).size !== puzzle.options.length || puzzle.options.some(option => !puzzle.answer.includes(option)))) errors.push(`${puzzle.id} has an invalid sequence solution.`);
    usedPuzzles.add(chapter.puzzle);
  }
  if (found.size !== value.evidence.length || value.evidence.some(item => !found.has(item.id)) || usedPuzzles.size !== value.puzzles.length) errors.push("Some evidence or puzzles are outside the playable chapters.");
  if (value.characters.some(person => person.choices.some(item => item.evidence && !found.has(item.evidence)))) errors.push("Dialogue refers to unknown evidence.");
  if (!value.characters.some(person => person.id === value.deduction.suspect) || new Set(value.deduction.evidence).size !== value.deduction.evidence.length || value.deduction.evidence.some(id => !found.has(id)) || value.deduction.correctReason >= value.deduction.reasoning.length) errors.push("The deduction criteria are incomplete.");
  return errors.length ? { errors } : { value, errors };
}
