import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseBuilder } from "@/components/admin-builder";
import { PageHeading } from "@/components/marketing";
import { ServiceForm } from "@/components/account-forms";
import { ActionButton } from "@/components/site-controls";
import { queryValue, type Search } from "@/components/archive-page";
import { caseDraftSchema } from "@/content/model";
import { money } from "@/lib/pricing";
import { pageUser } from "@/server/identity";
import { database } from "@/server/db";
import { paymentConfig } from "@/server/config";
import { caseSettings, storeSettings } from "@/server/economy";
import { stageNames, totalCredits } from "@/lib/adventure";
import type { ReactNode } from "react";

export const metadata = { title: "Administration", robots: { index: false, follow: false } };

const navigation = [
  ["Overview",""], ["Cases","cases"], ["Categories","categories"], ["Users","users"], ["Orders","orders"], ["Payments","payments"],
  ["Credits","credits"], ["Credit Economy","pricing"], ["Refunds","refunds"], ["Support","support"], ["Analytics","analytics"],
  ["Settings","settings"], ["Audit Logs","audit-logs"], ["Content","content"],
] as const;
const endpoint = "/api/admin";
const date = (value: Date) => value.toISOString().slice(0, 16).replace("T", " ") + " UTC";
const formatStatus = (value: string) => value.toLowerCase().replaceAll("_", " ");

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return <div className="table-scroll"><table className="data-table"><thead><tr>{head.map(item => <th scope="col" key={item}>{item}</th>)}</tr></thead><tbody>
    {rows.length ? rows.map((row, index) => <tr key={index}>{row.map((cell, n) => <td key={n}>{cell}</td>)}</tr>) : <tr><td colSpan={head.length}>No records.</td></tr>}
  </tbody></table></div>;
}

function Pagination({ page, size, path, query = "" }: { page: number; size: number; path: string; query?: string }) {
  return <nav aria-label="Report pages" className="actions page-actions">
    {page > 1 && <Link className="subtle-btn" href={`${path}?page=${page - 1}${query}`}>Previous page</Link>}
    <span className="muted">Page {page}</span>
    {size >= 30 && <Link className="subtle-btn" href={`${path}?page=${page + 1}${query}`}>Next page</Link>}
  </nav>;
}

