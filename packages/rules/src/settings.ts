// 방 설정: 방장이 고르는 값과 고를 수 있는 선택지. 서버는 sanitizeSettings로 받은 값을 걸러서 쓴다.
import { CARD_IDS } from './cards';
import { DEFAULT_CONFIG, type CardId, type GameConfig } from './config';

export interface RoomSettings {
  maxTurns: number | null;
  moneyScale: number;
  turnTimeLimitSec: number | null;
  /** 아래 금액은 화폐 배율 적용 전 값 */
  startMoney: number;
  salary: number;
  tollScale: number;
  takeoverMultiplier: number;
  sellRatio: number;
  landmarkNeedsRevisit: boolean;
  /** 주사위 조절 (꾹 눌러 게이지 + 홀/짝) */
  diceControl: boolean;
  win: GameConfig['win'];
  deck: Record<CardId, number>;
}

/** 각 항목에서 고를 수 있는 값 */
export const SETTING_OPTIONS = {
  maxTurns: [10, 15, 20, 30, 45, 60, null] as (number | null)[],
  moneyScale: [0.5, 1, 2, 3, 5],
  turnTimeLimitSec: [15, 30, 60, 90, 120, null] as (number | null)[],
  startMoney: [1_000_000, 1_500_000, 2_000_000, 3_000_000, 5_000_000],
  salary: [100_000, 150_000, 200_000, 300_000, 500_000],
  tollScale: [0.5, 0.75, 1, 1.5, 2],
  takeoverMultiplier: [1.5, 2, 2.5, 3],
  sellRatio: [0.3, 0.5, 0.7, 1],
  tripleGroupsNeeded: [2, 3, 4],
  touristNeeded: [3, 4, null] as (number | null)[],
  deckCount: [0, 1, 2, 3, 4],
} as const;

export function defaultSettings(): RoomSettings {
  const c = DEFAULT_CONFIG;
  return {
    maxTurns: c.maxTurns,
    moneyScale: c.moneyScale,
    turnTimeLimitSec: c.turnTimeLimitSec,
    startMoney: c.startMoney,
    salary: c.salary,
    tollScale: c.tollScale,
    takeoverMultiplier: c.takeoverMultiplier,
    sellRatio: c.sellRatio,
    landmarkNeedsRevisit: c.landmarkNeedsRevisit,
    diceControl: c.diceControl,
    win: { ...c.win },
    deck: { ...c.deck },
  };
}

function pick<T>(options: readonly T[], value: unknown, fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

/** 밖에서 온 값을 선택지 안의 값으로만 거른다. 빠진 항목은 base 값 */
export function sanitizeSettings(raw: unknown, base: RoomSettings = defaultSettings()): RoomSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof RoomSettings, unknown>>;
  const o = SETTING_OPTIONS;
  const w = (r.win && typeof r.win === 'object' ? r.win : {}) as Partial<Record<keyof GameConfig['win'], unknown>>;
  const d = (r.deck && typeof r.deck === 'object' ? r.deck : {}) as Partial<Record<CardId, unknown>>;
  return {
    maxTurns: pick(o.maxTurns, r.maxTurns, base.maxTurns),
    moneyScale: pick(o.moneyScale, r.moneyScale, base.moneyScale),
    turnTimeLimitSec: pick(o.turnTimeLimitSec, r.turnTimeLimitSec, base.turnTimeLimitSec),
    startMoney: pick(o.startMoney, r.startMoney, base.startMoney),
    salary: pick(o.salary, r.salary, base.salary),
    tollScale: pick(o.tollScale, r.tollScale, base.tollScale),
    takeoverMultiplier: pick(o.takeoverMultiplier, r.takeoverMultiplier, base.takeoverMultiplier),
    sellRatio: pick(o.sellRatio, r.sellRatio, base.sellRatio),
    landmarkNeedsRevisit: bool(r.landmarkNeedsRevisit, base.landmarkNeedsRevisit),
    diceControl: bool(r.diceControl, base.diceControl ?? true),
    win: {
      lineMonopoly: bool(w.lineMonopoly, base.win.lineMonopoly),
      lineIncludesTourist: bool(w.lineIncludesTourist, base.win.lineIncludesTourist),
      tripleMonopoly: bool(w.tripleMonopoly, base.win.tripleMonopoly),
      tripleGroupsNeeded: pick(o.tripleGroupsNeeded, w.tripleGroupsNeeded, base.win.tripleGroupsNeeded),
      touristMonopoly: bool(w.touristMonopoly, base.win.touristMonopoly),
      touristNeeded: pick(o.touristNeeded, w.touristNeeded, base.win.touristNeeded),
    },
    deck: Object.fromEntries(CARD_IDS.map((id) => [id, pick(o.deckCount, d[id], base.deck[id])])) as Record<CardId, number>,
  };
}

export function settingsToConfig(st: RoomSettings): GameConfig {
  // 예전에 저장한 설정(주사위 조절 항목 없음)은 켬으로
  return { ...DEFAULT_CONFIG, ...st, diceControl: st.diceControl ?? DEFAULT_CONFIG.diceControl, win: { ...st.win }, deck: { ...st.deck } };
}

export interface Preset {
  id: string;
  name: string;
  desc: string;
  settings: RoomSettings;
}

const noCards = Object.fromEntries(CARD_IDS.map((id) => [id, 0])) as Record<CardId, number>;

function preset(id: string, name: string, desc: string, patch: Partial<RoomSettings>): Preset {
  return { id, name, desc, settings: { ...defaultSettings(), ...patch } };
}

/** 기본 제공 프리셋 */
export const BUILTIN_PRESETS: Preset[] = [
  preset('default', '기본', '30턴 · ×1 · 카드 전부', {}),
  preset('quick', '빠른 판', '15턴 · 시작 자금 150만 · 턴 시간 15초', { maxTurns: 15, startMoney: 1_500_000, turnTimeLimitSec: 15 }),
  preset('inflation', '인플레이션', '화폐 ×3 · 통행료 ×1.5', { moneyScale: 3, tollScale: 1.5 }),
  preset('classic', '카드 없이', '포츈카드 없이 땅만으로', { deck: { ...noCards } }),
  preset('marathon', '끝장', '턴 제한 없음 · 파산·독점으로만 끝', { maxTurns: null, turnTimeLimitSec: 60 }),
];
