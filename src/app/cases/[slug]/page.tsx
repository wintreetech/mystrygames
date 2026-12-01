import Link from "next/link";
import Image from "next/image";
import { Clock3, Coins, Layers3, LockKeyhole, Play } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { sceneSource } from "@/components/adventure-art";
import { PageHeading } from "@/components/marketing";
import { ActionButton } from "@/components/site-controls";
import { categories, summarize } from "@/content/model";
import { stageNames, totalCredits } from "@/lib/adventure";
import { caseSettings } from "@/server/economy";
import { getCase } from "@/server/catalog";
import { currentUser } from "@/server/identity";
import { database } from "@/server/db";
import { Analytics } from "@/components/analytics";
import { siteUrl } from "@/server/config";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = await getCase(slug);
  if (!item) return { title: "Case file unavailable", robots: { index: false } };
  const image = sceneSource(slug, item.definition.coverAsset);
  return { title: item.definition.title, description: item.definition.synopsis, alternates: { canonical: `/cases/${slug}` },
    openGraph: { title: item.definition.title, description: item.definition.synopsis, images: [image] } };
}

export default async function CaseDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await currentUser();
  const item = await getCase(slug, user?.id);
  if (!item) notFound();
  const info = summarize(item.definition);
  const category = categories.find(value => value.slug === info.category);
  const adventure = await caseSettings(slug, info.tier);
  const price = totalCredits(adventure);
  const saved = user && await database().savedCase.findUnique({ where: { userId_caseId: { userId: user.id, caseId: item.id } } });
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const structured = { "@context": "https://schema.org", "@type": "VideoGame", name: info.title, description: info.synopsis,
    url: new URL(`/cases/${slug}`, siteUrl()).href, gamePlatform: "Web browser", inLanguage: "en", genre: category?.name, contentRating: `Ages ${info.age}+` };
  return <div className="wrap page-wrap">
    <script nonce={nonce} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }}/>
    {user?.preference?.analytics && <Analytics event="case_viewed" slug={slug}/>}
    <Link className="back-link" href="/cases">Back to Mysteries</Link>
    <div className="case-detail">
      <div className="v3-detail-art"><Image src={sceneSource(slug, info.coverAsset ?? adventure.locationAsset)} alt={info.title} fill preload sizes="(max-width: 820px) 94vw, 51vw" unoptimized={Boolean(info.coverAsset ?? adventure.locationAsset)}/></div>
      <div><PageHeading page eyebrow={`${info.code} · ${category?.name ?? "Case file"}`} title={info.title} copy={info.synopsis}/>
        <div className="v3-featured-facts"><span><Clock3 size={17}/>{adventure.minutes} min</span><span><Layers3 size={17}/>{info.difficulty}</span><span><Coins size={17}/>{price ? `${price} credits total` : "Free"}</span><span>Ages {info.age}+</span></div>
        <div className="actions">
          <Link className="button" href={`/play/${slug}`}><Play size={16}/>{info.tier === "free" ? "Play the free case" : item.owned ? "Play this case" : "Read the free opening"}</Link>
          {user && <ActionButton path="/api/me" payload={{ action: "bookmark", slug, saved: !saved }}>{saved ? "Remove from saved cases" : "Save for later"}</ActionButton>}
        </div>
        <p className="detail-intro">{item.definition.opening}</p>
        {!item.owned && price > 0 && <details className="subsection case-scene-prices"><summary>See what {price} credits unlock</summary>
          <p>Each step shows its price before you unlock it. Reopening clues and retrying guesses are included.</p>
          <div className="list-panel">{adventure.costs.map((cost, index) => <div className="list-row" key={index}><span><LockKeyhole size={14}/> {stageNames[index + 1]}</span><strong>{cost} credits</strong></div>)}</div>
          <Link className="text-link" href="/credits">Explore the Credit Store</Link>
        </details>}
      </div>
    </div>
  </div>;
}
