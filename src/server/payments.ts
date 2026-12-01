import Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/db/client";
import { currencies } from "@/lib/pricing";
import { creditProduct, creditQuote, investigationReturn } from "@/lib/credits";
import { storeSettings } from "./economy";
import { database } from "./db";
import { paymentConfig, siteUrl } from "./config";
import { AppError } from "./security";
import { sendMail } from "./email";

export const checkoutInput = z.object({
  amount: z.number().int().min(500).max(50000),
  currency: z.enum(currencies), country: z.string().regex(/^[A-Z]{2}$/),
  delivery: z.literal(true), authorized: z.literal(true),
  returnPath: z.string().max(126).optional(),
});
type Checkout = z.infer<typeof checkoutInput>;
type Buyer = { id: string; email: string; emailVerified: Date | null };
type Settlement = { eventId: string; eventType: string; id: string; reference: string; provider?: string; currency: string; subtotal: number; tax: number; total: number; country?: string | null; receipt?: string | null };
type OrderWithItems = Prisma.OrderGetPayload<{ include: { items: true } }>;

const stripe = () => new Stripe(paymentConfig().key, { timeout: 12000, maxNetworkRetries: 2 });
const lock = (tx: Prisma.TransactionClient, userId: string) => tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
const completeUrl = (orderId: string) => new URL(`/checkout/success?order=${orderId}`, siteUrl()).href;

async function orderSnapshot(user: Buyer, input: Checkout) {
  const config = paymentConfig();
  if (!config.ready || !config.credits) throw new AppError("Credit purchasing is currently unavailable.", 503);
  if (!config.countries.includes(input.country)) throw new AppError("Purchases are unavailable for this billing country.");
  if (config.live && !user.emailVerified) throw new AppError("Verify your email before purchasing.", 403);
  return database().$transaction(async tx => {
    await lock(tx, user.id);
    const selection = creditQuote(input.amount, input.currency, await storeSettings(tx));
    if (!selection) throw new AppError("Choose a valid amount from the Credit Store.");
    const returnPath = investigationReturn(input.returnPath);
    if (input.returnPath && !returnPath) throw new AppError("The investigation return path is invalid.");
    const checkoutKey = `${user.id}:${creditProduct}`;
    const previous = await tx.order.findUnique({ where: { checkoutKey }, include: { items: true } });
    const provider = config.simulation ? "simulation" : config.test ? "stripe-test" : "stripe-live";
    if (previous) {
      if (previous.status !== "PENDING" || previous.currency !== input.currency || previous.country !== input.country || previous.provider !== provider ||
          previous.subtotal !== selection.amount || previous.items[0]?.credits !== selection.credits || previous.returnPath !== (returnPath ?? null)) {
        throw new AppError("Finish or cancel your existing order from your orders page before changing checkout terms.", 409);
      }
      return previous;
    }
    const balance = (await tx.wallet.findUnique({ where: { userId: user.id } }))?.balance ?? 0;
    const reserved = await tx.orderItem.aggregate({ where: { order: { userId: user.id, status: "PENDING" }, caseSlugs: { isEmpty: true } }, _sum: { credits: true } });
    if (balance + (reserved._sum.credits ?? 0) + selection.credits > config.walletLimit) throw new AppError("This purchase exceeds your credit balance limit.", 409);
    const order = await tx.order.create({
      data: { userId: user.id, currency: input.currency, subtotal: selection.amount, total: selection.amount, country: input.country,
        consentAt: new Date(), provider, checkoutKey, returnPath, items: { create: { productId: creditProduct, title: `${selection.credits} Investigation Credits`,
          amount: selection.amount, caseSlugs: [], credits: selection.credits } } },
      include: { items: true },
    });
    if ((await tx.userPreference.findUnique({ where: { userId: user.id } }))?.analytics) await tx.analyticsEvent.create({ data: { event: "checkout_started" } });
    return order;
  });
}

interface CheckoutProvider {
  open(order: OrderWithItems, user: Buyer): Promise<{ url: string; session: string }>;
}

