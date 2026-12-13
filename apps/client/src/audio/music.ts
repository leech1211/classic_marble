// 배경음악: 직접 작곡한 짧은 루프를 Web Audio로 연주하는 작은 시퀀서
// (8분음표 단위, 앞질러 예약하는 lookahead 방식)
import { audio, isRunning, onPrefsChange } from './engine';

export type TrackName = 'lobby' | 'game' | 'tense';

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
const _ = null;

interface Track {
  bpm: number;
  /** 마디별 코드 구성음 (MIDI, 낮은 음부터) */
  chords: number[][];
  /** 마디별 8분음표 8개 멜로디 (null = 쉼) */
  melody?: (number | null)[][];
  /** 멜로디가 없을 때 코드음 아르페지오 순서 */
  arp?: number[];
  /** 베이스 패턴: 8칸 중 울릴 칸과 코드음 인덱스(0 = 근음, 2 = 5음) */
  bass: (number | null)[];
  drums: { kick: number[]; snare: number[]; hat: number[] };
  lead: { type: OscillatorType; gain: number; lp: number; len: number };
  pad: number;
}

// 게임: F장조, 밝고 통통 튀는 느낌 (8마디 루프)
const GAME: Track = {
  bpm: 116,
  chords: [
    [53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55],
    [53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55],
  ],
  melody: [
    [72, _, 69, 72, 77, _, 76, 72],
    [74, _, 72, 69, 74, _, _, 77],
    [74, 72, 70, 72, 74, _, 70, _],
    [72, _, 67, 69, 72, 74, 76, _],
    [77, _, 76, 74, 72, _, 69, 72],
    [74, 72, 69, _, 65, 67, 69, _],
    [70, _, 74, 77, 76, 74, 72, 70],
    [72, _, _, 67, 72, _, _, _],
  ],
  bass: [0, _, 2, _, 0, 0, 2, _],
  drums: { kick: [0, 4], snare: [2, 6], hat: [1, 3, 5, 7] },
  lead: { type: 'square', gain: 0.07, lp: 2600, len: 0.85 },
  pad: 0.05,
};

// 로비: C장조, 느긋한 7화음 + 아르페지오
const LOBBY: Track = {
  bpm: 88,
  chords: [
    [48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 53],
  ],
  arp: [0, 2, 1, 3, 2, 1, 3, 2],
  bass: [0, _, _, _, 2, _, _, _],
  drums: { kick: [0], snare: [], hat: [2, 6] },
  lead: { type: 'triangle', gain: 0.09, lp: 3000, len: 1.6 },
  pad: 0.06,
};

// 긴박: A단조, 마지막 몇 턴 (빠르고 몰아치는 베이스)
const TENSE: Track = {
  bpm: 136,
  chords: [
    [45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 44, 47],
  ],
  melody: [
    [76, _, 76, 77, 76, _, 72, 74],
    [72, _, 72, 74, 72, _, 69, 71],
    [74, _, 74, 76, 74, _, 71, 72],
    [71, _, 68, _, 71, 74, 76, _],
  ],
  bass: [0, 0, 0, 0, 0, 0, 2, 2],
  drums: { kick: [0, 3, 4], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] },
  lead: { type: 'sawtooth', gain: 0.045, lp: 2000, len: 0.7 },
  pad: 0.04,
};

const TRACKS: Record<TrackName, Track> = { lobby: LOBBY, game: GAME, tense: TENSE };

let current: TrackName | null = null;
let trackGain: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let nextTime = 0;

