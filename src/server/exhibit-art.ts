import { readFile } from "node:fs/promises";
import { join } from "node:path";

const bundled: Record<string, Record<string, string>> = {
  "the-midnight-heist": { "exhibit-1": "heist-clock", "exhibit-2": "heist-photograph", "exhibit-3": "heist-contact-sheet", "exhibit-4": "heist-ledger", "exhibit-8": "heist-recovered-stone" },
  "room-307": { "exhibit-2": "hotel-shoes" },
  "the-last-passenger": { "exhibit-1": "rail-ticket" },
  "the-silent-letter": { "exhibit-2": "sealed-letter" },
  "the-missing-professor": { "exhibit-6": "professor-satchel" },
  "the-first-clue": { "exhibit-1": "tutorial-note", "exhibit-3": "tutorial-pin", "exhibit-6": "tutorial-reader-card" },
};

export function bundledExhibit(slug: string, id: string) {
  return Object.hasOwn(bundled, slug) && Object.hasOwn(bundled[slug], id) ? bundled[slug][id] : undefined;
}

export async function bundledExhibitResponse(key: string) {
  const bytes = await readFile(join(process.cwd(), "assets", "adventure", "exhibits", `${key}.webp`));
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } });
}
