import type { AdventureAction, AdventureView } from "@/features/game/adventure";

type AdventureResponse = {
  view: AdventureView;
  token?: string;
  feedback?: string;
  error?: string;
  correct?: boolean;
  charged?: number;
  shortfall?: number;
};

export function adventureStorageKey(slug: string) {
  return `mv-adventure:${slug}`;
}

export async function requestAdventure(slug: string, action: AdventureAction, token?: string): Promise<AdventureResponse> {
  const response = await fetch(`/api/adventure/${slug}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, token }),
  });
  const data = await response.json() as AdventureResponse;
  if (!response.ok) throw new Error(data.error ?? "The investigation could not be updated.");

  const key = adventureStorageKey(slug);
  if (data.token) localStorage.setItem(key, data.token);
  else localStorage.removeItem(key);
  return data;
}
