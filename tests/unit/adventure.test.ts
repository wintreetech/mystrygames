import { describe, expect, test } from "vitest";
import { definitions } from "@/content/cases";
import { adventureView, applyAdventure, beginAdventure } from "@/features/game/adventure";
import { defaultAdventure, totalCredits } from "@/lib/adventure";
import { creditQuote, defaultCreditSettings, minimumForCredits } from "@/lib/credits";

test("quotes integer money amounts with independent USD and EUR rates", () => {
  const settings = defaultCreditSettings;
  expect(creditQuote(500, "USD", settings)?.credits).toBe(50);
  expect(creditQuote(2500, "USD", settings)?.credits).toBe(250);
  expect(creditQuote(500, "EUR", settings)?.credits).toBe(50);
  expect(creditQuote(10000, "EUR", settings)?.credits).toBe(1000);
  expect(creditQuote(50000, "EUR", settings)?.credits).toBe(5000);
  expect(creditQuote(500, "EUR", { ...settings, EUR: 12 })?.credits).toBe(60);
  for (const invalid of [499, 501, 50001, 500.01, NaN, Infinity]) expect(creditQuote(invalid, "USD", settings)).toBeNull();
  expect(minimumForCredits(73, "USD", settings)?.amount).toBe(1000);
});

describe.each(definitions)("$title adventure", definition => {
  test("all stages are reachable, evidence and puzzle data are protected, and the deduction reveals the story", () => {
    const config = defaultAdventure(definition.slug, definition.tier);
    expect(totalCredits(config)).toBe(definition.tier === "free" ? 0 : config.size === "Quick" ? 10 : config.size === "Extended" ? 50 : 25);
    let state = beginAdventure();
    const view = () => adventureView(definition, config, state, false, [], 100);
    expect(view().clues).toHaveLength(0);
    expect(view().characters).toHaveLength(0);
    expect(view().puzzles).toHaveLength(0);
    for (let stage = 0; stage < 5; stage++) {
      if (stage === 1 || stage === 2) for (const clue of view().clues) state = applyAdventure(definition, config, state, { type: "inspect", id: clue.id }).state;
      if (stage === 3) state = applyAdventure(definition, config, state, { type: "ask", id: definition.characters[0].id, choice: definition.characters[0].choices[0].id }).state;
      if (stage === 4) for (const selected of view().puzzles) {
        expect(Object.hasOwn(selected, "answer")).toBe(false);
        const puzzle = definition.puzzles.find(item => item.id === selected.id)!;
        state = applyAdventure(definition, config, state, { type: "solve", id: puzzle.id, answers: puzzle.answer }).state;
      }
      state = applyAdventure(definition, config, state, { type: "advance", from: stage, price: config.costs[stage] }).state;
    }
    expect(view().reveal).toBeUndefined();
    state = applyAdventure(definition, config, state, { type: "deduce", suspect: definition.deduction.suspect, evidence: definition.deduction.evidence }).state;
    expect(state.finished).toBe(true);
    expect(view().reveal?.explanation).toBe(definition.deduction.explanation);
  });
});
