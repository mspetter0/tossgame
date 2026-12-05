/**
 * Web Audio API 기반 사운드 엔진.
 * 외부 음원 파일 없이 오실레이터로 BGM/효과음을 합성해 번들을 가볍게 유지한다.
 * - 사용자가 직접 On/Off 할 수 있고 설정은 프로필에 저장된다.
 * - visibilitychange / pagehide 에서 즉시 정지하고, 복귀하면 재개한다.
 */

export type Sfx =
  | 'tap'
  | 'correct'
  | 'wrong'
  | 'combo'
  | 'stage'
  | 'tick'
  | 'start'
  | 'shield'
  | 'finish'
  | 'coin';

type Mood = 'home' | 'play' | 'result';

const SCALE = [440, 523.25, 587.33, 659.25, 783.99, 880];
const MELODY: Array<number | null> = [0, null, 2, 4, 3, null, 2, null, 0, null, 4, 5, 4, null, 2, null];
const BASS = [110, 110, 130.81, 130.81, 98, 98, 146.83, 146.83];

class SoundEngine {
  enabled = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private timer: number | null = null;
  private nextAt = 0;
  private step = 0;
  private mood: Mood = 'home';
  private musicWanted = false;
  private noiseBuffer: AudioBuffer | null = null;

  /** 사용자 제스처 안에서 호출해야 한다 (iOS/토스 웹뷰 자동재생 정책) */
  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(ctx.destination);

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.0;
      const musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 2400;
      this.musicBus.connect(musicFilter);
      musicFilter.connect(this.master);

      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.55;
      this.sfxBus.connect(this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.musicWanted) this.startMusic();
  }

  setEnabled(value: boolean): void {
    this.enabled = value;
    if (!value) {
      this.stopMusic();
      if (this.ctx && this.sfxBus) this.sfxBus.gain.value = 0;
    } else {
      if (this.sfxBus) this.sfxBus.gain.value = 0.55;
      if (this.musicWanted) this.startMusic();
    }
  }

  setMood(mood: Mood): void {
    this.mood = mood;
    if (this.musicWanted) {
      this.stopMusic();
      this.startMusic();
    }
  }

  startMusic(mood: Mood = this.mood): void {
    this.musicWanted = true;
    this.mood = mood;
    if (!this.enabled || !this.ctx || !this.musicBus) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(this.mood === 'play' ? 0.3 : 0.24, this.ctx.currentTime, 0.4);
    if (this.timer != null) return;
    this.nextAt = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.timer = window.setInterval(() => this.scheduler(), 80);
  }

  stopMusic(): void {
    this.musicWanted = false;
    if (this.timer != null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    }
  }

  suspend(): void {
    this.stopMusic();
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.musicWanted) this.startMusic();
  }

  private scheduler(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const stepDur = this.mood === 'play' ? 0.26 : 0.32;
    while (this.nextAt < ctx.currentTime + 0.3) {
      this.scheduleStep(this.step, this.nextAt, stepDur);
      this.step = (this.step + 1) % MELODY.length;
      this.nextAt += stepDur;
    }
  }

  private scheduleStep(index: number, at: number, dur: number): void {
    if (!this.musicBus || !this.ctx) return;
    const note = MELODY[index];
    if (note != null) {
      const freq = SCALE[note];
      this.tone(freq, at, dur * 0.9, 0.055, 'triangle', this.musicBus);
    }
    if (index % 4 === 0) {
      const bass = BASS[(index / 4) % BASS.length];
      this.tone(bass, at, dur * 1.6, 0.07, 'sine', this.musicBus);
    }
  }

  private tone(
    freq: number,
    at: number,
    dur: number,
    peak: number,
    type: OscillatorType,
    dest: AudioNode,
    glideTo?: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, glideTo), at + dur);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  private noise(at: number, dur: number, peak: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.3);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    gain.gain.setValueAtTime(peak, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(at);
    src.stop(at + dur);
  }

  sfx(name: Sfx, intensity = 1): void {
    if (!this.enabled) return;
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const t = ctx.currentTime + 0.005;
    const bus = this.sfxBus;
    switch (name) {
      case 'tap':
        this.tone(660, t, 0.07, 0.12, 'sine', bus);
        break;
      case 'correct': {
        const base = 660 + Math.min(intensity, 6) * 30;
        this.tone(base, t, 0.09, 0.16, 'triangle', bus);
        this.tone(base * 1.5, t + 0.055, 0.13, 0.13, 'triangle', bus);
        break;
      }
      case 'wrong':
        this.tone(260, t, 0.16, 0.14, 'sawtooth', bus, 130);
        this.noise(t, 0.09, 0.05);
        break;
      case 'combo':
        this.tone(1046, t, 0.07, 0.1, 'sine', bus);
        this.tone(1568, t + 0.04, 0.09, 0.08, 'sine', bus);
        break;
      case 'stage':
        [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, t + i * 0.07, 0.24, 0.11, 'triangle', bus));
        break;
      case 'tick':
        this.tone(1250, t, 0.05, 0.07, 'square', bus);
        break;
      case 'start':
        [392, 523.25, 659.25, 880].forEach((f, i) => this.tone(f, t + i * 0.075, 0.3, 0.13, 'triangle', bus));
        break;
      case 'shield':
        this.tone(520, t, 0.3, 0.12, 'sine', bus, 1180);
        break;
      case 'finish':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.tone(f, t + i * 0.09, 0.7, 0.12, 'triangle', bus),
        );
        break;
      case 'coin':
        this.tone(1046.5, t, 0.08, 0.12, 'triangle', bus);
        this.tone(1568, t + 0.075, 0.16, 0.1, 'triangle', bus);
        break;
      default:
        break;
    }
  }
}

export const audio = new SoundEngine();
