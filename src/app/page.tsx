import Image from "next/image";
import Link from "next/link";
import { BookOpen, Clock3, Coins, Eye, Fingerprint, Map, Play, Radio, Search, Star, Telescope, Trophy } from "lucide-react";
import { Analytics } from "@/components/analytics";
import { Morgan, sceneSource } from "@/components/adventure-art";
import { CaseCard } from "@/components/cases";
import { CaseSteps, FaqList } from "@/components/marketing";
import { MiniMystery } from "@/components/mini-mystery";
import { totalCredits } from "@/lib/adventure";
import { archiveNotice, listCases, listCategories } from "@/server/catalog";
import { storeSettings } from "@/server/economy";
import { currentUser } from "@/server/identity";
import "./home.css";

export const metadata = { alternates: { canonical: "/" } };

const categoryIcons = [Fingerprint, BookOpen, Radio, Eye, Telescope, Map];
type HomeCase = Awaited<ReturnType<typeof listCases>>[number];

function CaseFeature({ item, latest = false }: { item: HomeCase; latest?: boolean }) {
  const asset = item.coverAsset ?? item.adventure.locationAsset;
  return (
    <article className={"home-feature" + (latest ? " home-feature-latest" : "")}>
      <Link className="home-feature-image" href={`/cases/${item.slug}`} aria-label={`View case details for ${item.title}`}>
        <Image src={sceneSource(item.slug, asset)} alt="" fill sizes="(max-width: 760px) 94vw, (max-width: 1200px) 52vw, 650px" unoptimized={Boolean(asset)} />
      </Link>
      <div className="home-feature-copy">
        <span className="home-label">{latest ? "New case" : "Featured investigation"}</span>
        <h3>{item.title}</h3>
        <p>{item.synopsis}</p>
        <div className="home-case-facts">
          <span><Clock3 size={16} /> {item.adventure.minutes} min</span>
          <span><Coins size={16} /> {totalCredits(item.adventure)} credits</span>
          <span>{item.difficulty}</span>
        </div>
        <div className="home-actions">
          <Link className="home-button home-primary" href={`/play/${item.slug}`}><Play size={15} fill="currentColor" /> Play Free Introduction</Link>
          <Link className="home-utility" href={`/cases/${item.slug}`}>Case details</Link>
        </div>
      </div>
    </article>
  );
}

function CaseShelf({ title, items, href }: { title: string; items: HomeCase[]; href: string }) {
  if (!items.length) return null;
  return (
    <div className="home-shelf">
      <h3>{title}</h3>
      <ul>{items.map(item => {
        const asset = item.coverAsset ?? item.adventure.locationAsset;
        return <li key={item.slug}>
          <Link href={`/cases/${item.slug}`} className="home-shelf-link">
            <Image src={sceneSource(item.slug, asset)} alt="" width={112} height={84} unoptimized={Boolean(asset)} />
            <span><strong>{item.title}</strong><small>{item.adventure.minutes} min · {item.difficulty}</small></span>
          </Link>
        </li>;
      })}</ul>
      <Link className="home-utility" href={href}>View all {title.toLowerCase()}</Link>
    </div>
  );
}

