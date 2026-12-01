import Link from "next/link";
import { notFound } from "next/navigation";
import { queryValue, type Search } from "./archive-page";
import { ServiceForm } from "./account-forms";
import { PageHeading } from "./marketing";
import { ActionButton } from "./site-controls";
import { PaymentMarks } from "./navigation";
import { CreditCheckout, ReturnToAdventure } from "./credit-checkout";
import { pageUser } from "@/server/identity";
import { paymentConfig } from "@/server/config";
import { database } from "@/server/db";
import { money } from "@/lib/pricing";
import { creditQuote, investigationReturn } from "@/lib/credits";
import { storeSettings } from "@/server/economy";

const paymentPath = "/api/payments";

export async function NewCheckout({ search }: { search: Search }) {
  const amount = Number(queryValue(search, "amount"));
  const raw = queryValue(search, "currency");
  const currency = raw === "USD" || raw === "EUR" ? raw : null;
  const returnPath = investigationReturn(queryValue(search, "return"));
  const settings = await storeSettings();
  const quote = currency && creditQuote(amount, currency, settings);
  if (!currency || !quote) return <div className="narrow page-wrap"><PageHeading page title="Choose your credit amount"/><div className="page-actions"><Link className="button" href="/credits">Open the Credit Store</Link></div></div>;
  const query = new URLSearchParams({ amount: String(amount), currency });
  if (returnPath) query.set("return", returnPath);
  await pageUser(`/checkout?${query}`);
  const config = paymentConfig();
  return <div className="narrow page-wrap"><PageHeading page eyebrow="Checkout" title={`${quote.credits.toLocaleString("en-US")} Investigation Credits`} copy="A one-time purchase for unlocking new story scenes."/>
    <div className="list-panel"><div className="list-row"><span>Charge currency</span><strong>{currency}</strong></div>
      <div className="list-row"><span>{config.automaticTax ? "Subtotal before applicable tax" : "Total"}</span><strong>{money(quote.amount, currency)}</strong></div></div>
    {config.automaticTax && <p className="muted">Hosted checkout will show the applicable tax and final charge before you pay.</p>}
    {!config.ready || !config.credits ? <p className="notice page-actions">Credit checkout is currently unavailable.</p> : <>
      {!config.live && <p className="notice page-actions">{config.simulation ? "Development simulation. No money will be charged." : "Stripe test checkout. No real payment will be collected."}</p>}
      <CreditCheckout amount={quote.amount} currency={currency} returnPath={returnPath} countries={config.countries} simulated={config.simulation}/>
    </>}
    <div className="actions page-actions"><Link className="text-link" href="/legal/digital-delivery">Digital delivery terms</Link><Link className="text-link" href="/legal/refunds">Refund policy</Link></div><PaymentMarks/>
  </div>;
}

export async function OrderScreen({ id, variant }: { id: string; variant?: "success" | "cancelled" | "simulation" }) {
  const user = await pageUser(variant ? `/checkout/${variant}?order=${encodeURIComponent(id)}` : `/orders/${id}`);
  const order = await database().order.findFirst({ where: { id, userId: user.id }, include: { items: true, payment: true, refunds: true } });
  if (!order) notFound();
  if (variant === "simulation" && (!paymentConfig().simulation || order.provider !== "simulation")) notFound();
  const paid = order.status === "PAID";
  const pending = order.status === "PENDING";
  const path = investigationReturn(order.returnPath ?? undefined);
  const returnQuery = new URLSearchParams({ amount: String(order.subtotal), currency: order.currency });
  if (path) returnQuery.set("return", path);
  const title = variant === "simulation" ? "Development checkout" : variant === "success" ? paid ?
    (order.provider === "simulation" ? "Simulated payment completed" : "Payment verified") : "Order status" : variant === "cancelled" ? "Checkout ended" : "Order details";
  return <div className="narrow page-wrap"><Link className="back-link" href="/orders">Back to orders</Link>
    {variant === "success" && <ReturnToAdventure pending={pending} path={paid ? path : undefined}/>}
    <PageHeading page eyebrow="MysteryVault orders" title={title}/><p className="muted">Order {order.id}</p>
    {order.provider !== "stripe-live" && <p className="notice page-actions">{order.provider === "simulation" ? "Development simulation. No real charge." : "Stripe test order. No real charge."}</p>}
    <div className="list-panel">{order.items.map(item => <div className="list-row" key={item.id}><strong>{item.title}</strong><span>{money(item.amount, order.currency)}</span></div>)}
      {!!order.tax && <div className="list-row"><span>Tax</span><span>{money(order.tax, order.currency)}</span></div>}
      <div className="list-row"><span>Status</span><strong>{order.status.toLowerCase().replaceAll("_"," ")}</strong></div>
      <div className="list-row"><span>Total</span><strong>{money(order.total, order.currency)}</strong></div>
    </div>
    <div className="actions page-actions">
      {variant === "simulation" && pending && <>
        <ActionButton path={paymentPath} className="button" payload={{ action: "simulate", order: id, successful: true }}>Simulate successful payment</ActionButton>
        <ActionButton path={paymentPath} payload={{ action: "simulate", order: id, successful: false }}>Simulate failed payment</ActionButton>
      </>}
      {pending && order.provider !== "simulation" && <ActionButton path={paymentPath} payload={{ action: "reconcile", order: id }}>Refresh payment status</ActionButton>}
      {pending && <ActionButton path={paymentPath} payload={{ action: "cancel", order: id }}>Cancel pending order</ActionButton>}
      {pending && variant !== "simulation" && order.items[0]?.productId === "investigation-credits" && <Link className="button button-outline" href={`/checkout?${returnQuery}`}>Return to checkout</Link>}
      {paid && path && <Link className="button" href={path}>Resume investigation</Link>}
      {paid && order.items.flatMap(item => item.caseSlugs).length > 0 && <Link className="button" href="/my-cases">Open My Case Files</Link>}
      {paid && order.items.some(item => item.credits) && <Link className="button" href="/wallet">Open wallet</Link>}
      {order.payment?.receiptUrl && <a className="text-link" href={order.payment.receiptUrl} rel="noreferrer" target="_blank">View provider receipt</a>}
      <Link className="text-link" href="/cases">Browse case files</Link>
    </div>
    {paid && !variant && <details className="subsection"><summary>Request a refund</summary><ServiceForm path={paymentPath} action="refund" fixed={{ order: id }} label="Send refund request" fields={[{ name: "reason", label: "Reason", kind: "long", minimum: 10, maximum: 2000 }]}/></details>}
    {order.refunds.map(item => <p className="notice page-actions" key={item.id}>Refund request status · {item.status.toLowerCase()}</p>)}
  </div>;
}
