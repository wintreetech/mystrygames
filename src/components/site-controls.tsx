"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Globe2, Menu, Moon, Sun } from "lucide-react";
import type { Currency } from "@/lib/pricing";

export async function postJson(path: string, value: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) });
  const data = await response.json() as { error?: string; message?: string; url?: string; developmentVerification?: string; welcome?: number };
  if (!response.ok) throw new Error(data.error ?? "Request failed. Try again.");
  return data;
}

export function GameNavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = path === href || (href !== "/" && path.startsWith(href + "/")) ||
    (href === "/" && path.startsWith("/play/")) || (href === "/cases" && path.startsWith("/categories/"));
  return <Link href={href} data-active={active} aria-current={path === href ? "page" : undefined}>{children}</Link>;
}

export function GameMenu({ children }: { children: React.ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);
  return <details className="game-menu" ref={menu} onKeyDown={event => {
    if (event.key === "Escape" && menu.current?.open) {
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    }
  }}>
    <summary aria-label="Game menu"><Menu size={19} aria-hidden="true"/><span>Menu</span></summary>
    <nav aria-label="Game menu" onClick={event => {
      if ((event.target as Element).closest("a") && menu.current) menu.current.open = false;
    }}>{children}</nav>
  </details>;
}

export function ThemeSwitch({ initial }: { initial: "dark" | "light" }) {
  const [theme, setTheme] = useState(initial);
  return <button type="button" className="theme-switch" aria-label={theme === "dark" ? "Use light theme" : "Use dark theme"} onClick={() => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.cookie = `mv-theme=${next}; Path=/; SameSite=Lax; Max-Age=31536000${location.protocol === "https:" ? "; Secure" : ""}`;
  }}>{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}</button>;
}

export function CurrencySelector({ initial }: { initial: Currency }) {
  const router = useRouter();
  const [currency, setCurrency] = useState(initial);
  return <label className="currency-select"><Globe2 size={14} aria-hidden="true"/><span className="sr-only">Currency</span>
    <select value={currency} onChange={async event => {
      const next = event.target.value as Currency;
      setCurrency(next);
      document.cookie = `mv-currency=${next}; Path=/; SameSite=Lax; Max-Age=31536000${location.protocol === "https:" ? "; Secure" : ""}`;
      await postJson("/api/me", { action: "currency", currency: next }).catch(() => undefined);
      router.refresh();
    }}><option value="USD">USD</option><option value="EUR">EUR</option></select><ChevronDown size={12} aria-hidden="true"/>
  </label>;
}

export function ActionButton({ path, payload, children, className = "button button-outline", refresh = true }: {
  path: string; payload: unknown; children: React.ReactNode; className?: string; refresh?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  return <div className="action-control"><button className={className} type="button" disabled={pending} onClick={async () => {
    setPending(true);
    setMessage("");
    try {
      const result = await postJson(path, payload);
      if (result.url) window.location.assign(result.url);
      else if (refresh) router.refresh();
      setMessage(result.message ?? "");
    } catch (error) { setMessage((error as Error).message); }
    finally { setPending(false); }
  }}>{pending ? "Working…" : children}</button>{message && <small role="status">{message}</small>}</div>;
}