const stripeCheckout: CheckoutProvider = {
  async open(order, user) {
    const client = stripe();
    const session = order.providerSessionId ? await client.checkout.sessions.retrieve(order.providerSessionId) :
      await client.checkout.sessions.create({
        mode: "payment", payment_method_types: ["card"], billing_address_collection: "required",
        customer_email: user.email, client_reference_id: order.id, metadata: { orderId: order.id },
        payment_intent_data: { metadata: { orderId: order.id } },
        success_url: completeUrl(order.id), cancel_url: new URL(`/checkout/cancelled?order=${order.id}`, siteUrl()).href,
        automatic_tax: { enabled: paymentConfig().automaticTax },
        line_items: order.items.map(item => ({ quantity: 1, price_data: {
          currency: order.currency.toLowerCase(), unit_amount: item.amount, tax_behavior: "exclusive", product_data: { name: item.title },
        } })),
      }, { idempotencyKey: `mysteryvault-checkout-${order.id}` });
    if (!session.url || session.status !== "open") return { url: completeUrl(order.id), session: session.id };
    return { url: session.url, session: session.id };
  },
};

const simulatedCheckout: CheckoutProvider = {
  async open(order) {
    return { url: new URL(`/checkout/simulation?order=${order.id}`, siteUrl()).href, session: `simulation-${order.id}` };
  },
};

export async function startCheckout(user: Buyer, input: Checkout) {
  const order = await orderSnapshot(user, input);
  const provider = order.provider === "simulation" ? simulatedCheckout : stripeCheckout;
  const opened = await provider.open(order, user);
  await database().order.updateMany({ where: { id: order.id, status: "PENDING" }, data: { providerSessionId: opened.session } });
  return { url: opened.url };
}

export function matchesSettlement(order: { subtotal: number; currency: string; country: string }, settled: Pick<Settlement, "subtotal" | "total" | "tax" | "country" | "currency">) {
  return order.subtotal === settled.subtotal && order.currency === settled.currency.toUpperCase() &&
    (!settled.country || order.country === settled.country.toUpperCase()) &&
    Number.isSafeInteger(settled.tax) && settled.tax >= 0 && settled.total === settled.subtotal + settled.tax;
}

export async function settlePayment(data: Settlement) {
  const db = database();
  const receipt = await db.$transaction(async tx => {
    const initial = await tx.order.findUnique({ where: { id: data.id }, select: { userId: true } });
    if (!initial?.userId) throw new AppError("Payment order could not be linked.", 404);
    await lock(tx, initial.userId);
    const order = await tx.order.findUnique({ where: { id: data.id }, include: { items: true, user: { select: { email: true, preference: true } } } });
    if (!order || !order.userId || !order.user || (data.provider && order.provider !== data.provider) ||
      (order.providerSessionId && order.providerSessionId !== data.reference) || !matchesSettlement(order, data)) {
      throw new AppError("Verified payment requires reconciliation to the order.", 409);
    }
    const inserted = await tx.paymentEvent.createMany({ data: { id: data.eventId, type: data.eventType, orderId: order.id }, skipDuplicates: true });
    if (!inserted.count || order.status === "PAID") return null;
    if (order.status !== "PENDING") throw new AppError("The paid event requires manual review for this order state.", 409);
    for (const item of order.items) {
      if (item.credits > 0) {
        await tx.wallet.upsert({ where: { userId: order.userId }, create: { userId: order.userId, balance: item.credits }, update: { balance: { increment: item.credits } } });
        await tx.walletTransaction.create({
          data: { userId: order.userId, kind: "PURCHASE", amount: item.credits, reference: order.id,
            idempotencyKey: `purchase:${item.id}`, reason: "Verified checkout fulfillment" },
        });
      }
      if (item.caseSlugs.length) {
        const cases = await tx.mysteryCase.findMany({ where: { slug: { in: item.caseSlugs } }, select: { id: true } });
        if (cases.length !== item.caseSlugs.length) throw new AppError("Purchased content requires reconciliation.", 409);
        await tx.userEntitlement.createMany({ data: cases.map(entry => ({ userId: order.userId!, caseId: entry.id, orderId: order.id })), skipDuplicates: true });
      }
    }
    await tx.payment.create({ data: { orderId: order.id, providerId: data.reference, amount: data.total, currency: order.currency, receiptUrl: data.receipt } });
    await tx.order.update({ where: { id: order.id }, data: { status: "PAID", tax: data.tax, total: data.total, checkoutKey: null, providerSessionId: data.reference } });
    if (order.user.preference?.analytics) await tx.analyticsEvent.create({ data: { event: "verified_purchase" } });
    return order.user.email;
  }, { timeout: 16000 });
  if (receipt && data.provider !== "simulation") await sendMail(receipt, "Purchase confirmed",
    `Your MysteryVault access or credits are available. View receipt and products at ${new URL(`/orders/${data.id}`, siteUrl())}.`).catch(() => undefined);
}

