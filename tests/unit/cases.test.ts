import { describe, expect, test } from "vitest";
import { definitions } from "@/content/cases";
import { matchesPuzzle, validateDefinition } from "@/content/model";
import { gameAction, gameView, mergeProgress, newProgress } from "@/features/game/engine";
import { money, rankFor } from "@/lib/pricing";

test("the published library includes 25 distinct original cases and the independent free tutorial", () => {
  expect(definitions).toHaveLength(26);
  expect(new Set(definitions.map(item => item.slug)).size).toBe(26);
  expect(new Set(definitions.map(item => item.category)).size).toBe(6);
  expect(new Set(definitions.flatMap(item => item.puzzles.map(puzzle => puzzle.type))).size).toBeGreaterThanOrEqual(17);
  expect(definitions.filter(item => item.tier === "free").map(item => item.slug)).toEqual(["the-first-clue"]);
});

describe.each(definitions)("$title", definition => {
  test("passes dependency validation and can be solved from discovery through deduction", () => {
    expect(validateDefinition(definition).errors).toEqual([]);
    let state = newProgress();
    for (const chapter of definition.chapters) {
      for (const id of chapter.evidence) state = gameAction(definition, state, true, { type: "discover", id }).state;
      const puzzle = definition.puzzles.find(item => item.id === chapter.puzzle)!;
      expect(gameAction(definition, state, true, { type: "solve", id: puzzle.id, answers: ["irrelevant response"] }).correct).toBe(false);
      state = gameAction(definition, state, true, { type: "solve", id: puzzle.id, answers: puzzle.answer }).state;
      state = gameAction(definition, state, true, { type: "advance" }).state;
    }
    const attempt = { type: "deduce" as const, suspect: definition.deduction.suspect, evidence: definition.deduction.evidence,
      reasoning: definition.deduction.correctReason, timeline: definition.timeline.map(item => item.id) };
    expect(gameAction(definition, state, true, { ...attempt, evidence: [] }).correct).toBe(false);
    const solved = gameAction(definition, state, true, attempt);
    expect(solved.correct).toBe(true);
    expect(gameView(definition, solved.state, true).explanation).toBe(definition.deduction.explanation);
    expect(gameAction(definition, solved.state, true, { type: "replay" }).state).toEqual(newProgress());
  });
});

test("a preview excludes premium material and rejects direct access", () => {
  const item = definitions[1];
  const state = newProgress();
  const view = gameView(item, state, false);
  expect(view.chapters.slice(1).every(chapter => chapter.locked)).toBe(true);
  expect(view.evidence.map(item => item.id)).not.toContain("exhibit-8");
  expect(view.deduction).toBeNull();
  expect(view.explanation).toBeNull();
  expect(view.puzzles.every(puzzle => !Object.hasOwn(puzzle, "answer"))).toBe(true);
  expect(() => gameAction(item, state, false, { type: "discover", id: "exhibit-8" })).toThrow("unavailable");
});

test("definition validator catches unmet dependencies and missing puzzle options", () => {
  const item = structuredClone(definitions[3]);
  item.evidence[0].requires.push("exhibit-8");
  item.puzzles[1].options = [];
  expect(validateDefinition(item).errors).toEqual(expect.arrayContaining([expect.stringContaining("unreachable"), expect.stringContaining("invalid choice")]));
});

test("case and currency utilities preserve progress and normalize answers", () => {
  expect(mergeProgress({ ...newProgress(), evidence: ["one"] }, { ...newProgress(), evidence: ["one", "two"] }).evidence).toEqual(["one", "two"]);
  expect(matchesPuzzle(definitions[3].puzzles[0], [" west "])).toBe(true);
  expect(money(250, "USD")).toBe("$2.50 USD");
  expect(money(375, "EUR")).toBe("€3.75 EUR");
  expect(rankFor(1500)[0]).toBe("Field Detective");
});
