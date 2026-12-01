import { z } from "zod";
import { matchesPuzzle, type CaseDefinition } from "@/content/model";

const id = z.string().regex(/^[a-zA-Z0-9-]+$/).max(100);
const ids = (max: number) => z.array(id).max(max);
const position = z.object({ x: z.number().min(-12000).max(12000), y: z.number().min(-12000).max(12000) });
const boardSchema = z.object({
  nodes: z.array(z.object({ id, position, kind: z.enum(["evidence", "note", "witness", "group"]), text: z.string().max(240) })).max(30),
  edges: z.array(z.object({ source: id, target: id })).max(80),
});
const notesSchema = z.array(z.object({ id, title: z.string().max(90), text: z.string().max(2000) })).max(20);
export const progressSchema = z.object({
  evidence: ids(180), solved: ids(50), completed: ids(50), marked: ids(180),
  finished: z.boolean(), chapter: z.number().int().min(0).max(49), tries: z.number().int().min(0),
  board: boardSchema, notes: notesSchema,
});
export type Progress = z.infer<typeof progressSchema>;
export type Board = Progress["board"];

export const gameInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("load") }),
  z.object({ type: z.literal("discover"), id }),
  z.object({ type: z.literal("mark"), id }),
  z.object({ type: z.literal("interview"), id, choice: id }),
  z.object({ type: z.literal("solve"), id, answers: z.array(z.string().max(5000)).max(12) }),
  z.object({ type: z.literal("advance") }),
  z.object({ type: z.literal("deduce"), suspect: id, evidence: ids(24), reasoning: z.number().int().min(0).max(12), timeline: ids(12) }),
  z.object({ type: z.literal("notes"), notes: notesSchema }),
  z.object({ type: z.literal("board"), board: boardSchema }),
  z.object({ type: z.literal("replay") }),
]);
export type Action = z.infer<typeof gameInput>;

export function newProgress(): Progress {
  return { evidence: [], solved: [], completed: [], marked: [], finished: false, chapter: 0, tries: 0,
    board: { nodes: [], edges: [] }, notes: [] };
}

export function mergeProgress(stored: Progress, guest: Progress): Progress {
  const existingNotes = new Set(stored.notes.map(item => item.id));
  return {
    ...stored, evidence: Array.from(new Set([...stored.evidence, ...guest.evidence])),
    solved: Array.from(new Set([...stored.solved, ...guest.solved])),
    completed: Array.from(new Set([...stored.completed, ...guest.completed])),
    marked: Array.from(new Set([...stored.marked, ...guest.marked])),
    finished: stored.finished || guest.finished, tries: Math.max(stored.tries, guest.tries),
    chapter: Math.max(stored.chapter, guest.chapter),
    notes: [...stored.notes, ...guest.notes.filter(item => !existingNotes.has(item.id))].slice(0, 20),
    board: stored.board.nodes.length ? stored.board : guest.board,
  };
}

export class GameRuleError extends Error {
  constructor(message: string, public status = 409) { super(message); }
}

