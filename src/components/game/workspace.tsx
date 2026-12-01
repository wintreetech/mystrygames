"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import { create } from "zustand";
import { BadgeHelp, BookOpen, Bookmark, Check, CircleX, Clock3, FileSearch, Fingerprint, FolderOpen, LockKeyhole, MessageCircle, Network, NotebookPen, X, ZoomIn, ZoomOut } from "lucide-react";
import type { CaseDefinition, PublicCase } from "@/content/model";
import { gameAction, gameView, type Action, type GameView } from "@/features/game/engine";
import { PuzzleForm, playTones } from "./puzzle";
import { Sequence } from "./sequence";

const EvidenceBoard = dynamic(() => import("./evidence-board"), { ssr: false, loading: () => <p className="muted">Opening the evidence board…</p> });
const panes = [
  ["Briefing", BookOpen], ["Evidence", FolderOpen], ["Board", Network], ["Suspects", MessageCircle],
  ["Timeline", Clock3], ["Notebook", NotebookPen], ["Deduction", Fingerprint],
] as const;
type Pane = typeof panes[number][0];
const usePane = create<{ panes: Record<string, Pane>; select: (id: string, pane: Pane) => void }>(set => ({
  panes: {}, select: (id, pane) => set(store => ({ panes: { ...store.panes, [id]: pane } })),
}));

type GameResponse = { view: GameView; token?: string; feedback?: string; error?: string };

function DocumentDialog({ item, close, marked, mark, busy, slug }: {
  item: GameView["evidence"][number]; close: () => void; marked: boolean; mark: () => void; busy: boolean; slug: string;
}) {
  const [zoom, setZoom] = useState(1);
  const [audio, setAudio] = useState("");
  const [image, setImage] = useState("");
  useEffect(() => {
    if (!item.image) return;
    let url: string | undefined;
    const abort = new AbortController();
    void fetch(`/api/game/${slug}/image`, { method: "POST", signal: abort.signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, token: localStorage.getItem(`mv-progress:${slug}`) ?? undefined }),
    }).then(async response => {
      if (!response.ok) return;
      const photo = await response.blob();
      if (!abort.signal.aborted) {
        url = URL.createObjectURL(photo);
        setImage(url);
      }
    }).catch(() => undefined);
    return () => { abort.abort(); if (url) URL.revokeObjectURL(url); };
  }, [item.image, item.id, slug]);
  const tones = item.text?.includes("high, high, low") ? [750, 750, 440] : [750, 580, 440];
  return <Dialog.Root open onOpenChange={value => { if (!value) close(); }}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content">
      <span className="eyebrow">{item.kind} · {item.id.replace("-", " ")}</span>
      <Dialog.Title>{item.title}</Dialog.Title><Dialog.Description className="sr-only">Inspect the case exhibit.</Dialog.Description>
      <Dialog.Close className="dialog-close" aria-label="Close exhibit"><X size={19}/></Dialog.Close>
      <div className="paper-document" style={{ fontSize: `${zoom}rem` }}>{image && <div className="media-exhibit"><Image src={image} alt={item.title} style={{ width: `${zoom * 100}%`, height: "auto" }} width={500} height={320} unoptimized/></div>}{item.text}</div>
      <div className="actions">
        <button className="subtle-btn" type="button" onClick={() => setZoom(Math.min(1.7, zoom + .15))} aria-label="Zoom in" disabled={zoom >= 1.7}><ZoomIn size={18}/></button>
        <button className="subtle-btn" type="button" onClick={() => setZoom(Math.max(.85, zoom - .15))} aria-label="Zoom out" disabled={zoom <= .85}><ZoomOut size={18}/></button>
        <button className="subtle-btn" type="button" onClick={mark} disabled={busy} aria-pressed={marked}><Bookmark size={16}/>{marked ? "Marked important" : "Mark important"}</button>
        {/transcript/i.test(item.title) && /tone|high, middle, low/i.test(item.text ?? "") && <button className="subtle-btn" type="button" onClick={() => {
          try { playTones(tones); setAudio(""); } catch { setAudio("The audio could not play. You can use the transcript above."); }
        }}>Play audio</button>}
      </div>{audio && <p role="status">{audio}</p>}
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

