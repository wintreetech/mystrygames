"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Archive, Check, Crosshair, FileText, MapPin, Play, ScanSearch, Volume2, VolumeX, X, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdventureView } from "@/features/game/adventure";
import { adventureStorageKey, requestAdventure } from "./adventure-client";
import { DossierIntro } from "./dossier-intro";
import { useExhibitPicture } from "./exhibit-picture";
import { SearchRoom } from "./search-room";
import { useSceneSound } from "./scene-sound";

type Clue = AdventureView["clues"][number];

export function OpeningRoom({ slug, title, preview, lead }: { slug: string; title: string; preview: AdventureView; lead: Clue }) {
  const [progress, setProgress] = useState<AdventureView>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [closeView, setCloseView] = useState(false);
  const [showEvidence, setShowEvidence] = useState(false);
  const [opened, setOpened] = useState(false);
  const pending = useRef(false);
  const nextAction = useRef<HTMLButtonElement>(null);
  const playfield = useRef<HTMLDivElement>(null);
  const focusAfterOpen = useRef(false);
  const router = useRouter();
  const { enabled, prepare, playSound, toggleSound } = useSceneSound();
  const path = `/play/${slug}`;
  const key = adventureStorageKey(slug);
  const resume = Boolean(progress && progress.state.stage >= 2);
  const found = progress?.clues.find(clue => clue.id === lead.id && clue.text);
  const art = useExhibitPicture(slug, found);
  const artwork = preview.locationAsset ? undefined : "/adventure/scenes/reading-room-start-screen.webp";
  const hotspot = found ?? lead;
  const clues = resume ? [] : [artwork ? { ...hotspot, x: 55, y: 61 } : hotspot];
  const objective = resume ? "Pick up the investigation" : found ? "Note added to case file" : "Inspect the glowing note";

  const openDossier = useCallback((source: "scroll" | "gesture") => {
    focusAfterOpen.current = source === "gesture" || Boolean(document.activeElement?.closest(".dossier-intro"));
    if (source === "gesture") playSound("paper");
    setOpened(true);
  }, [playSound]);

  useEffect(() => {
    if (opened && focusAfterOpen.current) {
      focusAfterOpen.current = false;
      playfield.current?.focus({ preventScroll: true });
    }
  }, [opened]);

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
    if (found || resume) {
      setMessage("");
      setShowEvidence(true);
      return;
    }
    void act(async () => {
      let result = await requestAdventure(slug, { type: "load" }, localStorage.getItem(key) ?? undefined);
      if (!result.view.free) throw new Error("Open the case file to continue.");
      if (result.view.state.stage === 0 && result.view.prices[0] === 0) {
        result = await requestAdventure(slug, { type: "advance", from: 0, price: 0 }, result.token);
      }
      if (result.view.state.stage >= 2) {
        setProgress(result.view);
        setShowEvidence(true);
        return;
      }
      const target = result.view.clues.find(clue => clue.id === lead.id && clue.available);
      if (result.view.state.stage !== 1 || !target) throw new Error("Open the case file to see the current evidence.");
      if (!target.text) result = await requestAdventure(slug, { type: "inspect", id: target.id }, result.token);
      setProgress(result.view);
      setShowEvidence(true);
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
    <h1 className="sr-only" id="home-title">{title}</h1>
    <div className="opening-stage" data-open={opened}>
      <div className="opening-play" ref={playfield} inert={!opened} tabIndex={0} role="group" aria-label="Investigation playfield"
        onKeyDown={event => {
          if (event.key.toLowerCase() !== "e" || event.repeat || event.ctrlKey || event.altKey || event.metaKey || busy || showEvidence) return;
          event.preventDefault();
          inspect();
        }}>
        <div className="opening-scene" data-close={closeView} data-custom={!artwork}>
          <SearchRoom slug={slug} view={preview} stage={1} clues={clues} inspect={inspect} busy={busy}
            artwork={artwork} leadLabel="Inspect note" artworkSizes="(max-width: 720px) 1050px, 100vw"/>
        </div>
        <div className="opening-reticle" aria-hidden="true"/>
        <div className="opening-status">
          <p className="opening-location"><MapPin size={17} aria-hidden="true"/>{preview.location}</p>
          <p className="opening-inventory" data-found={Boolean(found)}><ScanSearch size={17} aria-hidden="true"/>
            <span>{resume ? "Case in progress" : found ? "Clues 1 / 1" : "Clues 0 / 1"}</span>
          </p>
        </div>
        <header className="opening-mission">
          <p aria-hidden="true">{title}</p>
        </header>
        <div className="opening-controls">
          <div className="opening-objective">
            <Crosshair size={24} aria-hidden="true"/>
            <div><p>Objective</p><h2 aria-live="polite">{busy && !showEvidence ? "Opening note…" : objective}</h2></div>
            {!showEvidence && message && <p className="opening-message" role="alert">{message}</p>}
          </div>
          <button className="opening-interact" type="button" onClick={inspect} disabled={busy} aria-keyshortcuts="E">
            <kbd aria-hidden="true">E</kbd>{resume ? "Resume" : found ? "Read note" : "Interact"}
          </button>
          <div className="opening-tools">
            {artwork && <button type="button" aria-pressed={closeView} onClick={() => setCloseView(!closeView)}>
              {closeView ? <ZoomOut size={17} aria-hidden="true"/> : <ZoomIn size={17} aria-hidden="true"/>}
              <span>Close-up view</span>
            </button>}
            <button type="button" onClick={toggleSound} aria-label={enabled ? "Mute sound effects" : "Enable sound effects"}>
              {enabled ? <Volume2 size={17} aria-hidden="true"/> : <VolumeX size={17} aria-hidden="true"/>}<span>Sound {enabled ? "on" : "off"}</span>
            </button>
          </div>
        </div>
      </div>
      <DossierIntro title={title} open={opened} onOpen={openDossier}/>
    </div>
    <div className="opening-dock">
      <div className="home-inner opening-dock-inner">
        <Link href={path}><FileText size={16} aria-hidden="true"/>Open full case</Link>
        <Link href="#case-files"><Archive size={17} aria-hidden="true"/>Browse case files</Link>
      </div>
    </div>
    <Dialog.Root open={showEvidence} onOpenChange={setShowEvidence}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay opening-dialog-overlay"/>
        <Dialog.Content className="dialog-content opening-dialog"
          onOpenAutoFocus={event => { event.preventDefault(); nextAction.current?.focus(); }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            const selector = resume ? ".opening-interact" : ".field-beacon";
            playfield.current?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
          }}>
          {found && !resume && <p className="opening-filed"><Check size={17} aria-hidden="true"/>Lost-property note filed.</p>}
          <Dialog.Title>{resume ? "Continue your case" : "Clue added to your notes"}</Dialog.Title>
          {found && art && !resume && <Image className="opening-exhibit" src={art} alt={found.title} width={232} height={140} unoptimized/>}
          <Dialog.Description>{resume ? progress?.state.finished ? "Your solved case is ready to review." : "Pick up where you left off." : found?.text}</Dialog.Description>
          {message && <p className="opening-message" role="alert">{message}</p>}
          <button ref={nextAction} className="opening-action" type="button" onClick={continueCase} disabled={busy}>
            <Play size={16} fill="currentColor" aria-hidden="true"/>{busy ? "Opening case…" : "Continue investigation"}
          </button>
          <Dialog.Close className="dialog-close" aria-label="Put away note"><X size={20} aria-hidden="true"/></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </section>;
}
