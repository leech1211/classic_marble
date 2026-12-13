// 사건 로그를 한국어 문장으로. 시뮬레이터와 클라이언트가 같이 쓴다.
import { CARDS } from './cards';
import { LEVEL_NAMES, type GameEvent, type GameState, type WinReason } from './types';

/** 1,250,000 → "125만", 1,234 → "1,234" */
export function formatMoney(n: number): string {
  if (Math.abs(n) >= 10_000) {
    const man = n / 10_000;
    return `${Number.isInteger(man) ? man.toLocaleString() : man.toLocaleString(undefined, { maximumFractionDigits: 1 })}만`;
  }
  return n.toLocaleString();
}

export const WIN_REASON_NAMES: Record<WinReason, string> = {
  line: '라인 독점',
  triple: '트리플 독점',
  tourist: '관광지 독점',
  bankruptcy: '파산 승리',
  turnLimit: '턴 종료 · 총자산',
};

export function describeEvent(s: GameState, e: GameEvent): string | null {
  const who = (id: string) => s.players.find((p) => p.id === id)?.name ?? id;
  const tile = (i: number) => s.board[i]?.name ?? `#${i}`;
  const m = formatMoney;
  switch (e.type) {
    case 'turnStart': return `${e.turn}턴 · ${who(e.player)} 차례`;
    case 'dice': return `${who(e.player)} 🎲 ${e.dice[0]} + ${e.dice[1]}${e.double ? ' 더블!' : ''}`;
    case 'move': return `${who(e.player)} → ${tile(e.to)}`;
    case 'teleport': return `${who(e.player)} ⇒ ${tile(e.to)}`;
    case 'salary': return `${who(e.player)} 월급 +${m(e.amount)}`;
    case 'buy': {
      const what = s.board[e.tile]?.kind === 'tourist' ? '' : e.level === 0 ? ' (땅문서)' : ` (${LEVEL_NAMES[e.level]}까지)`;
      return `${who(e.player)} ${tile(e.tile)} 구매${what} -${m(e.cost)}`;
    }
    case 'build': return `${who(e.player)} ${tile(e.tile)} ${LEVEL_NAMES[e.level]} 건설 -${m(e.cost)}`;
    case 'toll': return `${who(e.from)} → ${who(e.to)} 통행료 ${m(e.amount)} (${tile(e.tile)})`;
    case 'takeover': return `${who(e.player)} ${tile(e.tile)} 인수 (${who(e.from)}에게 ${m(e.cost)})`;
    case 'sell': return `${who(e.player)} ${tile(e.tile)} 매각 +${m(e.amount)}`;
    case 'tax': return `${who(e.player)} 국세청 -${m(e.amount)} (적립 ${m(e.pot)})`;
    case 'island': return `${who(e.player)} 무인도 (${e.reason === 'tripleDouble' ? '더블 3번' : '도착'})`;
    case 'islandStay': return `${who(e.player)} 무인도 남은 ${e.turnsLeft}턴`;
    case 'islandEscape': return `${who(e.player)} 무인도 탈출 (${e.how === 'double' ? '더블' : e.how === 'card' ? '카드' : '비용'})`;
    case 'travelReady': return `${who(e.player)} 세계여행 대기`;
    case 'travel': return `${who(e.player)} 세계여행 → ${tile(e.to)} -${m(e.cost)}`;
    case 'olympic': return `${who(e.player)} 올림픽 개최: ${tile(e.tile)} ×${e.multiplier}`;
    case 'bonusGame': return `${who(e.player)} 보너스게임 ${m(e.bet)} ${e.won ? '승리!' : '패배'}`;
    case 'fortune': return `${who(e.player)} 포츈카드 (덱 없음)`;
    case 'card': {
      const c = CARDS[e.card];
      const rep = e.replaced ? ` (${CARDS[e.replaced].name} 버림)` : '';
      return `${who(e.player)} 🃏 ${c.icon} ${c.name}${c.kind === 'keep' ? ' 보관' : ''}${rep}`;
    }
    case 'cardUse': {
      const c = CARDS[e.card];
      return `${who(e.player)} ${c.icon} ${c.name} 사용${e.saved ? ` (${m(e.saved)} 아낌)` : ''}`;
    }
    case 'cardFizzle': return `${who(e.player)} ${CARDS[e.card].name} 쓸 대상 없음`;
    case 'cardMoney': return `${who(e.player)} ${CARDS[e.card].name} ${e.amount >= 0 ? '+' : '-'}${m(Math.abs(e.amount))}`;
    case 'cityChange': return `${who(e.player)} 도시 체인지: ${tile(e.mine)} ↔ ${tile(e.theirs)} (${who(e.other)})`;
    case 'forcedSale': return `${who(e.player)} 반값 매각: ${who(e.owner)}의 ${tile(e.tile)} (+${m(e.amount)})`;
    case 'demolish': return `${who(e.player)} 지진: ${who(e.owner)}의 ${tile(e.tile)} → ${LEVEL_NAMES[e.level]}`;
    case 'epidemic': return `${who(e.player)} 전염병: ${tile(e.tile)} 통행료 반값 (${e.until}턴까지)`;
    case 'bankrupt': return `💥 ${who(e.player)} 파산`;
    case 'gameOver': return `🏆 ${e.winner ? who(e.winner) : '무승부'} · ${WIN_REASON_NAMES[e.reason]}`;
  }
}
