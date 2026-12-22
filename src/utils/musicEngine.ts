import type { MusicTrackId } from '../types';

/**
 * Pure Web Audio API ambient melody generator for slideshows.
 * Produces warm, nostalgic instrumental music with zero external audio dependencies.
 */
class AmbientMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private currentTrack: MusicTrackId = 'silent';
  private volume = 0.45;
  private playing = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.25;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.28, this.ctx.currentTime, 0.08);
    }
  }

  public start(track: MusicTrackId, volume: number) {
    this.stop();
    this.currentTrack = track;
    this.volume = volume;
    if (track === 'silent') return;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.masterGain.gain.setValueAtTime(this.volume * 0.28, ctx.currentTime);
    this.playing = true;
    this.step = 0;

    const tempoMs = track === 'friendship_waltz' ? 520 : track === 'evening_breeze' ? 880 : 620;
    this.playStep();
    this.timer = window.setInterval(() => {
      if (this.playing) this.playStep();
    }, tempoMs);
  }

  public stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private playTone(freq: number, duration: number, type: OscillatorType, gainAmt: number, delay = 0) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'triangle' ? 1600 : 1100, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gainAmt, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private playStep() {
    if (this.currentTrack === 'golden_nostalgia') {
      // Warm piano-like C major / A minor / F major / G major nostalgic arpeggio
      const chords = [
        [261.63, 329.63, 392.0, 523.25], // C
        [220.0, 261.63, 329.63, 440.0],  // Am
        [174.61, 220.0, 261.63, 349.23], // F
        [196.0, 246.94, 293.66, 392.0],  // G
      ];
      const chord = chords[Math.floor(this.step / 4) % chords.length];
      const note = chord[this.step % 4];
      this.playTone(note, 2.2, 'triangle', 0.42);
      if (this.step % 4 === 0) {
        this.playTone(chord[0] / 2, 3.2, 'sine', 0.35);
      }
      if (this.step % 8 === 6) {
        this.playTone(note * 1.5, 1.8, 'sine', 0.16, 0.25);
      }
    } else if (this.currentTrack === 'friendship_waltz') {
      // Gentle music-box waltz in G major
      const melody = [
        392.0, 493.88, 587.33,
        659.25, 587.33, 493.88,
        523.25, 392.0, 440.0,
        493.88, 587.33, 783.99,
      ];
      const bass = [196.0, 164.81, 130.81, 146.83];
      const note = melody[this.step % melody.length];
      this.playTone(note, 1.6, 'sine', 0.35);
      if (this.step % 3 === 0) {
        const b = bass[Math.floor(this.step / 3) % bass.length];
        this.playTone(b, 2.0, 'triangle', 0.28);
      }
    } else if (this.currentTrack === 'evening_breeze') {
      // Dreamy F major warm pad chords with soft chimes
      const pads = [
        [174.61, 261.63, 329.63, 440.0], // Fmaj7
        [220.0, 261.63, 329.63, 392.0],  // Am7
        [233.08, 293.66, 349.23, 440.0], // Bbmaj7
        [196.0, 261.63, 329.63, 392.0],  // C/G
      ];
      const chord = pads[Math.floor(this.step / 2) % pads.length];
      if (this.step % 2 === 0) {
        chord.forEach((freq, i) => {
          this.playTone(freq, 3.6, 'sine', 0.16, i * 0.12);
        });
      } else {
        this.playTone(chord[3] * 2, 2.1, 'sine', 0.12);
      }
    }
    this.step += 1;
  }
}

export const musicEngine = new AmbientMusicEngine();
