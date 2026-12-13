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
