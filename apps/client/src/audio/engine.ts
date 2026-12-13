// 오디오 엔진: 음원 파일 없이 Web Audio API로 효과음·배경음악을 합성한다.
// 브라우저 자동재생 정책 때문에 첫 클릭·터치 때 AudioContext를 깨운다.

const PREF_KEY = 'cm-sound';

export interface SoundPrefs {
  music: boolean;
  sfx: boolean;
  /** 0~1 */
  volume: number;
}

const DEFAULT_PREFS: SoundPrefs = { music: true, sfx: true, volume: 0.7 };

function loadPrefs(): SoundPrefs {
  try {
    return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') as Partial<SoundPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let prefs = loadPrefs();
const listeners = new Set<() => void>();

/** 디버그·확인용: 재생한 효과음 이름 기록 */
export const soundLog: string[] = [];

export function getPrefs(): SoundPrefs {
  return prefs;
}

export function setPrefs(patch: Partial<SoundPrefs>) {
  prefs = { ...prefs, ...patch };
  localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  applyGains();
  listeners.forEach((fn) => fn());
}

export function onPrefsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function applyGains() {
  if (!ctx || !master || !musicBus || !sfxBus) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(prefs.volume, t, 0.05);
  musicBus.gain.setTargetAtTime(prefs.music ? 0.32 : 0, t, 0.1);
  sfxBus.gain.setTargetAtTime(prefs.sfx ? 0.9 : 0, t, 0.02);
}

/** AudioContext (없으면 만듦). 아직 사용자 입력 전이면 suspended 상태일 수 있다 */
export function audio(): { ctx: AudioContext; music: GainNode; sfx: GainNode } | null {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // 잠김 → 풀림 등 상태가 바뀌면 (배경음악 시작 등) 알림
    ctx.addEventListener('statechange', () => listeners.forEach((fn) => fn()));
    master = ctx.createGain();
    // 큰 소리가 겹쳐도 찢어지지 않게
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.connect(master);
    sfxBus.connect(master);
    applyGains();
  }
  return { ctx, music: musicBus!, sfx: sfxBus! };
}

export function isRunning(): boolean {
  return ctx?.state === 'running';
}

/** 1초짜리 흰 소음 (주사위 달그락·휙 소리 재료) */
export function noise(): AudioBuffer | null {
  const a = audio();
  if (!a) return null;
  if (!noiseBuf) {
    noiseBuf = a.ctx.createBuffer(1, a.ctx.sampleRate, a.ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

// 첫 사용자 입력 때 소리를 켠다 (자동재생 정책)
if (typeof window !== 'undefined') {
  const unlock = () => {
    const a = audio();
    if (!a) return;
    if (a.ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      listeners.forEach((fn) => fn());
      return;
    }
    void a.ctx.resume();
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}
