import { z } from "zod";
import { matchesPuzzle, type CaseDefinition } from "@/content/model";
import { stageCost, type AdventureSettings } from "@/lib/adventure";
import { GameRuleError } from "./engine";

const key = z.string().regex(/^[a-z0-9-]+$/).max(100);
const step = z.number().int().min(0).max(6);
export const adventureState = z.object({
  stage: step, seen: z.array(key).max(180), questioned: z.array(key).max(30),
  solved: z.array(key).max(50), tries: z.number().int().nonnegative(), finished: z.boolean(),
  rewarded: z.boolean().optional(),
});
export type AdventureState = z.infer<typeof adventureState>;
export function beginAdventure(): AdventureState {
  return { stage: 0, seen: [], questioned: [], solved: [], tries: 0, finished: false };
}

export const adventureAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("load") }),
  z.object({ type: z.literal("advance"), from: step, price: z.number().int().min(0).max(100) }),
  z.object({ type: z.literal("inspect"), id: key }),
  z.object({ type: z.literal("ask"), id: key, choice: key }),
  z.object({ type: z.literal("solve"), id: key, answers: z.array(z.string().max(250)).max(12) }),
  z.object({ type: z.literal("deduce"), suspect: key, evidence: z.array(key).max(24) }),
  z.object({ type: z.literal("restart") }),
  z.object({ type: z.literal("skip") }),
]);
export type AdventureAction = z.infer<typeof adventureAction>;

const locations: Record<string, string> = {
  "the-first-clue": "The reading room", "the-midnight-heist": "Ashcombe Museum", "room-307": "Larch Hotel",
  "the-silent-letter": "Tamsin’s bookshop", "the-missing-professor": "Hale University", "the-forgotten-mansion": "The boarded mansion",
  "the-phantom-train": "The old waiting room", "the-hidden-library": "Hospice courtyard", "the-clockmakers-secret": "The clock workshop",
  "secrets-beneath-cairo": "The lower observatory", "project-eclipse": "Eclipse research facility", "station-zero": "Station Zero greenhouse",
};
const questions: Record<string, string> = {
  "the-first-clue": "Who left the silver pin?",
  "the-midnight-heist": "Who took the diamond?",
  "room-307": "Who helped the guest leave unseen?",
  "the-silent-letter": "Who sent the delayed letter?",
  "the-missing-professor": "Whose plan explains the voice in the lecture hall?",
  "the-stolen-portrait": "Who moved the original painting?",
  "the-phantom-train": "Who put the phantom train in motion?",
  "the-hidden-library": "Who kept the secret library?",
};
const storyOpenings: Record<string, string> = {
  "the-first-clue": "Someone left a silver club pin beside the field guides. The reading room is closing, and nobody has come back for it. Can you find its owner?",
  "the-midnight-heist": "The Moonlight Star has vanished from the Ashcombe Museum. The glass is intact, the doors are closed, and four people are still on the grounds.",
};

const spots = [[28, 64], [62, 47], [77, 70], [48, 68], [38, 40], [17, 48], [65, 76], [82, 43]];
function content(definition: CaseDefinition, settings: AdventureSettings) {
  const short = settings.size === "Quick";
  const puzzles = short ? definition.puzzles.slice(0, 1) : definition.puzzles;
  const required = new Set([...puzzles.flatMap(puzzle => puzzle.evidence), ...definition.deduction.evidence]);
  if (definition.slug === "the-first-clue") required.add("exhibit-3");
  if (short) {
    for (const item of definition.evidence) if (required.has(item.id)) item.requires.forEach(id => required.add(id));
  }
  return {
    puzzles,
    clues: short ? definition.evidence.filter(item => required.has(item.id)) : definition.evidence,
  };
}

export function nextReady(lesson: ReturnType<typeof content>, state: AdventureState) {
  if (state.stage === 0) return true;
  if (state.stage === 1) return state.seen.length >= 1;
  if (state.stage === 2) return lesson.clues.every(item => state.seen.includes(item.id));
  if (state.stage === 3) return state.questioned.length > 0;
  if (state.stage === 4) return lesson.puzzles.every(item => state.solved.includes(item.id));
  return false;
}

