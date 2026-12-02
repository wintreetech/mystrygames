"use client";

import { FileText, Gem, Inbox } from "lucide-react";
import Image from "next/image";
import type { AdventureView } from "@/features/game/adventure";
import { clueIcon, WitnessPortrait } from "../adventure-art";
import { EvidenceTable, type EvidenceCard, type EvidenceSlot } from "./evidence-table";
import { useExhibitPicture } from "./exhibit-picture";
import { PuzzleForm } from "./puzzle";

export function FieldPuzzle({ item, view, slug, busy, onSolve }: {
  item: AdventureView["puzzles"][number]; view: AdventureView; slug: string; busy: boolean; onSolve: (answers: string[]) => void;
}) {
  const isTray = slug === "the-first-clue" && item.options.length === 3 && ["S", "B", "G"].every(value => item.options.includes(value));
  const pin = isTray ? view.clues.find(clue => clue.id === "exhibit-3" && clue.text) : undefined;
  const art = useExhibitPicture(slug, pin);

  if (item.mode !== "choice") return <PuzzleForm item={item} solved={false} loading={busy} showReferences onSolve={onSolve}/>;

  const trayLabels: Record<string, string> = { S: "Tray S", B: "Tray B", G: "Tray G" };
  const cards: EvidenceCard[] = isTray ? [{ id: "silver-pin", label: "Silver club pin", group: "answer",
    art: art ? <Image src={art} alt="" width={120} height={80} unoptimized/> : <Gem size={26}/> }] :
    item.options.filter(Boolean).map(value => ({ id: value, label: value, group: "answer", art: <FileText size={24}/> }));
  const slots = isTray ? ["S", "B", "G"].map(id => ({ id, label: trayLabels[id], group: "answer" })) :
    [{ id: "answer-tray", label: "Answer tray", group: "answer" }];
  return <section className={isTray ? "field-challenge field-challenge-trays" : "field-challenge"} aria-label={item.title}>
    <div className="field-challenge-copy">
      <h2>{item.prompt}</h2>
      <p>{isTray ? "Move the pin to the tray that matches the chart." : "Move your answer into the tray to check it."}</p>
    </div>
    {!!item.references.length && <ul className="field-reference">{item.references.map(reference =>
      <li key={reference.title}><strong>{reference.title}</strong><p>{reference.text}</p></li>)}</ul>}
    <EvidenceTable cards={cards} slots={slots} disabled={busy} onPlace={(card, slot) => onSolve([isTray ? slot : card])}/>
    <details className="field-hint"><summary>Get a hint</summary><p>{item.hint}</p></details>
  </section>;
}

export function VerdictBoard({ slug, view, draft, busy, onChange, onFile, onPin }: {
  slug: string; view: AdventureView; draft: Record<string, string>; busy: boolean;
  onChange: (draft: Record<string, string>) => void; onFile: (suspect: string, evidence: string[]) => void; onPin: () => void;
}) {
  const proofSlots = Array.from({ length: view.deductionCount }, (_, index) => `evidence-${index + 1}`);
  const proof = proofSlots.map(id => draft[id]).filter(Boolean);
  const person = draft.person;
  const complete = Boolean(person) && proof.length === proofSlots.length;
  const slots: EvidenceSlot[] = [
    { id: "person", label: "Who was involved?", group: "person", value: person },
    ...proofSlots.map((id, index) => ({ id, label: `Evidence ${index + 1}`, group: "clue", value: draft[id] })),
    ...(complete ? [{ id: "inbox", label: "Case inbox", group: "report" }] : []),
  ];
  const cards: EvidenceCard[] = [
    ...view.characters.map(character => ({
      id: character.id, label: character.name, detail: character.role, group: "person",
      art: <WitnessPortrait slug={slug} person={character}/>,
    })),
    ...view.clues.flatMap(clue => {
      if (!clue.text) return [];
      const Icon = clueIcon(clue.title, clue.hint);
      return [{ id: clue.id, label: clue.title, detail: clue.text, group: "clue", art: <Icon size={24} strokeWidth={1.4}/> }];
    }),
    ...(complete ? [{ id: "report", label: "Your verdict", detail: "File in the case inbox to check it.", group: "report", art: <Inbox size={24}/> }] : []),
  ];

  function place(card: string, slot: string) {
    if (slot === "inbox") { onFile(person, proof); return; }
    const next = Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== card));
    onChange({ ...next, [slot]: card });
    onPin();
  }

  return <section className="field-verdict" aria-label="Case board">
    <div className="field-challenge-copy"><h2>{view.question}</h2>
      <p>{complete ? "Move your verdict to the case inbox to close the file." :
        `Pin one person and ${view.deductionCount} clues that support your explanation.`}</p>
    </div>
    <EvidenceTable cards={cards} slots={slots} disabled={busy} onPlace={place} onClear={slot =>
      onChange(Object.fromEntries(Object.entries(draft).filter(([id]) => id !== slot)))}/>
  </section>;
}

export function StatementFile({ name, message, busy, onFile }: { name: string; message: string; busy: boolean; onFile: () => void }) {
  return <EvidenceTable disabled={busy}
    cards={[{ id: "statement", group: "statement", label: `${name}’s statement`, detail: message, art: <FileText size={25}/> }]}
    slots={[{ id: "file", group: "statement", label: "Case file" }]} onPlace={onFile}/>;
}
