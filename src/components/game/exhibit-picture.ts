"use client";

import { useEffect, useState } from "react";
import { adventureStorageKey } from "./adventure-client";

export function useExhibitPicture(slug: string, exhibit?: { id: string; image: boolean }) {
  const [picture, setPicture] = useState<{ id: string; url: string }>();
  const id = exhibit?.id;
  const hasImage = exhibit?.image;

  useEffect(() => {
    if (!id || !hasImage) return;
    const abort = new AbortController();
    let url = "";
    const token = localStorage.getItem(adventureStorageKey(slug)) ?? undefined;
    void fetch(`/api/adventure/${slug}/image`, {
      method: "POST", signal: abort.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, token }),
    }).then(async response => {
      if (!response.ok) return;
      const image = await response.blob();
      if (!abort.signal.aborted) {
        url = URL.createObjectURL(image);
        setPicture({ id, url });
      }
    }).catch(() => undefined);
    return () => { abort.abort(); if (url) URL.revokeObjectURL(url); };
  }, [slug, id, hasImage]);

  return picture?.id === id ? picture?.url : undefined;
}
