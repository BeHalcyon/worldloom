/**
 * Subtle Procedural Web Audio Tactile Soundscape (zero external audio files).
 * Gives Worldloom a refined tabletop-diorama tactile polish when toggled on.
 */
class Soundscape {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainVal: number, slideTo?: number) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public tick() {
    this.tone(420, 0.07, 'triangle', 0.035, 310);
  }

  public cardPlay() {
    this.tone(330, 0.14, 'sine', 0.06, 520);
    setTimeout(() => this.tone(520, 0.18, 'triangle', 0.05, 660), 60);
  }

  public whisper() {
    this.tone(620, 0.25, 'sine', 0.045, 440);
  }

  public crisis() {
    this.tone(190, 0.35, 'sawtooth', 0.05, 130);
  }

  public fork() {
    this.tone(440, 0.12, 'sine', 0.05, 554);
    setTimeout(() => this.tone(554, 0.16, 'sine', 0.05, 659), 75);
  }

  public shutter() {
    this.tone(900, 0.05, 'square', 0.04, 240);
  }
}

export const soundscape = new Soundscape();
