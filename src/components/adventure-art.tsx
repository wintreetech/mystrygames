import { BookOpen, Camera, CircleDot, Clock3, Compass, FileText, Fingerprint, Gem, Image as Picture, KeyRound, Mail, Map, Music, Radio, ScrollText, Ticket, Volume2 } from "lucide-react";
import Image from "next/image";
import { createElement, type CSSProperties } from "react";

export const scenes: Record<string, string> = {
  "the-midnight-heist":"museum", "room-307":"hotel", "the-silent-letter":"bookshop", "the-missing-professor":"professor",
  "the-forgotten-mansion":"mansion", "operation-black-cipher":"radio", "the-last-passenger":"carriage", "the-stolen-portrait":"gallery",
  "the-clockmakers-secret":"clock", "the-lost-expedition":"refuge", "echoes-of-tomorrow":"weather","the-hidden-library":"hidden-courtyard",
  "project-eclipse":"laboratory", "the-empty-safe":"vault", "the-unknown-caller":"sound","the-phantom-train":"platform",
  "secrets-beneath-cairo":"temple","the-vanishing-island":"island","the-broken-compass":"ford","the-secret-orchestra":"orchestra",
  "station-zero":"station","the-identity-puzzle":"reading-hall","the-glass-key":"optics","the-seventh-door":"cedar",
  "the-final-archive":"archive-hall","the-first-clue":"reading-room-after-close","the-map-without-north":"island",
};

export function sceneSource(slug: string, asset?: string) {
  if (asset) return `/api/media/cover/${asset}`;
  const location = scenes[slug] ?? "reading-hall";
  return bundledScene(location);
}

function bundledScene(location: string) {
  // Give the restored artwork a distinct URL from the old optimized crops.
  return `/adventure/scenes/${location}.webp?v=field`;
}

const alternateLocations: Record<string, [asset: string, name: string]> = {
  "the-midnight-heist": ["museum-loading-passage", "Ashcombe Museum loading passage"],
  "the-forgotten-mansion": ["mansion-attic", "Mansion attic"],
  "secrets-beneath-cairo": ["cairo-passage", "Underground observatory passage"],
  "the-lost-expedition": ["mountain-camp", "The old expedition camp"],
  "station-zero": ["station-dock", "Station Zero docking bay"],
  "the-final-archive": ["archive-vault", "The cross-reference room"],
};

export function playLocation(slug: string, stage: number, name: string, asset?: string) {
  if (asset) return { name, src: sceneSource(slug, asset) };
  const alternate = alternateLocations[slug];
  if (alternate && stage >= 2) return { name: alternate[1], src: bundledScene(alternate[0]) };
  if (slug === "the-midnight-heist") return { name, src: bundledScene("museum-after-hours") };
  return { name, src: sceneSource(slug) };
}

export type Expression = "welcome" | "thinking" | "curious" | "surprised" | "concerned" | "encouraging" | "celebrating" | "listening";
export function Morgan({ expression = "welcome", className = "" }: { expression?: Expression; className?: string }) {
  return <Image className={`morgan ${className}`} src={`/adventure/morgan/${expression}.webp`} alt={`Detective Morgan, ${expression}`} width={240} height={240}/>;
}

export function MorganLine({ children, expression = "curious" }: { children: React.ReactNode; expression?: Expression }) {
  return <aside className="morgan-line"><Morgan expression={expression}/><div><strong>Detective Morgan</strong><p>{children}</p></div></aside>;
}

