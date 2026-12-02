"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const key = "mv-investigation-sound";
const cues = {
  paper: { volume: .14, duration: .19, pitches: [] },
  pin: { volume: .2, duration: .13, pitches: [245] },
  found: { volume: .12, duration: .3, pitches: [392, 523] },
  move: { volume: .13, duration: .23, pitches: [196, 261] },
  retry: { volume: .11, duration: .24, pitches: [230, 185] },
  solved: { volume: .11, duration: .75, pitches: [262, 330, 392, 523] },
};

export function useSceneSound() {
  const [enabled, setEnabled] = useState(true);
  const context = useRef<AudioContext | null>(null);
  const muted = useRef(false);
  useEffect(() => {
    try { muted.current = localStorage.getItem(key) === "off"; } catch { /* Play with the session preference. */ }
    queueMicrotask(() => setEnabled(!muted.current));
    return () => { if (context.current) { void context.current.close(); context.current = null; } };
  }, []);

  const prepare = useCallback(() => {
    if (muted.current || typeof AudioContext === "undefined") return null;
    try {
      const audio = context.current ??= new AudioContext();
      if (audio.state === "suspended") void audio.resume().catch(() => undefined);
      return audio;
    } catch { return null; }
  }, []);

  const playSound = useCallback((name: keyof typeof cues) => {
    const audio = prepare();
    if (!audio) return;
    const { pitches, duration, volume } = cues[name];
    const now = audio.currentTime;
    if (!pitches.length || name === "pin") {
      const seconds = name === "pin" ? .045 : duration;
      const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * seconds), audio.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 2);
      const noise = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      noise.buffer = buffer;
      filter.type = "bandpass";
      filter.frequency.value = name === "pin" ? 1100 : 1950;
      gain.gain.value = volume;
      noise.connect(filter).connect(gain).connect(audio.destination);
      noise.start(now);
    }
    pitches.forEach((pitch, index) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = now + index * duration / (pitches.length + 1);
      oscillator.type = "triangle";
      oscillator.frequency.value = pitch;
      gain.gain.setValueAtTime(.001, start);
      gain.gain.exponentialRampToValueAtTime(volume * .22, start + .025);
      gain.gain.exponentialRampToValueAtTime(.001, start + duration * .65);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration * .7);
    });
  }, [prepare]);

  function toggleSound() {
    muted.current = !muted.current;
    setEnabled(!muted.current);
    try { localStorage.setItem(key, muted.current ? "off" : "on"); } catch { /* Keep the current preference. */ }
    if (muted.current && context.current?.state === "running") void context.current.suspend().catch(() => undefined);
    if (!muted.current) playSound("pin");
  }

  return { enabled, prepare, playSound, toggleSound };
}