async function finishSession(eventId: string, eventType: string, session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid" || !session.metadata?.orderId || session.client_reference_id !== session.metadata.orderId ||
    session.amount_subtotal === null || session.amount_total === null || !session.currency || !session.customer_details?.address?.country) return;
  const intentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  let receipt: string | null = null;
  if (intentId) {
    const intent = await stripe().paymentIntents.retrieve(intentId, { expand: ["latest_charge"] });
    if (intent.latest_charge && typeof intent.latest_charge !== "string") receipt = intent.latest_charge.receipt_url;
  }
  return settlePayment({ eventId, eventType, id: session.metadata.orderId, reference: session.id,
    provider: paymentConfig().live ? "stripe-live" : "stripe-test", currency: session.currency,
    subtotal: session.amount_subtotal, total: session.amount_total, tax: session.total_details?.amount_tax ?? 0, country: session.customer_details?.address?.country, receipt });
}

export function verifyStripeEvent(body: string, signature: string, secret: string) {
  return new Stripe("sk_test_signature_only").webhooks.constructEvent(body, signature, secret);
}

export async function handleWebhook(body: string, signature: string) {
  const config = paymentConfig();
  if (!(config.live || config.test)) throw new AppError("Stripe webhook is unavailable.", 503);
  let event: Stripe.Event;
  try { event = verifyStripeEvent(body, signature, config.webhookSecret); }
  catch { throw new AppError("Invalid payment signature.", 400); }
  if (event.livemode !== config.live) throw new AppError("Payment event mode does not match.");
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    await finishSession(event.id, event.type, event.data.object);
    return;
  }
  if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (!orderId) return;
    await database().$transaction(async tx => {
      const row = await tx.paymentEvent.createMany({ data: { id: event.id, type: event.type, orderId }, skipDuplicates: true });
      if (row.count) await tx.order.updateMany({ where: { id: orderId, status: "PENDING", providerSessionId: session.id },
        data: { status: event.type === "checkout.session.expired" ? "CANCELLED" : "FAILED", checkoutKey: null } });
    });
    return;
  }
  if (event.type === "refund.updated") {
    const refund = event.data.object;
    const refundId = refund.metadata?.refundId;
    if (!refundId) return;
    const record = await database().refund.findUnique({ where: { id: refundId }, include: { order: true } });
    if (!record || record.amount !== refund.amount || record.order.currency !== refund.currency.toUpperCase() ||
      (record.providerId && record.providerId !== refund.id) || record.order.provider !== (config.live ? "stripe-live" : "stripe-test")) return;
    if (refund.status === "succeeded") await finalizeRefund(refundId, refund.id);
    if (refund.status === "failed" || refund.status === "canceled") await failRefund(refundId, refund.id);
    await database().paymentEvent.createMany({ data: { id: event.id, type: event.type, orderId: record.orderId }, skipDuplicates: true });
    return;
  }
  if (event.type === "charge.dispute.created" || event.type === "charge.dispute.closed") {
    const object = event.data.object;
    const intentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id;
    if (!intentId) return;
    const intent = await stripe().paymentIntents.retrieve(intentId);
    const orderId = intent.metadata.orderId;
    if (!orderId) return;
    await database().$transaction(async tx => {
      const inserted = await tx.paymentEvent.createMany({ data: { id: event.id, type: event.type, orderId }, skipDuplicates: true });
      if (!inserted.count) return;
      if (event.type === "charge.dispute.created") await tx.order.updateMany({ where: { id: orderId, status: "PAID" }, data: { status: "DISPUTED" } });
      if (event.type === "charge.dispute.closed" && event.data.object.status === "won") await tx.order.updateMany({ where: { id: orderId, status: "DISPUTED" }, data: { status: "PAID" } });
    });
  }
}