export function adventureView(definition: CaseDefinition, settings: AdventureSettings, state: AdventureState, owned: boolean,
  unlocks: { stage: number; credits: number }[], balance: number | null) {
  const lesson = content(definition, settings);
  const allowed = state.stage === 1 ? lesson.clues.slice(0, 2) : state.stage >= 2 ? lesson.clues : [];
  const prices = settings.costs.map((cost, index) => owned || unlocks.some(row => row.stage === index + 1) ? 0 : cost);
  const opening = storyOpenings[definition.slug] ?? definition.opening;
  return { state, balance, free: definition.tier === "free", total: settings.costs.reduce((sum, cost) => sum + cost, 0), prices,
    spent: unlocks.reduce((sum, entry) => sum + entry.credits, 0), size: settings.size, minutes: settings.minutes,
    nextReady: nextReady(lesson, state), xp: definition.xp, badge: definition.badge,
    location: settings.location || locations[definition.slug] || definition.title,
    locationAsset: settings.locationAsset,
    clueCount: state.stage >= 2 ? lesson.clues.length : Math.min(2, lesson.clues.length),
    opening,
    scene: state.stage === 0 ? opening :
      state.stage === 2 ? definition.slug === "the-first-clue" ? "A return slip beside the shelves may tell us who was here last." : definition.chapters[1]?.scene :
        state.stage >= 4 ? definition.chapters.at(-1)?.scene : undefined,
    clues: allowed.map((item, index) => {
      const custom = settings.hotspots?.find(hotspot => hotspot.exhibit === item.id);
      const positions = definition.slug === "the-first-clue" ? [[25, 72], [47, 45], [76, 74], [72, 38], [49, 68], [88, 52]] :
        definition.slug === "the-midnight-heist" && state.stage === 1 ? [[19, 61], [81, 67]] : spots;
      const [x, y] = positions[index] ?? spots[index % spots.length];
      const seen = state.seen.includes(item.id);
      const missing = item.requires.filter(id => !state.seen.includes(id));
      return { id: item.id, title: item.title, hint: item.kind, text: seen ? item.text : null, image: seen && Boolean(item.imageAsset),
        available: !missing.length, needs: allowed.filter(clue => missing.includes(clue.id)).map(clue => clue.title),
        x: custom?.x ?? x, y: custom?.y ?? y };
    }),
    characters: state.stage >= 3 ? definition.characters.map(person => ({
      id: person.id, name: person.name, role: person.role, bio: person.bio, portrait: settings.portraits?.[person.id],
      choices: person.choices.map((choice, index) => ({ id: choice.id, label: choice.id === "initial-account" ? "What happened?" :
        choice.id === "follow-up" ? "What do you know about this clue?" : choice.label,
        available: !choice.evidence || state.seen.includes(choice.evidence), index })),
    })) : [],
    puzzles: state.stage >= 4 ? lesson.puzzles.map(puzzle => ({
      id: puzzle.id, title: puzzle.title, type: puzzle.type, prompt: puzzle.prompt, hint: puzzle.hint, mode: puzzle.mode,
      options: puzzle.mode === "text" ? [] : puzzle.options, available: true,
      references: lesson.clues.filter(clue => puzzle.evidence.includes(clue.id) && state.seen.includes(clue.id)).map(({ title, text }) => ({ title, text })),
    })) : [],
    deductionCount: state.stage >= 5 ? definition.deduction.evidence.length : 0,
    question: state.stage >= 5 ? questions[definition.slug] ?? "Who best explains what happened?" : undefined,
    reveal: state.finished ? { explanation: definition.deduction.explanation, suspect: definition.characters.find(person => person.id === definition.deduction.suspect)?.name,
      keyClues: lesson.clues.filter(item => definition.deduction.evidence.includes(item.id)).map(item => item.title) } : undefined,
  };
}

export type AdventureView = ReturnType<typeof adventureView>;

export function applyAdventure(definition: CaseDefinition, settings: AdventureSettings, previous: AdventureState, action: AdventureAction) {
  const state = structuredClone(previous);
  const lesson = content(definition, settings);
  const restricted = (message: string) => { throw new GameRuleError(message, 403); };
  let feedback: string | undefined;
  let correct: boolean | undefined;
  switch (action.type) {
    case "load": break;
    case "restart": return { state: beginAdventure() };
    case "skip": {
      if (definition.tier !== "free" || state.stage >= 5) restricted("This step requires a deduction.");
      if (state.stage === 2) state.seen = lesson.clues.map(item => item.id);
      if (state.stage === 4) state.solved = lesson.puzzles.map(item => item.id);
      state.stage++;
      break;
    }
    case "advance": {
      if (action.from < state.stage) break;
      if (action.from !== state.stage || !nextReady(lesson, state)) restricted("Finish this scene before continuing.");
      state.stage++;
      break;
    }
    case "inspect": {
      const allowed = state.stage === 1 ? lesson.clues.slice(0, 2) : state.stage >= 2 ? lesson.clues : [];
      const clue = allowed.find(item => item.id === action.id);
      if (!clue || !clue.requires.every(id => state.seen.includes(id))) return restricted("This clue is not available here yet.");
      if (!state.seen.includes(clue.id)) state.seen.push(clue.id);
      break;
    }
    case "ask": {
      const question = definition.characters.find(item => item.id === action.id)?.choices.find(item => item.id === action.choice);
      if (state.stage < 3 || !question || (question.evidence && !state.seen.includes(question.evidence))) return restricted("Discover the relevant clue to ask that question.");
      if (!state.questioned.includes(action.id)) state.questioned.push(action.id);
      feedback = question.response;
      break;
    }
    case "solve": {
      const puzzle = lesson.puzzles.find(item => item.id === action.id);
      if (state.stage !== 4 || !puzzle) return restricted("This puzzle is not available here yet.");
      correct = matchesPuzzle(puzzle, action.answers);
      if (correct && !state.solved.includes(puzzle.id)) state.solved.push(puzzle.id);
      feedback = correct ? "Nicely done. That fits the evidence." : "Try another approach. The clue beside the puzzle may help.";
      break;
    }
    case "deduce": {
      if (state.stage !== 5) return restricted("Finish the earlier scenes before making a deduction.");
      const evidence = new Set(action.evidence);
      state.tries++;
      correct = action.suspect === definition.deduction.suspect && evidence.size === definition.deduction.evidence.length &&
        definition.deduction.evidence.every(id => evidence.has(id) && state.seen.includes(id));
      if (correct) { state.finished = true; state.stage = 6; }
      else feedback = definition.slug === "the-first-clue" ?
        "Try again. Look for a clue that puts someone by the bookshelf and another that says how they knew the pin was theirs." :
        "Try again. Look for one clue that connects someone to the scene and a second clue that confirms what happened.";
      break;
    }
  }
  return { state, feedback, correct };
}

export { stageCost };
