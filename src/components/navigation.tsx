import Link from "next/link";
import Image from "next/image";
import { Archive, BookOpen, ChevronDown, CircleHelp, Coins, Crosshair, FileText, Headphones, Play, UserRound } from "lucide-react";
import { cookies } from "next/headers";
import { Brand, VaultSeal } from "./brand";
import { CurrencySelector, GameMenu, GameNavLink, ThemeSwitch } from "./site-controls";
import { currentUser } from "@/server/identity";
import { paymentConfig } from "@/server/config";
import { legalPages } from "@/content/legal";
import type { Currency } from "@/lib/pricing";

export async function preferredCurrency(): Promise<Currency> {
  const raw = (await cookies()).get("mv-currency")?.value;
  if (raw === "EUR" || raw === "USD") return raw;
  return (await currentUser())?.preference?.currency ?? (process.env.DEFAULT_CURRENCY === "EUR" ? "EUR" : "USD");
}

export async function Header() {
  const [user, currency, preferences] = await Promise.all([currentUser(), preferredCurrency(), cookies()]);
  const theme = preferences.get("mv-theme")?.value === "light" ? "light" : "dark";
  return <header className="game-hud">
    <div className="game-hud-inner">
      <Brand/>
      <nav className="game-tabs" aria-label="Main navigation">
        <GameNavLink href="/"><Crosshair size={17} aria-hidden="true"/>Investigation</GameNavLink>
        <GameNavLink href="/cases"><Archive size={17} aria-hidden="true"/>Case files</GameNavLink>
        <GameNavLink href="/how-it-works"><BookOpen size={17} aria-hidden="true"/>Field guide</GameNavLink>
      </nav>
      <div className="game-hud-actions">
        <ThemeSwitch initial={theme}/>
        <Link className="game-player" aria-label={user ? "Profile" : "Sign in"} href={user ? "/profile" : "/login"}><UserRound size={17} aria-hidden="true"/><span>{user ? "Profile" : "Sign in"}</span></Link>
        <GameMenu>
          {user && <Link href="/my-cases"><Archive size={17} aria-hidden="true"/>My cases</Link>}
          {user && <Link href="/wallet"><Coins size={17} aria-hidden="true"/>Wallet <small>{user.wallet?.balance ?? 0} credits</small></Link>}
          <Link href="/credits"><Coins size={17} aria-hidden="true"/>Credit store</Link>
          <Link href="/help"><CircleHelp size={17} aria-hidden="true"/>Help</Link>
          <div className="game-menu-currency"><span>Currency</span><CurrencySelector initial={currency}/></div>
        </GameMenu>
      </div>
    </div>
  </header>;
}

export function PaymentMarks() {
  const marks = paymentConfig().marks;
  if (!marks.some(Boolean)) return null;
  return <div className="payment-marks" aria-label="Card brands accepted">{marks.map((path, index) => path && <Image key={path} alt={index === 0 ? "Visa accepted" : "Mastercard accepted"} src={path} width={64} height={32} unoptimized style={{ objectFit: "contain" }}/>)}</div>;
}

export function Footer() {
  const company = [process.env.BUSINESS_LEGAL_NAME, process.env.BUSINESS_REGISTERED_ADDRESS, process.env.BUSINESS_REGISTRATION_NUMBER].filter(Boolean);
  return <footer className="game-end">
    <div className="game-end-inner">
      <div className="game-end-main">
        <div className="game-end-brand"><VaultSeal size={72}/><div><p> mystery<span>vault</span></p><small>Fictional detective game</small></div></div>
        <nav aria-label="Play and support" className="game-end-actions">
          <Link href="/" className="game-end-play"><Play size={18} fill="currentColor" aria-hidden="true"/>Investigation room</Link>
          <Link href="/cases"><Archive size={18} aria-hidden="true"/>Case files</Link>
          <Link href="/help"><Headphones size={18} aria-hidden="true"/>Get help</Link>
        </nav>
      </div>
      <div className="game-end-base">
        <span>© {new Date().getFullYear()} MysteryVault</span>
        <Link href="/how-it-works">Field guide</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/credits">Credit store</Link>
        <details className="game-end-policies">
          <summary><FileText size={15} aria-hidden="true"/>Policies and information<ChevronDown size={15} aria-hidden="true"/></summary>
          <div className="game-end-details">
            {legalPages.map(item => <Link key={item.slug} href={`/legal/${item.slug}`}>{item.title}</Link>)}
            <Link href="/orders">Refund requests</Link><Link href="/contact?topic=Report+an+issue">Report an issue</Link>
            <Link href="/detective-club">Detective Club</Link><Link href="/about">About</Link>
            {company.map(item => <span key={item}>{item}</span>)}
            {process.env.BUSINESS_SUPPORT_EMAIL && <a href={`mailto:${process.env.BUSINESS_SUPPORT_EMAIL}`}>{process.env.BUSINESS_SUPPORT_EMAIL}</a>}
            {process.env.BUSINESS_SUPPORT_PHONE && <a href={`tel:${process.env.BUSINESS_SUPPORT_PHONE}`}>{process.env.BUSINESS_SUPPORT_PHONE}</a>}
            <PaymentMarks/>
          </div>
        </details>
      </div>
    </div>
  </footer>;
}
