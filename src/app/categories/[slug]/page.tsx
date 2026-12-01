import { notFound } from "next/navigation";
import { listCategories } from "@/server/catalog";
import { ArchivePage, type Search } from "@/components/archive-page";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: (await listCategories()).find(item => item.slug === slug)?.name, alternates: { canonical: `/categories/${slug}` } };
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const { slug } = await params;
  const category = (await listCategories()).find(item => item.slug === slug);
  if (!category) notFound();
  return <ArchivePage search={await searchParams} category={category}/>;
}
