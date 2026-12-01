import Link from "next/link";
import Image from "next/image";
import { BadgeHelp, Coins, UserRound } from "lucide-react";
import { cookies } from "next/headers";
import { Brand } from "./brand";
import { CurrencySelector, MobileMenu, ThemeSwitch } from "./site-controls";
import { currentUser } from "@/server/identity";
import { paymentConfig } from "@/server/config";
import { legalPages } from "@/content/legal";
import type { Currency } from "@/lib/pricing";

const primary = [["Explore Mysteries","/cases"],["How to Play","/tour"],["Credit Store","/credits"],["Help","/help"]] as const;

export async function preferredCurrency(): Promise<Currency> {
  const raw = (await cookies()).get("mv-currency")?.value;
  if (raw === "EUR" || raw === "USD") return raw;
  return (await currentUser())?.preference?.currency ?? (process.env.DEFAULT_CURRENCY === "EUR" ? "EUR" : "USD");
}

export async function Header() {
  const [user, currency, preferences] = await Promise.all([currentUser(), preferredCurrency(), cookies()]);
  const theme = preferences.get("mv-theme")?.value === "dark" ? "dark" : "light";
  const links = primary.map(([label, href]) => <Link key={href} href={href}>{label}</Link>);
  return <header className="site-header">
    <div className="header-inner">
      <Brand/>
      <nav className="primary-nav" aria-label="Main navigation">{links}</nav>
      <div className="header-actions">
        <ThemeSwitch initial={theme}/>
        <CurrencySelector initial={currency}/>
        {user && <Link className="wallet-short" href="/wallet" aria-label={`Wallet, ${user.wallet?.balance ?? 0} credits`}><Coins size={16}/> {user.wallet?.balance ?? 0}</Link>}
        <Link className="sign-link" aria-label={user ? "Profile" : "Sign in"} href={user ? "/profile" : "/login"}><UserRound size={16}/><span>{user ? "Profile" : "Sign in"}</span></Link>
        <MobileMenu>{links}<Link href={user ? "/profile" : "/login"}>{user ? "Profile" : "Sign in"}</Link></MobileMenu>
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
  return <footer className="footer">
    <div className="wrap footer-grid">
      <div><Brand/><p>Every clue matters. Every secret has a story.</p><p>All investigations, characters and events are fictional and created for entertainment purposes.</p>{company.map(item => <p key={item}>{item}</p>)}<PaymentMarks/></div>
      <div><h2>MysteryVault</h2>{primary.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}<Link href="/detective-club">Detective Club</Link><Link href="/about">About</Link></div>
      <div><h2>Support</h2><Link href="/contact">Contact Us</Link><Link href="/help">Help Center</Link><Link href="/contact?topic=Report+an+issue">Report an Issue</Link><Link href="/orders">Refund Requests</Link>{process.env.BUSINESS_SUPPORT_EMAIL && <a href={`mailto:${process.env.BUSINESS_SUPPORT_EMAIL}`}>{process.env.BUSINESS_SUPPORT_EMAIL}</a>}{process.env.BUSINESS_SUPPORT_PHONE && <a href={`tel:${process.env.BUSINESS_SUPPORT_PHONE}`}>{process.env.BUSINESS_SUPPORT_PHONE}</a>}</div>
      <div><h2>Legal</h2>{legalPages.map(item => <Link key={item.slug} href={`/legal/${item.slug}`}>{item.title}</Link>)}</div>
    </div>
    <div className="wrap footer-base"><span>© {new Date().getFullYear()} MysteryVault. All rights reserved.</span><Link href="/help"><BadgeHelp size={15}/> Help center</Link></div>
  </footer>;
}
