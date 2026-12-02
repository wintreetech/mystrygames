import { faq } from "@/content/legal";

export function PageHeading({ eyebrow, title, copy, page = false }: { eyebrow?: string; title: string; copy?: string; page?: boolean }) {
  return <div className="heading">{eyebrow && <span className="eyebrow heading-tag">{eyebrow}</span>}{page ? <h1>{title}</h1> : <h2>{title}</h2>}{copy && <p>{copy}</p>}</div>;
}

export function FaqList() {
  return <div className="faq-list">{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>;
}