function voice(out: AudioNode, freq: number, t: number, dur: number, type: OscillatorType, gain: number, lp?: number) {
  const a = audio()!;
  const osc = a.ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = osc.connect(g);
  if (lp) {
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    node = node.connect(f);
  }
  node.connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function drum(out: AudioNode, kind: 'kick' | 'snare' | 'hat', t: number) {
  const a = audio()!;
  if (kind === 'kick') {
    const osc = a.ctx.createOscillator();
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.2);
    return;
  }
  // 소음 버퍼를 짧게 잘라 스네어·하이햇
  const len = kind === 'hat' ? 0.04 : 0.12;
  const buf = a.ctx.createBuffer(1, Math.ceil(a.ctx.sampleRate * len), a.ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const f = a.ctx.createBiquadFilter();
  f.type = kind === 'hat' ? 'highpass' : 'bandpass';
  f.frequency.value = kind === 'hat' ? 7000 : 1800;
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(kind === 'hat' ? 0.08 : 0.22, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(out);
  src.start(t);
}

function scheduleStep(tr: Track, out: AudioNode, s: number, t: number) {
  const eighth = 60 / tr.bpm / 2;
  const bar = Math.floor(s / 8) % tr.chords.length;
  const i = s % 8;
  const chord = tr.chords[bar]!;

  // 코드 패드: 마디 첫 박에 길게
  if (i === 0) for (const m of chord) voice(out, mtof(m + 12), t, eighth * 8, 'sine', tr.pad);

  const b = tr.bass[i];
  if (b !== null && b !== undefined) voice(out, mtof(chord[b]! - 12), t, eighth * 0.9, 'triangle', 0.22, 900);

  const mel = tr.melody?.[bar % tr.melody.length]?.[i];
  if (mel) voice(out, mtof(mel), t, eighth * tr.lead.len * 2, tr.lead.type, tr.lead.gain, tr.lead.lp);
  if (tr.arp) {
    const m = chord[tr.arp[i]! % chord.length]! + 24;
    voice(out, mtof(m), t, eighth * tr.lead.len, tr.lead.type, tr.lead.gain, tr.lead.lp);
  }

  if (tr.drums.kick.includes(i)) drum(out, 'kick', t);
  if (tr.drums.snare.includes(i)) drum(out, 'snare', t);
  if (tr.drums.hat.includes(i)) drum(out, 'hat', t);
}

function tick() {
  const a = audio();
  if (!a || !current || !trackGain) return;
  const now = a.ctx.currentTime;
  if (a.ctx.state !== 'running') {
    nextTime = now + 0.05;
    return;
  }
  // 탭이 뒤로 갔다 오면 밀린 음을 한꺼번에 치지 않고 건너뜀
  if (nextTime < now - 0.1) nextTime = now + 0.05;
  const tr = TRACKS[current];
  const eighth = 60 / tr.bpm / 2;
  while (nextTime < now + 0.15) {
    scheduleStep(tr, trackGain, step, nextTime);
    step++;
    nextTime += eighth;
  }
}

/** 배경음악 바꾸기 (null = 끄기). 짧게 줄였다가 새 곡을 처음부터 */
export function playMusic(name: TrackName | null) {
  if (name === current) return;
  const a = audio();
  if (!a) return;
  if (trackGain) {
    const old = trackGain;
    old.gain.setTargetAtTime(0, a.ctx.currentTime, 0.15);
    setTimeout(() => old.disconnect(), 1200);
    trackGain = null;
  }
  current = name;
  if (!name) {
    if (timer) clearInterval(timer);
    timer = null;
    return;
  }
  trackGain = a.ctx.createGain();
  trackGain.gain.setValueAtTime(0, a.ctx.currentTime);
  trackGain.gain.linearRampToValueAtTime(1, a.ctx.currentTime + 0.8);
  trackGain.connect(a.music);
  step = 0;
  nextTime = a.ctx.currentTime + 0.1;
  if (!timer) timer = setInterval(tick, 25);
}

export function currentMusic(): TrackName | null {
  return current;
}

// 화면이 원하는 곡. 소리가 아직 잠겨 있으면(첫 클릭 전) 풀리는 순간 튼다
let desired: TrackName | null = 'lobby';

export function wantMusic(name: TrackName | null) {
  desired = name;
  if (isRunning()) playMusic(desired);
}

onPrefsChange(() => {
  if (isRunning() && current !== desired) playMusic(desired);
});

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__music = { currentMusic, isRunning };
}
