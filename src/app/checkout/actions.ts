"use server";

import { checkoutInput, startCheckout } from "@/server/payments";
import { requireUser } from "@/server/identity";
import { AppError, limit } from "@/server/security";

export async function startCreditCheckout(_previous: { error?: string; url?: string }, form: FormData): Promise<{ error?: string; url?: string }> {
  try {
    const user = await requireUser();
    await limit(`checkout:${user.id}`, 30, 60);
    const value = checkoutInput.safeParse({ amount: Number(form.get("amount")), currency: form.get("currency"), country: form.get("country"),
      returnPath: form.get("return") || undefined, delivery: form.has("delivery"), authorized: form.has("authorized") });
    if (!value.success) return { error: "Check the purchase amount and required confirmations." };
    return await startCheckout(user, value.data);
  } catch (error) {
    return { error: error instanceof AppError ? error.message : "Checkout could not be started. Try again shortly." };
  }
}
