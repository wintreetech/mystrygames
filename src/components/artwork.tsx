import type { CSSProperties } from "react";
import Image from "next/image";
import {
  Archive, AudioLines, BookOpen, Castle, Clock3, Compass, DoorClosed, FileText, Gem, Image as Portrait,
  KeyRound, LockKeyhole, Map, Mountain, Music2, Orbit, Phone, Radio, Satellite, ScanFace, Sun, TrainFront, Waves,
} from "lucide-react";
import type { PublicCase } from "@/content/model";

const symbols = {
  diamond: Gem, door: DoorClosed, letter: FileText, frame: Portrait, safe: LockKeyhole, train: TrainFront, book: BookOpen,
  clock: Clock3, sun: Sun, key: KeyRound, radio: Radio, orbit: Orbit, phone: Phone, mask: ScanFace, mansion: Castle,
  music: Music2, wave: AudioLines, station: Satellite, island: Waves, archive: Archive, mountain: Mountain, compass: Compass, map: Map,
};

const photographs: Record<string, { src: string; alt: string }> = {
  "the-midnight-heist": { src: "/case-covers/the-midnight-heist.webp", alt: "The red diamond in a lit display at the Ashcombe Museum" },
  "room-307": { src: "/case-covers/room-307.webp", alt: "A hotel room at the end of a storm-darkened corridor" },
  "the-silent-letter": { src: "/case-covers/the-silent-letter.webp", alt: "A sealed old letter on a bookseller’s desk" },
};

export function Cover({ item, priority = false }: { item: PublicCase; priority?: boolean }) {
  if (item.coverAsset) return <div className="cover cover-photo"><Image unoptimized src={`/api/media/cover/${item.coverAsset}`} alt={`Cover for ${item.title}`} fill loading={priority ? "eager" : "lazy"}/></div>;
  const photograph = photographs[item.slug];
  if (photograph) return <div className={`cover cover-photo cover-${item.artwork}`}>
    <Image src={photograph.src} alt={photograph.alt} fill loading={priority ? "eager" : "lazy"} sizes="(max-width: 640px) 100vw, (max-width: 1100px) 45vw, 560px"/>
  </div>;
  const Icon = symbols[item.artwork];
  const offset = Number(item.code.slice(3));
  const accent = offset % 2 ? item.accent : ["#8EA9BA", "#B1838E", "#778F86"][offset % 3];
  return <div className="cover cover-drawn" style={{ "--art": accent, "--tilt": `${offset % 7 * 6 - 18}deg` } as CSSProperties} role="img" aria-label={`Illustrated case file for ${item.title}`}>
    <div className="cover-lines"/>
    <svg className="cover-field" viewBox="0 0 500 280" fill="none" aria-hidden="true">
      <path d="M17 36V17h19m428 0h19v19M17 244v19h19m428 0h19v-19" stroke="currentColor" strokeOpacity=".55"/>
      <path d="M78 140h344M250 36v208M140 29l220 222M140 251 360 29" stroke="currentColor" strokeOpacity=".18" strokeDasharray="2 7"/>
      {[55, 77, 104].map(radius => <circle key={radius} cx="250" cy="140" r={radius} stroke="currentColor" strokeOpacity=".25"/>)}
      {Array.from({ length: 18 }, (_, i) => <circle key={i} cx={34 + ((i * 71 + offset * 19) % 425)} cy={30 + ((i * 47 + offset * 13) % 220)} r={i % 4 ? 1 : 2} fill="currentColor" opacity=".35"/>)}
      <path d="m250 20 120 120-120 120-120-120L250 20Z" stroke="currentColor" strokeOpacity=".18"/>
    </svg>
    <Icon className="cover-emblem" size={85} strokeWidth={1} aria-hidden="true"/>
    <span className="cover-index">{item.code}</span>
  </div>;
}
