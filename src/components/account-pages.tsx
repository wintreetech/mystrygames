import Link from "next/link";
import { Medal } from "lucide-react";
import { notFound } from "next/navigation";
import { PageHeading } from "./marketing";
import { ActionButton } from "./site-controls";
import { ServiceForm, SignOut } from "./account-forms";
import { CaseCard } from "./cases";
import { VaultSeal } from "./brand";
import { PaymentMarks, preferredCurrency } from "./navigation";
import { database } from "@/server/db";
import { pageUser } from "@/server/identity";
import { caseSchema, summarize, type PublicCase } from "@/content/model";
import { adventureState } from "@/features/game/adventure";
import { achievements, money, rankFor, ranks } from "@/lib/pricing";

export const memberPages = ["profile", "my-cases", "achievements", "wallet", "orders", "settings", "support"] as const;
type MemberPage = typeof memberPages[number];
const navigation = [["Profile","profile"],["My Case Files","my-cases"],["Achievements","achievements"],["Wallet","wallet"],["Orders","orders"],["Settings","settings"],["Support","support"]] as const;
type Published = { publishedVersion: { definition: unknown } | null };
const showCase = ({ publishedVersion }: Published) => publishedVersion ? [summarize(caseSchema.parse(publishedVersion.definition))] : [];
const date = (value: Date) => new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(value);

function AccountNav() {
  return <nav className="category-chips account-nav" aria-label="Account navigation">{navigation.map(([label, href]) => <Link key={href} href={`/${href}`}>{label}</Link>)}</nav>;
}

