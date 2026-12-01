const enabled = (name: string) => process.env[name] === "true";
const businessKeys = ["BUSINESS_LEGAL_NAME", "BUSINESS_REGISTERED_ADDRESS", "BUSINESS_REGISTRATION_NUMBER", "BUSINESS_SUPPORT_EMAIL", "BUSINESS_COUNTRY"];

export function paymentConfig() {
  const mode = process.env.PAYMENTS_MODE ?? "test";
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  const countries = (process.env.PURCHASING_COUNTRIES ?? "US").split(",").map(country => country.trim().toUpperCase()).filter(country => /^[A-Z]{2}$/.test(country));
  const live = mode === "live" && enabled("ENABLE_LIVE_PAYMENTS") && enabled("MERCHANT_APPROVED") &&
    enabled("LEGAL_REVIEW_APPROVED") && businessKeys.every(name => Boolean(process.env[name]?.trim())) &&
    key.startsWith("sk_live_") && webhookSecret.startsWith("whsec_") && Boolean(process.env.REDIS_URL && process.env.AUTH_SECRET && process.env.DATABASE_URL) &&
    process.env.APP_URL?.startsWith("https://") === true;
  const test = mode === "test" && key.startsWith("sk_test_") && webhookSecret.startsWith("whsec_");
  const simulation = mode === "simulation" && process.env.NODE_ENV !== "production";
  const ready = (live || test || simulation) && countries.length > 0;
  const credits = enabled("ENABLE_CREDIT_PURCHASES") && (mode !== "live" || (live && enabled("CREDIT_PURCHASES_APPROVED")));
  const paths = [process.env.VISA_ACCEPTANCE_MARK_PATH, process.env.MASTERCARD_ACCEPTANCE_MARK_PATH]
    .map(path => path && /^\/payment-marks\/[a-zA-Z0-9._-]+\.(?:svg|png)$/.test(path) ? path : undefined);
  const marks = live && enabled("SHOW_LIVE_PAYMENT_ACCEPTANCE_MARKS") ? paths : [];
  const parsedLimit = Number(process.env.WALLET_BALANCE_LIMIT ?? 25000);
  return { mode, ready, live, test, simulation, credits, marks, key, webhookSecret, countries,
    automaticTax: enabled("STRIPE_AUTOMATIC_TAX"), walletLimit: Number.isSafeInteger(parsedLimit) && parsedLimit > 0 ? parsedLimit : 25000 };
}

export function siteUrl() {
  return new URL(process.env.APP_URL ?? "http://localhost:3000");
}

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL);
}

export function accountReady() {
  return hasDatabase() && Boolean(process.env.AUTH_SECRET);
}