export function gameAction(definition: CaseDefinition, source: Progress, owned: boolean, action: Action) {
  const state = structuredClone(source);
  const current = definition.chapters[state.chapter];
  if (!current || (!current.free && !owned)) throw new GameRuleError("Unlock the case to access this chapter.", 403);
  const accessible = new Set(definition.chapters.slice(0, state.chapter + 1).filter(chapter => chapter.free || owned).flatMap(chapter => chapter.evidence));
  const seen = new Set(state.evidence);
  let feedback: string | undefined;
  let correct: boolean | undefined;

  switch (action.type) {
    case "discover": {
      const clue = definition.evidence.find(item => item.id === action.id);
      if (!clue || !accessible.has(action.id) || clue.requires.some(required => !seen.has(required))) throw new GameRuleError("This exhibit is unavailable.", 403);
      if (!seen.has(action.id)) state.evidence.push(action.id);
      break;
    }
    case "mark":
      if (!seen.has(action.id)) throw new GameRuleError("Open the exhibit before marking it.");
      state.marked = state.marked.includes(action.id) ? state.marked.filter(id => id !== action.id) : [...state.marked, action.id];
      break;
    case "interview": {
      const answer = definition.characters.find(item => item.id === action.id)?.choices.find(item => item.id === action.choice);
      if (!answer || (answer.evidence && !seen.has(answer.evidence))) throw new GameRuleError("Discover the related evidence to unlock this question.", 403);
      feedback = answer.response;
      break;
    }
    case "solve": {
      const allowed = definition.chapters.slice(0, state.chapter + 1).some(chapter => (chapter.free || owned) && chapter.puzzle === action.id);
      const puzzle = definition.puzzles.find(item => item.id === action.id);
      if (!allowed || !puzzle || puzzle.evidence.some(id => !seen.has(id))) throw new GameRuleError("Open the related exhibits before solving this puzzle.", 403);
      correct = matchesPuzzle(puzzle, action.answers);
      if (correct && !state.solved.includes(puzzle.id)) state.solved.push(puzzle.id);
      feedback = correct ? "Puzzle solved. Add what you learned to the investigation." : "That answer does not fit the exhibits. Recheck the clues or use the hint.";
      break;
    }
    case "advance": {
      if (!state.solved.includes(current.puzzle)) throw new GameRuleError("Solve the chapter puzzle to continue.");
      if (!state.completed.includes(current.id)) state.completed.push(current.id);
      const next = definition.chapters[state.chapter + 1];
      if (!next) feedback = "All chapters complete. Submit your deduction.";
      else if (!next.free && !owned) feedback = "Preview complete. Unlock the case to continue.";
      else state.chapter++;
      break;
    }
    case "deduce": {
      if (!owned || state.completed.length !== definition.chapters.length) throw new GameRuleError("Complete every chapter before submitting a deduction.", 403);
      if (action.evidence.some(id => !seen.has(id))) throw new GameRuleError("Only discovered evidence may be submitted.");
      state.tries++;
      const picked = new Set(action.evidence);
      const answer = definition.deduction;
      const evidenceFits = picked.size === answer.evidence.length && answer.evidence.every(id => picked.has(id));
      const timelineFits = action.timeline.length === definition.timeline.length && definition.timeline.every((item, index) => item.id === action.timeline[index]);
      correct = action.suspect === answer.suspect && evidenceFits && action.reasoning === answer.correctReason && timelineFits;
      if (correct) state.finished = true;
      feedback = correct ? "Case solved." : "The deduction does not reconcile the witness, decisive records and event sequence. Review your evidence and try again.";
      break;
    }
    case "notes":
      if (new Set(action.notes.map(item => item.id)).size !== action.notes.length) throw new GameRuleError("Each note must have its own ID.");
      state.notes = action.notes;
      break;
    case "board": {
      const keys = new Set(action.board.nodes.map(item => item.id));
      if (keys.size !== action.board.nodes.length || action.board.nodes.some(item =>
        (item.kind === "evidence" && !seen.has(item.id)) ||
        (item.kind === "witness" && !definition.characters.some(witness => witness.id === item.id))) ||
        action.board.edges.some(edge => edge.source === edge.target || !keys.has(edge.source) || !keys.has(edge.target))) throw new GameRuleError("The board contains an invalid connection or item.");
      state.board = action.board;
      break;
    }
    case "replay":
      return { state: newProgress(), feedback: "Investigation restarted.", correct };
  }
  return { state, feedback, correct };
}

function shuffleTimeline<T>(items: T[]) {
  return items.length > 2 ? [items[2], ...items.slice(0, 2), ...items.slice(3)] : [...items].reverse();
}

export function gameView(definition: CaseDefinition, progress: Progress, owned: boolean) {
  const chapters = definition.chapters.map((chapter, index) => ({
    id: chapter.id, title: chapter.title, locked: (!chapter.free && !owned) || index > progress.chapter,
  }));
  const available = definition.chapters.slice(0, progress.chapter + 1).filter(chapter => chapter.free || owned);
  const evidence = definition.evidence.filter(item => available.some(chapter => chapter.evidence.includes(item.id))).map(item => ({
    id: item.id, title: item.title, kind: item.kind, available: item.requires.every(required => progress.evidence.includes(required)),
    text: progress.evidence.includes(item.id) ? item.text : null, image: Boolean(item.imageAsset && progress.evidence.includes(item.id)),
  }));
  const puzzles = definition.puzzles.filter(item => available.some(chapter => chapter.puzzle === item.id)).map(puzzle => ({
    id: puzzle.id, title: puzzle.title, type: puzzle.type, prompt: puzzle.prompt, hint: puzzle.hint,
    options: puzzle.mode === "text" ? [] : puzzle.options, mode: puzzle.mode,
    available: puzzle.evidence.every(id => progress.evidence.includes(id)),
    references: evidence.filter(entry => puzzle.evidence.includes(entry.id) && entry.text).map(entry => ({ title: entry.title, text: entry.text ?? "" })),
  }));
  return {
    chapters, briefing: available.at(-1)?.scene ?? definition.opening, availableScenes: available.map(chapter => ({ id: chapter.id, scene: chapter.scene, puzzle: chapter.puzzle })), evidence, puzzles,
    characters: definition.characters.map(item => ({ id: item.id, name: item.name, role: item.role, bio: item.bio,
      choices: item.choices.map(choice => ({ id: choice.id, label: choice.label, available: !choice.evidence || progress.evidence.includes(choice.evidence) })) })),
    progress, owned, previewComplete: !owned && progress.completed.includes(definition.chapters[0].id),
    deduction: owned && progress.completed.length === definition.chapters.length
      ? { reasoning: definition.deduction.reasoning, timeline: shuffleTimeline(definition.timeline), requiredEvidenceCount: definition.deduction.evidence.length } : null,
    explanation: progress.finished && owned ? definition.deduction.explanation : null,
  };
}
export type GameView = ReturnType<typeof gameView>;
