"use client";

import { useEffect } from "react";
import { postJson } from "./site-controls";

export function Analytics({ event, slug }: { event: "homepage_visit" | "case_viewed"; slug?: string }) {
  useEffect(() => {
    const key = `mv-analytics:${event}:${slug ?? ""}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void postJson("/api/me", { action: "event", event, slug }).catch(() => undefined);
    if (event === "homepage_visit" && localStorage.getItem("mv-return-visit")) {
      void postJson("/api/me", { action: "event", event: "return_visit" }).catch(() => undefined);
    }
    if (event === "homepage_visit") localStorage.setItem("mv-return-visit", "1");
  }, [event, slug]);
  return null;
}