export default async function Home() {
  const [items, genres, notice, settings, user] = await Promise.all([
    listCases(), listCategories(), archiveNotice(), storeSettings(), currentUser(),
  ]);
  const featured = items.find(item => item.slug === "the-midnight-heist");
  const visible = ["room-307", "the-silent-letter", "the-phantom-train"].flatMap(slug => items.find(item => item.slug === slug) ?? []);
  const quick = items.filter(item => item.adventure.size === "Quick").slice(0, 3);
  const beginner = items.filter(item => item.difficulty === "Beginner" && !quick.some(pick => pick.slug === item.slug)).slice(0, 3);
  const newest = items.find(item => item.slug === "the-missing-professor");
  const phantom = items.find(item => item.slug === "the-phantom-train");

  return (
    <div className="home-desk">
      {user?.preference?.analytics && <Analytics event="homepage_visit" />}
      <section className="home-night" aria-labelledby="home-title">
        <div className="home-inner home-hero">
          <div className="home-hero-copy">
            <p className="home-label home-intro-label"><span aria-hidden="true" /> Interactive detective stories</p>
            <h1 id="home-title">Every mystery <em>leaves a trace.</em></h1>
            <p className="home-lead">Search a room, examine the clues, and work out what happened. Your first case is free.</p>
            <div className="home-actions">
              <Link className="home-button home-primary" href="/play/the-first-clue"><Play size={16} fill="currentColor" /> Play a free case</Link>
              <Link className="home-button home-secondary" href="#case-files">Browse case files</Link>
            </div>
            <p className="home-welcome"><Clock3 size={16} /> About 6 minutes · Play as a guest</p>
          </div>
          <figure className="home-scene">
            <div className="home-scene-image">
              <Image src="/adventure/home-night-platform.webp" alt="A lone figure approaches a lit train on a rain-soaked midnight platform" fill preload sizes="(max-width: 760px) 94vw, (max-width: 1200px) 54vw, 670px" />
              <span className="home-scene-marker" aria-hidden="true" />
            </div>
            {phantom && <figcaption><Link href={`/cases/${phantom.slug}`}><Search size={16} /> From the case files <strong>{phantom.title}</strong></Link></figcaption>}
          </figure>
        </div>
        <div className="home-inner home-index">
          <Link href="/cases"><Fingerprint size={17} /> <span><strong>{items.length} original mysteries</strong></span></Link>
          <Link href="#practice"><Search size={17} /> <span>Try a practice clue</span></Link>
          <Link href="#how-to-play"><BookOpen size={17} /> <span>How to play</span></Link>
        </div>
      </section>

      <section className="home-inner home-section" id="case-files" aria-labelledby="home-case-title">
        <div className="home-section-head">
          <div><h2 id="home-case-title">The case files</h2><p>Read any opening for free. If a story pulls you in, use credits to search the scene, question witnesses, and find out what happened.</p></div>
          <Link className="home-button home-secondary" href="/cases">Explore the full archive</Link>
        </div>
        {notice && <p className="notice">{notice}</p>}
        {featured && <CaseFeature item={featured} />}
        {!!visible.length && <div className="case-grid home-case-grid">
          {visible.map(item => <CaseCard item={item} key={item.slug} adventure={item.adventure} />)}
        </div>}
      </section>

      <section className="home-practice" id="practice" aria-labelledby="home-practice-title">
        <div className="home-inner home-practice-inner">
          <div>
            <div className="home-morgan"><Morgan expression="curious" /><span>Detective Morgan</span></div>
            <h2 id="home-practice-title">Can you spot <em>the clue?</em></h2>
            <p>Someone moved a sealed envelope. Compare three clues and decide who had a chance to take it.</p>
            <Link className="home-utility" href="/play/the-first-clue">Play the full tutorial</Link>
          </div>
          <MiniMystery />
        </div>
      </section>

      <section className="home-inner home-section" aria-labelledby="home-shortlist-title">
        <div className="home-section-head"><div><h2 id="home-shortlist-title">Find your next mystery</h2><p>Short cases for a quick break and beginner cases for your first investigation.</p></div></div>
        <div className="home-shelves">
          <CaseShelf title="Quick mysteries" items={quick} href="/cases?size=Quick" />
          <CaseShelf title="Beginner mysteries" items={beginner} href="/cases?difficulty=Beginner" />
        </div>
        {newest && <CaseFeature item={newest} latest />}
      </section>

      <section className="home-genres" aria-labelledby="home-category-title">
        <div className="home-inner home-section">
          <div className="home-section-head"><h2 id="home-category-title">Browse by category</h2></div>
          <div className="home-category-grid">{genres.map((genre, index) => {
            const Icon = categoryIcons[index % categoryIcons.length];
            return <Link key={genre.slug} href={`/categories/${genre.slug}`}>
              <Icon size={23} strokeWidth={1.5} />
              <div><h3>{genre.name}</h3><p>{genre.description}</p></div>
            </Link>;
          })}</div>
        </div>
      </section>

      <section className="home-inner home-section" id="how-to-play" aria-labelledby="home-steps-title">
        <div className="home-section-head">
          <h2 id="home-steps-title">How to play</h2>
          <Link className="home-button home-secondary" href="/tour">Open the guided tour</Link>
        </div>
        <CaseSteps />
        <div className="home-resources">
          <article><Trophy size={25} strokeWidth={1.5} /><div>
            <h3>Detective Club</h3><p>Earn XP and badges as you solve cases.</p>
            <Link className="home-utility" href="/detective-club">Explore the Detective Club</Link>
          </div></article>
          <article><Star size={25} strokeWidth={1.5} /><div>
            <h3>Credit Store</h3><p>Credits unlock the playable steps in paid mysteries. Every case shows its total before you start.</p>
            <Link className="home-utility" href="/credits">Visit the Credit Store</Link>
            {!!settings.welcome && !user && <p>Eligible accounts get {settings.welcome} starter credits after email verification.</p>}
          </div></article>
        </div>
      </section>

      <section className="home-inner home-section home-faq" aria-labelledby="home-faq-title">
        <h2 id="home-faq-title">Frequently asked questions</h2>
        <FaqList />
      </section>
    </div>
  );
}
