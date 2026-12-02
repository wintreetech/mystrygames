"use client";

import { Check, Crosshair, MapPin } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type PointerEvent } from "react";
import type { AdventureView } from "@/features/game/adventure";
import { playLocation } from "../adventure-art";

type Clue = AdventureView["clues"][number];
type Lens = { x: number; y: number; target?: Clue };

export function SearchRoom({ slug, view, stage, clues = [], inspect, busy, leadLabel, artwork, artworkSizes, introduction = "Tap a glow to open a clue. Drag to use the lens." }: {
  slug: string; view: AdventureView; stage: number; clues?: Clue[]; inspect: (clue: Clue) => void; busy: boolean; leadLabel?: string; introduction?: string;
  artwork?: string; artworkSizes?: string;
}) {
  const { name, src } = playLocation(slug, stage, view.location, view.locationAsset);
  const art = useRef<HTMLImageElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const [lens, setLens] = useState<Lens>();
  const search = clues.length > 0;
  const first = clues.find(clue => clue.available && !clue.text);

  function aim(event: PointerEvent<HTMLDivElement>): Lens {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = Math.min(width, Math.max(0, event.clientX - left));
    const y = Math.min(height, Math.max(0, event.clientY - top));
    const radius = Math.min(46, Math.max(25, width * .08));
    let target: Clue | undefined;
    let closest = radius;
    for (const clue of clues) {
      if (clue.text || !clue.available) continue;
      const distance = Math.hypot(x - clue.x / 100 * width, y - clue.y / 100 * height);
      if (distance < closest) { closest = distance; target = clue; }
    }
    const picture = art.current;
    const context = glass.current?.getContext("2d");
    if (picture?.complete && picture.naturalWidth && context) {
      const frame = picture.getBoundingClientRect();
      const scale = Math.max(frame.width / picture.naturalWidth, frame.height / picture.naturalHeight);
      const sourceX = (left + x - frame.left + (picture.naturalWidth * scale - frame.width) / 2) / scale;
      const sourceY = (top + y - frame.top + (picture.naturalHeight * scale - frame.height) / 2) / scale;
      const area = 54 / scale;
      context.clearRect(0, 0, 240, 240);
      context.drawImage(picture, sourceX - area / 2, sourceY - area / 2, area, area, 0, 0, 240, 240);
    }
    return { x, y, target };
  }

  function lowerLens(event: PointerEvent<HTMLDivElement>, inspectTarget: boolean) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    setLens(undefined);
    if (inspectTarget && !busy) {
      const { target } = aim(event);
      if (target) inspect(target);
    }
  }

  return <figure className="field-room">
    <div className={`adventure-scene${search ? " field-room-search" : ""}`}
      onPointerDown={event => {
        if (!search || busy || event.button !== 0 || pointer.current !== null || (event.target as HTMLElement).closest("button")) return;
        pointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        setLens(aim(event));
      }}
      onPointerMove={event => { if (pointer.current === event.pointerId) setLens(aim(event)); }}
      onPointerUp={event => lowerLens(event, true)}
      onPointerCancel={event => lowerLens(event, false)}
      onLostPointerCapture={event => lowerLens(event, false)}>
      <Image ref={art} className="scene-art" src={artwork ?? src} alt={name} fill
        sizes={artworkSizes ?? (search ? "(max-width: 820px) 94vw, 1024px" : "(max-width: 600px) 92vw, 680px")}
        draggable={false} loading="eager" fetchPriority={leadLabel ? "high" : undefined} unoptimized={Boolean(view.locationAsset)}/>
      <div className="scene-shade"/>
      <div className="scene-label"><MapPin size={15} aria-hidden="true"/>{name}</div>
      {clues.filter(clue => clue.available).map(clue => <button key={clue.id} type="button" disabled={busy}
        className="field-beacon" data-seen={!!clue.text} data-guide={first?.id === clue.id && !view.state.seen.length}
        style={{ left: `${clue.x}%`, top: `${clue.y}%` }} onClick={() => inspect(clue)} aria-label={`Inspect ${clue.title}`}>
        {clue.text && <Check size={15} aria-hidden="true"/>}
        {!clue.text && leadLabel && first?.id === clue.id && <span className="field-beacon-label" aria-hidden="true">{leadLabel}</span>}
      </button>)}
      {search && <div className="field-lens" data-focused={!!lens?.target} aria-hidden="true"
        style={{ left: lens?.x ?? 0, top: lens?.y ?? 0, visibility: lens ? "visible" : "hidden" }}>
        <canvas ref={glass} width={240} height={240}/><Crosshair size={25}/>
      </div>}
    </div>
    {search && <figcaption className="field-room-caption" aria-live="polite"><Crosshair size={17} aria-hidden="true"/>
      {lens?.target ? "Release to inspect the clue." : lens ? "Sweep toward a point of light." : introduction}
    </figcaption>}
  </figure>;
}
