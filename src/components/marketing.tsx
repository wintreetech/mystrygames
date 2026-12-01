import { BookOpenCheck, FileSearch, Fingerprint, Waypoints } from "lucide-react";
import { faq } from "@/content/legal";

export function PageHeading({ eyebrow, title, copy, page = false }: { eyebrow?: string; title: string; copy?: string; page?: boolean }) {
  return <div className="heading">{eyebrow && <span className="eyebrow heading-tag">{eyebrow}</span>}{page ? <h1>{title}</h1> : <h2>{title}</h2>}{copy && <p>{copy}</p>}</div>;
}

const steps = [
  [BookOpenCheck, "Choose your mystery", "Pick a case by theme, time, or difficulty. Start with its free opening chapter."],
  [FileSearch, "Examine the evidence", "Open exhibits and interview witnesses. Record details in your notebook."],
  [Waypoints, "Connect the clues", "Link the records that belong together and reconstruct what happened."],
  [Fingerprint, "Reveal the truth", "Submit a deduction and read how the case fits together."],
] as const;

export function CaseSteps() {
  return <ol className="case-steps">{steps.map(([Icon, title, copy]) => <li key={title}><Icon size={25} strokeWidth={1.4}/><h3>{title}</h3><p>{copy}</p></li>)}</ol>;
}

export function FaqList() {
  return <div className="faq-list">{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>;
}
