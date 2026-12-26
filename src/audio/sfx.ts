import type { DropperId } from '../core/types';

interface ToneOptions {
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  slideTo?: number;
}

interface NoiseOptions {
  gain?: number;
  delay?: number;
  filterType?: BiquadFilterType;
  filterFrom?: number;
  filterTo?: number;
  q?: number;
}

interface AudioGlobalScope {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

/**
 * 纯 Web Audio API 程序化音效合成器。
 * 不依赖任何音频文件，首次用户手势时惰性创建 AudioContext；
 * 在无头环境、静音环境或不支持 AudioContext 的宿主中全部静默降级，绝不抛异常。
 */
export class SfxManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  playTap(): void {
    this.tone(620, 0.045, { type: 'square', gain: 0.032, slideTo: 820 });
  }

  playDrop(kind: DropperId | string): void {
    switch (kind) {
      case 'spark':
        this.tone(920, 0.05, { type: 'square', gain: 0.04, slideTo: 1280 });
        this.tone(1320, 0.08, { type: 'triangle', gain: 0.035, delay: 0.035 });
        break;
      case 'oil':
        this.tone(150, 0.2, { type: 'sawtooth', gain: 0.055, slideTo: 68 });
        this.noise(0.14, {
          gain: 0.035,
          filterType: 'bandpass',
          filterFrom: 420,
          filterTo: 180,
          q: 1.4,
        });
        break;
      case 'totem':
        this.tone(392, 0.12, { type: 'triangle', gain: 0.05 });
        this.tone(523, 0.1, { type: 'triangle', gain: 0.045, delay: 0.06 });
        this.tone(784, 0.18, { type: 'triangle', gain: 0.05, delay: 0.12 });
        break;
      case 'bolt':
        this.noise(0.18, {
          gain: 0.07,
          filterType: 'highpass',
          filterFrom: 1400,
          filterTo: 2200,
          q: 0.8,
        });
        this.tone(1400, 0.16, { type: 'square', gain: 0.045, slideTo: 180 });
        this.tone(90, 0.22, { type: 'sawtooth', gain: 0.05, slideTo: 45, delay: 0.02 });
        break;
      case 'bridge':
        this.tone(330, 0.06, { type: 'triangle', gain: 0.045 });
        this.tone(440, 0.08, { type: 'triangle', gain: 0.045, delay: 0.07 });
        this.noise(0.05, {
          gain: 0.025,
          filterType: 'bandpass',
          filterFrom: 900,
          filterTo: 600,
          q: 1.2,
          delay: 0.03,
        });
        break;
      case 'ghost_furnace':
        this.tone(300, 0.28, { type: 'sine', gain: 0.05, slideTo: 520 });
        this.tone(640, 0.22, { type: 'triangle', gain: 0.03, delay: 0.08, slideTo: 480 });
        break;
      case 'pie':
        this.tone(520, 0.09, { type: 'square', gain: 0.035, slideTo: 680 });
        this.tone(760, 0.1, { type: 'triangle', gain: 0.04, delay: 0.055 });
        break;
      case 'overdrive':
        this.tone(220, 0.18, { type: 'sawtooth', gain: 0.045, slideTo: 880 });
        this.tone(660, 0.08, { type: 'square', gain: 0.035, delay: 0.1 });
        break;
      case 'chill':
        this.tone(1200, 0.2, { type: 'sine', gain: 0.045, slideTo: 520 });
        this.tone(880, 0.1, { type: 'triangle', gain: 0.035, delay: 0.18 });
        break;
      case 'eraser':
        this.tone(440, 0.22, { type: 'sawtooth', gain: 0.045, slideTo: 110 });
        this.noise(0.2, {
          gain: 0.03,
          filterType: 'bandpass',
          filterFrom: 1200,
          filterTo: 320,
          q: 1.1,
        });
        break;
      default:
        this.tone(520, 0.08, { type: 'square', gain: 0.035, slideTo: 440 });
        break;
    }
  }

  playThunder(): void {
    this.noise(0.5, {
      gain: 0.09,
      filterType: 'lowpass',
      filterFrom: 700,
      filterTo: 90,
      q: 0.7,
    });
    this.noise(0.08, {
      gain: 0.055,
      filterType: 'highpass',
      filterFrom: 2200,
      filterTo: 3200,
      q: 0.8,
    });
    this.tone(72, 0.5, { type: 'sawtooth', gain: 0.06, slideTo: 38 });
  }

  playOrb(): void {
    this.tone(1046, 0.06, { type: 'triangle', gain: 0.038 });
    this.tone(1568, 0.13, { type: 'triangle', gain: 0.036, delay: 0.045 });
  }

  playCombo(): void {
    this.tone(523, 0.08, { type: 'triangle', gain: 0.045 });
    this.tone(659, 0.09, { type: 'triangle', gain: 0.045, delay: 0.055 });
    this.tone(1046, 0.18, { type: 'triangle', gain: 0.05, delay: 0.11 });
  }

