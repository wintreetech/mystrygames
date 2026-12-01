"use client";

import { useState } from "react";
import { FileSearch, Fingerprint, NotebookText } from "lucide-react";

const clues = [
  { title: "Closing log", icon: NotebookText, text: "The reading-room pin was found at 19:20, beside the field-guide shelf." },
  { title: "Return slip", icon: FileSearch, text: "Nia Holt returned a field guide at 19:15. It was the last item returned before closing." },
  { title: "The silver pin", icon: Fingerprint, text: "A small n is engraved under its clasp. Nia described it to the librarian earlier that evening." },
];

export function MiniMystery() {
  const [selected, select] = useState(0);
  const [guess, setGuess] = useState("");
  const [result, setResult] = useState("");
  return <div className="demo-panel">
    <div className="demo-head"><div><span className="eyebrow">Try a clue</span><h3>The Lost Pin</h3></div><span className="file-stamp">PRACTICE FILE</span></div>
    <div className="clue-switch" aria-label="Practice clues">{clues.map(({ title, icon: Icon }, index) => (
      <button type="button" key={title} aria-pressed={selected === index} onClick={() => select(index)}><Icon size={17}/>{title}</button>
    ))}</div>
    <p className="paper-clue" aria-live="polite">{clues[selected].text}</p>
    <form onSubmit={event => {
      event.preventDefault();
      setResult(guess === "Nia Holt" ? "Correct. The return slip puts Nia by the shelf, and her description identifies the pin." :
        "Check who was by the shelf shortly before closing and who knew about the engraving.");
    }}>
      <label>Who left the pin?<select value={guess} onChange={event => setGuess(event.target.value)} required><option value="">Select a suspect</option>{["Jules Green","Nia Holt","Rory Frost"].map(item => <option key={item}>{item}</option>)}</select></label>
      <button className="button button-small">Check deduction</button>
    </form>
    {result && <p className="demo-result" role="status">{result}</p>}
  </div>;
}
