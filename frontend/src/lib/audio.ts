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
