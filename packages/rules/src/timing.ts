// 연출 시간. 클라이언트는 이 값으로 애니메이션하고, 서버는 같은 값으로
// 봇 행동·턴 타이머 시작을 늦춰 화면 연출이 끝난 뒤에 다음 차례가 진행되게 한다.
import type { GameEvent } from './types';

export const TIMING = {
  /** 통행료·인수처럼 플레이어끼리 큰돈이 오가는 지폐 연출 */
  moneyMs: 900,
  diceMs: 900,
  stepMs: 170,
  teleportMs: 300,
  /** 포츈카드를 보여 주는 시간 */
  cardMs: 1400,
  botThinkMs: 550,
} as const;

export function animDurationMs(events: readonly GameEvent[]): number {
  let ms = 0;
  for (const e of events) {
    if (e.type === 'dice') ms += TIMING.diceMs;
    else if (e.type === 'move') ms += e.steps * TIMING.stepMs;
    else if (e.type === 'teleport') ms += TIMING.teleportMs;
    else if (e.type === 'card') ms += TIMING.cardMs;
    else if ((e.type === 'toll' || e.type === 'takeover') && (e.type === 'toll' ? e.amount : e.cost) > 0) ms += TIMING.moneyMs;
  }
  return ms;
}
