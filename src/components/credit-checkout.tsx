"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { startCreditCheckout } from "@/app/checkout/actions";
import type { Currency } from "@/lib/pricing";

export function CreditCheckout({ amount, currency, returnPath, countries, simulated }: {
  amount: number; currency: Currency; returnPath?: string; countries: string[]; simulated: boolean;
}) {
  const [result, submit, busy] = useActionState(startCreditCheckout, {});
  useEffect(() => { if (result.url) window.location.assign(result.url); }, [result.url]);
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return <form className="form-stack" action={submit}>
    <input type="hidden" name="amount" value={amount}/><input type="hidden" name="currency" value={currency}/>
    {returnPath && <input type="hidden" name="return" value={returnPath}/>}
    <label>Billing country<select name="country" required>{countries.map(country => <option key={country} value={country}>{names.of(country) ?? country}</option>)}</select></label>
    <label className="checkbox-label"><input name="authorized" type="checkbox" required/>I am eligible to purchase or have permission from a parent or guardian.</label>
    <label className="checkbox-label"><input name="delivery" type="checkbox" required/>I request immediate digital delivery after payment and have read the delivery and refund terms.</label>
    <button className="button" disabled={busy}>{busy ? "Opening checkout…" : simulated ? "Open simulated checkout" : "Continue to hosted checkout"}</button>
    {result.error && <p role="alert" className="notice">{result.error}</p>}
  </form>;
}

export function ReturnToAdventure({ path, pending }: { path?: string; pending: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (pending) {
      let attempts = 0;
      const timer = window.setInterval(() => { if (++attempts <= 12) router.refresh(); else window.clearInterval(timer); }, 2500);
      return () => window.clearInterval(timer);
    }
    if (path) {
      const timer = window.setTimeout(() => router.replace(path), 1200);
      return () => window.clearTimeout(timer);
    }
  }, [pending, path, router]);
  return null;
}
