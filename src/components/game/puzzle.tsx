"use client";

import { useState } from "react";
import { Volume2 } from "lucide-react";
import type { GameView } from "@/features/game/engine";
import { Sequence } from "./sequence";
import { interactiveChoices, PuzzleTools, VisualChoices } from "./puzzle-tools";

export function playTones(notes: number[]) {
  const context = new AudioContext();
  notes.forEach((frequency, index) => {
    const tone = context.createOscillator();
    const envelope = context.createGain();
    tone.frequency.value = frequency;
    tone.connect(envelope).connect(context.destination);
    const start = context.currentTime + .07 + index * .33;
    envelope.gain.setValueAtTime(.01, start);
    envelope.gain.exponentialRampToValueAtTime(.23, start + .04);
    envelope.gain.exponentialRampToValueAtTime(.001, start + .25);
    tone.start(start);
    tone.stop(start + .26);
    if (index === notes.length - 1) tone.onended = () => { void context.close(); };
  });
}

export function PuzzleForm({ item, solved, loading, onSolve, showReferences = false }: {
  item: GameView["puzzles"][number]; solved: boolean; loading: boolean; onSolve: (answers: string[]) => void; showReferences?: boolean;
}) {
  const [answer, setAnswer] = useState("");
  const [hint, setHint] = useState(false);
  const [sequence, setSequence] = useState(item.options.map(option => ({ id: option, label: option })));
  const [audioError, setAudioError] = useState(false);
  const notes = item.prompt.includes("high, high, low") ? [750, 750, 440] : [750, 580, 440];
  if (!item.available) return <p className="notice">Open the related evidence to enable the chapter puzzle.</p>;
  return <section className="puzzle-panel" aria-label={item.title}>
    <span className="eyebrow">{item.type}</span><h3>{item.title}</h3><p>{item.prompt}</p>
    {solved ? <p className="feedback-success">Puzzle solved</p> : <form className="form-stack" onSubmit={event => {
      event.preventDefault(); onSolve(item.mode === "order" ? sequence.map(option => option.label) : [answer]);
    }}>
      {item.type === "Audio pattern" && <button className="subtle-btn" type="button" onClick={() => {
        try { playTones(notes); setAudioError(false); } catch { setAudioError(true); }
      }}><Volume2 size={16}/> Play recreated tones</button>}
      {audioError && <p className="notice">Audio playback is unavailable. The transcript contains the tone order.</p>}
      <PuzzleTools puzzle={item} showReferences={showReferences}/>
      {item.mode === "text" ? <label>Your answer<input autoComplete="off" value={answer} onChange={event => setAnswer(event.target.value)} required maxLength={200}/></label> :
        item.mode === "order" ? <Sequence value={sequence} onChange={setSequence}/> :
        interactiveChoices.has(item.type) ? <VisualChoices puzzle={item} answer={answer} onChange={setAnswer}/> :
        <fieldset className="radio-list"><legend className="sr-only">Possible answers</legend>{item.options.map(option => <label key={option}><input type="radio" name="answer" checked={answer === option} onChange={() => setAnswer(option)} required/>{option}</label>)}</fieldset>}
      <div className="actions"><button className="button button-small" disabled={loading || (item.mode !== "order" && !answer.trim())}>Submit answer</button>
        <button className="subtle-btn" type="button" aria-expanded={hint} onClick={() => setHint(!hint)}>{hint ? "Hide hint" : "Show hint"}</button>
        <button className="subtle-btn" type="button" onClick={() => { setAnswer(""); setHint(false); setSequence(item.options.map(option => ({ id: option, label: option }))); }}>Reset</button></div>
      {hint && <p className="notice">{item.hint}</p>}
    </form>}
  </section>;
}
