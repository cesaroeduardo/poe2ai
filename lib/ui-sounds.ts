"use client";

export type UiSoundKind = "click" | "tab" | "toggleOn" | "toggleOff" | "success" | "error";

const STORAGE_KEY = "luminarch_web_sound";

let audioCtx: AudioContext | null = null;
let enabled = true;
let initialized = false;

function initFromStorage() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "0" || saved === "false") enabled = false;
  } catch {
    // ignore
  }
}

export function isWebSoundsEnabled(): boolean {
  initFromStorage();
  return enabled;
}

export function setWebSoundsEnabled(next: boolean) {
  enabled = next;
  initialized = true;
  try {
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    // ignore
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => null);
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  opts: {
    type?: OscillatorType;
    startFreq: number;
    endFreq?: number;
    startTime: number;
    duration: number;
    gain: number;
  }
) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(opts.startFreq, opts.startTime);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.endFreq),
      opts.startTime + opts.duration
    );
  }

  amp.gain.setValueAtTime(0.0001, opts.startTime);
  amp.gain.exponentialRampToValueAtTime(opts.gain, opts.startTime + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(opts.startTime);
  osc.stop(opts.startTime + opts.duration + 0.01);
}

function playFilteredClick(
  ctx: AudioContext,
  now: number,
  freq = 2200,
  gain = 0.045,
  duration = 0.022
) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    const decay = Math.pow(1 - i / sampleCount, 3);
    data[i] = (Math.random() * 2 - 1) * decay;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(freq, now);
  filter.Q.setValueAtTime(2.2, now);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  src.start(now);
}

export function playWebUiSound(kind: UiSoundKind, force = false) {
  initFromStorage();
  if (!enabled && !force) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  switch (kind) {
    case "click":
      playFilteredClick(ctx, now, 2400, 0.04, 0.02);
      playTone(ctx, { type: "sine", startFreq: 560, endFreq: 280, startTime: now, duration: 0.024, gain: 0.03 });
      break;
    case "tab":
      playFilteredClick(ctx, now, 1900, 0.03, 0.018);
      playTone(ctx, { type: "triangle", startFreq: 460, endFreq: 680, startTime: now, duration: 0.038, gain: 0.032 });
      break;
    case "toggleOn":
      playTone(ctx, { type: "sine", startFreq: 480, endFreq: 760, startTime: now, duration: 0.045, gain: 0.04 });
      break;
    case "toggleOff":
      playTone(ctx, { type: "sine", startFreq: 540, endFreq: 320, startTime: now, duration: 0.042, gain: 0.035 });
      break;
    case "success":
      playTone(ctx, { type: "sine", startFreq: 660, endFreq: 660, startTime: now, duration: 0.07, gain: 0.038 });
      playTone(ctx, { type: "sine", startFreq: 880, endFreq: 920, startTime: now + 0.055, duration: 0.095, gain: 0.04 });
      break;
    case "error":
      playTone(ctx, { type: "triangle", startFreq: 240, endFreq: 190, startTime: now, duration: 0.06, gain: 0.045 });
      playTone(ctx, { type: "triangle", startFreq: 190, endFreq: 150, startTime: now + 0.065, duration: 0.08, gain: 0.04 });
      break;
  }
}