function Portrait({ seed }: { seed: number }) {
  const hair = ["#6f5142", "#252f3a", "#4b434a"][seed % 3];
  const skin = ["#ae7b61", "#a88568", "#825e49"][seed % 3];
  return <svg className="witness-portrait" width="58" height="58" viewBox="0 0 58 58" aria-hidden="true">
    <rect width="58" height="58" fill={["#322e2d","#29383c","#36303b"][seed % 3]}/>
    <path d="M6 57c4-13 17-18 23-18 7 0 20 5 23 18" fill={hair}/>
    <ellipse cx="29" cy="25" rx="11" ry="15" fill={skin}/>
    <path d={seed % 2 ? "M17 27c-4-18 24-24 24-5l-8-8-5 4-11 9" : "M16 27c-1-15 5-19 13-19 11 0 14 9 12 18l-4-7-8-1-10 5Z"} fill={hair}/>
    <path d="M24 26h2m6 0h2m-8 8h5" stroke="#30251f" strokeLinecap="round"/>
    <path d="M0 54v4h58v-4M0 5V0h58v5" stroke="#c9a66b" opacity=".6"/>
  </svg>;
}

function Notes({ notes, save, busy }: { notes: GameView["progress"]["notes"]; save: (next: typeof notes) => Promise<boolean>; busy: boolean }) {
  const [drafts, setDrafts] = useState(notes);
  function update(id: string, fields: Partial<(typeof notes)[number]>) { setDrafts(drafts.map(item => item.id === id ? { ...item, ...fields } : item)); }
  return <div>
    <div className="actions"><button className="subtle-btn" type="button" disabled={drafts.length >= 20} onClick={() => setDrafts([...drafts, { id: crypto.randomUUID(), title: "", text: "" }])}>Add note</button>
      <button className="button button-small" type="button" onClick={() => void save(drafts)} disabled={busy}>Save notebook</button></div>
    {!drafts.length && <p className="no-items">Your notebook is empty.</p>}
    <div className="note-grid">{drafts.map((item, n) => <section className="note-sheet" key={item.id}>
      <label>Note {n + 1} title<input maxLength={90} value={item.title} onChange={event => update(item.id, { title: event.target.value })}/></label>
      <label>Notes<textarea maxLength={2000} rows={5} value={item.text} onChange={event => update(item.id, { text: event.target.value })}/></label>
      <button className="subtle-btn" type="button" onClick={() => setDrafts(drafts.filter(note => note.id !== item.id))}>Remove note</button>
    </section>)}</div>
  </div>;
}

