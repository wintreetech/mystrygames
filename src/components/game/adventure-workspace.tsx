"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { motion, MotionConfig } from "motion/react";
import { Bookmark, Check, ChevronLeft, Coins, HelpCircle, MapPin, Search, Sparkles, Trophy, X, ZoomIn } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import type { AdventureAction, AdventureView } from "@/features/game/adventure";
import type { PublicCase } from "@/content/model";
import { stageNames } from "@/lib/adventure";
import { minimumForCredits, type CreditSettings } from "@/lib/credits";
import { money, type Currency } from "@/lib/pricing";
import { clueIcon, EvidenceIllustration, Morgan, MorganLine, playLocation, WitnessPortrait } from "../adventure-art";
import { PuzzleForm } from "./puzzle";

type Clue = AdventureView["clues"][number];
type ResponsePayload = { view: AdventureView; token?: string; feedback?: string; error?: string; charged?: number; shortfall?: number; correct?: boolean };
const directions = [
  "Read the opening story to see what’s at stake.", "Pick an object in the room and take a closer look.", "Collect the remaining clues. Their details will help you question the witnesses.",
  "Choose a witness and ask a question.", "Use what you’ve found to solve the puzzle.", "Choose the witness and the evidence that supports your explanation.", "Read how the clues fit together.",
];

