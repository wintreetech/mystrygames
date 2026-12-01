import { expect, test } from "vitest";
import Stripe from "stripe";
import { matchesSettlement, verifyStripeEvent } from "@/server/payments";
import { hashPassword, verifyOrigin, verifyPassword } from "@/server/security";
import { imageFormat } from "@/server/storage";
import { returnPath } from "@/lib/urls";

test("settlement confirms amount, currency, country and tax arithmetic", () => {
  const order = { subtotal: 200, currency: "USD", country: "US" };
  const result = { subtotal: 200, total: 212, tax: 12, currency: "usd", country: "US" };
  expect(matchesSettlement(order, result)).toBe(true);
  expect(matchesSettlement(order, { ...result, currency: "eur" })).toBe(false);
  expect(matchesSettlement(order, { ...result, subtotal: 2 })).toBe(false);
  expect(matchesSettlement(order, { ...result, country: "GB" })).toBe(false);
  expect(matchesSettlement(order, { ...result, total: 200 })).toBe(false);
});

test("Stripe signature validation rejects altered bytes and invalid signatures", () => {
  const stripe = new Stripe("sk_test_test");
  const body = JSON.stringify({ id: "evt_example", object: "event", type: "checkout.session.completed" });
  const secret = "whsec_test_fixture";
  const header = stripe.webhooks.generateTestHeaderString({ payload: body, secret });
  expect(verifyStripeEvent(body, header, secret).id).toBe("evt_example");
  expect(() => verifyStripeEvent(body + " ", header, secret)).toThrow();
  expect(() => verifyStripeEvent(body, header, "whsec_other")).toThrow();
});

test("passwords use an independent salt and origin checks reject cross-site submissions", async () => {
  const hash = await hashPassword("fixture passphrase");
  expect(hash).not.toBe(await hashPassword("fixture passphrase"));
  expect(await verifyPassword("fixture passphrase", hash)).toBe(true);
  expect(await verifyPassword("incorrect passphrase", hash)).toBe(false);
  const app = process.env.APP_URL ?? "http://localhost:3000";
  expect(() => verifyOrigin(new Request(app, { headers: { origin: new URL(app).origin } }))).not.toThrow();
  expect(() => verifyOrigin(new Request(app, { headers: { origin: "https://outside.example" } }))).toThrow();
  expect(returnPath("//outside.example")).toBe("/profile");
});

test("image uploads accept supported binary signatures only", () => {
  expect(imageFormat(Buffer.from("data:<svg><script>bad</script></svg>"))).toBeNull();
  expect(imageFormat(Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]))).toBe("png");
});