const illustrated: Record<string, string> = { "the-first-clue": "tutorial", "the-midnight-heist": "heist", "room-307": "hotel", "the-silent-letter": "letter", "the-missing-professor": "professor" };
const skins = ["#cb9068","#81513c","#e1a982","#ae6b51","#f1bd9b","#9a654d"];
const textiles = ["#3f645d","#8c5254","#373d56","#a47648","#525b42","#595047","#3c6074","#9b6b75"];
const hairs = ["#342728","#694332","#1f2a33","#423730","#a39a87","#8d4e39"];
const shapes = [
  "M34 52Q24 30 43 23Q63 13 77 29Q87 40 74 58L69 39Q54 43 41 37Z",
  "M36 53Q22 29 43 21Q67 19 76 29Q84 42 73 63L70 44Q57 35 44 41Z",
  "M31 57Q25 50 25 34Q32 16 56 18Q79 20 83 37L79 60H73L72 38Q56 45 39 39L37 60Z",
  "M32 51Q21 37 29 24Q32 18 42 22Q46 12 56 19Q66 13 74 23Q85 25 84 40L75 59L70 39Q58 45 42 37Z",
  "M38 47Q25 31 43 23Q74 17 78 43L75 57L71 41Q61 41 53 31Q49 40 38 47Z",
];
export function WitnessPortrait({ slug, person }: { slug: string; person: { id: string; name: string; portrait?: string } }) {
  if (person.portrait) return <Image className="witness-art" src={`/api/media/cover/${person.portrait}`} alt={person.name} width={120} height={120} unoptimized/>;
  const index = ["witness-1", "witness-2", "witness-3", ...(slug === "the-midnight-heist" ? ["witness-4"] : [])].indexOf(person.id);
  const prefix = illustrated[slug];
  if (prefix && index !== -1) return <Image className="witness-art" src={`/adventure/portraits/${prefix}-${index + 1}.webp`} alt="" width={160} height={160}/>;
  const seed = [...person.name].reduce((sum, letter) => Math.imul(sum, 31) + letter.charCodeAt(0), 9) >>> 0;
  const hair = hairs[seed % hairs.length];
  const skin = skins[(seed >>> 3) % skins.length];
  const coat = textiles[(seed >>> 6) % textiles.length];
  const jacket = (seed >>> 11) % 3;
  return <svg className="witness-art" viewBox="0 0 110 110" role="img" aria-label={`Illustration of ${person.name}`}>
    <rect width="110" height="110" fill={`hsl(${seed % 360} 22% 77%)`}/>
    <circle cx="55" cy="49" r="40" fill="#f6edda" opacity=".32"/>
    <path d="M8 110Q13 81 47 77L66 76Q95 84 103 110Z" fill={coat}/>
    <path d="M46 66H65L66 82Q56 94 44 81Z" fill={skin}/>
    <path d={jacket === 0 ? "M39 81L54 110L73 81L64 77L54 90L45 77Z" : jacket === 1 ? "M39 80L47 110H64L72 81L54 91Z" : "M39 83L53 96L74 83L63 78L55 87L47 77Z"} fill={jacket === 1 ? "#d8c8a7" : "#f5e5ca"}/>
    <path d="M35 42Q31 54 37 61Q39 75 53 78Q70 75 73 60Q79 58 77 49Q72 28 54 26Q36 27 35 42Z" fill={skin} stroke="#463027" strokeOpacity=".2"/>
    <path d={shapes[(seed >>> 8) % shapes.length]} fill={hair}/>
    <path d="M44 53h5m12 0h5" stroke="#282524" strokeWidth="2" strokeLinecap="round"/>
    <path d="M55 55l-2 8h4m-8 5q6 4 12 0" stroke="#472e24" strokeOpacity=".85" strokeLinecap="round" fill="none"/>
    {seed % 4 === 0 && <path d="M39 50h13v8H39zm19 0h13v8H58zm-6 3h6" fill="none" stroke="#412f25" strokeWidth="1.4"/>}
    {seed % 4 === 1 && <path d="M41 70q13 5 28-2l-4 7q-12 10-21-1Z" fill={hair} fillOpacity=".65"/>}
    {seed % 4 === 2 && <circle cx="74" cy="64" r="3" fill="#bd9559"/>}
    <path d="M4 16V4h12m78 0h12v12M4 94v12h12m78 0h12V94" stroke="#665137" strokeOpacity=".6" fill="none"/>
  </svg>;
}

export function clueIcon(title: string, kind: string) {
  const text = title.toLowerCase();
  if (/map|floor plan|sketch|bearing|route/.test(text)) return Map;
  if (/key|lock/.test(text)) return KeyRound;
  if (/diamond|silver pin|jewel|gem/.test(text)) return Gem;
  if (/photograph|camera|frame|picture/.test(text)) return Camera;
  if (/print|impression|fingerprint|stamp/.test(text)) return Fingerprint;
  if (/ticket|slip|receipt/.test(text)) return Ticket;
  if (/clock|timestamp|timeline/.test(text)) return Clock3;
  if (/letter|message|envelope/.test(text)) return Mail;
  if (/radio|signal/.test(text)) return Radio;
  if (/audio|tape|transcript|call/.test(text)) return Volume2;
  if (/score|tone|orchestra/.test(text)) return Music;
  if (/compass/.test(text)) return Compass;
  if (/register|book|log/.test(text)) return BookOpen;
  if (/Photograph/.test(kind)) return Picture;
  if (/Document/.test(kind)) return ScrollText;
  return kind === "Object" ? CircleDot : FileText;
}

export function EvidenceIllustration({ title, kind, art }: { title: string; kind: string; art?: string }) {
  const n = [...title].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 0);
  const swatches = ["#426861","#8a4c56","#866140","#4e5672","#526148"];
  return <div className="evidence-object" style={{ "--object-ink": swatches[n % swatches.length], "--object-turn": `${n % 9 - 4}deg` } as CSSProperties} role="img" aria-label={`Illustrated evidence: ${title}`}>
    {art ? <Image src={art} alt={title} width={480} height={300} unoptimized/> : <svg viewBox="0 0 360 205" aria-hidden="true" fill="none">
      <ellipse cx="180" cy="173" rx="110" ry="19" fill="#392718" opacity=".2"/>
      <path className="evidence-sheet" d="M80 35h197v136H80z" fill="#dbbf93" stroke="#9a7950" strokeWidth="2"/>
      <path d="M94 47h174v112H94z" fill="#fff1d1" stroke="#b39669"/>
      <path d="M109 63h30m82 0h31M109 143h29m85 0h30M129 79h23m57 0h20M130 128h24m50 0h26" stroke="#ac8659" strokeOpacity=".65" strokeWidth="2"/>
      <circle cx="180" cy="102" r="43" stroke="currentColor" strokeOpacity=".45" strokeDasharray="3 6"/>
      {createElement(clueIcon(title, kind), { x: 153, y: 75, width: 54, height: 54, strokeWidth: 1.35 })}
      <path d="M271 38l14 14v110l-14 9z" fill="#c6a477" opacity=".52"/>
    </svg>}
  </div>;
}