export async function reconcileOrder(orderId: string, userId: string) {
  const order = await database().order.findFirst({ where: { id: orderId, userId } });
  const config = paymentConfig();
  if (!order || order.status !== "PENDING" || !order.providerSessionId || order.provider !== (config.live ? "stripe-live" : "stripe-test") || !(config.live || config.test)) return;
  const session = await stripe().checkout.sessions.retrieve(order.providerSessionId);
  if (session.payment_status === "paid") await finishSession(`reconcile-${session.id}`, "checkout.reconciled", session);
  else if (session.status === "expired") await database().order.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: "CANCELLED", checkoutKey: null } });
}

export async function simulateOrder(orderId: string, userId: string, successful: boolean) {
  if (!paymentConfig().simulation) throw new AppError("Development simulation is unavailable.", 403);
  const order = await database().order.findFirst({ where: { id: orderId, userId, provider: "simulation" } });
  if (!order) throw new AppError("Order not found.", 404);
  if (!successful) {
    await database().order.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: "FAILED", checkoutKey: null } });
    return { url: new URL(`/checkout/cancelled?order=${orderId}`, siteUrl()).href };
  }
  await settlePayment({ id: order.id, eventId: `simulated-${order.id}`, eventType: "development.simulated_payment",
    reference: `simulation-${order.id}`, provider: "simulation", currency: order.currency,
    subtotal: order.subtotal, total: order.subtotal, tax: 0, country: order.country });
  return { url: completeUrl(orderId) };
}

export async function cancelOrder(orderId: string, userId: string) {
  const order = await database().order.findFirst({ where: { id: orderId, userId, status: "PENDING" } });
  if (!order) throw new AppError("There is no pending order to cancel.", 404);
  if (order.provider === "simulation") {
    await database().order.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: "CANCELLED", checkoutKey: null } });
    return;
  }
  if (!order.providerSessionId) throw new AppError("The hosted session is being created. Reopen checkout and cancel it there if necessary.", 409);
  await stripe().checkout.sessions.expire(order.providerSessionId);
  await database().order.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: "CANCELLED", checkoutKey: null } });
}

export async function requestRefund(orderId: string, userId: string, reason: string) {
  await database().$transaction(async tx => {
    await lock(tx, userId);
    const order = await tx.order.findFirst({ where: { id: orderId, userId, status: "PAID" } });
    if (!order) throw new AppError("This order cannot receive a new refund request.", 409);
    await tx.refund.create({ data: { id: randomUUID(), orderId, reason, amount: order.total } });
    await tx.order.update({ where: { id: orderId }, data: { status: "REFUND_PENDING" } });
  });
}

