// 화면 효과 알림판: 사건 재생(anim.ts)이 보내고, 화면(MoneyLayer)이 받아 그린다.
// 게임 상태와 무관한 순수 연출이라 전역 구독 방식으로 둔다.

/** 돈이 출발·도착하는 곳: 플레이어 카드 / 은행(보드 가운데) / 국세청 적립금 판 */
export type MoneySpot = { player: string } | 'bank' | 'pot';

export interface MoneyFx {
  from: MoneySpot;
  to: MoneySpot;
  amount: number;
  /** 지폐 장수 계산 기준 (시작 자금) */
  scale: number;
}

type Listener = (fx: MoneyFx) => void;
const listeners = new Set<Listener>();

export function onMoney(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emitMoney(fx: MoneyFx): void {
  if (fx.amount <= 0) return;
  for (const fn of listeners) fn(fx);
}

/** 큰 글씨 알림: 주사위 합(말풍선), 올림픽 개최 */
export type BannerFx =
  | { kind: 'dice'; sum: number; double: boolean }
  | { kind: 'olympic'; multiplier: number }
  | { kind: 'salary'; amount: number }
  | { kind: 'travelReady' }
  | { kind: 'travel'; to: string }
  | { kind: 'island' }
  | { kind: 'tax'; amount: number }
  | { kind: 'landmark'; city: string };
type BannerListener = (fx: BannerFx) => void;
const bannerListeners = new Set<BannerListener>();

export function onBanner(fn: BannerListener): () => void {
  bannerListeners.add(fn);
  return () => bannerListeners.delete(fn);
}

export function emitBanner(fx: BannerFx): void {
  for (const fn of bannerListeners) fn(fx);
}

/** 보드 칸 위 빛기둥 (올림픽 개최지·여행 도착지·랜드마크) */
export interface TileFx {
  tile: number;
  color: string;
}
type TileListener = (fx: TileFx) => void;
const tileListeners = new Set<TileListener>();
export function onTileFx(fn: TileListener): () => void {
  tileListeners.add(fn);
  return () => tileListeners.delete(fn);
}
export function emitTileFx(fx: TileFx): void {
  for (const fn of tileListeners) fn(fx);
}
