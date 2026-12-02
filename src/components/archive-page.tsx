import Link from "next/link";
import { listCases, listCategories } from "@/server/catalog";
import { ArchiveFilters, CaseCard } from "./cases";
import { PageHeading } from "./marketing";

export type Search = Record<string, string | string[] | undefined>;

export function queryValue(params: Search, key: string) {
  const value = params[key];
  return typeof value === "string" ? value : "";
}

export async function ArchivePage({ search, category }: { search: Search; category?: { slug: string; name: string; description: string } }) {
  const [all, genres] = await Promise.all([listCases(), listCategories()]);
  const genre = category?.slug ?? queryValue(search, "category");
  const difficulty = queryValue(search, "difficulty");
  const size = queryValue(search, "size");
  const query = queryValue(search, "q").trim().slice(0, 70);
  const items = all.filter(item => (!genre || item.category === genre) && (!difficulty || item.difficulty === difficulty) &&
    (!size || item.adventure.size === size) &&
    (!query || `${item.title} ${item.synopsis}`.toLowerCase().includes(query.toLowerCase())));
  return <div className="wrap page-wrap v3-archive">
    {category && <Link href="/cases" className="back-link">Back to all mysteries</Link>}
    <div className="archive-intro"><PageHeading page title={category?.name ?? "The case archive"} copy={category?.description ?? "Browse the files by length or difficulty. Every case has a free opening."}/>
      {!category && <Link href="/play/the-first-clue" className="button">Play the free case</Link>}
    </div>
    <div className="category-chips" aria-label="Mystery lengths">{["All","Quick","Standard","Extended"].map(length => <Link key={length} aria-current={size === length || (!size && length === "All") ? "page" : undefined} href={`${category ? `/categories/${category.slug}` : "/cases"}${length === "All" ? "" : `?size=${length}`}`}>{length === "All" ? "All Mysteries" : `${length} Mysteries`}</Link>)}</div>
    <ArchiveFilters categories={genres} category={genre} difficulty={difficulty} size={size} query={query} path={category ? `/categories/${category.slug}` : "/cases"}/>
    <p className="result-count">{items.length} {items.length === 1 ? "case" : "cases"}</p>
    {items.length ? <div className="case-grid">{items.map(item => <CaseCard key={item.slug} item={item} adventure={item.adventure}/>)}</div> :
      <p className="no-items">No cases match those filters. <Link className="text-link" href={category ? `/categories/${category.slug}` : "/cases"}>Clear filters</Link></p>}
  </div>;
}
