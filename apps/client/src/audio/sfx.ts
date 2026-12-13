// 효과음: 오실레이터·소음으로 즉석 합성 (음원 파일 없음)
import { audio, noise, soundLog } from './engine';

type Wave = OscillatorType;

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

interface ToneOpts {
  type?: Wave;
  gain?: number;
  attack?: number;
  /** 끝 주파수 (미끄러지듯) */
  to?: number;
  /** 저역 통과 필터 */
  lp?: number;
  detune?: number;
}

/** 단음 하나. at: 지금부터 몇 초 뒤 */
function tone(freq: number, dur: number, at = 0, o: ToneOpts = {}) {
  const a = audio();
  if (!a) return;
  const { ctx, sfx } = a;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  if (o.detune) osc.detune.value = o.detune;
  const g = ctx.createGain();
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + (o.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = osc.connect(g);
  if (o.lp) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    node = node.connect(f);
  }
  node.connect(sfx);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** 짧은 소음 (달그락·휙·쾅) */
function burst(dur: number, at = 0, o: { gain?: number; freq?: number; q?: number; type?: BiquadFilterType; sweepTo?: number } = {}) {
  const a = audio();
  const buf = noise();
  if (!a || !buf) return;
  const { ctx, sfx } = a;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.frequency.setValueAtTime(o.freq ?? 2000, t);
  if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, t + dur);
  f.Q.value = o.q ?? 1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(o.gain ?? 0.4, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfx);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

/** 여러 음을 차례로 (아르페지오) */
function arp(notes: number[], gap: number, dur: number, o: ToneOpts = {}, at = 0) {
  notes.forEach((m, i) => tone(mtof(m), dur, at + i * gap, o));
}

const SOUNDS = {
  click: () => tone(1400, 0.04, 0, { type: 'sine', gain: 0.12, to: 900 }),
  /** 주사위: 달그락 달그락 잦아들다 툭 (약 0.85초) */
  dice: () => {
    let t = 0;
    let gap = 0.045;
    while (t < 0.7) {
      burst(0.035, t, { freq: 2600 + Math.random() * 1800, q: 6, gain: 0.35 });
      t += gap;
      gap *= 1.16;
    }
    tone(160, 0.12, 0.78, { type: 'sine', gain: 0.4, to: 90 });
    burst(0.05, 0.78, { freq: 900, q: 2, gain: 0.25 });
  },
  double: () => arp([84, 88, 91, 96], 0.06, 0.18, { type: 'square', gain: 0.08, lp: 5000 }),
  step: () => tone(520 + Math.random() * 60, 0.07, 0, { type: 'sine', gain: 0.18, to: 820 }),
  land: () => {
    tone(220, 0.12, 0, { type: 'sine', gain: 0.3, to: 120 });
    burst(0.06, 0, { freq: 600, q: 1.5, gain: 0.15 });
  },
  whoosh: () => burst(0.35, 0, { type: 'bandpass', freq: 400, sweepTo: 3200, q: 2, gain: 0.35 }),
  coin: () => {
    tone(mtof(83), 0.08, 0, { type: 'square', gain: 0.1, lp: 6000 });
    tone(mtof(88), 0.3, 0.07, { type: 'square', gain: 0.1, lp: 6000 });
  },
  buy: () => {
    SOUNDS.coin();
    arp([72, 76, 79], 0.05, 0.25, { type: 'triangle', gain: 0.18 }, 0.12);
  },
  build: (level = 1) => {
    const top = [72, 74, 76, 79, 84][Math.min(level, 4)]!;
    arp([top - 12, top - 5, top], 0.07, 0.22, { type: 'triangle', gain: 0.22 });
    burst(0.08, 0, { freq: 300, q: 1, gain: 0.2 });
  },
  landmark: () => {
    arp([60, 64, 67, 72, 76, 79, 84], 0.055, 0.35, { type: 'square', gain: 0.07, lp: 4000 });
    tone(mtof(48), 0.6, 0, { type: 'triangle', gain: 0.3 });
  },
  pay: () => arp([76, 72, 67], 0.08, 0.16, { type: 'triangle', gain: 0.22 }),
  bigPay: () => {
    arp([74, 70, 67, 62], 0.1, 0.22, { type: 'sawtooth', gain: 0.08, lp: 2200 });
    tone(110, 0.4, 0.3, { type: 'sine', gain: 0.25 });
  },
  takeover: () => {
    arp([62, 65, 68], 0.0, 0.5, { type: 'sawtooth', gain: 0.07, lp: 1800 });
    tone(73, 0.6, 0, { type: 'sine', gain: 0.35, to: 55 });
  },
  island: () => {
    tone(mtof(71), 0.8, 0, { type: 'sine', gain: 0.2, to: mtof(59) });
    tone(mtof(75), 0.8, 0.05, { type: 'sine', gain: 0.12, to: mtof(63) });
  },
  escape: () => arp([67, 72, 79], 0.07, 0.2, { type: 'triangle', gain: 0.22 }),
  olympic: () => {
    arp([67, 72, 76], 0.12, 0.2, { type: 'square', gain: 0.08, lp: 4000 });
    arp([79, 79], 0.12, 0.25, { type: 'square', gain: 0.08, lp: 4000 }, 0.36);
    tone(mtof(84), 0.5, 0.62, { type: 'square', gain: 0.09, lp: 4000 });
  },
  card: () => arp([88, 91, 95, 100], 0.045, 0.3, { type: 'sine', gain: 0.12 }),
  cardUse: () => arp([79, 84, 91], 0.05, 0.3, { type: 'triangle', gain: 0.18 }),
  fizzle: () => tone(400, 0.3, 0, { type: 'sawtooth', gain: 0.06, to: 120, lp: 1200 }),
  demolish: () => {
    burst(0.5, 0, { type: 'lowpass', freq: 1200, sweepTo: 150, gain: 0.5 });
    tone(90, 0.4, 0, { type: 'sine', gain: 0.35, to: 40 });
  },
  epidemic: () => {
    tone(mtof(58), 0.6, 0, { type: 'sawtooth', gain: 0.06, lp: 900, detune: -20 });
    tone(mtof(59), 0.6, 0, { type: 'sawtooth', gain: 0.06, lp: 900, detune: 20 });
  },
  turn: () => arp([79, 84], 0.09, 0.25, { type: 'sine', gain: 0.16 }),
  myTurn: () => arp([76, 81, 88], 0.08, 0.3, { type: 'triangle', gain: 0.2 }),
  bankrupt: () => {
    arp([67, 63, 60, 55], 0.18, 0.35, { type: 'sawtooth', gain: 0.07, lp: 1500 });
    tone(55, 0.8, 0.6, { type: 'sine', gain: 0.3 });
  },
  win: () => {
    arp([60, 64, 67, 72], 0.1, 0.2, { type: 'square', gain: 0.08, lp: 5000 });
    arp([69, 72, 77], 0.1, 0.2, { type: 'square', gain: 0.08, lp: 5000 }, 0.45);
    arp([72, 76, 79, 84], 0.0, 1.2, { type: 'triangle', gain: 0.12 }, 0.8);
    tone(mtof(48), 1.2, 0.8, { type: 'triangle', gain: 0.25 });
  },
  bonusWin: () => arp([72, 76, 79, 84, 88], 0.06, 0.25, { type: 'square', gain: 0.08, lp: 5000 }),
  bonusLose: () => arp([67, 66, 65], 0.15, 0.25, { type: 'triangle', gain: 0.2 }),
} as const;

export type SoundName = keyof typeof SOUNDS;

const lastPlay = new Map<string, number>();

/** 효과음 재생 (같은 소리는 40ms 안에 겹쳐 울리지 않음) */
export function play(name: SoundName, arg?: number) {
  const a = audio();
  if (!a || a.ctx.state !== 'running') return;
  const now = a.ctx.currentTime;
  if (now - (lastPlay.get(name) ?? -1) < 0.04) return;
  lastPlay.set(name, now);
  soundLog.push(name);
  if (soundLog.length > 50) soundLog.shift();
  (SOUNDS[name] as (n?: number) => void)(arg);
}

// 버튼 누를 때 '톡'
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => {
      const b = (e.target as Element | null)?.closest?.('button');
      if (b && !(b as HTMLButtonElement).disabled) queueMicrotask(() => play('click'));
    },
    true,
  );
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__sound = { play, soundLog };
}

