import Link from "next/link";
import Image from "next/image";
import { Clock3, Coins, FileText, Layers3, Play, Search } from "lucide-react";
import { categories, type PublicCase } from "@/content/model";
import { defaultAdventure, totalCredits, type AdventureSettings } from "@/lib/adventure";
import { sceneSource } from "./adventure-art";

export function CaseCard({ item, adventure = defaultAdventure(item.slug, item.tier) }: { item: PublicCase; adventure?: AdventureSettings }) {
  const category = categories.find(category => category.slug === item.category);
  const cost = totalCredits(adventure);
  return <article className="v3-case-card">
    <Link className="v3-card-art" href={`/cases/${item.slug}`}>
      <Image src={sceneSource(item.slug, item.coverAsset ?? adventure.locationAsset)} alt={item.title} fill sizes="(max-width:600px) 90vw, (max-width:925px) 45vw, 390px" unoptimized={Boolean(item.coverAsset ?? adventure.locationAsset)}/>
      <span>{adventure.size} Mystery</span>
    </Link>
    <div className="v3-card-copy">
      <span className="v3-card-category">{category?.name}</span><h3><Link href={`/cases/${item.slug}`}>{item.title}</Link></h3><p>{item.synopsis}</p>
      <div className="v3-card-stats"><span><Clock3 size={15}/>{adventure.minutes} min</span><span><Layers3 size={15}/>{item.difficulty}</span><strong><Coins size={15}/>{cost ? `${cost} credits` : "Free"}</strong></div>
      <div className="v3-card-action"><span>{cost ? "Free opening" : "Complete free case"}</span><Link className="button button-outline button-small" href={`/play/${item.slug}`}><Play size={15}/> {cost ? "Read the opening" : "Play free"}</Link></div>
    </div>
  </article>;
}

export function ArchiveFilters({ categories: genres, category = "", difficulty = "", size = "", query = "", path = "/cases" }: {
  categories: { slug: string; name: string }[]; category?: string; difficulty?: string; size?: string; query?: string; path?: string;
}) {
  return <form action={path} method="get" className="archive-filters" aria-label="Filter case files">
    <label>Search cases<input name="q" defaultValue={query} placeholder="Title or keyword" maxLength={70}/></label>
    {path === "/cases" && <label>Category<select name="category" defaultValue={category}><option value="">All categories</option>{genres.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>}
    <label>Difficulty<select name="difficulty" defaultValue={difficulty}><option value="">Any difficulty</option>{["Beginner","Intermediate","Advanced","Expert"].map(item => <option key={item}>{item}</option>)}</select></label>
    {size && <input type="hidden" name="size" value={size}/>}
    <button className="button button-outline"><Search size={16}/> Apply filters</button>
    <Link href={path} className="text-link">Clear</Link>
  </form>;
}

export function CaseFacts({ item }: { item: PublicCase }) {
  return <div className="case-meta facts"><span><Layers3 size={16}/> {item.difficulty}</span><span><Clock3 size={16}/> {item.minutes} min</span><span><FileText size={16}/> {item.evidenceCount} exhibits</span><span>Ages {item.age}+</span></div>;
}
