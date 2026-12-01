"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Compass, Coins } from "lucide-react";
import { creditQuote, purchaseShortcuts, type CreditSettings } from "@/lib/credits";
import { money, currencies, type Currency } from "@/lib/pricing";
import { postJson } from "./site-controls";

export function CreditSelector({ initialCurrency, initialAmount, settings, returnPath, available, tax }: {
  initialCurrency: Currency; initialAmount?: number; settings: CreditSettings; returnPath?: string; available: boolean; tax: boolean;
}) {
  const [currency, setCurrency] = useState(initialCurrency);
  const [amount, setAmount] = useState(initialAmount ?? settings.minimum);
  const [draft, setDraft] = useState(String(amount / 100));
  const [invalid, setInvalid] = useState(false);
  const quote = creditQuote(amount, currency, settings)!;
  const currencySymbol = currency === "USD" ? "$" : "€";
  const setExact = (value: number) => { setAmount(value); setDraft(String(value / 100)); setInvalid(false); };
  const params = new URLSearchParams({ amount: String(amount), currency });
  if (returnPath) params.set("return", returnPath);
  return <div className="credit-selector">
    <fieldset className="store-currencies"><legend>Payment currency</legend>{currencies.map(option => <button key={option} type="button" aria-pressed={currency === option} onClick={() => {
      setCurrency(option);
      document.cookie = `mv-currency=${option}; Path=/; SameSite=Lax; Max-Age=31536000${location.protocol === "https:" ? "; Secure" : ""}`;
      void postJson("/api/me", { action: "currency", currency: option }).catch(() => undefined);
    }}><strong>{option}</strong> <span>{option === "USD" ? "US Dollar" : "Euro"}</span></button>)}</fieldset>
    <div className="credit-exchange"><div><span>You choose</span><strong>{money(amount, currency)}</strong></div>
      <ArrowRight size={24} aria-hidden="true"/><div><span>You receive</span><strong><Coins size={24} aria-hidden="true"/>{quote.credits.toLocaleString("en-US")}</strong><small>Investigation Credits</small></div></div>
    <label className="credit-range">Choose your purchase amount
      <input type="range" value={amount / 100} min={settings.minimum / 100} max={settings.maximum / 100} step={settings.increment / 100}
        aria-valuetext={money(amount, currency)} onChange={event => setExact(Number(event.target.value) * 100)}/>
    </label>
    <div className="range-bounds"><span>{money(settings.minimum, currency)}</span><span>{money(settings.maximum, currency)}</span></div>
    <div className="store-shortcuts" aria-label="Amount shortcuts">{purchaseShortcuts.filter(value => creditQuote(value, currency, settings)).map(value => (
      <button type="button" aria-pressed={!invalid && value === amount} key={value} onClick={() => setExact(value)}>{currencySymbol}{value / 100}</button>
    ))}</div>
    <label className="amount-input">Or enter an amount in {currency}<input type="number" value={draft} min={settings.minimum / 100} max={settings.maximum / 100}
      step={settings.increment / 100} aria-invalid={invalid} onChange={event => {
        const next = event.target.value;
        setDraft(next);
        const units = /^(\d+)(?:\.0{1,2})?$/.exec(next);
        const value = units ? Number(units[1]) * 100 : -1;
        const valid = creditQuote(value, currency, settings);
        setInvalid(!valid);
        if (valid) setAmount(value);
      }}/></label>
    {invalid && <p role="alert">Enter an amount from {money(settings.minimum, currency)} to {money(settings.maximum, currency)} in {currencySymbol}{settings.increment / 100} increments.</p>}
    <div className="credit-estimate"><Compass size={22} aria-hidden="true"/><p><strong>{quote.credits.toLocaleString("en-US")} credits</strong> can unlock about <strong>{Math.floor(quote.credits / 25)} standard mysteries</strong> at the default 25 credits each.</p></div>
    <p className="store-rate">{settings[currency]} credits per {money(100, currency)}. One-time purchase.</p>
    <div className="store-total"><span>{tax ? "Subtotal before tax" : "Final payment amount"}</span><strong>{money(amount, currency)}</strong></div>
    {tax && <p className="store-rate">Applicable tax and your final total are shown in hosted checkout before payment.</p>}
    {available && !invalid ? <Link className="button store-buy" href={`/checkout?${params}`}>Purchase {quote.credits.toLocaleString("en-US")} Credits — {money(amount, currency)}</Link> :
      <button className="button store-buy" disabled type="button">Purchase {quote.credits.toLocaleString("en-US")} Credits — {money(amount, currency)}</button>}
    {!available && <p className="store-rate">Credit checkout is currently unavailable.</p>}
  </div>;
}
