"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { BookOpen, Check, ChevronLeft, Coins, FolderOpen, HelpCircle, LockKeyhole, Search, Trophy, Volume2, VolumeX, X } from "lucide-react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicCase } from "@/content/model";
import type { AdventureAction, AdventureView } from "@/features/game/adventure";
import { minimumForCredits, type CreditSettings } from "@/lib/credits";
import { money, type Currency } from "@/lib/pricing";
import { EvidenceIllustration, WitnessPortrait } from "../adventure-art";
import { adventureStorageKey, requestAdventure } from "./adventure-client";
import { useExhibitPicture } from "./exhibit-picture";
import { FieldPuzzle, StatementFile, VerdictBoard } from "./field-puzzles";
import { SearchRoom } from "./search-room";
import { useSceneSound } from "./scene-sound";

type Clue = AdventureView["clues"][number];
const steps = ["Briefing", "Search", "Clues", "Interviews", "Puzzle", "Verdict", "Solution"];
const headings = ["", "Search the room", "Find the remaining clues", "Interview the witnesses", "At the evidence table", "Build your verdict", "Case solved!"];
const nextActions = ["Start investigating", "Search for more evidence", "Open the interviews", "Open the evidence table", "Open the case board"];
const guidance = [
  "", "Tap a glow, or drag the lens toward it and let go when the lens lights up. You can also pick a clue under Show all clues.",
  "Look for the remaining glows. Open Show all clues to see which item unlocks a clue.",
  "Ask what happened, then move the reply into the case file when you’re ready.",
  "Compare the documents. For a tray puzzle, drop the item into the matching tray. You can also select the item and then the tray.",
  "Pin someone to the board and add clues from different sources. Once the board is full, move your verdict into the case inbox.",
];

function ClueList({ clues, busy, inspect }: { clues: Clue[]; busy: boolean; inspect: (clue: Clue) => void }) {
  const opened = clues.filter(clue => clue.text).length;
  return <div className="adventure-clue-list field-log">
    <h2>Evidence log</h2>
    <p aria-live="polite">{opened} of {clues.length} examined</p>
    <progress aria-label="Evidence examined" value={opened} max={Math.max(1, clues.length)}/>
    <details className="field-clue-index">
      <summary>Show all clues</summary>
      <ul>{clues.map(clue => <li key={clue.id}>
        <button type="button" disabled={busy || !clue.available} onClick={() => inspect(clue)}>
          {clue.text ? <Check size={16} aria-hidden="true"/> : clue.available ? <Search size={16} aria-hidden="true"/> : <LockKeyhole size={15} aria-hidden="true"/>}
          <span><strong>{clue.title}</strong><small>{clue.text ? "Filed · Read again" : clue.available ? "Inspect clue" :
            clue.needs.length ? `First open ${clue.needs.join(" and ")}` : "Opens after another clue"}</small></span>
        </button>
      </li>)}</ul>
    </details>
  </div>;
}

function CaseNotes({ clues, inspect }: { clues: Clue[]; inspect: (clue: Clue) => void }) {
  const seen = clues.filter(clue => clue.text);
  if (!seen.length) return null;
  return <details className="adventure-notebook">
    <summary><BookOpen size={18} aria-hidden="true"/> Case notes <span>{seen.length} saved</span></summary>
    <ul>{seen.map(clue => <li key={clue.id}><button type="button" className="text-link" onClick={() => inspect(clue)}>{clue.title}</button><p>{clue.text}</p></li>)}</ul>
  </details>;
}

