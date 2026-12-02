import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeading, FaqList } from "@/components/marketing";
import { MiniMystery } from "@/components/mini-mystery";
import { pageTitle, returnPath } from "@/lib/urls";
import { Member, memberPages } from "@/components/account-pages";
import { AuthForm, ServiceForm } from "@/components/account-forms";
import { ArchivePage, queryValue, type Search } from "@/components/archive-page";
import { currentUser } from "@/server/identity";
import { accountReady, hasDatabase } from "@/server/config";
import { paymentConfig } from "@/server/config";
import { achievements, ranks } from "@/lib/pricing";

const publicTitles: Record<string, string> = {
  discover: "Discover", "how-it-works": "How It Works", tour: "Guided tour", pricing: "Pricing",
  "detective-club": "Detective Club", about: "About", faq: "Frequently asked questions", contact: "Contact", help: "Help Center",
};
const authPages = {
  login: ["Sign in", "login"], register: ["Create a detective account", "register"],
  "forgot-password": ["Recover your password", "forgot"], "reset-password": ["Reset your password", "reset"], "verify-email": ["Verify your email", "verify"],
} as const;

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (Object.hasOwn(publicTitles, section)) return { title: publicTitles[section], alternates: { canonical: `/${section}` } };
  return { title: Object.hasOwn(authPages, section) ? authPages[section as keyof typeof authPages][0] : pageTitle(section), robots: { index: false, follow: false } };
}

export default async function Section({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<Search> }) {
  const { section } = await params;
  if ((memberPages as readonly string[]).includes(section)) return <Member section={section as typeof memberPages[number]}/>;
  if (Object.hasOwn(authPages, section)) {
    const [title, mode] = authPages[section as keyof typeof authPages];
    const query = await searchParams;
    return <div className="narrow page-wrap"><PageHeading page eyebrow="Detective Club" title={title}/>
      {mode === "verify" && queryValue(query, "local") === "1" && paymentConfig().simulation && <p className="notice">Local development email verification preview.</p>}
      {accountReady() ? <AuthForm key={mode} mode={mode} next={returnPath(queryValue(query, "next"))} token={queryValue(query, "token")}/> :
        <p className="notice">Account services are temporarily unavailable. <Link className="text-link" href="/play/the-first-clue">Play the free tutorial</Link>.</p>}
    </div>;
  }
  if (section === "pricing") redirect("/credits");
  if (section === "discover") return <ArchivePage search={await searchParams}/>;
  if (section === "how-it-works") return <div className="wrap page-wrap field-guide">
    <div className="field-guide-layout">
      <div><PageHeading page title="Learn by investigating" copy="Start with the envelope exercise. Read the two records, then move the person who fits the timeline into the open slot."/>
        <div className="actions page-actions"><Link className="button" href="/play/the-first-clue">Play the free case</Link></div>
        <p className="field-guide-controls">In a case, hold and move over the room to use the lens. Release when it lights up. To move evidence with the keyboard or touch, select a card, then select a highlighted slot.</p>
      </div>
      <MiniMystery/>
    </div>
  </div>;
  if (section === "tour") redirect("/play/the-first-clue");
  if (section === "detective-club") return <div className="wrap page-wrap"><PageHeading page eyebrow="Your detective record" title="Detective Club" copy="Earn XP and collect badges by solving cases. Every rank is a record of your progress in the archive."/>
    <div className="split-section club-columns"><section><h3>Ranks</h3><div className="list-panel">{ranks.map(([rank, xp]) => <div className="list-row" key={rank}><span>{rank}</span><small>{xp.toLocaleString("en-US")} XP</small></div>)}</div></section>
    <section><h3>Badges</h3><div className="list-panel">{achievements.slice(0, 6).map(([id, label, text]) => <div className="list-row" key={id}><span>{label}<small>{text}</small></span></div>)}</div></section></div>
    <div className="actions page-actions"><Link href="/profile" className="button">Open your detective dossier</Link><Link href="/play/the-first-clue" className="button button-outline">Start investigating</Link></div></div>;
  if (section === "about") return <div className="narrow page-wrap"><PageHeading page eyebrow="Every clue matters. Every secret has a story." title="About MysteryVault" copy="An interactive mystery club for players who like questions with more than one plausible answer."/>
    <p>Our original fictional investigations combine realistic documents, prewritten character interviews, puzzles and a complete explanation you can trace back to the case materials.</p><div className="actions page-actions"><Link className="button" href="/cases">Browse the archive</Link><Link className="text-link" href="/contact">Contact the club</Link></div></div>;
  if (section === "faq" || section === "help") return <div className="narrow page-wrap"><PageHeading page eyebrow="MysteryVault support" title={section === "faq" ? "Frequently asked questions" : "Help Center"} copy="Find help with an investigation, your account, orders or saved progress."/><FaqList/><div className="actions page-actions">
    <Link className="button" href="/contact">Contact support</Link><Link className="button button-outline" href="/tour">Open the guided tour</Link></div></div>;
  if (section === "contact") {
    const [user, query] = await Promise.all([currentUser(), searchParams]);
    const topic = queryValue(query, "topic").slice(0, 130);
    return <div className="narrow page-wrap"><PageHeading page eyebrow="MysteryVault support" title="Contact us" copy="Tell us about a case, account or checkout issue. Include an order number if it helps identify the request."/>
      {hasDatabase() ? <ServiceForm path="/api/support" action="open" label="Send support request" reset fields={[
        ...(!user ? [{ name: "email", label: "Reply email", kind: "email" as const, maximum: 254 }] : []),
        { name: "subject", label: "Subject", value: topic, minimum: 3, maximum: 130 }, { name: "body", label: "Message", kind: "long", minimum: 10, maximum: 5000 },
      ]}/> : <p className="notice">Support ticketing is temporarily unavailable.</p>}
      <div className="actions page-actions">{user && <Link className="text-link" href="/support">View your tickets</Link>}{process.env.BUSINESS_SUPPORT_EMAIL && <a className="text-link" href={`mailto:${process.env.BUSINESS_SUPPORT_EMAIL}`}>Email support</a>}</div>
    </div>;
  }
  notFound();
}
