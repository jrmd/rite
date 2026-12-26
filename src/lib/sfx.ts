// Subtle tactile WebAudio synth inspired by blood-lang.org's sound effects toggle

let audioCtx: AudioContext | null = null
let muted = true

const STORAGE_KEY = 'blood-academy-sfx-muted'

try {
  const saved = localStorage.getItem(STORAGE_KEY)
  muted = saved === null ? true : saved === '1'
} catch {
  muted = true
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || muted) return null
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    audioCtx = new Ctor()
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume()
  }
  return audioCtx
}

export function isSfxMuted(): boolean {
  return muted
}

export function setSfxMuted(next: boolean): void {
  muted = next
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
  } catch {
    // ignore storage errors
  }
  if (!next) {
    playTick()
  }
}

export function playTick(): void {
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(620, now)
  osc.frequency.exponentialRampToValueAtTime(180, now + 0.032)
  gain.gain.setValueAtTime(0.038, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + 0.04)
}

export function playComplete(): void {
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime
  const notes = [392, 523.25, 659.25]
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now + i * 0.055)
    gain.gain.setValueAtTime(0.0001, now + i * 0.055)
    gain.gain.linearRampToValueAtTime(0.045, now + i * 0.055 + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.24)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + i * 0.055)
    osc.stop(now + i * 0.055 + 0.26)
  })
}

export function playError(): void {
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(160, now)
  osc.frequency.exponentialRampToValueAtTime(92, now + 0.12)
  gain.gain.setValueAtTime(0.032, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + 0.15)
}

export function playPulse(freq = 220, duration = 0.08): void {
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(freq, now)
  osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + duration)
  gain.gain.setValueAtTime(0.02, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.01)
}
