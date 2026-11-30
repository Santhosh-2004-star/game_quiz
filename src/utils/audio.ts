// Procedural Web Audio API sound synthesizer — zero external audio file dependencies.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = localStorage.getItem('lorebound_muted') === '1';
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      localStorage.setItem('lorebound_muted', next ? '1' : '0');
    }
  }

  private tone(freq: number, duration: number, type: OscillatorType, volume: number, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSelect(): void {
    this.tone(420, 0.07, 'triangle', 0.08);
  }

  playCorrect(streak: number): void {
    const base = 440 + Math.min(streak, 8) * 32;
    this.tone(base, 0.14, 'triangle', 0.12, 0);
    this.tone(base * 1.25, 0.18, 'sine', 0.12, 0.07);
    if (streak >= 3) {
      this.tone(base * 1.5, 0.24, 'sine', 0.11, 0.14);
    }
  }

  playWrong(): void {
    this.tone(210, 0.16, 'sawtooth', 0.08, 0);
    this.tone(155, 0.24, 'sawtooth', 0.08, 0.09);
  }

  playLifeline(): void {
    this.tone(587.33, 0.1, 'sine', 0.1, 0);
    this.tone(880, 0.16, 'triangle', 0.1, 0.07);
  }

  playTick(): void {
    this.tone(760, 0.045, 'square', 0.035);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.11, idx * 0.09);
    });
  }

  playUnlock(): void {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      this.tone(n, 0.24, 'sine', 0.12, idx * 0.08);
    });
  }
}

export const soundEngine = new SoundEngine();
