/* Lightweight opt-in Web Audio synthesizer for Cerberus UI telemetry.
   Zero external audio files; muted by default until the operator toggles sound on in TopBar. */

const STORAGE_KEY = 'cerberus.audio.enabled';

let ctx: AudioContext | null = null;
let enabled = false;

try {
  enabled = localStorage.getItem(STORAGE_KEY) === '1';
} catch {
  enabled = false;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!ctx) ctx = new AudioCtor();
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function playTone(freq: number, startOffset: number, duration: number, gainPeak: number, type: OscillatorType = 'sine'): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + startOffset;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function isAudioEnabled(): boolean {
  return enabled;
}

export function setAudioEnabled(next: boolean): boolean {
  enabled = Boolean(next);
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage quota/privacy errors
  }
  if (enabled) {
    // Subtle confirmation tick on unmute
    playTone(261.63, 0, 0.14, 0.04, 'sine');
  }
  return enabled;
}

export function playApprovalChime(): void {
  if (!enabled) return;
  playTone(293.66, 0, 0.22, 0.06, 'triangle');
  playTone(369.99, 0.11, 0.28, 0.055, 'sine');
}

export function playRunEndChime(): void {
  if (!enabled) return;
  playTone(220.0, 0, 0.2, 0.045, 'sine');
  playTone(329.63, 0.1, 0.28, 0.04, 'sine');
}

export function playErrorChime(): void {
  if (!enabled) return;
  playTone(196.0, 0, 0.24, 0.06, 'triangle');
  playTone(130.81, 0.13, 0.32, 0.055, 'sine');
}

/** Subtle rising harmonic chime when a workstation bay activates (idle -> streaming). */
export function playBayActivateChime(): void {
  if (!enabled) return;
  playTone(440.0, 0, 0.16, 0.036, 'sine');
  playTone(659.25, 0.07, 0.22, 0.03, 'sine');
}

/** Crisp filtered noise whoosh when a dossier handoff or outbox delivery starts. */
export function playHandoffWhoosh(): void {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const duration = 0.24;
  const sampleCount = Math.floor(c.sampleRate * duration);
  const buffer = c.createBuffer(1, sampleCount, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = c.createBufferSource();
  src.buffer = buffer;

  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(2.4, c.currentTime);
  filter.frequency.setValueAtTime(340, c.currentTime);
  filter.frequency.exponentialRampToValueAtTime(1450, c.currentTime + 0.11);
  filter.frequency.exponentialRampToValueAtTime(520, c.currentTime + duration);

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.045, c.currentTime + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start();
  src.stop(c.currentTime + duration + 0.02);
}
