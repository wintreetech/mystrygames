"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { BookOpen, Check, ChevronLeft, Coins, HelpCircle, LockKeyhole, MapPin, Search, Sparkles, Trophy, X, ZoomIn } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import type { PublicCase } from "@/content/model";
import type { AdventureAction, AdventureView } from "@/features/game/adventure";
import { minimumForCredits, type CreditSettings } from "@/lib/credits";
import { money, type Currency } from "@/lib/pricing";
import { clueIcon, EvidenceIllustration, Morgan, MorganLine, playLocation, WitnessPortrait } from "../adventure-art";
import { PuzzleForm } from "./puzzle";

type Clue = AdventureView["clues"][number];
type Reply = { question: string; message: string };
type ResponsePayload = { view: AdventureView; token?: string; feedback?: string; error?: string; charged?: number; shortfall?: number };
const steps = ["Briefing", "Search", "Clues", "Interviews", "Puzzle", "Verdict", "Solution"];
const headings = ["", "Search the room", "Find the remaining clues", "Talk to a witness", "Solve the puzzle", "Make your final guess", "Case solved!"];
const nextActions = ["Start investigating", "Find more clues", "Talk to witnesses", "Open the puzzle", "Make your final guess"];
const directions = [
  "", "Tap a numbered marker or choose a clue from the list.", "Open each clue in the room or in the list. The notes will help with your final guess.",
  "Pick a person and ask them a question. You can talk to everyone if you want.",
  "Use the clues beside each question. You can retry any answer.",
  "Choose a person, then pick the clues that back up your answer.", "See how the clues fit together.",
];
const goals = [
  "", "Open one clue to continue.", "Open the remaining clues to continue.",
  "Ask at least one question to continue.", "Solve the remaining puzzles to make your final guess.",
];
const guidance = [
  "", "Start with marker 1. You can open the same clue from the list.", "A locked clue shows which other clue to open first.",
  "Start by asking what happened. Follow up when a clue connects to their answer.",
  "The supporting clues are shown beside the puzzle. Use the puzzle hint for an extra nudge.",
  "Look for two different kinds of proof. One might put a person in the right place while another explains what happened.",
];

function ClueList({ clues, busy, inspect }: { clues: Clue[]; busy: boolean; inspect: (clue: Clue) => void }) {
  return <div className="adventure-clue-list">
    <h2>Clues in this room</h2>
    <p>{clues.filter(clue => clue.text).length} of {clues.length} opened</p>
    <ul>{clues.map((clue, index) => <li key={clue.id}>
      <button type="button" disabled={busy || !clue.available} onClick={() => inspect(clue)}>
        <span className="clue-list-number" aria-hidden="true">{index + 1}</span>
        <span><strong>{clue.title}</strong><small>{clue.text ? "Opened · Read again" : clue.available ? "Open clue" :
          clue.needs.length ? `First open ${clue.needs.join(" and ")}` : "Opens after another clue"}</small></span>
        {clue.text ? <Check size={17} aria-hidden="true"/> : !clue.available ? <LockKeyhole size={16} aria-hidden="true"/> : <Search size={16} aria-hidden="true"/>}
      </button>
    </li>)}</ul>
  </div>;
}

function CaseNotes({ clues, inspect }: { clues: Clue[]; inspect: (clue: Clue) => void }) {
  const seen = clues.filter(clue => clue.text);
  if (!seen.length) return null;
  return <details className="adventure-notebook">
    <summary><BookOpen size={18} aria-hidden="true"/> Your clue notes <span>{seen.length} saved</span></summary>
    <ul>{seen.map(clue => <li key={clue.id}><button type="button" className="text-link" onClick={() => inspect(clue)}>{clue.title}</button><p>{clue.text}</p></li>)}</ul>
  </details>;
}

