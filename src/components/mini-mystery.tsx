"use client";

import { Clock3, FileSearch, UserRound } from "lucide-react";
import { useState } from "react";
import { EvidenceTable } from "./game/evidence-table";
import { useSceneSound } from "./game/scene-sound";

const people = [
  { id: "jules", label: "Jules", detail: "Left at 18:05" },
  { id: "mina", label: "Mina", detail: "Entered at 18:12" },
  { id: "ellis", label: "Ellis", detail: "Entered at 18:20" },
].map(person => ({ ...person, group: "person", art: <UserRound size={23} strokeWidth={1.4}/> }));

export function MiniMystery() {
  const [guess, setGuess] = useState("");
  const { playSound } = useSceneSound();
  return <div className="field-practice" aria-label="The Missing Envelope">
    <div className="field-challenge-copy"><h2>Who moved the envelope?</h2></div>
    <ul className="field-reference">
      <li><strong><Clock3 size={15} aria-hidden="true"/> Time window</strong><p>The envelope was on the desk at 18:10. It was gone by 18:15.</p></li>
      <li><strong><FileSearch size={15} aria-hidden="true"/> Door log</strong><p>Only one person entered the room during that window. Check the time on each card.</p></li>
    </ul>
    <EvidenceTable cards={people} slots={[{ id: "envelope-person", label: "Who had the chance?", group: "person", value: guess }]}
      onPlace={person => { setGuess(person); playSound(person === "mina" ? "solved" : "retry"); }}/>
    <div className="field-result" aria-live="polite" hidden={!guess}>{guess === "mina" ?
      "Mina fits the timeline. She entered at 18:12, while the envelope was still in the study." :
      "Check the five minutes between 18:10 and 18:15. Move a different person into the slot."}</div>
  </div>;
}
