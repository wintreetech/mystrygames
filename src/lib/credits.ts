import { z } from "zod";
import type { Currency } from "./pricing";

export const creditProduct = "investigation-credits";
export const purchaseShortcuts = [500, 1000, 2500, 5000, 10000, 25000, 50000];
export const creditSettingsSchema = z.object({
  USD: z.number().int().min(1).max(100),
  EUR: z.number().int().min(1).max(100),
  minimum: z.number().int().min(500).max(50000).multipleOf(100),
  maximum: z.number().int().min(500).max(50000).multipleOf(100),
  increment: z.number().int().min(100).max(50000).multipleOf(100),
  welcome: z.number().int().min(0).max(500),
}).refine(value => value.maximum >= value.minimum && (value.maximum - value.minimum) % value.increment === 0);

export type CreditSettings = z.infer<typeof creditSettingsSchema>;
export const defaultCreditSettings: CreditSettings = { USD: 10, EUR: 10, minimum: 500, maximum: 50000, increment: 500, welcome: 25 };

export function creditQuote(amount: number, currency: Currency, settings: CreditSettings) {
  if (!Number.isSafeInteger(amount) || amount < settings.minimum || amount > settings.maximum ||
      (amount - settings.minimum) % settings.increment !== 0) return null;
  return { amount, credits: amount * settings[currency] / 100 };
}

export function minimumForCredits(credits: number, currency: Currency, settings: CreditSettings) {
  const step = Math.max(0, Math.ceil((credits * 100 - settings.minimum * settings[currency]) / (settings.increment * settings[currency])));
  return creditQuote(settings.minimum + step * settings.increment, currency, settings);
}

export function investigationReturn(value: string | undefined) {
  return value && /^\/play\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 126 ? value : undefined;
}