function Deduction({ definition, busy, act }: { definition: GameView; busy: boolean; act: (action: Action) => Promise<boolean> }) {
  const [suspect, setSuspect] = useState("");
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState<string[]>([]);
  const [timeline, setTimeline] = useState(definition.deduction?.timeline ?? []);
  if (!definition.deduction) return <p className="notice">Complete the chapter puzzles and close the final chapter to submit a deduction.</p>;
  const { reasoning, requiredEvidenceCount } = definition.deduction;
  return <form className="form-stack deduction-form" onSubmit={event => {
    event.preventDefault();
    void act({ type: "deduce", suspect, reasoning: Number(reason), evidence, timeline: timeline.map(item => item.id) });
  }}>
    <label>Who best explains what happened?<select value={suspect} required onChange={event => setSuspect(event.target.value)}><option value="">Select a person</option>{definition.characters.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    <fieldset className="radio-list"><legend>Select {requiredEvidenceCount} decisive exhibits</legend>{definition.evidence.filter(item => item.text).map(item => <label key={item.id}><input type="checkbox" checked={evidence.includes(item.id)} onChange={event => {
      setEvidence(event.target.checked ? [...evidence, item.id] : evidence.filter(id => id !== item.id));
    }}/>{item.title}</label>)}</fieldset>
    <label>Which explanation fits the evidence?<select value={reason} onChange={event => setReason(event.target.value)} required><option value="">Select an explanation</option>{reasoning.map((item, i) => <option value={i} key={item}>{item}</option>)}</select></label>
    <div><p>Put the events in chronological order.</p><Sequence value={timeline} onChange={setTimeline}/></div>
    <button className="button" disabled={busy || evidence.length !== requiredEvidenceCount}>Submit deduction</button>
  </form>;
}

export function Workspace({ item, initial, chapter, results = false, signedIn, draft }: {
  item: PublicCase; initial: GameView; chapter?: string; results?: boolean; signedIn: boolean; draft?: { id: string; definition: CaseDefinition };
}) {
  const router = useRouter();
  const key = `mv-progress:${item.slug}`;
  const pane = usePane(state => state.panes[item.slug] ?? "Briefing");
  const select = usePane(state => state.select);
  const [view, setView] = useState<GameView>(initial);
  const [progressLabel, setProgressLabel] = useState("Loading progress");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [opened, setOpened] = useState("");
  const [question, setQuestion] = useState<{ id: string; text: string }>();
  const [resultMode, setResultMode] = useState(results);
  const [confirmReplay, setConfirmReplay] = useState(false);
  const running = useRef(false);
  const sampleProgress = useRef(initial.progress);
  const [loaded, setLoaded] = useState(false);

  const request = useCallback(async (action: Action) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    if (!["load", "discover", "interview"].includes(action.type)) setFeedback("");
    try {
      let data: GameResponse;
      if (draft) {
        const result = gameAction(draft.definition, sampleProgress.current, true, action);
        sampleProgress.current = result.state;
        data = { view: gameView(draft.definition, result.state, true), feedback: result.feedback };
      } else {
        const token = localStorage.getItem(key) ?? undefined;
        const response = await fetch(`/api/game/${item.slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, token }) });
        data = await response.json() as GameResponse;
        if (!response.ok) throw new Error(data.error ?? "This investigation could not be saved.");
        if (data.token) localStorage.setItem(key, data.token);
        else if (token) localStorage.removeItem(key);
      }
      setView(data.view);
      setProgressLabel(draft ? "Draft preview" : signedIn ? "Synced" : "Saved on this device");
      if (action.type === "discover") setOpened(action.id);
      if (action.type === "interview" && data.feedback) setQuestion({ id: action.id, text: data.feedback });
      else if (data.feedback) setFeedback(data.feedback);
      if (action.type === "deduce" && data.view.progress.finished) setResultMode(true);
      return true;
    } catch (error) {
      setProgressLabel("Sync interrupted");
      setFeedback((error as Error).message);
      return false;
    } finally {
      running.current = false;
      setBusy(false);
      if (action.type === "load") setLoaded(true);
    }
  }, [draft, item.slug, key, signedIn]);
  useEffect(() => { queueMicrotask(() => { void request({ type: "load" }); }); }, [request]);
  const active = chapter ? view.availableScenes.find(item => item.id === chapter) : view.availableScenes.at(-1);
  const puzzle = view.puzzles.find(item => item.id === active?.puzzle);
  const activeChapter = view.chapters[view.progress.chapter];
  const selectedClue = view.evidence.find(item => item.id === opened);
  const completed = view.progress.completed.length;
  const percent = Math.round((completed + (view.progress.finished ? 1 : 0)) / (view.chapters.length + 1) * 100);
  const timelinePuzzle = view.puzzles.find(item => item.mode === "order");

  return <MotionConfig reducedMotion="user"><div className="game-shell">
    <div className="game-bar"><div className="wrap">
      <Link href="/cases" className="back-link">Back to Archive</Link>
      <div className="game-identity"><span className="eyebrow">{item.code}</span><strong>{item.title}</strong></div>
      <div className="game-status"><span>{activeChapter?.title}</span><progress value={percent} max={100} aria-label="Investigation progress"/><span>{percent}%</span></div>
      <span role="status" className="save-state">{busy ? "Saving…" : progressLabel}</span>
      <Dialog.Root><Dialog.Trigger className="subtle-btn"><BadgeHelp size={17}/> Help</Dialog.Trigger>
        <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content"><Dialog.Title>Investigation help</Dialog.Title>
          <Dialog.Description>Inspect exhibits to unlock puzzles. You can mark exhibits, link them on the board, and keep notes before any final deduction.</Dialog.Description>
          <div className="actions"><Link className="button button-small" href="/tour">Open guided tour</Link><Link className="button button-outline button-small" href="/help">Help center</Link></div><Dialog.Close className="dialog-close" aria-label="Close help"><X size={18}/></Dialog.Close>
        </Dialog.Content></Dialog.Portal>
      </Dialog.Root>
      <Link className="text-link game-exit" href={draft ? `/admin/cases/${draft.id}` : signedIn ? "/my-cases" : `/cases/${item.slug}`}>Exit Investigation</Link>
    </div></div>
    <div className="wrap game-layout">
      <h1 className="sr-only">{item.title} investigation</h1>
      {!loaded && <p className="muted">Loading your investigation…</p>}
      {loaded && resultMode && !view.explanation && <p className="notice">Solve the case to open the result. <button className="text-link" type="button" onClick={() => setResultMode(false)}>Back to investigation</button></p>}
      {loaded && resultMode && view.explanation && <section className="results-panel">
        <Check size={37}/><span className="eyebrow">Investigation complete</span><h2>Case closed</h2><p>{view.explanation}</p>
        <p className="reward-line">{item.badge} {draft ? "· Draft preview" : signedIn ? `· ${item.xp} XP for first completion` : "· Sign in to sync your detective record"}</p>
        <div className="actions"><Link href="/cases" className="button">Explore another case</Link>
          <button type="button" className="subtle-btn" onClick={() => setConfirmReplay(!confirmReplay)}>Replay investigation</button>
          {confirmReplay && <button type="button" className="subtle-btn" disabled={busy} onClick={async () => { if (await request({ type: "replay" })) { setConfirmReplay(false); setResultMode(false); select(item.slug, "Briefing"); if (!draft) router.replace(`/play/${item.slug}`); } }}>Restart case progress</button>}
          {!signedIn && <Link className="text-link" href={`/register?next=${encodeURIComponent(`/play/${item.slug}/results`)}`}>Create an account</Link>}
        </div>
      </section>}
      {loaded && !resultMode && <>
        <nav aria-label="Investigation tools" className="game-nav">{panes.map(([label, Icon]) => <button type="button" key={label} aria-pressed={pane === label} onClick={() => select(item.slug, label)}><Icon size={17}/>{label}</button>)}</nav>
        {view.previewComplete && <div className="preview-bar"><div><strong>Opening chapter complete</strong><p>{item.chapterCount - 1} more chapters · About {Math.max(1, item.minutes - 3)} minutes remaining</p></div><div className="actions">
          <Link className="button button-small" href={`/checkout?product=case-${item.slug}`}>Unlock full case</Link><Link className="subtle-btn" href={`/cases/${item.slug}`}>See price and unlock options</Link><Link className="text-link" href="/cases">Return to archive</Link></div></div>}
        {feedback && <p role="status" className="inline-message">{feedback}</p>}
        {view.progress.finished && <div className="page-actions">{draft ? <button className="button" onClick={() => setResultMode(true)}>Read your case results</button> : <Link href={`/play/${item.slug}/results`} className="button">Read your case results</Link>}</div>}
        <motion.div className="game-pane" key={pane} initial={{ opacity: .72, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .18 }}>
          {pane === "Briefing" && <div className="briefing-grid">
            <section className="briefing-paper"><span className="eyebrow">Case briefing</span><h2>{chapter ? view.chapters.find(item => item.id === chapter)?.title : activeChapter?.title}</h2>
              {active ? <><p>{active.scene}</p><div className="actions">
                <button className="button button-small" onClick={() => select(item.slug, "Evidence")} type="button"><FileSearch size={17}/> Open evidence locker</button>
                {puzzle && view.progress.solved.includes(puzzle.id) && activeChapter?.id === active.id && !view.previewComplete && (completed < view.chapters.length) &&
                  <button type="button" className="button button-outline button-small" disabled={busy} onClick={async () => {
                    if (!(await request({ type: "advance" }))) return;
                    if (chapter) router.replace(`/play/${item.slug}`);
                  }}>{view.progress.chapter + 1 === view.chapters.length ? "Close chapter" : "Continue investigation"}</button>}</div></> :
                <p className="notice">This chapter is locked. Finish the previous chapter to continue.</p>}
            </section>
            <div className="chapter-list"><h3>Chapters</h3>{view.chapters.map((entry, i) => <div className="list-row" key={entry.id}>
              {entry.locked || draft ? <span>{i + 1}. {entry.title}</span> : <Link href={`/play/${item.slug}/chapter/${entry.id}`}>{i + 1}. {entry.title}</Link>}
              {entry.locked ? <LockKeyhole size={15} aria-label="Locked"/> : view.progress.completed.includes(entry.id) ? <Check size={16} aria-label="Complete"/> : null}
            </div>)}</div>
            {puzzle && <div className="chapter-puzzle"><PuzzleForm key={puzzle.id} item={puzzle} solved={view.progress.solved.includes(puzzle.id)} loading={busy} onSolve={answers => void request({ type: "solve", id: puzzle.id, answers })}/></div>}
          </div>}
          {pane === "Evidence" && <section><h2>Evidence locker</h2><p className="muted">Open each exhibit to inspect it and unlock related puzzles.</p>
            <div className="evidence-grid">{view.evidence.map(entry => <button type="button" key={entry.id} aria-label={`Open ${entry.title}`} disabled={busy || !entry.available}
              className="exhibit" onClick={() => { if (entry.text) setOpened(entry.id); else void request({ type: "discover", id: entry.id }); }}>
              <FileSearch size={23}/><span><small>{entry.kind} · {entry.id.replace("-", " ")}</small><strong>{entry.title}</strong><small>{!entry.available ? "Related exhibit required" : entry.text ? "Inspected" : "Open exhibit"}</small></span>
              {view.progress.marked.includes(entry.id) && <Bookmark size={17}/>}
            </button>)}</div>
            <button className="button button-outline button-small" type="button" onClick={() => select(item.slug, "Briefing")}>Return to chapter puzzle</button>
          </section>}
          {pane === "Board" && <section><h2>Evidence board</h2><p className="muted">Organize witness statements and discovered exhibits, then save your board.</p>
            <EvidenceBoard board={view.progress.board} evidence={[...view.evidence.filter(item => item.text).map(item => ({ id: item.id, label: item.title, kind: "evidence" as const })), ...view.characters.map(item => ({ id: item.id, label: item.name, kind: "witness" as const }))]} save={board => request({ type: "board", board })} busy={busy}/>
          </section>}
          {pane === "Suspects" && <section><h2>Interview the witnesses</h2><div className="interview-grid">{view.characters.map((character, index) => (
            <article className="witness" key={character.id}><div className="witness-head"><Portrait seed={Number(item.code.slice(3)) + index}/><div><h3>{character.name}</h3><p>{character.role}</p></div></div>
              <div className="pile">{character.choices.map(choice => <button className="subtle-btn" type="button" disabled={busy || !choice.available} key={choice.id} onClick={() => void request({ type: "interview", id: character.id, choice: choice.id })}>{choice.label}</button>)}</div>
              {question?.id === character.id && <blockquote className="witness-quote" aria-live="polite">{question.text}</blockquote>}
            </article>
          ))}</div></section>}
          {pane === "Timeline" && <section><h2>Reconstruct the timeline</h2>
            {timelinePuzzle ? <PuzzleForm key={timelinePuzzle.id} item={timelinePuzzle} solved={view.progress.solved.includes(timelinePuzzle.id)} loading={busy} onSolve={answers => void request({ type: "solve", id: timelinePuzzle.id, answers })}/>
              : <p className="notice">The timeline becomes available as you work through the case.</p>}</section>}
          {pane === "Notebook" && <section><h2>Detective notebook</h2><p className="muted">Keep private notes for this investigation.</p><Notes notes={view.progress.notes} save={notes => request({ type: "notes", notes })} busy={busy}/></section>}
          {pane === "Deduction" && <section><h2>Submit your deduction</h2><Deduction definition={view} busy={busy} act={action => request(action)}/></section>}
        </motion.div>
      </>}
      {selectedClue?.text && <DocumentDialog key={selectedClue.id} item={selectedClue} slug={item.slug} close={() => setOpened("")} mark={() => void request({ type: "mark", id: selectedClue.id })} marked={view.progress.marked.includes(selectedClue.id)} busy={busy}/>}
      {loaded && !view.availableScenes.length && <p className="notice"><CircleX size={19}/> No chapter is available.</p>}
    </div>
  </div></MotionConfig>;
}
