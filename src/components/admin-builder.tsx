"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { categories, type CaseDraft } from "@/content/model";
import { postJson } from "./site-controls";
import { CaseFields } from "./case-fields";

const sections = [
  ["chapters", "Chapters and scenes"], ["evidence", "Evidence and dependencies"], ["characters","Suspects and branching dialogue"],
  ["puzzles","Puzzles and answers"], ["timeline","Timeline events in chronological order"], ["deduction","Final deduction and solution"],
] as const;

export function CaseBuilder({ initial, caseId }: { initial?: CaseDraft; caseId?: string }) {
  const [feedback, setFeedback] = useState("");
  const [working, setWorking] = useState(false);
  const [preview, setPreview] = useState(false);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [briefing, setBriefing] = useState(initial?.opening ?? "");
  const [cover, setCover] = useState(initial?.coverAsset ?? "");
  const [uploaded, setUploaded] = useState("");
  const router = useRouter();
  async function upload(file: File, kind: "cover" | "exhibit") {
    setWorking(true);
    setFeedback("");
    try {
      const response = await fetch(`/api/admin/assets?kind=${kind}`, { method: "POST", headers: { "Content-Type": file.type }, body: file });
      const result = await response.json() as { key?: string; error?: string };
      if (!response.ok || !result.key) throw new Error(result.error ?? "Upload failed.");
      if (kind === "cover") setCover(result.key);
      else setUploaded(result.key);
      setFeedback("Image uploaded.");
    } catch (error) { setFeedback((error as Error).message); }
    finally { setWorking(false); }
  }
  return <form className="admin-builder" onSubmit={async event => {
    event.preventDefault();
    const trigger = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const action = trigger?.value ?? "validate";
    const fields = new FormData(event.currentTarget);
    setWorking(true);
    setFeedback("");
    try {
      const definition = Object.fromEntries([...fields].filter(([key, value]) => key !== "coverAsset" || value).map(([key, value]) => {
        if (key === "minutes" || key === "age" || key === "xp") return [key, Number(value)];
        if (sections.some(([section]) => section === key)) {
          try { return [key, JSON.parse(String(value)) as unknown]; }
          catch { throw new Error(`Correct the JSON in ${sections.find(([section]) => section === key)?.[1]}.`); }
        }
        return [key, value];
      }));
      const result = await postJson("/api/admin", action === "validate" ? { action: "case-validate", definition } :
        { action: "case-save", id: caseId, publish: action === "publish", definition });
      setFeedback(result.message ?? "Saved.");
      if (result.url) router.push(result.url);
      router.refresh();
    } catch (error) { setFeedback((error as Error).message); }
    finally { setWorking(false); }
  }}>
    <div className="admin-fields">
      <label>Case title<input name="title" value={title} onChange={event => setTitle(event.target.value)} required/></label>
      <label>URL slug<input name="slug" defaultValue={initial?.slug} readOnly={Boolean(caseId)} placeholder="an-original-case" required pattern="[a-z0-9]+(-[a-z0-9]+)*"/></label>
      <label>Case number<input name="code" pattern="MV-[0-9]{3}" defaultValue={initial?.code} readOnly={Boolean(caseId)} placeholder="MV-026" required/></label>
      <label>Category<select name="category" defaultValue={initial?.category}>{categories.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
      <label>Difficulty<select name="difficulty" defaultValue={initial?.difficulty}>{["Beginner","Intermediate","Advanced","Expert"].map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Access type<select name="tier" defaultValue={initial?.tier === "free" ? "free" : "standard"}><option value="standard">Credit adventure</option><option value="free">Free tutorial</option></select></label>
      <label>Estimated minutes<input name="minutes" type="number" defaultValue={initial?.minutes ?? 15} required min={3} max={180}/></label>
      <label>Age suitability<input name="age" type="number" defaultValue={initial?.age ?? 13} required min={13} max={18}/></label>
      <label>Experience points<input name="xp" type="number" defaultValue={initial?.xp ?? 200} min={0} max={1000} required/></label>
      <label>Completion badge<input name="badge" defaultValue={initial?.badge} required/></label>
      <label>Visual accent<input name="accent" type="color" defaultValue={initial?.accent ?? "#c9a66b"} required/></label>
      <label>Default illustration<select name="artwork" defaultValue={initial?.artwork ?? "archive"}>{["diamond","door","letter","frame","safe","train","book","clock","sun","key","radio","orbit","phone","mask","mansion","music","wave","station","island","archive","mountain","compass","map"].map(item => <option key={item}>{item}</option>)}</select></label>
    </div>
    <label>Catalog synopsis<textarea name="synopsis" defaultValue={initial?.synopsis} required/></label>
    <label>Opening briefing<textarea name="opening" value={briefing} onChange={event => setBriefing(event.target.value)} required/></label>
    <div className="admin-fields">
      <label>Upload cover image<input type="file" disabled={working} accept="image/webp,image/png,image/jpeg" onChange={event => {
        const file = event.target.files?.[0]; if (file) void upload(file, "cover");
      }}/></label><label>Cover asset ID<input name="coverAsset" value={cover} onChange={event => setCover(event.target.value)} placeholder="Optional"/></label>
      <label>Upload evidence image<input type="file" disabled={working} accept="image/webp,image/png,image/jpeg" onChange={event => {
        const file = event.target.files?.[0]; if (file) void upload(file, "exhibit");
      }}/></label>
    </div>
    {uploaded && <label>Evidence image ID to paste into the exhibit’s imageAsset field<input readOnly value={uploaded}/></label>}
    {sections.map(([name, label]) => <CaseFields name={name} label={label} key={name} initial={initial?.[name]}/>)}
    <div className="actions"><button className="subtle-btn" type="button" aria-expanded={preview} onClick={() => setPreview(!preview)}>Preview briefing</button>
      <button className="subtle-btn" value="validate" disabled={working}>Validate</button><button className="button button-outline" value="save" disabled={working}>Save draft</button><button className="button" value="publish" disabled={working}>Publish version</button></div>
    {preview && <section className="briefing-paper"><h3>{title}</h3><p>{briefing}</p></section>}
    {feedback && <p className="notice" role="status">{feedback}</p>}
  </form>;
}
