"use client";

import { useState } from "react";
import { Compass, FlipHorizontal2, MapPin, Shapes } from "lucide-react";
import type { GameView } from "@/features/game/engine";

type ExhibitPuzzle = GameView["puzzles"][number];

const comparisonTypes = new Set(["Document comparison", "Evidence matching", "Contradictory statements", "Logic grid", "Map navigation", "Coordinate matching", "Pattern recognition", "Number sequence", "Symbol matching", "Color sequence", "Audio pattern"]);
export const interactiveChoices = new Set(["Hidden object", "Image fragments", "Symbol matching", "Color sequence", "Map navigation", "Evidence matching", "Logic grid", "Coordinate matching", "Number sequence"]);

export function PuzzleTools({ puzzle, showReferences = false }: { puzzle: ExhibitPuzzle; showReferences?: boolean }) {
  const [visible, show] = useState(false);
  const [rotation, rotate] = useState(0);
  const [reversed, flip] = useState(false);
  const cipher = puzzle.type === "Substitution cipher" ? puzzle.prompt.match(/\b[A-Z]{2,}\b/)?.[0] : "";
  const reflective = puzzle.references.map(item => item.text).join(" ").match(/\b(?:PAR|92)\b/)?.[0];
  const references = <details className="puzzle-reference" open={showReferences || undefined}><summary>Clues for this puzzle</summary>
    <div className="reference-grid">{puzzle.references.map(item => <div key={item.title} className="paper-clue"><strong>{item.title}</strong><p>{item.text}</p></div>)}</div>
  </details>;
  if (comparisonTypes.has(puzzle.type)) return references;
  if (puzzle.type === "Memory sequence") return <div className="puzzle-reference">
    <button type="button" className="subtle-btn" aria-expanded={visible} onClick={() => show(!visible)}>{visible ? "Hide rehearsal notes" : "Review rehearsal notes"}</button>
    {visible && <div className="reference-grid">{puzzle.references.map(item => <p className="paper-clue" key={item.title}>{item.text}</p>)}</div>}
  </div>;
  if (cipher) return <div className="puzzle-reference"><p>Encoded letters</p><div className="letter-tray" aria-label={cipher}>{[...cipher].map((letter, i) => <span key={i} aria-hidden="true">{letter}</span>)}</div>
    {puzzle.references[0] && <details><summary>Open the substitution key</summary><p className="paper-clue">{puzzle.references[0].text}</p></details>}
  </div>;
  if (puzzle.type === "Mirror reflection" && reflective) return <div className="puzzle-reference">
    <div className="letter-tray" aria-live="polite">{[...(reversed ? [...reflective].reverse().join("") : reflective)].map((letter, i) => <span key={i}>{letter}</span>)}</div>
    <button type="button" className="subtle-btn" onClick={() => flip(!reversed)}><FlipHorizontal2 size={16}/> Reverse the reading direction</button>
  </div>;
  if (puzzle.type === "Geometric rotation") return <div className="rotation-tool">
    <Compass size={56} aria-hidden="true" style={{ transform: `rotate(${rotation}deg)` }}/><label>Bearing {rotation}°<input type="range" min={0} max={360} step={15} value={rotation} onChange={event => rotate(Number(event.target.value))}/></label>
  </div>;
  return showReferences && puzzle.references.length ? references : null;
}

const colors = { violet: "#b693d4", grey: "#adb0b9", umber: "#a47a60", red: "#c87973", blue: "#7babcb", gold: "#d8ad63", green: "#77ae8f" } as const;

export function VisualChoices({ puzzle, answer, onChange }: { puzzle: ExhibitPuzzle; answer: string; onChange: (option: string) => void }) {
  const tiles = puzzle.type === "Image fragments";
  const map = puzzle.type === "Coordinate matching" || puzzle.type === "Map navigation";
  const color = puzzle.type === "Color sequence" || puzzle.type === "Hidden object";
  const shape = puzzle.type === "Symbol matching";
  const choices = (option: string) => (option.toLowerCase().match(/[a-z]+/)?.[0] ?? "") as keyof typeof colors;
  return <fieldset className="visual-answers"><legend>{tiles ? "Choose an arrangement" : map ? "Choose a location or route" : "Select an answer"}</legend>
    {puzzle.options.map(option => <button type="button" key={option} aria-pressed={answer === option} className="subtle-btn" onClick={() => onChange(option)}>
      {tiles && <span className="fragment-tiles" aria-hidden="true">{option.split("–").map((piece, index) => <span key={index}>{piece}</span>)}</span>}
      {map && <MapPin size={16} aria-hidden="true"/>}{shape && <Shapes size={16} aria-hidden="true"/>}
      {color && Object.hasOwn(colors, choices(option)) && <span className="answer-swatch" style={{ background: colors[choices(option)] }} aria-hidden="true"/>}
      <span className={tiles ? "sr-only" : undefined}>{option}</span>
    </button>)}
  </fieldset>;
}
