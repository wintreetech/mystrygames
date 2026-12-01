"use client";

import { useState } from "react";
import { FileSearch, Fingerprint, NotebookText } from "lucide-react";

const clues = [
  { title: "Hall clock", icon: NotebookText, text: "The custodian saw the envelope on the desk at 18:10. By 18:15 it was gone." },
  { title: "Door log", icon: FileSearch, text: "Mina entered the study at 18:12. Jules left at 18:05, and Ellis came in at 18:20." },
  { title: "Wax flake", icon: Fingerprint, text: "A flake of red wax was found on Mina’s glove. The missing envelope had a red wax seal." },
];

export function MiniMystery() {
  const [selected, select] = useState(0);
  const [guess, setGuess] = useState("");
  const [result, setResult] = useState("");
  return <div className="demo-panel">
    <div className="demo-head"><div><span className="eyebrow">Try a clue</span><h3>The Missing Envelope</h3></div><span className="file-stamp">PRACTICE FILE</span></div>
    <div className="clue-switch" aria-label="Practice clues">{clues.map(({ title, icon: Icon }, index) => (
      <button type="button" key={title} aria-pressed={selected === index} onClick={() => select(index)}><Icon size={17}/>{title}</button>
    ))}</div>
    <p className="paper-clue" aria-live="polite">{clues[selected].text}</p>
    <form onSubmit={event => {
      event.preventDefault();
      setResult(guess === "Mina" ? "Correct. Mina was in the study when the envelope vanished, and the wax gives you a second clue." :
        "Compare the time on the hall clock with the door log. Who was in the study between 18:10 and 18:15?");
    }}>
      <label>Who moved the envelope?<select value={guess} onChange={event => setGuess(event.target.value)} required><option value="">Choose a person</option>{["Jules","Mina","Ellis"].map(item => <option key={item}>{item}</option>)}</select></label>
      <button className="button button-small">Check my guess</button>
    </form>
    {result && <p className="demo-result" role="status">{result}</p>}
  </div>;
}