async function unspentPackage(tx: Prisma.TransactionClient, userId: string, orderId: string, credits: number) {
  const records = await tx.walletTransaction.findMany({ where: { userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { kind: true, amount: true, reference: true } });
  const purchase = records.findIndex(record => record.kind === "PURCHASE" && record.reference === orderId && record.amount === credits);
  if (purchase < 0) return false;
  const priorCredits = records.slice(0, purchase).reduce((balance, record) => balance + record.amount, 0);
  const debits = records.slice(purchase + 1).reduce((total, record) => total + Math.max(0, -record.amount), 0);
  // Later deposits cannot make a spent package eligible for automatic refunds.
  return priorCredits >= debits;
}

export async function reviewRefund(refundId: string, adminId: string, approve: boolean) {
  const db = database();
  const claim = await db.$transaction(async tx => {
    const initial = await tx.refund.findUnique({ where: { id: refundId }, include: { order: { include: { items: true } } } });
    if (!initial?.order.userId) throw new AppError("Refund request not found.", 404);
    await lock(tx, initial.order.userId);
    const fresh = await tx.refund.findUniqueOrThrow({ where: { id: refundId } });
    if (fresh.status === "PROCESSING" && approve) return initial;
    if (!["REQUESTED", "REVIEW"].includes(fresh.status)) throw new AppError("This refund has already been handled.", 409);
    const credits = initial.order.items.reduce((sum, item) => sum + item.credits, 0);
    if (approve && credits && (((await tx.wallet.findUnique({ where: { userId: initial.order.userId } }))?.balance ?? 0) < credits ||
      !(await unspentPackage(tx, initial.order.userId, initial.orderId, credits)))) {
      await tx.refund.update({ where: { id: refundId }, data: { status: "REVIEW" } });
      await tx.auditLog.create({ data: { actorId: adminId, action: "refund.spent_credits_review", target: refundId } });
      return null;
    }
    if (approve && credits) {
      await tx.wallet.update({ where: { userId: initial.order.userId }, data: { balance: { decrement: credits } } });
      await tx.walletTransaction.create({ data: { userId: initial.order.userId, kind: "REFUND_REVERSAL", amount: -credits,
        reference: refundId, idempotencyKey: `refund-reversal:${refundId}`, administrator: adminId, reason: "Credit package refund" } });
    }
    await tx.refund.update({ where: { id: refundId }, data: { status: approve ? "PROCESSING" : "REJECTED" } });
    if (!approve) await tx.order.update({ where: { id: initial.orderId }, data: { status: "PAID" } });
    await tx.auditLog.create({ data: { actorId: adminId, action: approve ? "refund.approve" : "refund.reject", target: refundId } });
    return initial;
  });
  if (!claim || !approve) return { message: !claim ? "Spent credits require manual review." : "Refund declined." };
  let providerId = `simulation-refund-${refundId}`;
  if (claim.order.provider !== "simulation") {
    const config = paymentConfig();
    if (!(config.test || config.live) || claim.order.provider !== (config.live ? "stripe-live" : "stripe-test") || !claim.order.providerSessionId) throw new AppError("Configure the original payment environment before retrying the refund.", 409);
    const session = await stripe().checkout.sessions.retrieve(claim.order.providerSessionId);
    const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
    if (!intent) throw new AppError("The provider has no payment intent for this order.", 409);
    const refunded = await stripe().refunds.create({ payment_intent: intent, amount: claim.amount, metadata: { refundId } }, { idempotencyKey: `refund-${refundId}` });
    providerId = refunded.id;
    if (refunded.status === "failed" || refunded.status === "canceled") {
      await failRefund(refundId, providerId);
      return { message: "The provider rejected the refund. The original order was restored." };
    }
    if (refunded.status !== "succeeded") {
      await db.refund.updateMany({ where: { id: refundId, status: "PROCESSING" }, data: { providerId } });
      return { message: "The provider is still processing the refund. Refresh or retry to reconcile." };
    }
  }
  await finalizeRefund(refundId, providerId);
  return { message: "Refund recorded." };
}

async function finalizeRefund(refundId: string, providerId: string) {
  const email = await database().$transaction(async tx => {
    const refund = await tx.refund.findUnique({ where: { id: refundId }, include: { order: { include: { user: { select: { email: true } } } } } });
    if (!refund?.order.userId || refund.status !== "PROCESSING") return;
    await lock(tx, refund.order.userId);
    const updated = await tx.refund.updateMany({ where: { id: refundId, status: "PROCESSING" }, data: { status: "SUCCEEDED", providerId } });
    if (!updated.count) return;
    await tx.userEntitlement.deleteMany({ where: { orderId: refund.orderId } });
    await tx.order.update({ where: { id: refund.orderId }, data: { status: "REFUNDED" } });
    return refund.order.provider !== "simulation" ? refund.order.user?.email : null;
  });
  if (email) await sendMail(email, "Refund confirmed", "Your MysteryVault refund was confirmed by the payment provider. You can review it in your orders.").catch(() => undefined);
}

async function failRefund(refundId: string, providerId: string) {
  await database().$transaction(async tx => {
    const refund = await tx.refund.findUnique({ where: { id: refundId }, include: { order: true } });
    const userId = refund?.order.userId;
    if (!userId || !refund || refund.status !== "PROCESSING") return;
    await lock(tx, userId);
    const changed = await tx.refund.updateMany({ where: { id: refundId, status: "PROCESSING" }, data: { status: "FAILED", providerId } });
    if (!changed.count) return;
    const reserve = await tx.walletTransaction.findUnique({ where: { idempotencyKey: `refund-reversal:${refundId}` } });
    if (reserve && reserve.amount < 0) {
      await tx.wallet.update({ where: { userId }, data: { balance: { increment: -reserve.amount } } });
      await tx.walletTransaction.create({ data: { userId, kind: "REVERSAL", amount: -reserve.amount, reference: refundId,
        idempotencyKey: `failed-refund:${refundId}`, reason: "Payment provider rejected the refund" } });
    }
    await tx.order.update({ where: { id: refund.orderId }, data: { status: "PAID" } });
  });
}
