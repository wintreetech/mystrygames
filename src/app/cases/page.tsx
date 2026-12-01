import { ArchivePage, type Search } from "@/components/archive-page";
export const metadata = { title: "Case Files", alternates: { canonical: "/cases" } };
export default async function Cases({ searchParams }: { searchParams: Promise<Search> }) {
  return <ArchivePage search={await searchParams}/>;
}
