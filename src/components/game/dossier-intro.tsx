"use client";

import { GripHorizontal } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { VaultSeal } from "../brand";

export function DossierIntro({ title, open, onOpen }: {
  title: string; open: boolean; onOpen: (source: "scroll" | "gesture") => void;
}) {
  const cover = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; start: number } | null>(null);
  const dragged = useRef(false);

  function draw(progress: number) {
    cover.current?.style.setProperty("--dossier-progress", String(progress));
  }

  useEffect(() => {
    if (open) return;
    let frame = 0;
    function update() {
      frame = 0;
      if (drag.current) return;
      const progress = Math.min(1, Math.max(0, window.scrollY / 166));
      draw(progress);
      if (progress === 1) onOpen("scroll");
    }
    function tick() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    tick();
    window.addEventListener("scroll", tick, { passive: true });
    return () => { window.removeEventListener("scroll", tick); cancelAnimationFrame(frame); };
  }, [open, onOpen]);

  function resetDrag() {
    drag.current = null;
    cover.current?.removeAttribute("data-dragging");
    draw(Math.min(1, Math.max(0, window.scrollY / 166)));
  }

  return <div ref={cover} className="dossier-intro" data-open={open} inert={open}>
    <div className="dossier-art">
      <Image src="/adventure/case-dossier-cover.webp" alt="" fill sizes="(max-width: 720px) 1050px, 100vw" fetchPriority="high" loading="eager"/>
    </div>
    <div className="dossier-inscription">
      <span className="dossier-eyebrow">MysteryVault Case File</span>
      <p className="dossier-title" aria-hidden="true">{title}</p>
      <p className="dossier-premise">A silver pin. A reading room after hours. Who left it behind?</p>
    </div>
    <div className="dossier-handle">
      <button className="dossier-open" type="button" onClick={event => {
        if (event.detail === 0 || !dragged.current) onOpen("gesture");
      }} onPointerDown={event => {
        if (event.button !== 0 || drag.current) return;
        dragged.current = false;
        drag.current = { pointer: event.pointerId, start: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
        cover.current?.setAttribute("data-dragging", "");
      }} onPointerMove={event => {
        if (drag.current?.pointer !== event.pointerId) return;
        const distance = event.clientY - drag.current.start;
        if (Math.abs(distance) > 8) dragged.current = true;
        draw(Math.min(.92, Math.max(0, distance / 100)));
      }} onPointerUp={event => {
        if (drag.current?.pointer !== event.pointerId) return;
        const distance = event.clientY - drag.current.start;
        if (Math.abs(distance) > 8) dragged.current = true;
        resetDrag();
        if (distance >= 62) onOpen("gesture");
      }} onPointerCancel={resetDrag} onLostPointerCapture={() => { if (drag.current) resetDrag(); }}>
        <span className="dossier-seal"><VaultSeal size={49}/></span>
        <span className="dossier-open-label"><GripHorizontal size={19} aria-hidden="true"/>Open case file</span>
      </button>
      <p>Pull the seal down or scroll to open.</p>
    </div>
  </div>;
}
