"use client";

import { Archive, Check, Crosshair, FileText, MapPin, Play, ScanSearch, Volume2, VolumeX } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AdventureView } from "@/features/game/adventure";
import { adventureStorageKey, requestAdventure } from "./adventure-client";
import { useExhibitPicture } from "./exhibit-picture";
import { SearchRoom } from "./search-room";
import { useSceneSound } from "./scene-sound";

type Clue = AdventureView["clues"][number];

export function OpeningRoom({ slug, title, preview, lead }: { slug: string; title: string; preview: AdventureView; lead: Clue }) {
  const [progress, setProgress] = useState<AdventureView>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef(false);
  const nextAction = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const { enabled, prepare, playSound, toggleSound } = useSceneSound();
  const path = `/play/${slug}`;
  const key = adventureStorageKey(slug);
  const resume = Boolean(progress && progress.state.stage >= 2);
  const found = progress?.clues.find(clue => clue.id === lead.id && clue.text);
  const art = useExhibitPicture(slug, found);
  const prompt = resume ? "Continue your case" : found ? "Clue added to your notes" : "Inspect the glowing note";
  const readyToContinue = Boolean(found || resume);
  const artwork = preview.locationAsset ? undefined : "/adventure/scenes/reading-room-nightfall.webp";
  const hotspot = found ?? lead;
  const clues = resume ? [] : [artwork ? { ...hotspot, x: 72.2, y: 70.8 } : hotspot];

  useEffect(() => {
    if (readyToContinue) nextAction.current?.focus({ preventScroll: true });
  }, [readyToContinue]);

  async function act(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    prepare();
    try { await work(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Try opening the case again."); }
    finally { pending.current = false; setBusy(false); }
  }

  function inspect() {
    if (readyToContinue) return;
    void act(async () => {
      let result = await requestAdventure(slug, { type: "load" }, localStorage.getItem(key) ?? undefined);
      if (!result.view.free) throw new Error("Open the case file to continue.");
      if (result.view.state.stage === 0 && result.view.prices[0] === 0) {
        result = await requestAdventure(slug, { type: "advance", from: 0, price: 0 }, result.token);
      }
      if (result.view.state.stage >= 2) {
        setProgress(result.view);
        return;
      }
      const target = result.view.clues.find(clue => clue.id === lead.id && clue.available);
      if (result.view.state.stage !== 1 || !target) throw new Error("Open the case file to see the current evidence.");
      if (!target.text) result = await requestAdventure(slug, { type: "inspect", id: target.id }, result.token);
      setProgress(result.view);
      playSound("found");
    });
  }

  function continueCase() {
    void act(async () => {
      if (progress?.state.stage === 1 && progress.nextReady && progress.prices[1] === 0) {
        await requestAdventure(slug, { type: "advance", from: 1, price: 0 }, localStorage.getItem(key) ?? undefined);
      }
      playSound("move");
      router.push(path);
    });
  }

  return <section className="opening-hero" id="investigation" aria-labelledby="home-title">
    <div className="opening-stage">
      <div className="opening-scene">
        <SearchRoom slug={slug} view={preview} stage={1} clues={clues} inspect={inspect} busy={busy || readyToContinue}
          artwork={artwork} leadLabel="Inspect note"/>
      </div>
      <div className="home-inner opening-overlay">
        <div className="opening-brief">
          <p className="opening-label"><span/>{readyToContinue ? "Case notes" : "Free tutorial"}</p>
          <h1 id="home-title">{title === "The First Clue" ? <>The First <em>Clue</em></> : title}</h1>
          {!readyToContinue && <p className="opening-story">A silver pin was left behind in the reading room. Find out who it belongs to.</p>}
          <div className="opening-objective" aria-live="polite">
            <span className="opening-objective-icon" aria-hidden="true">{readyToContinue ? <Check size={19}/> : <ScanSearch size={20}/>}</span>
            <div>
              <h2>{prompt}</h2>
              {resume ? <p>{progress?.state.finished ? "Your solved case is ready to review." : "Pick up where you left off."}</p> :
                found ? <><p>{found.text}</p><p>Next, find the other clues in the room.</p></> :
                <p>{artwork ? "Look under the green desk lamp." : "Look for the light in the room."}</p>}
            </div>
          </div>
          {found && art && !resume && <Image className="opening-exhibit" src={art} alt={found.title} width={232} height={140} unoptimized/>}
          {message && <p className="opening-message" role="alert">{message}</p>}
          {readyToContinue ?
            <button ref={nextAction} className="opening-action" type="button" onClick={continueCase} disabled={busy}>
              <Play size={16} fill="currentColor" aria-hidden="true"/>{busy ? "Opening case…" : "Continue investigation"}
            </button> :
            <button className="opening-action" type="button" onClick={inspect} disabled={busy}>
              <Crosshair size={18} aria-hidden="true"/>{busy ? "Examining…" : "Inspect the note"}
            </button>}
        </div>
      </div>
    </div>
    <div className="opening-dock">
      <div className="home-inner opening-dock-inner">
        <div className="opening-location">
          <span><MapPin size={16} aria-hidden="true"/>{preview.location}</span>
          {found && <span className="opening-note-filed"><Check size={15} aria-hidden="true"/>Lost-property note filed.</span>}
        </div>
        <div className="opening-dock-actions">
          <button type="button" onClick={toggleSound} aria-label={enabled ? "Mute sound effects" : "Enable sound effects"}>
            {enabled ? <Volume2 size={17} aria-hidden="true"/> : <VolumeX size={17} aria-hidden="true"/>}<span>Sound {enabled ? "on" : "off"}</span>
          </button>
          <Link href={path}><FileText size={16} aria-hidden="true"/>Open full case</Link>
          <Link href="#case-files"><Archive size={17} aria-hidden="true"/>Browse case files</Link>
        </div>
      </div>
    </div>
  </section>;
}