function ClueDialog({ clue, item, close }: { clue: Clue; item: PublicCase; close: () => void }) {
  const [zoom, setZoom] = useState(false);
  const art = useExhibitPicture(item.slug, clue);

  return <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content adventure-dialog field-exhibit">
      <div className="v3-kicker"><FolderOpen size={16}/> In your case notes</div><Dialog.Title>{clue.title}</Dialog.Title>
      <div className={zoom ? "clue-zoom zoomed" : "clue-zoom"}><EvidenceIllustration title={clue.title} kind={clue.hint} art={art}/></div>
      <Dialog.Description className="clue-description">{clue.text}</Dialog.Description>
      <div className="actions"><Dialog.Close className="button">Put away clue</Dialog.Close>{art && <button type="button" className="subtle-btn" aria-pressed={zoom}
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
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [filed, setFiled] = useState("");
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
  const reducedMotion = useReducedMotion();
  const { enabled, prepare, playSound, toggleSound } = useSceneSound();
  const stage = review ?? view.state.stage;
  const path = `/play/${item.slug}`;
  const storageKey = adventureStorageKey(item.slug);

  const play = useCallback(async (action: AdventureAction) => {
    if (running.current) return;
    running.current = true;
    if (action.type !== "load") prepare();
    setWorking(true);
    if (action.type !== "load") { setNotice(""); setShortfall(0); setDeduction(0); }

    async function send(nextAction: AdventureAction) {
      const data = await requestAdventure(item.slug, nextAction, token.current);
      token.current = data.token;
      setView(data.view);
      setShortfall(data.shortfall ?? 0);
      return data;
    }

    try {
      const data = await send(action);
      if (action.type === "inspect") { setClue(action.id); playSound("found"); }
      else if (action.type === "ask" && data.feedback) {
        const statement = data.feedback;
        setReplies(previous => ({ ...previous, [action.id]: statement }));
        playSound("paper");
      } else if (data.feedback) setNotice(data.feedback);

      if (action.type === "advance" && action.from !== data.view.state.stage) playSound("move");
      if (action.type === "solve") playSound(data.correct ? "pin" : "retry");
      if (action.type === "deduce") playSound(data.correct ? "solved" : "retry");
      if (data.charged) { setDeduction(data.charged); router.refresh(); }
      if (action.type === "restart") { setDraft({}); setWitness(""); setReplies({}); setReview(undefined); setFiled(""); }

      // Only a zero-price next step can open automatically. The server checks the quoted price again.
      const solvedPuzzle = action.type === "solve" && data.correct;
      if ((solvedPuzzle || action.type === "load") && data.view.state.stage === 4 && data.view.nextReady && data.view.prices[4] === 0) {
        const next = await send({ type: "advance", from: 4, price: 0 });
        setNotice(next.feedback ?? "");
      }
    } catch (error) { setNotice((error as Error).message); }
    finally {
      running.current = false;
      setWorking(false);
      if (action.type === "load") setReady(true);
    }
  }, [item.slug, playSound, prepare, router]);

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
  const cluesLeft = sceneClues.filter(clue => !clue.text).length;
  const manualAdvance = stage === 0 || review !== undefined || price > 0 || hint || (view.nextReady && (stage === 4 || Boolean(notice)));

  function inspect(item: Clue) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (item.text) { setClue(item.id); playSound("paper"); }
    else void play({ type: "inspect", id: item.id });
  }

  function closeClue() {
    setClue("");
    if (review === undefined && (stage === 1 || stage === 2) && view.nextReady && price === 0) advance();
    else requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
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
  const continued = stage < 5 && manualAdvance && <div className="adventure-continue">
    {waitingForGoal && <p className="adventure-goal"><LockKeyhole size={16} aria-hidden="true"/>Complete the objective above to open the next step.</p>}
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
        {review !== undefined ? `Return to ${steps[stage + 1].toLowerCase()}` : nextActions[stage]}{price ? ` · ${price} credits` : ""}
      </button>}
    </div>
    {visitorGate && !!settings.welcome && <p>Eligible accounts get {settings.welcome} starter credits after email verification.</p>}
    {price > 0 && !visitorGate && !deficit && !waitingForGoal &&
      <p>Balance after this step: {(view.balance ?? 0) - price} credits. {remaining - price} credits for the rest of the case.</p>}
    {stage > 0 && view.free && review === undefined && hint && <button type="button" className="text-link skip-stage" disabled={!ready || working}
      onClick={() => { setHint(false); void play({ type: "skip" }); }}>Skip this practice step</button>}
  </div>;

  return <MotionConfig reducedMotion="user"><section className="adventure-world field-game">
    <div className="adventure-progress"><div className="wrap">
      <Link href="/cases"><ChevronLeft size={17}/> All cases</Link>
      <ol aria-label="Investigation steps">{steps.map((name, index) => <li aria-label={name} aria-current={stage === index ? "step" : undefined} key={name}>
        <span aria-hidden="true">{index < stage ? <Check size={13}/> : index + 1}</span><b>{name}</b>
      </li>)}</ol>
      <div className="field-hud-controls"><button type="button" className="field-sound" onClick={toggleSound} aria-label={enabled ? "Mute sound effects" : "Enable sound effects"}>
        {enabled ? <Volume2 size={17}/> : <VolumeX size={17}/>}<span>Sound {enabled ? "on" : "off"}</span></button>
        {view.balance === null ? <span className="adventure-balance">{view.free ? "Free case" : "Free preview"}</span> :
          <Link href="/wallet" className="adventure-balance"><Coins size={17}/>{view.balance} credits</Link>}
      </div>
    </div></div>
    <div className="wrap adventure-body">
      {!!deduction && <p className="credit-confirmation" role="status">−{deduction} credits · Step unlocked</p>}
      <motion.div key={stage} initial={reducedMotion ? false : { opacity: .55, y: 10 }}
        animate={{ opacity: 1, y: 0 }} transition={{ duration: .32, ease: "easeOut" }}>
        {stage === 0 ? <div className="adventure-intro field-briefing">
          <div className="adventure-intro-copy">
            <div className="v3-kicker">{view.free ? "Case briefing · Guest access" : "Case briefing"}</div>
            <h1 ref={heading} tabIndex={-1}>{item.title}</h1>
            <p className="intro-story">{view.opening}</p>
            <p className="field-objective"><span>Objective</span>{view.free ? "Find the owner of the silver club pin." : "Examine the evidence and reconstruct what happened."}</p>
            <div className="adventure-tags"><span>About {view.minutes} min</span><span>{view.free ? "Play as a guest" : view.total ? `${view.total} credits total` : "Play with your account"}</span></div>
            {feedback}{continued}
          </div>
          <SearchRoom slug={item.slug} view={view} stage={stage} inspect={inspect} busy={working}/>
        </div> : <>
          <div className="adventure-head">
            <div><div className="v3-kicker">{item.title} · {steps[stage]}</div><h1 ref={heading} tabIndex={-1}>{headings[stage]}</h1>
              {stage === 1 && <p>{view.free ? "Start at the glint near the left-hand table." : "Search for a point of light in the room."}</p>}
              {stage === 2 && <p>{cluesLeft ? `${cluesLeft} ${cluesLeft === 1 ? "clue" : "clues"} left. Tap each glow to read it, then put it away.` : "All clues examined."}</p>}
              {stage === 3 && <p>Choose a face, then ask “What happened?”</p>}
            </div>
            {stage < 6 && <button type="button" className="subtle-btn field-help" aria-expanded={hint} onClick={() => setHint(!hint)}><HelpCircle size={17}/> {hint ? "Hide help" : "Need a hint?"}</button>}
          </div>
          {hint && <p className="adventure-lead">{guidance[stage]}</p>}
          {(stage === 1 || stage === 2) && <>
            <div className="adventure-search">
              <SearchRoom slug={item.slug} view={view} stage={stage} clues={sceneClues} inspect={inspect} busy={working || !ready}
                leadLabel={item.slug === "the-first-clue" && stage === 1 && !view.state.seen.length ? "Inspect note" : undefined}/>
              <ClueList clues={sceneClues} inspect={inspect} busy={working}/>
            </div>
            {feedback}
          </>}
          {stage === 3 && person && <>
            <div className="interview-scene">
              <div className="suspect-cast" role="group" aria-label="People to talk to">{view.characters.map(character => <button type="button"
                aria-pressed={character.id === person.id} key={character.id} onClick={() => { setWitness(character.id); playSound("paper"); }}>
                <WitnessPortrait slug={item.slug} person={character}/><strong>{character.name}</strong><small>{character.role}</small>
                {view.state.questioned.includes(character.id) && <span className="witness-questioned"><Check size={13}/> Interviewed</span>}
              </button>)}</div>
              <div className="interview-dialogue"><h2>{person.name}</h2>
                <div className="dialogue-choices">{person.choices.map(choice => <button type="button" key={choice.id} className="subtle-btn"
                  disabled={!choice.available || working} onClick={() => void play({ type: "ask", id: person.id, choice: choice.id })}>{choice.label}</button>)}</div>
                {reply && <blockquote className="field-quote" aria-live="polite">{reply}</blockquote>}
              </div>
            </div>
            {reply && filed !== person.id && review === undefined && <div className="field-statement">
              <p>File the statement when you’re ready to examine the evidence.</p>
              <StatementFile name={person.name} message={reply} busy={working} onFile={() => {
                setFiled(person.id);
                playSound("pin");
                if (price === 0 && view.nextReady) advance();
              }}/>
            </div>}
            {filed === person.id && <p className="adventure-lead">Statement filed.</p>}
            {feedback}
          </>}
          {stage === 4 && <>
            {view.puzzles.length > 1 && <p className="scene-counter">{view.state.solved.length} of {view.puzzles.length} puzzles solved</p>}
            {puzzle ? <FieldPuzzle key={puzzle.id} item={puzzle} view={view} slug={item.slug} busy={working}
              onSolve={answers => { setHint(false); void play({ type: "solve", id: puzzle.id, answers }); }}/> :
              <p className="adventure-lead">You have enough evidence to build a verdict.</p>}
            {feedback}
          </>}
          {stage === 5 && <>
            <VerdictBoard slug={item.slug} view={view} draft={draft} busy={working} onChange={setDraft}
              onPin={() => playSound("pin")} onFile={(suspect, evidence) => void play({ type: "deduce", suspect, evidence })}/>
            {feedback}
          </>}
          {stage === 6 && view.reveal && <div className="adventure-reveal">
            <SearchRoom slug={item.slug} view={view} stage={stage} inspect={inspect} busy={working}/>
            <div className="reveal-copy"><h2>{view.reveal.suspect}</h2><p>{view.reveal.explanation}</p>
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
          {continued}
          <div className="field-back-actions">
            {stage > 0 && stage < 6 && <button type="button" className="text-link" disabled={working} onClick={goBack}>Review previous step</button>}
            {review !== undefined && <button type="button" className="text-link" onClick={() => { setReview(undefined); setHint(false); }}>Resume current step</button>}
          </div>
        </>}
      </motion.div>
    </div>
    {selection?.text && <ClueDialog key={selection.id} clue={selection} item={item} close={closeClue}/>}
  </section></MotionConfig>;
}
