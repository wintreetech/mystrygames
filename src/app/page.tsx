import Image from "next/image";
import Link from "next/link";
import { Archive, Clock3, Files, MessagesSquare, Play, ScanSearch, Search } from "lucide-react";
import { Analytics } from "@/components/analytics";
import { sceneSource } from "@/components/adventure-art";
import { OpeningRoom } from "@/components/game/opening-room";
import { adventureView, beginAdventure } from "@/features/game/adventure";
import { currentAdventure } from "@/server/adventure";
import { archiveNotice, listCases } from "@/server/catalog";
import { currentUser } from "@/server/identity";
import "./home.css";

export const metadata = { alternates: { canonical: "/" } };

type HomeCase = Awaited<ReturnType<typeof listCases>>[number];

const investigationSteps = [
  { title: "Search the scene", copy: "Inspect marked objects and save the clues you find.", Icon: ScanSearch },
  { title: "Talk to a witness", copy: "Ask what happened and compare the answer with your evidence.", Icon: MessagesSquare },
  { title: "Make a deduction", copy: "Connect the clues and file your verdict.", Icon: Files },
];

function InvestigationCard({ item }: { item: HomeCase }) {
  const asset = item.coverAsset ?? item.adventure.locationAsset;
  return <article className="case-poster">
    <div className="case-poster-image">
      <Image src={sceneSource(item.slug, asset)} alt="" fill sizes="(max-width: 470px) 90vw, (max-width: 920px) 44vw, 320px" unoptimized={Boolean(asset)}/>
      <div className="case-poster-copy"><h3>{item.title}</h3><span>{item.difficulty}</span></div>
    </div>
    <Link aria-label={`Read the free opening of ${item.title}`} href={`/play/${item.slug}`}>
      <span><Play size={15} fill="currentColor" aria-hidden="true"/>Free opening</span>
      <span><Clock3 size={15} aria-hidden="true"/>{item.adventure.minutes} min</span>
    </Link>
  </article>;
}

export default async function Home() {
  const [cases, tutorial, notice, user] = await Promise.all([
    listCases(), currentAdventure("the-first-clue"), archiveNotice(), currentUser(),
  ]);
  const preview = tutorial?.item.definition.tier === "free" ?
    adventureView(tutorial.item.definition, tutorial.settings, { ...beginAdventure(), stage: 1 }, true, [], null) : undefined;
  const lead = preview?.clues.find(clue => clue.id === "exhibit-1" && clue.available);
  const featured = ["the-midnight-heist", "room-307", "the-silent-letter", "the-phantom-train"];
  const picks = [...featured.flatMap(slug => cases.find(item => item.slug === slug) ?? []),
    ...cases.filter(item => !featured.includes(item.slug))].slice(0, 4);

  return <div className="home-desk">
    {user?.preference?.analytics && <Analytics event="homepage_visit"/>}
    {tutorial && preview && lead ?
      <OpeningRoom slug={tutorial.item.definition.slug} title={tutorial.item.definition.title} preview={preview} lead={lead}/> :
      <section className="home-inner home-fallback"><h1>MysteryVault</h1><Link href="#case-files" className="button">Browse case files</Link></section>}

    <section className="investigation-guide" aria-labelledby="investigation-guide-title">
      <div className="home-inner">
        <div className="investigation-guide-heading">
          <h2 id="investigation-guide-title">How to play</h2>
          <Link href="/how-it-works">Practice the controls</Link>
        </div>
        <ol className="investigation-steps">
          {investigationSteps.map(({ title, copy, Icon }) => <li key={title}>
            <span><Icon size={24} aria-hidden="true"/></span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </li>)}
        </ol>
      </div>
    </section>

    <section id="case-files" aria-labelledby="home-case-title" className="home-inner case-menu">
      <div className="case-menu-heading">
        <div><p><Archive size={16} aria-hidden="true"/>{cases.length} mysteries</p><h2 id="home-case-title">Case archive</h2></div>
        <nav className="case-menu-links" aria-label="Find a case">
          <Link href="/cases?difficulty=Beginner">Beginner</Link>
          <Link href="/cases?size=Quick">Quick</Link>
          <Link href="/cases"><Search size={16} aria-hidden="true"/>All cases</Link>
        </nav>
      </div>
      {notice && <p className="notice">{notice}</p>}
      <div className="case-menu-shelf">
        {picks.map(item => <InvestigationCard key={item.slug} item={item}/>)}
      </div>
    </section>
  </div>;
}