async function adminOverview() {
  const db = database();
  const lastMonth = new Date(Date.now() - 30 * 86400000);
  const [users, active, cases, solved, refunds, support, orders, totals, conversion] = await Promise.all([
    db.user.count(), db.caseProgress.groupBy({ by: ["userId"], where: { updatedAt: { gte: lastMonth } } }),
    db.mysteryCase.count({ where: { archived: false, publishedVersionId: { not: null } } }), db.caseCompletion.count(), db.refund.count(),
    db.supportTicket.count({ where: { status: { not: "RESOLVED" } } }), db.order.groupBy({ by: ["status"], _count: { _all: true } }),
    db.payment.groupBy({ by: ["currency"], _sum: { amount: true }, _count: { _all: true }, where: { order: { provider: "stripe-live" } } }),
    db.user.count({ where: { progress: { some: {} }, orders: { some: { status: "PAID", provider: "stripe-live" } } } }),
  ]);
  return <>
    <div className="stat-grid">{[[users,"Registered detectives"],[active.length,"Active players, 30 days"],[cases,"Published cases"],[solved,"Completed investigations"],[refunds,"Refund requests"],[support,"Open support tickets"],[conversion,"Players with progress and a paid live order"]].map(([value,label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
    <div className="split-section club-columns"><section><h3>Gross sales by currency</h3><Table head={["Currency","Payments","Gross sales"]} rows={totals.map(item => [item.currency,item._count._all,money(item._sum.amount ?? 0,item.currency)])}/></section>
      <section><h3>Orders by status</h3><Table head={["Status","Orders"]} rows={orders.map(item => [formatStatus(item.status),item._count._all])}/></section></div>
  </>;
}

async function AdminSection({ section, id, actor, page, search }: { section: string; id?: string; actor: string; page: number; search: Search }) {
  const db = database();
  const pagination = { skip: (page - 1) * 30, take: 30 };
  const path = `/admin/${section}`;
  if (!section) return adminOverview();
  if (section === "cases") {
    if (id === "new") return <CaseBuilder/>;
    if (id) {
      const item = await db.mysteryCase.findUnique({ where: { id }, include: { publishedVersion: { select: { version: true } } } });
      if (!item) notFound();
      const draft = caseDraftSchema.parse(item.draft);
      const settings = await caseSettings(item.slug, draft.tier);
      return <><div className="actions page-actions"><Link className="back-link" href="/admin/cases">Back to cases</Link><Link className="button button-outline" href={`/admin/preview/${id}`}>Play draft</Link>
        {item.publishedVersion && !item.archived && <><Link className="text-link" href={`/cases/${item.slug}`}>Open public case file</Link><ActionButton path={endpoint} payload={{ action: "case-unpublish", id }}>Unpublish</ActionButton></>}</div>
        {item.publishedVersion && <p className="muted">Latest published version {item.publishedVersion.version} · {item.archived ? "Archived" : "Published"}</p>}
        <CaseBuilder initial={draft} caseId={id}/>
        {draft.tier !== "free" && <section className="subsection"><h3>Adventure settings</h3>
          <p className="muted">Total cost {totalCredits(settings)} credits. The introduction, accusation and reveal are free.</p>
          <ServiceForm path={endpoint} action="adventure-settings" fixed={{ id }} label="Save adventure settings" fields={[
            { name: "size", label: "Adventure size", kind: "select", value: settings.size, options: ["Quick","Standard","Extended"].map(value => ({ value, label: value })) },
            { name: "minutes", label: "Estimated duration (minutes)", kind: "number", minimum: 5, maximum: 90, value: String(settings.minutes) },
            ...["explore", "discover", "question", "solve", "final"].map((name, index) => ({ name, label: `${stageNames[index + 1]} credits`, kind: "number" as const, minimum: 0, maximum: 100, value: String(settings.costs[index]) })),
            { name: "location", label: "Location name", optional: true, value: settings.location },
            { name: "locationAsset", label: "Location art ID (use a cover upload)", optional: true, value: settings.locationAsset },
            { name: "portraits", label: "Character portrait asset IDs by witness ID (JSON)", kind: "long", optional: true, value: settings.portraits ? JSON.stringify(settings.portraits, null, 2) : "" },
            { name: "hotspots", label: "Hotspots with exhibit IDs and percentage x/y positions (JSON)", kind: "long", optional: true, value: settings.hotspots ? JSON.stringify(settings.hotspots, null, 2) : "" },
          ]}/></section>}</>;
    }
    const rows = await db.mysteryCase.findMany({ ...pagination, orderBy: { code: "asc" } });
    return <><div className="page-actions"><Link href="/admin/cases/new" className="button">Create case</Link></div><Table head={["Case number","Case title","Status"]} rows={rows.map(item => [item.code,<Link className="text-link" key={item.id} href={`/admin/cases/${item.id}`}>{item.title}</Link>, item.archived ? "Archived" : item.publishedVersionId ? "Published" : "Draft"])}/><Pagination page={page} size={rows.length} path={path}/></>;
  }
  if (id) notFound();
  if (section === "categories") {
    const rows = await db.category.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { cases: true } } } });
    return <div className="faq-list">{rows.map(item => <details key={item.slug}><summary>{item.name} · {item._count.cases} cases</summary>
      <ServiceForm path={endpoint} action="category" label="Save category" fixed={{ slug: item.slug }} fields={[{ name: "name", label: "Name", value: item.name }, { name: "description", label: "Description", kind: "long", value: item.description }]}/>
    </details>)}</div>;
  }
  if (section === "users") {
    const rows = await db.user.findMany({ ...pagination, orderBy: { createdAt: "desc" }, select: { id: true, name: true, email: true, role: true, createdAt: true } });
    return <><Table head={["Detective","Joined","Role"]} rows={rows.map(item => [
      <div key={item.id}>{item.name}<small className="block">{item.email}</small><small className="block">{item.id}</small></div>, date(item.createdAt),
      item.id === actor ? item.role : <ActionButton key={item.id} path={endpoint} payload={{ action: "user-role", userId: item.id, role: item.role === "ADMIN" ? "DETECTIVE" : "ADMIN" }}>{item.role === "ADMIN" ? "Revoke administrator role" : "Grant administrator role"}</ActionButton>,
    ])}/><Pagination page={page} size={rows.length} path={path}/></>;
  }
  if (section === "orders" || section === "payments") {
    const requested = queryValue(search,"currency");
    const currency = requested === "USD" || requested === "EUR" ? requested : undefined;
    const rows = await db.order.findMany({ ...pagination, where: { ...(currency && { currency }), ...(section === "payments" && { payment: { isNot: null } }) },
      orderBy: { createdAt: "desc" }, include: { items: true, payment: true } });
    const events = section === "payments" ? await db.paymentEvent.findMany({ take: 30, orderBy: { createdAt: "desc" } }) : [];
    return <><div className="actions page-actions"><Link className="subtle-btn" href={path}>All currencies</Link>{["USD","EUR"].map(value => <Link key={value} className="subtle-btn" href={`${path}?currency=${value}`}>{value}</Link>)}<a className="button button-outline button-small" href={`${endpoint}?currency=${currency ?? ""}`}>Export CSV</a></div>
      <Table head={["Order","Products","Environment","Status","Total","Created"]} rows={rows.map(item => [item.id,item.items.map(product => product.title).join(", "),item.provider,formatStatus(item.status),money(item.total,item.currency),date(item.createdAt)])}/>
      <Pagination page={page} size={rows.length} path={path} query={currency ? `&currency=${currency}` : ""}/>
      {section === "payments" && <section className="subsection"><h3>Recent provider events</h3><Table head={["Event","Order","Type","Received"]} rows={events.map(event => [event.id,event.orderId,event.type,date(event.createdAt)])}/></section>}
    </>;
  }
  if (section === "credits") {
    const rows = await db.walletTransaction.findMany({ ...pagination, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } });
    return <><h3>Adjust a credit balance</h3><ServiceForm path={endpoint} action="wallet" label="Record adjustment" fixed={{ requestKey: crypto.randomUUID() }} fields={[
      { name: "userId", label: "User ID" }, { name: "amount", label: "Signed credit amount", kind: "number", minimum: -25000, maximum: 25000 }, { name: "reason", label: "Reason", maximum: 5000 },
    ]}/><section className="subsection"><h3>Credit ledger</h3><Table head={["Detective","Type","Amount","Reference","Reason","Date"]} rows={rows.map(item => [item.user.name,formatStatus(item.kind),item.amount,item.reference,item.reason,date(item.createdAt)])}/><Pagination page={page} size={rows.length} path={path}/></section></>;
  }
  if (section === "pricing") {
    const settings = await storeSettings();
    const labels = { USD: "Credits per 1 USD", EUR: "Credits per 1 EUR", minimum: "Minimum amount in minor units", maximum: "Maximum amount in minor units",
      increment: "Slider increment in minor units", welcome: "Complimentary verified account credits" } as const;
    return <><p className="muted">Store changes apply to new orders. The ledger retains the amounts recorded on existing orders and stage unlocks.</p>
      <ServiceForm path={endpoint} action="economy" label="Save credit economy" fields={Object.entries(settings).map(([name, value]) => ({
        name, label: labels[name as keyof typeof labels], kind: "number", value: String(value),
      }))}/></>;
  }
  if (section === "refunds") {
    const rows = await db.refund.findMany({ ...pagination, orderBy: { createdAt: "desc" }, include: { order: { select: { currency: true } } } });
    return <><Table head={["Order","Reason","Amount","Status","Review"]} rows={rows.map(item => [
      item.orderId,item.reason,money(item.amount,item.order.currency),formatStatus(item.status),
      ["REQUESTED","REVIEW","PROCESSING"].includes(item.status) ? <div key={item.id} className="actions">
        <ActionButton path={endpoint} payload={{ action: "refund", id: item.id, approve: true }}>{item.status === "PROCESSING" ? "Retry or reconcile" : "Approve refund"}</ActionButton>
        {item.status !== "PROCESSING" && <ActionButton path={endpoint} payload={{ action: "refund", id: item.id, approve: false }}>Decline request</ActionButton>}</div> : null,
    ])}/><Pagination page={page} size={rows.length} path={path}/></>;
  }
  if (section === "support") {
    const rows = await db.supportTicket.findMany({ ...pagination, orderBy: { updatedAt: "desc" }, include: { messages: { orderBy: { createdAt: "asc" } } } });
    return <><div className="faq-list">{rows.length ? rows.map(ticket => <details key={ticket.id}><summary>{ticket.subject} · {formatStatus(ticket.status)}</summary>
      <p className="muted">{ticket.id} · {ticket.email}</p><div className="list-panel">{ticket.messages.map(item => <div key={item.id} className="list-row"><div><small>{item.fromSupport ? "Support" : "Customer"} · {date(item.createdAt)}</small>{item.body}</div></div>)}</div>
      <ServiceForm path={endpoint} action="ticket" label="Update ticket" fixed={{ id: ticket.id }} reset fields={[
        { name: "status", label: "Status", kind: "select", value: ticket.status, options: ["OPEN","IN_PROGRESS","RESOLVED"].map(value => ({ value, label: formatStatus(value) })) },
        { name: "response", label: "Reply", kind: "long", optional: true, maximum: 5000 },
      ]}/>
    </details>) : <p className="no-items">No support tickets.</p>}</div><Pagination page={page} size={rows.length} path={path}/></>;
  }
  if (section === "analytics") {
    const [events, completions] = await Promise.all([db.analyticsEvent.groupBy({ by: ["event"], _count: { _all: true } }),
      db.mysteryCase.findMany({ select: { title: true, _count: { select: { completions: true, progress: true } } }, orderBy: { code: "asc" } })]);
    const counts = new Map(events.map(item => [item.event,item._count._all]));
    const funnel = [["homepage_visit","Homepage visits"],["preview_started","Previews started"],["preview_completed","Previews completed"],["registration","Registrations"],["checkout_started","Checkout started"],["verified_purchase","Verified purchases"],["case_solved","Cases solved"],["return_visit","Return visits"]];
    return <><p className="muted">Event totals reflect opted-in activity. Events can occur more than once per account.</p><Table head={["Funnel event","Count"]} rows={funnel.map(([key, label]) => [label,counts.get(key) ?? 0])}/>
      <section className="subsection"><h3>Case completion statistics</h3><Table head={["Case","Opened","Completed"]} rows={completions.map(item => [item.title,item._count.progress,item._count.completions])}/></section></>;
  }
  if (section === "settings") {
    const notice = await db.siteConfiguration.findUnique({ where: { key: "archive-notice" } });
    const config = paymentConfig();
    return <><Table head={["Deployment setting","Status"]} rows={[["Payment mode",config.mode],["Checkout",config.ready ? "Configured" : "Unavailable"],["Credits",config.credits ? "Enabled" : "Disabled"],["Live acceptance marks",config.marks.some(Boolean) ? "Enabled" : "Disabled"]]}/>
      <ServiceForm path={endpoint} action="settings" label="Save archive notice" fields={[{ name: "notice", label: "Notice on the homepage", optional: true, maximum: 240, value: typeof notice?.value === "string" ? notice.value : "" }]}/></>;
  }
  if (section === "audit-logs") {
    const rows = await db.auditLog.findMany({ ...pagination, orderBy: { createdAt: "desc" } });
    return <><Table head={["Administrator","Action","Target","Date"]} rows={rows.map(item => [item.actorId,item.action,item.target,date(item.createdAt)])}/><Pagination page={page} size={rows.length} path={path}/></>;
  }
  if (section === "content") {
    const rows = await db.legalDocument.findMany({ orderBy: { title: "asc" } });
    return <div className="faq-list">{rows.map(item => <details key={item.slug}><summary>{item.title} · v{item.version} · {item.approved ? "Reviewed" : "Draft"}</summary>
      <ServiceForm path={endpoint} action="legal" label="Save policy version" fixed={{ slug: item.slug }} fields={[{ name:"title",label:"Title",value:item.title },{ name:"body",label:"Policy text",kind:"long",value:item.body,maximum:18000 },
        { name:"approved",label:"Document completed its legal review",kind:"checkbox",optional:true,value:item.approved }]}/>
    </details>)}</div>;
  }
  notFound();
}

export default async function Admin({ params, searchParams }: { params: Promise<{ path?: string[] }>; searchParams: Promise<Search> }) {
  const { path = [] } = await params;
  const actor = await pageUser(`/admin/${path.join("/")}`);
  if (actor.role !== "ADMIN" || path.length > 2) notFound();
  const [section = "", id] = path;
  const title = id === "new" ? "Create a case" : id ? "Edit case" : navigation.find(([, slug]) => slug === section)?.[0];
  if (!title) notFound();
  const search = await searchParams;
  const page = Math.min(1000, Math.max(1, Number.parseInt(queryValue(search, "page"), 10) || 1));
  return <div className="wrap page-wrap admin-wrap"><nav className="category-chips" aria-label="Administrative navigation">{navigation.map(([label, slug]) => <Link aria-current={section === slug ? "page" : undefined} key={label} href={slug ? `/admin/${slug}` : "/admin"}>{label}</Link>)}</nav>
    <PageHeading page eyebrow="MysteryVault administration" title={title}/><AdminSection section={section} id={id} actor={actor.id} page={page} search={search}/>
  </div>;
}
