"use client";

import { useRef, useState, type FormEvent } from "react";
import { Background, Controls, ReactFlow, applyNodeChanges, type Connection, type NodeChange, type Node, type ReactFlowInstance } from "@xyflow/react";
import type { Board } from "@/features/game/engine";

interface Props {
  board: Board;
  evidence: { id: string; label: string; kind: "evidence" | "witness" }[];
  save: (board: Board) => Promise<boolean>;
  busy: boolean;
}

export default function EvidenceBoard({ board, evidence, save, busy }: Props) {
  const [draft, setDraft] = useState(board);
  const [back, setBack] = useState<Board[]>([]);
  const [forward, setForward] = useState<Board[]>([]);
  const [mode, setMode] = useState<"canvas" | "list">("list");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const projectToCanvas = useRef<ReactFlowInstance["screenToFlowPosition"] | null>(null);
  function change(value: Board) {
    setBack(history => [...history.slice(-24), draft]);
    setForward([]);
    setDraft(value);
  }
  function insert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selection = evidence.find(item => item.id === form.get("record"));
    const text = String(form.get("text") ?? "").trim();
    const kind: "group" | "note" = form.get("kind") === "group" ? "group" : "note";
    if (draft.nodes.length >= 30 || (!selection && !text) || (selection && draft.nodes.some(item => item.id === selection.id))) return;
    const item = selection ? { id: selection.id, text: selection.label, kind: selection.kind } : { id: `${kind}-${crypto.randomUUID()}`, text, kind };
    change({ ...draft, nodes: [...draft.nodes, { ...item, position: { x: 25 + draft.nodes.length % 3 * 212, y: 30 + Math.floor(draft.nodes.length / 3) * 105 } }] });
    event.currentTarget.reset();
  }
  function connect({ source, target }: Pick<Connection, "source" | "target">) {
    if (!source || !target || source === target || draft.edges.length >= 80 || !draft.nodes.some(item => item.id === source) || !draft.nodes.some(item => item.id === target) || draft.edges.some(edge => edge.source === source && edge.target === target)) return;
    change({ ...draft, edges: [...draft.edges, { source, target }] });
  }
  function remove(id: string) {
    change({ nodes: draft.nodes.filter(item => item.id !== id), edges: draft.edges.filter(item => item.source !== id && item.target !== id) });
  }
  const nodes = draft.nodes.map(item => ({ id: item.id, position: item.position, data: { label: item.text }, className: `flow-${item.kind}` }));
  function positions(changes: NodeChange<Node>[]) {
    const moved = changes.filter(item => item.type === "position");
    if (!moved.length) return;
    const records = new Map(applyNodeChanges(moved, nodes).map(node => [node.id, node.position]));
    setDraft(previous => ({ ...previous, nodes: previous.nodes.map(item => ({ ...item, position: records.get(item.id) ?? item.position })) }));
  }
  return <div className="board-panel">
    <div className="actions">
      <button className="subtle-btn" type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}>Board list</button>
      <button className="subtle-btn" type="button" aria-pressed={mode === "canvas"} onClick={() => setMode("canvas")}>Canvas</button>
      <button className="subtle-btn" type="button" disabled={!back.length} onClick={() => { setForward([draft, ...forward]); setDraft(back.at(-1)!); setBack(back.slice(0, -1)); }}>Undo</button>
      <button className="subtle-btn" type="button" disabled={!forward.length} onClick={() => { setBack([...back, draft]); setDraft(forward[0]); setForward(forward.slice(1)); }}>Redo</button>
      <button className="button button-small" type="button" disabled={busy} onClick={() => void save(draft)}>Save board</button>
    </div>
    <div className="board-forms">
      <form className="actions" onSubmit={insert}><label>Add an exhibit or witness<select name="record" required defaultValue=""><option value="">Select a record</option>{evidence.filter(item => !draft.nodes.some(node => node.id === item.id)).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><button className="subtle-btn" disabled={draft.nodes.length >= 30}>Add record</button></form>
      <form className="actions" onSubmit={insert}><label>Board annotation<input name="text" required maxLength={240}/></label><label>Type<select name="kind"><option value="note">Note</option><option value="group">Grouping label</option></select></label><button className="subtle-btn" disabled={draft.nodes.length >= 30}>Add annotation</button></form>
    </div>
    {mode === "canvas" ? <><div className="actions page-actions" aria-label="Records to drag onto the canvas">{evidence.filter(item => !draft.nodes.some(node => node.id === item.id)).map(record => (
      <span key={record.id} className="drag-record" draggable onDragStart={event => {
        event.dataTransfer.setData("application/x-mysteryvault-record", record.id);
        event.dataTransfer.effectAllowed = "copy";
      }}>{record.label}</span>
    ))}</div><div className="flow-canvas" onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; }} onDrop={event => {
      event.preventDefault();
      const id = event.dataTransfer.getData("application/x-mysteryvault-record");
      const record = evidence.find(item => item.id === id);
      if (!record || !projectToCanvas.current || draft.nodes.length >= 30 || draft.nodes.some(item => item.id === id)) return;
      const position = projectToCanvas.current({ x: event.clientX, y: event.clientY });
      change({ ...draft, nodes: [...draft.nodes, { id, kind: record.kind, text: record.label, position }] });
    }}>
      <ReactFlow nodes={nodes} edges={draft.edges.map(item => ({ ...item, id: `${item.source}:${item.target}` }))} onInit={instance => { projectToCanvas.current = instance.screenToFlowPosition; }} onNodesChange={positions} onConnect={connect}
        onNodeDragStart={() => { setBack(history => [...history.slice(-24), draft]); setForward([]); }}
        onEdgesDelete={deleted => change({ ...draft, edges: draft.edges.filter(item => !deleted.some(edge => edge.source === item.source && edge.target === item.target)) })}
        onNodesDelete={deleted => { const ids = new Set(deleted.map(item => item.id)); change({ nodes: draft.nodes.filter(item => !ids.has(item.id)), edges: draft.edges.filter(edge => !ids.has(edge.source) && !ids.has(edge.target)) }); }}
        deleteKeyCode={null} fitView minZoom={.25} maxZoom={2} colorMode="dark"><Background gap={26}/><Controls/></ReactFlow>
    </div></> : <div className="pile">
      <div className="list-panel">{!draft.nodes.length && <p className="list-row muted">Add a record or annotation to begin.</p>}{draft.nodes.map(item => <div className="list-row" key={item.id}><span>{item.text}<small>{item.kind}</small></span><button className="subtle-btn" type="button" aria-label={`Remove ${item.text}`} onClick={() => remove(item.id)}>Remove</button></div>)}</div>
      {!!draft.nodes.length && <form className="actions connection-form" onSubmit={event => { event.preventDefault(); connect({ source: from, target: to }); }}>
        <label>From<select value={from} onChange={event => setFrom(event.target.value)} required><option value="">Choose record</option>{draft.nodes.map(item => <option key={item.id} value={item.id}>{item.text}</option>)}</select></label>
        <label>To<select value={to} onChange={event => setTo(event.target.value)} required><option value="">Choose record</option>{draft.nodes.map(item => <option key={item.id} value={item.id}>{item.text}</option>)}</select></label>
        <button className="subtle-btn" disabled={from === to}>Connect</button>
      </form>}
      {draft.edges.map((edge, index) => <div className="list-row" key={`${edge.source}:${edge.target}`}><span>{draft.nodes.find(item => item.id === edge.source)?.text} and {draft.nodes.find(item => item.id === edge.target)?.text}</span><button className="subtle-btn" type="button" onClick={() => change({ ...draft, edges: draft.edges.filter((_, n) => n !== index) })}>Remove connection</button></div>)}
    </div>}
  </div>;
}