export async function Member({ section }: { section: MemberPage }) {
  const user = await pageUser(`/${section}`);
  const currency = await preferredCurrency();
  const db = database();
  const userId = user.id;

  if (section === "profile") {
    const [xp, solved, active, saved, unlocked, badges] = await Promise.all([db.xPTransaction.aggregate({ where: { userId }, _sum: { amount: true } }),
      db.caseCompletion.count({ where: { userId } }), db.caseProgress.count({ where: { userId } }),
      db.savedCase.count({ where: { userId } }), db.userEntitlement.count({ where: { userId } }),
      db.userAchievement.findMany({ where: { userId }, include: { achievement: true }, take: 4, orderBy: { createdAt: "desc" } })]);
    const value = xp._sum.amount ?? 0;
    const nextRank = ranks.find(([, minimum]) => minimum > value);
    return <div className="wrap page-wrap"><AccountNav/><div className="dossier">
      <div className="dossier-mark"><VaultSeal size={65}/></div><div><PageHeading page eyebrow="Detective dossier" title={user.name}/><p className="detail-price">{rankFor(value)[0]} · Member since {date(user.createdAt)}</p>
        {nextRank && <p className="muted">Next rank {nextRank[0]} at {nextRank[1].toLocaleString("en-US")} XP</p>}</div>
    </div><div className="stat-grid">{[[value,"Total XP"],[solved,"Cases solved"],[active,"Investigations opened"],[saved,"Saved for later"],[unlocked,"Cases unlocked"]].map(([n, label]) => <div key={label}><strong>{n.toLocaleString("en-US")}</strong><span>{label}</span></div>)}</div>
      {!!badges.length && <div className="category-chips">{badges.map(item => <Link key={item.achievementId} href="/achievements"><Medal size={17}/>{item.achievement.name}</Link>)}</div>}
      <div className="actions page-actions"><Link href="/my-cases" className="button">Open My Case Files</Link><Link href="/tour" className="button button-outline">Guided tour</Link>{user.role === "ADMIN" && <Link className="button button-outline" href="/admin">Administration</Link>}<SignOut/></div>
    </div>;
  }
  if (section === "my-cases") {
    const [progress, owned, saved, completed] = await Promise.all([
      db.caseProgress.findMany({ where: { userId }, include: { version: true }, orderBy: { updatedAt: "desc" } }),
      db.userEntitlement.findMany({ where: { userId }, include: { mysteryCase: { include: { publishedVersion: true } } }, orderBy: { createdAt: "desc" } }),
      db.savedCase.findMany({ where: { userId }, include: { mysteryCase: { include: { publishedVersion: true } } }, orderBy: { createdAt: "desc" } }),
      db.caseCompletion.findMany({ where: { userId }, include: { mysteryCase: { include: { publishedVersion: true } } } }),
    ]);
    const archiveViewed = new Set(completed.map(item => item.caseId));
    const sections: [title: string, items: PublicCase[], resume?: boolean][] = [
      ["Continue Investigation", progress.filter(item => {
        const adventure = adventureState.safeParse(item.adventure);
        if (adventure.success) return !adventure.data.finished;
        return !archiveViewed.has(item.caseId) || (item.state && typeof item.state === "object" && !Array.isArray(item.state) && item.state.finished === false);
      }).map(item => summarize(caseSchema.parse(item.version.definition))), true],
      ["Purchased Cases", owned.flatMap(item => showCase(item.mysteryCase))], ["Completed Cases", completed.flatMap(item => showCase(item.mysteryCase))],
      ["Saved for Later", saved.flatMap(item => showCase(item.mysteryCase))],
    ];
    return <div className="wrap page-wrap"><AccountNav/><PageHeading page eyebrow="Personal archive" title="My Case Files"/>
      {sections.map(([title, items, resume]) => <section className="subsection" key={title}><h3>{title}</h3>
        {items.length ? <div className="case-grid page-actions">{items.map(item => <div key={item.slug}><CaseCard item={item}/>{resume && <Link className="button button-small page-actions" href={`/play/${item.slug}`}>Resume {item.title}</Link>}</div>)}</div> : <p className="no-items page-actions">No files in this collection yet.</p>}</section>)}
      <Link className="button button-outline page-actions" href="/cases">Browse the archive</Link>
    </div>;
  }
  if (section === "achievements") {
    const earned = await db.userAchievement.findMany({ where: { userId }, include: { achievement: true }, orderBy: { createdAt: "desc" } });
    const ids = new Set(earned.map(item => item.achievementId));
    return <div className="wrap page-wrap"><AccountNav/><PageHeading page eyebrow="Detective Club" title="Achievements" copy="Your badges are rewards for solving cases and sharpening your investigation skills."/>
      <div className="list-panel">{earned.map(item => <div key={item.achievementId} className="list-row"><div><strong>{item.achievement.name}</strong><small>{item.achievement.description}</small></div><span>{date(item.createdAt)}</span></div>)}
        {achievements.filter(([id]) => !ids.has(id)).map(([id, name, description]) => <div key={id} className="list-row"><div><strong>{name}</strong><small>{description}</small></div><span className="muted">Locked</span></div>)}</div>
    </div>;
  }
  if (section === "orders") {
    const orders = await db.order.findMany({ where: { userId }, include: { items: true }, orderBy: { createdAt: "desc" }, take: 50 });
    return <div className="wrap page-wrap"><AccountNav/><PageHeading page title="Orders" copy="View checkout status, receipts and refund requests."/>
      <div className="list-panel">{orders.length ? orders.map(item => <div className="list-row" key={item.id}><div><Link href={`/orders/${item.id}`} className="text-link">{item.items.map(a => a.title).join(", ")}</Link><small>{date(item.createdAt)} · {item.status.toLowerCase().replaceAll("_", " ")}</small></div><strong>{money(item.total, item.currency)}</strong></div>) : <p className="list-row">You have no orders yet.</p>}</div>
    </div>;
  }
  if (section === "wallet") {
    return <div className="wrap page-wrap"><AccountNav/><PageHeading page eyebrow="Investigation Credits" title="Wallet" copy="Use credits to unlock story scenes when you decide to continue."/>
      <div className="stat-grid"><div><strong>{user.wallet?.balance ?? 0}</strong><span>Available Credits</span></div></div>
      <div className="actions"><Link className="button" href="/credits">Get More Credits</Link><Link className="text-link" href="/wallet/history">Transaction history</Link></div>
      <PaymentMarks/>
    </div>;
  }
  if (section === "settings") {
    return <div className="wrap page-wrap"><AccountNav/><PageHeading page title="Settings" copy="Manage your account, preferences and privacy."/>
      <h3>Detective profile</h3><ServiceForm path="/api/me" action="preferences" label="Save preferences" fields={[
        { name: "name", label: "Display name", value: user.name, minimum: 2, maximum: 60 },
        { name: "currency", label: "Currency", kind: "select", value: currency, options: ["USD", "EUR"].map(value => ({ value, label: value })) },
        { name: "analytics", kind: "checkbox", optional: true, value: user.preference?.analytics, label: "Allow optional usage analytics" },
        ...(process.env.ENABLE_MARKETING_EMAILS === "true" ? [{ name: "marketing", kind: "checkbox" as const, optional: true, value: user.preference?.marketing, label: "Receive optional marketing emails" }] : []),
      ]} fixed={{ marketing: user.preference?.marketing ?? false }}/>
      <section className="subsection"><h3>Account security</h3><p className="muted">{user.email} · {user.emailVerified ? "Verified" : "Verification pending"}</p>
        {!user.emailVerified && <ActionButton path="/api/account/auth" payload={{ action: "resend", email: user.email }} refresh={false}>Resend verification email</ActionButton>}
        <ServiceForm path="/api/me" action="password" label="Change password" fields={[
          { name: "password", kind: "password", label: "Current password", maximum: 128 }, { name: "nextPassword", kind: "password", label: "New password", minimum: 12, maximum: 128 },
        ]}/>
      </section>
      <section className="subsection"><h3>Personal data</h3><div className="page-actions"><Link className="button button-outline" href="/api/me?export=1" prefetch={false} download="mysteryvault-data.json">Download account data</Link></div>
        <details><summary>Delete account</summary><ServiceForm path="/api/me" action="delete" label="Delete my account" fields={[
          { name: "password", kind: "password", label: "Current password", maximum: 128 }, { name: "confirm", kind: "checkbox", label: "Permanently delete my account and case progress." },
        ]}/></details>
      </section>
    </div>;
  }
  if (section === "support") {
    const tickets = await db.supportTicket.findMany({ where: { userId }, include: { messages: { orderBy: { createdAt: "asc" } } }, orderBy: { updatedAt: "desc" }, take: 35 });
    return <div className="wrap page-wrap"><AccountNav/><PageHeading page title="Support" copy="Open a support request or reply to your existing tickets."/>
      <ServiceForm path="/api/support" action="open" label="Send support request" reset fields={[{ name: "subject", label: "Subject", minimum: 3, maximum: 130 }, { name: "body", label: "Message", kind: "long", minimum: 10, maximum: 5000 }]}/>
      <section className="subsection"><h3>Your tickets</h3><div className="faq-list">{tickets.length ? tickets.map(ticket => <details key={ticket.id}><summary>{ticket.subject} · {ticket.status.toLowerCase().replaceAll("_"," ")}</summary>
        <div className="list-panel">{ticket.messages.map(message => <div className="list-row" key={message.id}><div><small>{message.fromSupport ? "MysteryVault support" : "You"} · {date(message.createdAt)}</small>{message.body}</div></div>)}</div>
        <ServiceForm path="/api/support" action="reply" fixed={{ ticket: ticket.id }} label="Send reply" reset fields={[{ name: "body", label: "Reply", kind: "long", minimum: 2, maximum: 5000 }]}/>
      </details>) : <p className="no-items">You have no support tickets yet.</p>}</div></section>
    </div>;
  }
  notFound();
}

export async function WalletHistory() {
  const user = await pageUser("/wallet/history");
  const rows = await database().walletTransaction.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  return <div className="wrap page-wrap"><AccountNav/><Link className="back-link" href="/wallet">Back to wallet</Link><PageHeading page title="Credit transactions"/>
    <div className="list-panel">{rows.length ? rows.map(row => <div className="list-row" key={row.id}><div><strong>{row.reason}</strong><small>{date(row.createdAt)} · {row.kind.toLowerCase().replaceAll("_"," ")}</small></div><strong>{row.amount > 0 ? "+" : ""}{row.amount}</strong></div>) : <p className="list-row">No credit transactions yet.</p>}</div>
  </div>;
}
