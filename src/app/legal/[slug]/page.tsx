import { notFound } from "next/navigation";
import { legalPages } from "@/content/legal";
import { database } from "@/server/db";
import { hasDatabase } from "@/server/config";
import { PageHeading } from "@/components/marketing";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = legalPages.find(item => item.slug === slug);
  return { title: doc?.title, alternates: { canonical: `/legal/${slug}` } };
}
export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const base = legalPages.find(item => item.slug === slug);
  if (!base) notFound();
  const doc = hasDatabase() ? await database().legalDocument.findUnique({ where: { slug } }) : null;
  return <div className="narrow page-wrap"><PageHeading page eyebrow="MysteryVault policies" title={doc?.title ?? base.title}/>
    {!doc?.approved && <p className="notice">Draft for review before commercial launch.</p>}
    <div className="legal-copy">{(doc?.body ?? base.body).split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
    {doc && <small>Version {doc.version}</small>}
  </div>;
}