function Scene({ item, view, stage, clues = [], inspect, busy }: { item: PublicCase; view: AdventureView; stage: number; clues?: Clue[]; inspect: (clue: Clue) => void; busy: boolean }) {
  const location = playLocation(item.slug, stage, view.location, view.locationAsset);
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [magnify, setMagnify] = useState(false);
  const [loupe, setLoupe] = useState<{ x: number; y: number }>();

  function point(event: PointerEvent<HTMLDivElement>) {
    const picture = image.current;
    const ctx = canvas.current?.getContext("2d");
    if (!magnify || !ctx || !picture?.complete || !picture.naturalWidth) return;
    const surface = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - surface.left;
    const y = event.clientY - surface.top;
    const ratio = Math.max(surface.width / picture.naturalWidth, surface.height / picture.naturalHeight);
    const px = (x + (picture.naturalWidth * ratio - surface.width) / 2) / ratio;
    const py = (y + (picture.naturalHeight * ratio - surface.height) / 2) / ratio;
    const area = 66 / ratio;
    ctx.clearRect(0, 0, 264, 264);
    ctx.drawImage(picture, px - area / 2, py - area / 2, area, area, 0, 0, 264, 264);
    setLoupe({ x, y });
  }

  return <div className="adventure-scene" onPointerMove={point} onPointerLeave={() => setLoupe(undefined)}>
    <Image ref={image} className="scene-art" src={location.src} alt={location.name} fill
      sizes={clues.length ? "(max-width: 820px) 92vw, 760px" : "(max-width: 600px) 92vw, 600px"}
      draggable={false} loading="eager" unoptimized={Boolean(view.locationAsset)}/>
    <div className="scene-shade"/>
    <div className="scene-label"><MapPin size={15} aria-hidden="true"/> {location.name}</div>
    {!!clues.length && <button type="button" className="scene-loupe-button" aria-label="Magnify the scene" aria-pressed={magnify}
      title={magnify ? "Move the pointer over the scene" : "Magnify the scene"}
      onClick={() => { setMagnify(!magnify); setLoupe(undefined); }}><ZoomIn size={19}/></button>}
    {clues.map((clue, index) => {
      const Icon = clueIcon(clue.title, clue.hint);
      return <button type="button" className={`evidence-hotspot ${clue.text ? "hotspot-seen" : ""}`} key={clue.id}
        disabled={busy || !clue.available} style={{ left: `${clue.x}%`, top: `${clue.y}%` }} onClick={() => inspect(clue)}
        aria-label={`Inspect ${clue.title}`}>{clue.text ? <Check size={21}/> : !clue.available ? <LockKeyhole size={18}/> : <Icon size={21}/>}<span aria-hidden="true">{index + 1}</span></button>;
    })}
    {magnify && <canvas ref={canvas} className="scene-loupe" width={264} height={264} aria-hidden="true"
      style={{ left: loupe?.x ?? 0, top: loupe?.y ?? 0, opacity: loupe ? 1 : 0 }}/>}
  </div>;
}