  playAchievement(isChallenge: boolean): void {
    if (isChallenge) {
      this.tone(330, 0.12, { type: 'square', gain: 0.045 });
      this.tone(415, 0.12, { type: 'square', gain: 0.045, delay: 0.1 });
      this.tone(494, 0.12, { type: 'square', gain: 0.045, delay: 0.2 });
      this.tone(659, 0.32, { type: 'triangle', gain: 0.055, delay: 0.3 });
      this.noise(0.12, {
        gain: 0.03,
        filterType: 'highpass',
        filterFrom: 1800,
        filterTo: 2600,
        q: 0.7,
        delay: 0.3,
      });
    } else {
      this.tone(523, 0.085, { type: 'triangle', gain: 0.045 });
      this.tone(659, 0.085, { type: 'triangle', gain: 0.045, delay: 0.075 });
      this.tone(784, 0.085, { type: 'triangle', gain: 0.045, delay: 0.15 });
      this.tone(1047, 0.22, { type: 'triangle', gain: 0.05, delay: 0.225 });
    }
  }

  playLawPick(): void {
    this.tone(440, 0.07, { type: 'triangle', gain: 0.045, slideTo: 560 });
    this.tone(660, 0.13, { type: 'triangle', gain: 0.045, delay: 0.06 });
  }

  playEraUp(): void {
    const notes = [392, 523, 659, 784, 1047];
    notes.forEach((freq, index) => {
      this.tone(freq, 0.13, {
        type: index === notes.length - 1 ? 'triangle' : 'square',
        gain: index === notes.length - 1 ? 0.05 : 0.035,
        delay: index * 0.105,
      });
    });
  }

  playGlassCrack(): void {
    this.noise(0.07, {
      gain: 0.085,
      filterType: 'highpass',
      filterFrom: 1900,
      filterTo: 2800,
      q: 0.9,
    });
    this.tone(2040, 0.11, { type: 'square', gain: 0.036, slideTo: 860 });
    this.tone(120, 0.16, { type: 'sine', gain: 0.05, slideTo: 70, delay: 0.01 });
  }

  playAlarm(): void {
    this.tone(880, 0.1, { type: 'square', gain: 0.038 });
    this.tone(660, 0.1, { type: 'square', gain: 0.038, delay: 0.13 });
    this.tone(880, 0.1, { type: 'square', gain: 0.038, delay: 0.26 });
    this.tone(660, 0.14, { type: 'square', gain: 0.038, delay: 0.39 });
  }

  playErase(): void {
    this.tone(520, 0.26, { type: 'sawtooth', gain: 0.045, slideTo: 90 });
    this.noise(0.24, {
      gain: 0.03,
      filterType: 'bandpass',
      filterFrom: 900,
      filterTo: 200,
      q: 1.0,
    });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      try {
        if (this.ctx && this.ctx.state === 'running') {
          void this.ctx.suspend().catch(() => {});
        }
      } catch {
        // 静默降级。
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /**
   * 可在首次 pointerdown/touchstart 时调用，主动解锁 AudioContext。
   */
  unlock(): void {
    this.ensureContext();
  }

  dispose(): void {
    try {
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close().catch(() => {});
      }
    } catch {
      // 静默降级。
    }
    this.ctx = null;
    this.noiseBuffer = null;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (this.ctx) {
      try {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      } catch {
        return null;
      }
    }
    try {
      const scope = globalThis as typeof globalThis & AudioGlobalScope;
      const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  private tone(freq: number, duration: number, options: ToneOptions = {}): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const delay = options.delay ?? 0;
      const start = ctx.currentTime + delay;
      const end = start + Math.max(0.01, duration);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = options.type ?? 'square';
      const f0 = Math.max(20, freq);
      osc.frequency.setValueAtTime(f0, start);
      if (options.slideTo !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.slideTo), end);
      }
      const volume = Math.max(0.0001, options.gain ?? 0.04);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.012, duration * 0.35));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    } catch {
      // 任何音频节点创建失败都不影响游戏。
    }
  }

  private noise(duration: number, options: NoiseOptions = {}): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const delay = options.delay ?? 0;
      const start = ctx.currentTime + delay;
      const end = start + Math.max(0.01, duration);
      const source = ctx.createBufferSource();
      source.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = options.filterType ?? 'lowpass';
      const from = Math.max(20, options.filterFrom ?? 1200);
      const to = Math.max(20, options.filterTo ?? 200);
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, end);
      filter.Q.setValueAtTime(options.q ?? 0.8, start);
      const gain = ctx.createGain();
      const volume = Math.max(0.0001, options.gain ?? 0.04);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.01, duration * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(start);
      source.stop(end + 0.02);
    } catch {
      // 任何音频节点创建失败都不影响游戏。
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }
}
