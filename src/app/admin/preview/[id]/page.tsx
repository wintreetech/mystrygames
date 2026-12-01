import Link from "next/link";
import { notFound } from "next/navigation";
import { pageUser } from "@/server/identity";
import { database } from "@/server/db";
import { summarize, validateDefinition } from "@/content/model";
import { gameView, newProgress } from "@/features/game/engine";
import { Workspace } from "@/components/game/workspace";
import { PageHeading } from "@/components/marketing";

export const metadata = { title: "Play draft", robots: { index: false, follow: false } };

export default async function DraftPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await pageUser(`/admin/preview/${id}`);
  if (actor.role !== "ADMIN") notFound();
  const record = await database().mysteryCase.findUnique({ where: { id }, select: { draft: true } });
  if (!record) notFound();
  const checked = validateDefinition(record.draft);
  if (!checked.value) return <div className="wrap page-wrap"><PageHeading page title="Complete the draft to play it"/>
    <ul>{checked.errors.map((error, index) => <li key={index}>{error}</li>)}</ul><Link className="back-link page-actions" href={`/admin/cases/${id}`}>Back to case editor</Link>
  </div>;
  return <><div className="wrap page-actions"><p className="notice">Draft preview. Play in this session to test the case before publishing.</p></div>
    <Workspace item={summarize(checked.value)} initial={gameView(checked.value, newProgress(), true)} signedIn draft={{ id, definition: checked.value }}/></>;
}
