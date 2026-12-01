import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { database } from "@/server/db";
import { runAdventure } from "@/server/adventure";
import { processAccount } from "@/server/registration";
import { handleWebhook, requestRefund, reviewRefund, settlePayment, simulateOrder, startCheckout } from "@/server/payments";
import { definitions } from "@/content/cases";
import { adminAction, adminInput } from "@/server/admin";
import { storeSettings } from "@/server/economy";

const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const purchase = { country: "US", delivery: true, authorized: true } as const;

suite("PostgreSQL V3 adventure economy", () => {
  let user: { id: string; email: string; emailVerified: Date | null };
  let token = "";
  beforeAll(async () => {
    if (!url || !new URL(url).pathname.endsWith("_test")) throw new Error("Use a dedicated PostgreSQL database with a name ending in _test.");
    process.env.DATABASE_URL = url;
    process.env.AUTH_SECRET = "integration-secret-for-testing-only";
    process.env.APP_URL = "http://localhost:3000";
    process.env.PAYMENTS_MODE = "simulation";
    process.env.ENABLE_CREDIT_PURCHASES = "true";
    process.env.EMAIL_PROVIDER = "";
    const email = `${randomUUID()}@mysteryvault.test`;
    const registration = await processAccount({ action: "register", email, name: "Test detective", password: "integration test password", age: true, terms: true });
    token = new URL(registration.developmentVerification!, process.env.APP_URL).searchParams.get("token")!;
    user = await database().user.findUniqueOrThrow({ where: { email } });
  });
  afterAll(async () => { if (user) await database().$disconnect(); });

  test("welcome credits are granted once after verification, even under concurrent redemption", async () => {
    const attempts = await Promise.allSettled([processAccount({ action: "verify", token }), processAccount({ action: "verify", token })]);
    expect(attempts.filter(item => item.status === "fulfilled")).toHaveLength(1);
    const db = database();
    expect((await db.wallet.findUniqueOrThrow({ where: { userId: user.id } })).balance).toBe(25);
    expect(await db.walletTransaction.count({ where: { userId: user.id, kind: "WELCOME_GRANT", amount: 25 } })).toBe(1);
  });

  test("a standard mystery costs five separately authorized debits, and retries and replays cost zero", async () => {
    const file = definitions.find(item => item.slug === "the-midnight-heist")!;
    const slug = file.slug;
    await expect(runAdventure(slug, undefined, { type: "inspect", id: "exhibit-1" })).rejects.toThrow();
    const intro = await runAdventure(slug, user.id, { type: "load" });
    expect(intro.view.total).toBe(25);
    expect(intro.view.clues).toEqual([]);
    await expect(runAdventure(slug, user.id, { type: "deduce", evidence: [], suspect: "witness-1" })).rejects.toThrow();
    expect((await runAdventure(slug, user.id, { type: "advance", from: 0, price: 0 })).view.balance).toBe(25);
    const first = await Promise.all([runAdventure(slug, user.id, { type: "advance", from: 0, price: 5 }), runAdventure(slug, user.id, { type: "advance", from: 0, price: 5 })]);
    expect(first.map(next => next.charged).sort()).toEqual([0, 5]);
    await runAdventure(slug, user.id, { type: "inspect", id: "exhibit-1" });
    expect((await runAdventure(slug, user.id, { type: "advance", from: 1, price: 5 })).view.balance).toBe(15);
    for (const clue of file.evidence) await runAdventure(slug, user.id, { type: "inspect", id: clue.id });
    expect((await runAdventure(slug, user.id, { type: "advance", from: 2, price: 5 })).view.balance).toBe(10);
    await runAdventure(slug, user.id, { type: "ask", id: file.characters[0].id, choice: file.characters[0].choices[0].id });
    expect((await runAdventure(slug, user.id, { type: "advance", from: 3, price: 5 })).view.balance).toBe(5);
    const failed = await runAdventure(slug, user.id, { type: "solve", id: file.puzzles[0].id, answers: ["incorrect"] });
    expect(failed.correct).toBe(false);
    expect(failed.view.balance).toBe(5);
    for (const puzzle of file.puzzles) await runAdventure(slug, user.id, { type: "solve", id: puzzle.id, answers: puzzle.answer });
    expect((await runAdventure(slug, user.id, { type: "advance", from: 4, price: 5 })).view.balance).toBe(0);
    const incorrect = await runAdventure(slug, user.id, { type: "deduce", suspect: file.characters[0].id, evidence: file.deduction.evidence });
    expect(incorrect.correct).toBe(false);
    const won = await runAdventure(slug, user.id, { type: "deduce", suspect: file.deduction.suspect, evidence: file.deduction.evidence });
    expect(won.view.reveal?.explanation).toBe(file.deduction.explanation);
    expect(won.view.spent).toBe(25);
    expect(await database().walletTransaction.count({ where: { userId: user.id, kind: "STAGE_UNLOCK", amount: -5 } })).toBe(5);
    await runAdventure(slug, user.id, { type: "restart" });
    expect((await runAdventure(slug, user.id, { type: "advance", from: 0, price: 0 })).view.balance).toBe(0);
    const blocked = await runAdventure("room-307", user.id, { type: "advance", from: 0, price: 5 });
    expect(blocked.shortfall).toBe(5);
    expect(blocked.view.state.stage).toBe(0);
  });

  test("EUR checkout protects the snapshot, grants only once, and restores a verified return path", async () => {
    await expect(startCheckout(user, { ...purchase, amount: 501, currency: "EUR" })).rejects.toThrow("valid amount");
    await expect(startCheckout(user, { ...purchase, amount: 500, currency: "EUR", returnPath: "//elsewhere.test" })).rejects.toThrow();
    const returned = await startCheckout(user, { ...purchase, amount: 10000, currency: "EUR", returnPath: "/play/room-307" });
    const id = new URL(returned.url).searchParams.get("order")!;
    const db = database();
    const order = await db.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
    expect(order.returnPath).toBe("/play/room-307");
    expect(order.subtotal).toBe(10000);
    expect(order.items[0].credits).toBe(1000);
    await expect(settlePayment({ id, eventId: `bad-${id}`, eventType: "test", reference: order.providerSessionId!, currency: "USD", subtotal: 1, tax: 0, total: 1, country: "US" })).rejects.toThrow("reconciliation");
    expect(await db.payment.count({ where: { orderId: id } })).toBe(0);
    await Promise.all([simulateOrder(id, user.id, true), simulateOrder(id, user.id, true)]);
    expect(await db.walletTransaction.count({ where: { userId: user.id, reference: id, kind: "PURCHASE" } })).toBe(1);
    expect((await runAdventure("room-307", user.id, { type: "load" })).view.state.stage).toBe(0);
    expect((await runAdventure("room-307", user.id, { type: "advance", from: 0, price: 5 })).view.balance).toBe(995);
    await requestRefund(id, user.id, "Spent credits require manual refund review.");
    const refund = await db.refund.findFirstOrThrow({ where: { orderId: id } });
    expect((await reviewRefund(refund.id, user.id, true)).message).toContain("manual review");
  });

  test("a signed duplicated Stripe event grants exactly 50 credits for $5", async () => {
    const result = await startCheckout(user, { ...purchase, amount: 500, currency: "USD" });
    const id = new URL(result.url).searchParams.get("order")!;
    const db = database();
    const sessionId = `cs_test_${id}`;
    const order = await db.order.update({ where: { id }, data: { provider: "stripe-test", providerSessionId: sessionId } });
    process.env.PAYMENTS_MODE = "test";
    process.env.STRIPE_SECRET_KEY = "sk_test_webhook_fixture";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_webhook_fixture";
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const body = JSON.stringify({ id: `evt_test_${id}`, type: "checkout.session.completed", object: "event", livemode: false,
        data: { object: { id: sessionId, payment_status: "paid", metadata: { orderId: id }, client_reference_id: id,
          amount_subtotal: order.subtotal, amount_total: order.total, currency: "usd", customer_details: { address: { country: "US" } } } } });
      const signature = stripe.webhooks.generateTestHeaderString({ payload: body, secret: process.env.STRIPE_WEBHOOK_SECRET });
      await expect(handleWebhook(body + " ", signature)).rejects.toThrow("Invalid payment signature");
      await Promise.all([handleWebhook(body, signature), handleWebhook(body, signature)]);
      expect(await db.payment.count({ where: { orderId: id } })).toBe(1);
      expect(await db.walletTransaction.count({ where: { reference: id, amount: 50, kind: "PURCHASE" } })).toBe(1);
    } finally {
      process.env.PAYMENTS_MODE = "simulation";
      delete process.env.STRIPE_SECRET_KEY;
      delete process.env.STRIPE_WEBHOOK_SECRET;
    }
  });

  test("store settings support independent rates and create an audit record", async () => {
    const original = await storeSettings();
    try {
      await adminAction(user.id, adminInput.parse({ ...original, action: "economy", EUR: 12 }));
      expect(await storeSettings()).toMatchObject({ USD: 10, EUR: 12 });
      expect(await database().auditLog.count({ where: { actorId: user.id, action: "credit.economy" } })).toBe(1);
    } finally { await adminAction(user.id, adminInput.parse({ ...original, action: "economy" })); }
  });

  test("a historical whole-case entitlement still opens scenes without billing the wallet", async () => {
    const db = database();
    const file = await db.mysteryCase.findUniqueOrThrow({ where: { slug: "the-silent-letter" } });
    await db.userEntitlement.create({ data: { userId: user.id, caseId: file.id } });
    const before = await db.wallet.findUniqueOrThrow({ where: { userId: user.id } });
    const opened = await runAdventure(file.slug, user.id, { type: "advance", from: 0, price: 0 });
    expect(opened.view.state.stage).toBe(1);
    expect(opened.view.prices).toEqual([0, 0, 0, 0, 0]);
    expect(opened.view.balance).toBe(before.balance);
  });
});