function Scene({ item, view, stage, clues, inspect, busy }: { item: PublicCase; view: AdventureView; stage: number; clues: Clue[]; inspect: (clue: Clue) => void; busy: boolean }) {
  const location = playLocation(item.slug, stage, view.location, view.locationAsset);
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [magnify, setMagnify] = useState(false);
  const [loupe, setLoupe] = useState<{ x: number; y: number }>();
  function point(event: PointerEvent<HTMLDivElement>) {
    const surface = event.currentTarget.getBoundingClientRect();
    if (!magnify || !canvas.current || !image.current?.complete || !image.current.naturalWidth) return;
    const x = event.clientX - surface.left;
    const y = event.clientY - surface.top;
    const ctx = canvas.current.getContext("2d");
    if (!ctx) return;
    const picture = image.current;
    const ratio = Math.max(surface.width / picture.naturalWidth, surface.height / picture.naturalHeight);
    const px = (x + (picture.naturalWidth * ratio - surface.width) / 2) / ratio;
    const py = (y + (picture.naturalHeight * ratio - surface.height) / 2) / ratio;
    const area = 52 / ratio;
    ctx.clearRect(0, 0, 132, 132);
    ctx.drawImage(picture, px - area / 2, py - area / 2, area, area, 0, 0, 132, 132);
    setLoupe({ x, y });
  }
  return <>
    <div className="adventure-scene" onPointerMove={point} onPointerLeave={() => setLoupe(undefined)}>
      <Image ref={image} className="scene-art" src={location.src} alt={location.name} fill sizes="(max-width: 600px) 92vw, 1050px" draggable={false} loading="eager" unoptimized={Boolean(view.locationAsset)}/>
      <div className="scene-shade"/>
      <div className="scene-label"><MapPin size={15}/> {location.name}</div>
      {!!clues.length && <button type="button" className="scene-loupe-button" aria-label="Magnify the scene" aria-pressed={magnify} onClick={() => { setMagnify(!magnify); setLoupe(undefined); }}><ZoomIn size={19}/></button>}
      {clues.map((clue, index) => {
        const Icon = clueIcon(clue.title, clue.hint);
        return <button type="button" className={`evidence-hotspot ${clue.text ? "hotspot-seen" : ""}`} key={clue.id}
          disabled={busy || !clue.available} style={{ left: `${clue.x}%`, top: `${clue.y}%` }} onClick={() => inspect(clue)}
          aria-label={`Inspect ${clue.title}`}><Icon size={21}/><span aria-hidden="true">{index + 1}</span></button>;
      })}
      {magnify && <canvas ref={canvas} className="scene-loupe" width={132} height={132} aria-hidden="true"
        style={{ left: loupe?.x ?? 0, top: loupe?.y ?? 0, opacity: loupe ? 1 : 0 }}/>}
    </div>
    {!!clues.length && <details className="clue-access"><summary>Find clues by name</summary><ul>{clues.map(clue => <li key={clue.id}>
      <button type="button" className="subtle-btn" disabled={busy || !clue.available} onClick={() => inspect(clue)}>{clue.text && <Check size={15}/>} {clue.title}</button>
    </li>)}</ul></details>}
  </>;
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
      <div className="v3-kicker"><Sparkles size={16}/> Clue discovered</div><Dialog.Title>{clue.title}</Dialog.Title>
      <div className={zoom ? "clue-zoom zoomed" : "clue-zoom"}><EvidenceIllustration title={clue.title} kind={clue.hint} art={art}/></div>
      <Dialog.Description>{clue.text}</Dialog.Description>
      <MorganLine expression="curious">Keep this detail in mind when you compare the witnesses’ accounts.</MorganLine>
      <div className="actions"><Dialog.Close className="button">Keep exploring</Dialog.Close><button type="button" className="subtle-btn" aria-pressed={zoom} onClick={() => setZoom(!zoom)}><Search size={17}/> {zoom ? "Zoom out" : "Magnify clue"}</button></div>
      <Dialog.Close className="dialog-close" aria-label="Close clue"><X size={19}/></Dialog.Close>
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
  const [transcript, setTranscript] = useState<{ witness: string; message: string; question: string }>();
  const [suspect, setSuspect] = useState("");
  const [proof, setProof] = useState<string[]>([]);
  const [hint, setHint] = useState(false);
  const [notice, setNotice] = useState("");
  const [deduction, setDeduction] = useState(0);
  const [shortfall, setShortfall] = useState(0);
  const token = useRef<string | undefined>(undefined);
  const running = useRef(false);
  const router = useRouter();
  const stage = review ?? view.state.stage;
  const path = `/play/${item.slug}`;
  const storageKey = `mv-adventure:${item.slug}`;
  const sceneHeading = [item.title, "Explore the location", "Discover the evidence", "Question the witnesses", "Solve the puzzle", "Make your deduction", "Case solved!"];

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
      else if (action.type === "ask" && data.feedback) setTranscript({ witness: action.id, message: data.feedback, question: question ?? "" });
      else if (data.feedback) setNotice(data.feedback);
      if (data.charged) { setDeduction(data.charged); router.refresh(); }
      if (action.type === "restart") { setProof([]); setSuspect(""); setWitness(""); setTranscript(undefined); setReview(undefined); }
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

  const price = review === undefined ? view.prices[stage] ?? 0 : 0;
  const remaining = view.prices.reduce((sum, amount) => sum + amount, 0);
  const next = stageNames[stage + 1];
  const visitorGate = view.balance === null && !view.free;
  const deficit = shortfall || (view.balance !== null ? Math.max(0, price - view.balance) : 0);
  const storePath = `/credits?shortfall=${deficit}&return=${encodeURIComponent(path)}`;
  const minimum = minimumForCredits(deficit, currency, settings);
  const selection = view.clues.find(item => item.id === clue);
  const person = view.characters.find(person => person.id === witness) ?? view.characters[0];
  const puzzle = view.puzzles.find(item => !view.state.solved.includes(item.id));
  function inspect(item: Clue) { if (item.text) setClue(item.id); else void play({ type: "inspect", id: item.id }); }
  function advance() {
    setHint(false);
    if (review !== undefined) { setReview(review + 1 < view.state.stage ? review + 1 : undefined); return; }
    void play({ type: "advance", from: stage, price });
  }
  return <MotionConfig reducedMotion="user"><section className="adventure-world">
    <div className="adventure-progress"><div className="wrap">
      <Link href="/cases"><ChevronLeft size={17}/> Mysteries</Link>
      <ol aria-label="Investigation stages">{stageNames.map((name, index) => <li aria-current={stage === index ? "step" : undefined} key={name}><span>{index < stage ? <Check size={13}/> : index + 1}</span><b>{name}</b></li>)}</ol>
      <Link href="/wallet" className="adventure-balance"><Coins size={18}/>{view.balance === null ? "Guest" : `${view.balance} credits`}</Link>
    </div></div>
    <div className="wrap adventure-body">
    <motion.div key={stage} initial={{ opacity: .6, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      {stage === 0 ? <div className="adventure-intro">
        <Scene item={item} view={view} stage={stage} clues={[]} inspect={inspect} busy={working}/>
        <div className="adventure-intro-copy"><div className="v3-kicker"><Sparkles size={15}/> {view.free ? "Free playable tutorial" : "Free introduction"}</div>
          <h1>{item.title}</h1><p className="intro-story">{initial.scene ?? item.synopsis}</p><div className="adventure-tags"><span>{view.size}</span><span>{view.minutes} min</span><span>{view.total ? `${view.total} credits total` : "Free to play"}</span></div>
          <MorganLine expression="welcome">{view.free ? "I’m Detective Morgan. Let’s see who left their pin behind." : "I’m Detective Morgan. Let’s see what the scene can tell us."}</MorganLine>
        </div>
      </div> : <>
        <div className="adventure-head"><div><div className="v3-kicker">{item.title}</div><h1>{sceneHeading[stage]}</h1><p>{directions[stage]}</p></div>
          {stage < 6 && <button type="button" className="subtle-btn" aria-expanded={hint} onClick={() => setHint(!hint)}><HelpCircle size={17}/> Hint</button>}</div>
        {hint && <MorganLine expression="thinking">{stage <= 2 ? "Try the bright markers. Evidence can uncover more places to look." : stage === 3 ? "Start with an initial statement. Follow-up questions connect a witness to a clue." : stage === 4 ? "Open the puzzle hint or compare the exhibits listed beside it." : "Two independent sources often tell a stronger story than one."}</MorganLine>}
        {(stage === 1 || stage === 2) && <><Scene item={item} view={view} stage={stage} clues={stage === 1 ? view.clues.slice(0, 2) : view.clues} inspect={inspect} busy={working}/>
          <p className="scene-counter"><Bookmark size={16}/> Clues discovered: {stage === 1 ? view.clues.slice(0, 2).filter(clue => clue.text).length : view.state.seen.length} of {stage === 1 ? 2 : view.clueCount}</p>
          {stage === 2 && view.scene && <MorganLine expression="surprised">{view.scene}</MorganLine>}</>}
        {stage === 3 && person && <div className="interview-scene">
          <div className="suspect-cast" aria-label="Witnesses">{view.characters.map(person => <button type="button" aria-pressed={person.id === (witness || view.characters[0]?.id)}
            key={person.id} onClick={() => setWitness(person.id)}><WitnessPortrait slug={item.slug} person={person}/><strong>{person.name}</strong><small>{person.role}</small></button>)}</div>
          <div className="interview-dialogue"><h2>{person.name}</h2><p>{person.bio}</p>
            <div className="dialogue-choices">{person.choices.map(choice => <button type="button" key={choice.id} className="subtle-btn" disabled={!choice.available || working}
              onClick={() => void play({ type: "ask", id: person.id, choice: choice.id }, choice.label)}>{choice.label}</button>)}</div>
            {transcript?.witness === person.id && <div className="dialogue-transcript" aria-live="polite"><p>{transcript.question}</p><blockquote>{transcript.message}</blockquote></div>}</div>
        </div>}
        {stage === 4 && <><p className="scene-counter">{view.state.solved.length} of {view.puzzles.length} puzzles solved</p>
          {puzzle ? <PuzzleForm key={puzzle.id} item={puzzle} solved={false} loading={working} onSolve={answers => void play({ type: "solve", id: puzzle.id, answers })}/> :
            <MorganLine expression="encouraging">You solved the puzzles. We’re ready to put the evidence together.</MorganLine>}</>}
        {stage === 5 && <form className="final-scene" onSubmit={event => { event.preventDefault(); void play({ type: "deduce", suspect, evidence: proof }); }}>
          <fieldset className="suspect-cast"><legend>{view.question}</legend>{view.characters.map(person => <button type="button" key={person.id} aria-pressed={suspect === person.id}
            onClick={() => setSuspect(person.id)}><WitnessPortrait slug={item.slug} person={person}/><strong>{person.name}</strong><small>{person.role}</small></button>)}</fieldset>
          <fieldset className="proof-clues"><legend>Select {view.deductionCount} clues that support your answer</legend>{view.clues.filter(clue => clue.text).map(clue => <div key={clue.id}>
            <label className="checkbox-label"><input type="checkbox" checked={proof.includes(clue.id)} onChange={event => setProof(event.target.checked ? [...proof, clue.id] : proof.filter(id => id !== clue.id))}/>{clue.title}</label>
            <button type="button" className="text-link" onClick={() => inspect(clue)}>Review</button>
          </div>)}</fieldset><button className="button" disabled={working || !suspect || proof.length !== view.deductionCount}>Submit deduction</button>
        </form>}
        {stage === 6 && view.reveal && <div className="adventure-reveal"><Scene item={item} view={view} stage={stage} clues={[]} inspect={inspect} busy={working}/>
          <div className="reveal-copy"><Morgan expression="celebrating"/><h2>{view.reveal.suspect}</h2><p>{view.reveal.explanation}</p>
            <ul>{view.reveal.keyClues.map(clue => <li key={clue}>{clue}</li>)}</ul>
            <div className="adventure-tags"><span>{view.state.seen.length} clues found</span><span>{view.spent} credits spent</span><span>{view.balance === null ? "XP available with an account" : view.state.rewarded ? `${view.xp} XP earned` : "0 XP earned on replay"}</span><span><Trophy size={16}/>{view.badge}</span></div>
            <div className="actions"><Link className="button" href="/cases">Play Another Mystery</Link><button className="button button-outline" onClick={() => void play({ type: "restart" })}>Replay This Case</button><Link className="text-link" href="/discover">Return to Mysteries</Link></div>
            {view.free && <p>In other mysteries you can approve each credit unlock as you go. <Link className="text-link" href="/credits">Explore the Credit Store</Link>.</p>}
          </div></div>}
      </>}
    </motion.div>
      {!!deduction && <p className="credit-confirmation" role="status">−{deduction} credits · Stage unlocked</p>}
      {notice && <div className="adventure-notice" role="status"><MorganLine expression="encouraging">{notice}</MorganLine></div>}
      {stage < 5 && <div className="adventure-continue">
        {deficit > 0 && !visitorGate && <div className="credit-deficit"><MorganLine expression="concerned">We need a few more credits to continue the investigation.</MorganLine><p>Required: {price} credits · Available: {view.balance ?? 0} · Shortfall: {deficit}{minimum && <> · Minimum purchase {money(minimum.amount, currency)}</>}</p>
          <div className="actions"><Link className="button" href={storePath}>Get More Credits</Link><Link className="text-link" href="/cases">Return to mysteries</Link></div></div>}
        <div className="actions">
          {visitorGate ? <Link className="button" href={`/login?next=${encodeURIComponent(path)}`}>Sign in to investigate</Link> : !deficit &&
          <button type="button" className="button" disabled={!ready || working || (review === undefined && !view.nextReady)} onClick={advance}>{stage === 0 ? "Let’s Investigate" : `Continue to ${next}`}{price ? ` — ${price} Credits` : ""}</button>}
          {stage > 0 && <button type="button" className="subtle-btn" onClick={() => { setReview(stage - 1); setHint(false); }}><ChevronLeft size={16}/> Back</button>}
          {view.free && stage < 5 && review === undefined && <button type="button" className="subtle-btn" disabled={!ready || working} onClick={() => void play({ type: "skip" })}>Skip step</button>}
        </div>
        {price > 0 && !visitorGate && !deficit && <p>Current balance: {view.balance} · After unlock: {(view.balance ?? 0) - price} · Remaining after unlock: {remaining - price} credits</p>}
        {stage > 0 && !price && !view.free && <p>Remaining investigation cost: {remaining} credits</p>}
      </div>}
      {stage === 5 && <button type="button" className="subtle-btn page-actions" onClick={() => setReview(4)}><ChevronLeft size={16}/> Back</button>}
    </div>
    {selection?.text && <ClueDialog key={selection.id} clue={selection} item={item} close={() => setClue("")}/>}
  </section></MotionConfig>;
}
