import Link from "next/link";
import { notFound } from "next/navigation";
import { summarize } from "@/content/model";
import { gameView, newProgress, progressSchema } from "@/features/game/engine";
import { getCase } from "@/server/catalog";
import { database } from "@/server/db";
import { currentUser } from "@/server/identity";
import { Workspace } from "@/components/game/workspace";
import { PageHeading } from "@/components/marketing";
import { AdventureWorkspace } from "@/components/game/adventure-workspace";
import { adventureView, beginAdventure } from "@/features/game/adventure";
import { caseSettings, storeSettings } from "@/server/economy";
import { preferredCurrency } from "@/components/navigation";

export const metadata = { title: "Investigation workspace", robots: { index: false, follow: false } };

type Params = { caseSlug: string; part?: string[] };
export default async function PlayPage({ params }: { params: Promise<Params> }) {
  const { caseSlug, part = [] } = await params;
  const isResults = part.length === 1 && part[0] === "results";
  const chapter = part[0] === "chapter" && part.length === 2 ? part[1] : undefined;
  if (part.length && !isResults && !chapter) notFound();
  const user = await currentUser();
  const item = await getCase(caseSlug, user?.id);
  if (!item) notFound();
  const summary = summarize(item.definition);
  if (!chapter) {
    const [adventure, store, currency] = await Promise.all([caseSettings(summary.slug, summary.tier), storeSettings(), preferredCurrency()]);
    return <AdventureWorkspace key={caseSlug} item={summary} initial={adventureView(item.definition, adventure, beginAdventure(), item.owned, [], user ? user.wallet?.balance ?? 0 : null)}
      settings={store} currency={currency}/>;
  }
  const requested = item.definition.chapters.find(entry => entry.id === chapter);
  if (chapter && !requested) notFound();
  if (!item.owned) return <div className="wrap page-wrap">
    <PageHeading page eyebrow={summary.code} title="Scene locked" copy="Continue through the mystery to unlock scenes in story order."/>
    <div className="actions"><Link className="button" href={`/play/${caseSlug}`}>Open the adventure</Link></div>
  </div>;
  const row = user && await database().caseProgress.findUnique({ where: { userId_caseId: { userId: user.id, caseId: item.id } } });
  const progress = row ? progressSchema.parse(row.state) : newProgress();
  return <Workspace key={`${caseSlug}:${part.join("/")}`} item={summary} initial={gameView(item.definition, progress, item.owned && Boolean(row))} chapter={chapter} results={isResults} signedIn={Boolean(user)}/>;
}