function ClueDialog({ clue, item, close }: { clue: Clue; item: PublicCase; close: () => void }) {
  const [zoom, setZoom] = useState(false);
  const [art, setArt] = useState("");
  useEffect(() => {
    if (!clue.image) return;
    const abort = new AbortController();
    let objectUrl = "";
    const token = localStorage.getItem(`mv-adventure:${item.slug}`) ?? undefined;
    void fetch(`/api/adventure/${item.slug}/image`, { method: "POST", signal: abort.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: clue.id, token }) })
      .then(async response => {
        if (!response.ok) return;
        const blob = await response.blob();
        if (!abort.signal.aborted) { objectUrl = URL.createObjectURL(blob); setArt(objectUrl); }
      }).catch(() => undefined);
    return () => { abort.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [clue.id, clue.image, item.slug]);

  return <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content adventure-dialog">
      <div className="v3-kicker"><Check size={16}/> Saved in your clue notes</div><Dialog.Title>{clue.title}</Dialog.Title>
      <div className={zoom ? "clue-zoom zoomed" : "clue-zoom"}><EvidenceIllustration title={clue.title} kind={clue.hint} art={art}/></div>
      <Dialog.Description className="clue-description">{clue.text}</Dialog.Description>
      <div className="actions"><Dialog.Close className="button">Close clue</Dialog.Close>{art && <button type="button" className="subtle-btn" aria-pressed={zoom}
        onClick={() => setZoom(!zoom)}><Search size={17}/> {zoom ? "Zoom out" : "Magnify clue"}</button>}</div>
      <Dialog.Close className="dialog-close" aria-label="Dismiss clue"><X size={19}/></Dialog.Close>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

export function AdventureWorkspace({ item, initial, settings, currency }: { item: PublicCase; initial: AdventureView; settings: CreditSettings; currency: Currency }) {
  const [view, setView] = useState(initial);
  const [working, setWorking] = useState(false);
  const [ready, setReady] = useState(false);
  const [review, setReview] = useState<number>();
  const [clue, setClue] = useState("");
  const [witness, setWitness] = useState("");
  const [replies, setReplies] = useState<Record<string, Reply>>({});
  const [suspect, setSuspect] = useState("");
  const [proof, setProof] = useState<string[]>([]);
  const [hint, setHint] = useState(false);
  const [notice, setNotice] = useState("");
  const [deduction, setDeduction] = useState(0);
  const [shortfall, setShortfall] = useState(0);
  const token = useRef<string | undefined>(undefined);
  const running = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStage = useRef(initial.state.stage);
  const opener = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const stage = review ?? view.state.stage;
  const path = `/play/${item.slug}`;
  const storageKey = `mv-adventure:${item.slug}`;

  const play = useCallback(async (action: AdventureAction, question?: string) => {
    if (running.current) return;
    running.current = true;
    setWorking(true);
    if (action.type !== "load") { setNotice(""); setShortfall(0); setDeduction(0); }
    try {
      const response = await fetch(`/api/adventure/${item.slug}`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, token: token.current }) });
      const data = await response.json() as ResponsePayload;
      if (!response.ok) throw new Error(data.error ?? "The investigation could not be updated.");
      token.current = data.token;
      if (data.token) localStorage.setItem(storageKey, data.token);
      else localStorage.removeItem(storageKey);
      setView(data.view);
      setShortfall(data.shortfall ?? 0);
      if (action.type === "inspect") setClue(action.id);
      else if (action.type === "ask" && data.feedback) {
        const message = data.feedback;
        setReplies(previous => ({ ...previous, [action.id]: { message, question: question ?? "" } }));
      } else if (data.feedback) setNotice(data.feedback);
      if (data.charged) { setDeduction(data.charged); router.refresh(); }
      if (action.type === "restart") { setProof([]); setSuspect(""); setWitness(""); setReplies({}); setReview(undefined); }
    } catch (error) { setNotice((error as Error).message); }
    finally {
      running.current = false;
      setWorking(false);
      if (action.type === "load") setReady(true);
    }
  }, [item.slug, router, storageKey]);

  useEffect(() => {
    token.current = localStorage.getItem(storageKey) ?? undefined;
    queueMicrotask(() => { void play({ type: "load" }); });
  }, [play, storageKey]);

  useEffect(() => {
    if (stage === previousStage.current) return;
    previousStage.current = stage;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [stage]);

  const price = review === undefined ? view.prices[stage] ?? 0 : 0;
  const remaining = view.prices.reduce((sum, amount) => sum + amount, 0);
  const visitorGate = view.balance === null && !view.free;
  const waitingForGoal = review === undefined && !view.nextReady;
  const deficit = shortfall || (view.balance !== null ? Math.max(0, price - view.balance) : 0);
  const storePath = `/credits?shortfall=${deficit}&return=${encodeURIComponent(path)}`;
  const minimum = minimumForCredits(deficit, currency, settings);
  const selection = view.clues.find(item => item.id === clue);
  const person = view.characters.find(person => person.id === witness) ?? view.characters[0];
  const reply = person && replies[person.id];
  const puzzle = view.puzzles.find(item => !view.state.solved.includes(item.id));
  const sceneClues = stage === 1 ? view.clues.slice(0, 2) : view.clues;

  function inspect(item: Clue) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (item.text) setClue(item.id);
    else void play({ type: "inspect", id: item.id });
  }

  function closeClue() {
    setClue("");
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }

  function advance() {
    setHint(false);
    setNotice("");
    if (review !== undefined) { setReview(review + 1 < view.state.stage ? review + 1 : undefined); return; }
    void play({ type: "advance", from: stage, price });
  }

  function goBack() {
    setReview(stage - 1);
    setHint(false);
    setNotice("");
  }

  const feedback = notice && <p className="adventure-feedback" role="status">{notice}</p>;
  const continuePanel = stage < 5 && <div className="adventure-continue">
    {waitingForGoal && goals[stage] && <p className="adventure-goal"><LockKeyhole size={16} aria-hidden="true"/>{goals[stage]}</p>}
    {!waitingForGoal && deficit > 0 && !visitorGate && <div className="credit-deficit">
      <h2>You need {deficit} more {deficit === 1 ? "credit" : "credits"}</h2>
      <p>The next step costs {price} credits. You have {view.balance ?? 0}.{minimum && <> The smallest top-up is {money(minimum.amount, currency)}.</>}</p>
      <div className="actions"><Link className="button" href={storePath}>Get more credits</Link><Link className="text-link" href="/cases">Browse other cases</Link></div>
    </div>}
    <div className="actions">
      {visitorGate ? <>
        <Link className="button" href={`/login?next=${encodeURIComponent(path)}`}>Sign in to investigate</Link>
        <Link className="text-link" href={`/register?next=${encodeURIComponent(path)}`}>Create an account</Link>
      </> : (waitingForGoal || !deficit) &&
      <button type="button" className="button" disabled={!ready || working || waitingForGoal} onClick={advance}>
        {review === undefined ? nextActions[stage] : `Return to ${steps[stage + 1].toLowerCase()}`}{price ? ` · ${price} credits` : ""}
      </button>}
      {stage > 0 && <button type="button" className="subtle-btn" onClick={goBack}><ChevronLeft size={16}/> Back</button>}
    </div>
    {visitorGate && !!settings.welcome && <p>Eligible accounts get {settings.welcome} starter credits after email verification.</p>}
    {price > 0 && !visitorGate && !deficit && !waitingForGoal &&
      <p>Balance after this step: {(view.balance ?? 0) - price} credits. {remaining - price} credits for the rest of the case.</p>}
    {stage > 0 && view.free && review === undefined && hint && <button type="button" className="text-link skip-stage" disabled={!ready || working}
      onClick={() => { setHint(false); void play({ type: "skip" }); }}>Skip this practice step</button>}
  </div>;

  return <MotionConfig reducedMotion="user"><section className="adventure-world">
    <div className="adventure-progress"><div className="wrap">
      <Link href="/cases"><ChevronLeft size={17}/> All cases</Link>
      <ol aria-label="Investigation steps">{steps.map((name, index) => <li aria-current={stage === index ? "step" : undefined} key={name}>
        <span aria-hidden="true">{index < stage ? <Check size={13}/> : index + 1}</span><b>{name}</b>
      </li>)}</ol>
      {view.balance === null ? <span className="adventure-balance">{view.free ? "Free case" : "Free preview"}</span> :
        <Link href="/wallet" className="adventure-balance"><Coins size={17}/>{view.balance} credits</Link>}
    </div></div>
    <div className="wrap adventure-body">
      {!!deduction && <p className="credit-confirmation" role="status">−{deduction} credits · Step unlocked</p>}
      <motion.div key={stage} initial={{ opacity: .85 }} animate={{ opacity: 1 }}>
        {stage === 0 ? <div className="adventure-intro">
          <div className="adventure-intro-copy">
            <div className="v3-kicker"><Sparkles size={15}/> {view.free ? "A complete free case" : "Free opening story"}</div>
            <h1 ref={heading} tabIndex={-1}>{item.title}</h1>
            <p className="intro-story">{view.opening}</p>
            <div className="adventure-tags"><span>About {view.minutes} min</span><span>{view.free ? "Play as a guest" : view.total ? `${view.total} credits total` : "Play with your account"}</span></div>
            <MorganLine expression="welcome">{view.free ? "Look for the numbered markers. I’ll help you work out who left the pin." : "Read the opening, then decide if you want to investigate."}</MorganLine>
            {feedback}{continuePanel}
          </div>
          <Scene item={item} view={view} stage={stage} inspect={inspect} busy={working}/>
        </div> : <>
          <div className="adventure-head">
            <div><div className="v3-kicker">{item.title} · Step {stage + 1} of {steps.length}</div><h1 ref={heading} tabIndex={-1}>{headings[stage]}</h1><p>{directions[stage]}</p></div>
            {stage < 6 && <button type="button" className="subtle-btn" aria-expanded={hint} onClick={() => setHint(!hint)}><HelpCircle size={17}/> {hint ? "Hide help" : "Show help"}</button>}
          </div>
          {hint && <MorganLine expression="thinking">{guidance[stage]}</MorganLine>}
          {(stage === 1 || stage === 2) && <>
            {stage === 2 && view.state.stage === 2 && view.scene && <p className="adventure-lead">{view.scene}</p>}
            <div className="adventure-search">
              <Scene item={item} view={view} stage={stage} clues={sceneClues} inspect={inspect} busy={working}/>
              <ClueList clues={sceneClues} inspect={inspect} busy={working}/>
            </div>
            {feedback}
          </>}
          {stage === 3 && person && <>
            <div className="interview-scene">
              <div className="suspect-cast" role="group" aria-label="People to talk to">{view.characters.map(character => <button type="button"
                aria-pressed={character.id === person.id} key={character.id} onClick={() => setWitness(character.id)}>
                <WitnessPortrait slug={item.slug} person={character}/><strong>{character.name}</strong><small>{character.role}</small>
                {view.state.questioned.includes(character.id) && <span className="witness-questioned"><Check size={13}/> Interviewed</span>}
              </button>)}</div>
              <div className="interview-dialogue"><h2>{person.name}</h2>
                <div className="dialogue-choices">{person.choices.map(choice => <button type="button" key={choice.id} className="subtle-btn"
                  disabled={!choice.available || working} onClick={() => void play({ type: "ask", id: person.id, choice: choice.id }, choice.label)}>{choice.label}</button>)}</div>
                {reply && <div className="dialogue-transcript" aria-live="polite"><p>{reply.question}</p><blockquote>{reply.message}</blockquote></div>}
                {!reply && <p className="prompt">Ask a question to hear their side of the story.</p>}
              </div>
            </div>
            {feedback}
          </>}
          {stage === 4 && <>
            <p className="scene-counter">{view.state.solved.length} of {view.puzzles.length} puzzles solved</p>
            {puzzle ? <PuzzleForm key={puzzle.id} item={puzzle} solved={false} loading={working} showReferences
              onSolve={answers => void play({ type: "solve", id: puzzle.id, answers })}/> :
              <MorganLine expression="encouraging">You have enough evidence to make your final guess.</MorganLine>}
            {feedback}
          </>}
          {stage === 5 && <form className="final-scene" onSubmit={event => { event.preventDefault(); void play({ type: "deduce", suspect, evidence: proof }); }}>
            <fieldset className="suspect-cast"><legend>{view.question}</legend>{view.characters.map(character => <button type="button" key={character.id} aria-pressed={suspect === character.id}
              onClick={() => setSuspect(character.id)}><WitnessPortrait slug={item.slug} person={character}/><strong>{character.name}</strong><small>{character.role}</small></button>)}</fieldset>
            <fieldset className="proof-clues"><legend>Choose {view.deductionCount} clues that support your answer</legend>
              <p>{proof.length} of {view.deductionCount} selected</p>
              {view.clues.filter(clue => clue.text).map(clue => <div key={clue.id}>
                <label className="checkbox-label"><input type="checkbox" checked={proof.includes(clue.id)}
                  disabled={!proof.includes(clue.id) && proof.length >= view.deductionCount}
                  onChange={event => setProof(event.target.checked ? [...proof, clue.id] : proof.filter(id => id !== clue.id))}/>{clue.title}</label>
                <button type="button" className="text-link" onClick={() => inspect(clue)}>Read<span className="sr-only"> {clue.title}</span></button>
              </div>)}
            </fieldset>
            <p className="deduction-status">{!suspect ? "Choose a person to make your guess." : proof.length < view.deductionCount ? "Choose the clues that support your guess." : "Ready to check your guess."}</p>
            <div className="actions"><button className="button" disabled={working || !suspect || proof.length !== view.deductionCount}>Check my guess</button>
              <button type="button" className="subtle-btn" onClick={goBack}><ChevronLeft size={16}/> Back</button></div>
            {feedback}
          </form>}
          {stage === 6 && view.reveal && <div className="adventure-reveal">
            <Scene item={item} view={view} stage={stage} inspect={inspect} busy={working}/>
            <div className="reveal-copy"><Morgan expression="celebrating"/><h2>{view.reveal.suspect}</h2><p>{view.reveal.explanation}</p>
              <ul>{view.reveal.keyClues.map(clue => <li key={clue}>{clue}</li>)}</ul>
              <div className="adventure-tags"><span>{view.state.seen.length} clues found</span><span>{view.free ? "Fully free case" : `${view.spent} credits spent`}</span>
                {view.balance !== null && view.state.rewarded && <span>{view.xp} XP earned</span>}<span><Trophy size={16}/>{view.badge}</span></div>
              <div className="actions"><Link className="button" href="/cases">Pick your next case</Link>
                <button className="button button-outline" onClick={() => void play({ type: "restart" })}>Replay this case</button></div>
              {view.free && view.balance === null && !!settings.welcome && <p>Want a longer case? <Link className="text-link" href="/register">Get {settings.welcome} starter credits</Link> with an eligible verified account.</p>}
              {feedback}
            </div>
          </div>}
          {stage >= 3 && stage <= 5 && <CaseNotes clues={view.clues} inspect={inspect}/>}
          {continuePanel}
        </>}
      </motion.div>
    </div>
    {selection?.text && <ClueDialog key={selection.id} clue={selection} item={item} close={closeClue}/>}
  </section></MotionConfig>;
}
