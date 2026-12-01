"use client";

import { useState } from "react";
import { puzzleTypes } from "@/content/model";

type Field = string | number | boolean | Field[] | { [key: string]: Field };
const rowDefaults: Record<string, Field> = {
  chapters: { id: "", title: "", scene: "", free: false, evidence: [], puzzle: "" },
  evidence: { id: "", title: "", kind: "Document", text: "", requires: [], imageAsset: "" },
  characters: { id: "", name: "", role: "", bio: "", greeting: "", choices: [] },
  choices: { id: "", label: "", response: "", evidence: "" },
  puzzles: { id: "", title: "", type: "Evidence matching", prompt: "", hint: "", options: [], mode: "choice", answer: [], evidence: [] },
  timeline: { id: "", label: "" },
  deduction: { suspect: "", evidence: [], reasoning: [], correctReason: 0, explanation: "" },
};
const selectors: Record<string, readonly string[]> = {
  kind: ["Document", "Photograph", "Object", "Record", "Correspondence", "Audio"],
  mode: ["choice", "text", "order"], type: puzzleTypes,
};
const longText = new Set(["scene", "text", "greeting", "response", "explanation", "prompt", "bio"]);
const dropdown = (key: string) => Object.hasOwn(selectors, key) ? selectors[key] : undefined;
const readable = (word: string) => word.replace(/([A-Z])/g, " $1").replace(/^./, char => char.toUpperCase());
const rowDefault = (key: string): Field => Object.hasOwn(rowDefaults, key) ? structuredClone(rowDefaults[key]) : "";
const isObject = (value: Field): value is { [key: string]: Field } => typeof value === "object" && value !== null && !Array.isArray(value);

function RecordField({ property, label, value, update, objectRows = false }: {
  property: string; label: string; value: Field; update: (next: Field) => void; objectRows?: boolean;
}) {
  if (Array.isArray(value)) return <div className="visual-fields">
    <strong>{label}</strong>{value.map((item, index) => <div className="visual-row" key={index}>
      <RecordField property={objectRows ? property : ""} label={isObject(item) ? `Entry ${index + 1}` : `${label} ${index + 1}`} value={item} update={next => update(value.map((value, position) => position === index ? next : value))}/>
      <button type="button" className="subtle-btn" onClick={() => update(value.filter((_, position) => position !== index))}>Remove {label.toLowerCase()} {index + 1}</button>
    </div>)}
    <button className="subtle-btn" type="button" onClick={() => update([...value, objectRows ? rowDefault(property) : ""])}>Add {label.toLowerCase()} entry</button>
  </div>;
  if (isObject(value)) return <fieldset className="visual-row-fields">
    <legend>{label}</legend>{Object.entries({ ...(Object.hasOwn(rowDefaults, property) ? rowDefault(property) as { [key: string]: Field } : {}), ...value }).map(([key, field]) => <RecordField key={key} property={key} label={readable(key)} value={field}
      objectRows={key === "choices"} update={next => {
        const record = { ...value, [key]: next };
        if ((key === "imageAsset" || key === "evidence") && next === "") delete record[key];
        update(record);
      }}/>)}
  </fieldset>;
  if (typeof value === "boolean") return <label className="checkbox-label"><input type="checkbox" checked={value} onChange={event => update(event.target.checked)}/>{label}</label>;
  if (typeof value === "number") return <label>{label}<input type="number" value={value} onChange={event => update(Number(event.target.value))}/></label>;
  const choices = dropdown(property);
  return <label>{label}{choices ? <select value={value} onChange={event => update(event.target.value)}>{choices.map(option => <option key={option}>{option}</option>)}</select> :
    longText.has(property) ? <textarea value={value} onChange={event => update(event.target.value)}/> : <input value={value} onChange={event => update(event.target.value)}/>}</label>;
}

export function CaseFields({ name, label, initial }: { name: string; label: string; initial?: Field }) {
  const [source, setSource] = useState(JSON.stringify(initial ?? (name === "deduction" ? {} : []), null, 2));
  const [visual, setVisual] = useState(false);
  let record: Field | undefined;
  if (visual) {
    try {
      const parsed = JSON.parse(source) as Field;
      record = name === "deduction" && isObject(parsed) ? { ...(rowDefault(name) as { [key: string]: Field }), ...parsed } : Array.isArray(parsed) ? parsed : undefined;
    } catch { /* JSON mode can correct syntax before editing visually. */ }
  }
  return <details className="admin-section"><summary>{label}</summary>
    <div className="actions page-actions"><button type="button" className="subtle-btn" aria-pressed={visual} onClick={() => setVisual(!visual)}>{visual ? "Edit JSON" : "Open visual fields"}</button></div>
    <label hidden={visual}><span className="sr-only">{label} JSON</span><textarea name={name} value={source} onChange={event => setSource(event.target.value)} rows={12} spellCheck={false}/></label>
    {visual && (record !== undefined ? <RecordField property={name} label={label} value={record} objectRows={name !== "deduction"} update={next => {
      const filtered = JSON.stringify(next, (field, value: unknown) => (field === "imageAsset" || field === "evidence" || field === "suspect" || field === "explanation") && value === "" ? undefined : value, 2);
      setSource(filtered);
    }}/> : <p className="notice">Correct the JSON to open these visual fields.</p>)}
  </details>;
}
