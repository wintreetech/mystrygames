"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { postJson } from "./site-controls";
import { Morgan } from "./adventure-art";

export function AuthForm({ mode, next, token = "" }: { mode: "login" | "register" | "forgot" | "reset" | "verify"; next: string; token?: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [welcome, setWelcome] = useState(0);
  const router = useRouter();
  const email = ["login", "register", "forgot"].includes(mode);
  const password = ["login", "register", "reset"].includes(mode);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const address = String(fields.get("email") ?? "");
    const pass = String(fields.get("password") ?? "");
    setMessage("");
    setBusy(true);
    try {
      if (mode === "login") {
        const result = await signIn("credentials", { email: address, password: pass, redirect: false });
        if (!result?.ok) throw new Error("Check your email and password and try again.");
        router.replace(next);
        router.refresh();
        return;
      }
      const response = await postJson("/api/account/auth", { action: mode, email: address, name: fields.get("name"), password: pass,
        age: fields.has("age"), terms: fields.has("terms"), analytics: fields.has("analytics"), token });
      setMessage(response.message ?? "Saved.");
      setSuccess(true);
      setWelcome(response.welcome ?? 0);
      if (mode === "register") {
        const result = await signIn("credentials", { email: address, password: pass, redirect: false });
        if (result?.ok) {
          router.replace(response.developmentVerification ? `${response.developmentVerification}&next=${encodeURIComponent(next)}&local=1` : next);
          router.refresh();
        }
      }
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); }
  }
  const labels = { login: "Sign in", register: "Create account", forgot: "Send reset link", reset: "Save password", verify: "Verify email" };
  if (welcome) return <div className="welcome-screen"><Morgan expression="celebrating"/><div><h2>Welcome, Detective!</h2><p>Your first {welcome} credits are on us. Choose a mystery and start investigating.</p><Link className="button" href={next === "/profile" ? "/cases?size=Standard" : next}>Play My First Mystery</Link></div></div>;
  return <><form className="form-stack" onSubmit={submit}>
    {mode === "register" && <label>Detective name<input name="name" autoComplete="nickname" required minLength={2} maxLength={60}/></label>}
    {email && <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
    {password && <div className="auth-password"><label>{mode === "reset" ? "New password" : "Password"}<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "login" ? 1 : 12} maxLength={128} aria-describedby={mode !== "login" ? "password-length" : undefined}/></label>{mode !== "login" && <small id="password-length">Use at least 12 characters.</small>}</div>}
    {mode === "register" && <><label className="checkbox-label"><input name="age" type="checkbox" required/> I am at least 13 years old.</label><label className="checkbox-label"><input name="terms" type="checkbox" required/> <span>I accept the <Link href="/legal/terms" className="text-link">Terms and Conditions</Link>.</span></label><label className="checkbox-label"><input name="analytics" type="checkbox"/> Allow optional usage analytics.</label></>}
    <button className="button" disabled={busy || ((mode === "reset" || mode === "verify") && (!token || success))}>{busy ? "Working…" : labels[mode]}</button>
    {!token && (mode === "verify" || mode === "reset") && <p className="notice">Open the link from your email to continue.</p>}
    {message && <p className="notice" role="status">{message}</p>}
  </form><div className="actions page-actions">
    {mode === "login" ? <><Link className="text-link" href={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link><Link className="text-link" href="/forgot-password">Forgot password?</Link></> :
      <Link className="text-link" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>}
  </div></>;
}

export function SignOut() {
  return <button type="button" className="button button-outline button-small" onClick={() => void signOut({ redirectTo: "/" })}>Sign out</button>;
}

export function ServiceForm({ path, action, fields, label, fixed, reset = false }: {
  path: string; action: string; fields: { name: string; label: string; kind?: "email" | "long" | "password" | "checkbox" | "number" | "select"; value?: string | boolean; minimum?: number; maximum?: number; options?: { value: string; label: string }[]; optional?: boolean }[];
  label: string; fixed?: object; reset?: boolean;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return <form className="form-stack" onSubmit={async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const values = Object.fromEntries(fields.map(item => [item.name, item.kind === "checkbox" ? data.has(item.name) :
      item.kind === "number" ? Number(data.get(item.name)) : String(data.get(item.name) ?? "")]));
    setBusy(true);
    setMessage("");
    try {
      const result = await postJson(path, { action, ...fixed, ...values });
      setMessage(result.message ?? "Saved.");
      if (reset) form.reset();
      if (result.url) window.location.assign(result.url);
      else router.refresh();
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); }
  }}>{fields.map(item => item.kind === "checkbox" ?
    <label key={item.name} className="checkbox-label"><input type="checkbox" name={item.name} defaultChecked={item.value === true} required={!item.optional}/>{item.label}</label> :
    <label key={item.name}>{item.label}{item.kind === "long" ? <textarea name={item.name} defaultValue={String(item.value ?? "")} required={!item.optional} minLength={item.minimum} maxLength={item.maximum}/> :
      item.kind === "select" ? <select name={item.name} defaultValue={String(item.value ?? "")} required={!item.optional}>{item.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> :
      <input name={item.name} type={item.kind ?? "text"} defaultValue={String(item.value ?? "")} required={!item.optional} minLength={item.kind === "number" ? undefined : item.minimum} maxLength={item.kind === "number" ? undefined : item.maximum} min={item.kind === "number" ? item.minimum : undefined} max={item.kind === "number" ? item.maximum : undefined}/>}</label>)}
    <button className="button button-small" disabled={busy}>{busy ? "Working…" : label}</button>{message && <p className="notice" role="status">{message}</p>}
  </form>;
}
