export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.PAYMENTS_MODE === "live") {
    const { paymentConfig } = await import("@/server/config");
    if (!paymentConfig().live) throw new Error("Live payments require validated merchant, legal, database, Redis, HTTPS and Stripe configuration.");
  }
  if (process.env.VALIDATE_PRODUCTION_ENV === "true") {
    if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32 || !process.env.APP_URL || !process.env.REDIS_URL) {
      throw new Error("Production configuration requires a database, Redis, application URL and strong session secret.");
    }
  }
}
