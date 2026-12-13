// 보드 네 귀퉁이의 플레이어 카드: 얼굴(색 원 + 첫 글자), 순위, 총자산·현금, 상태
// 현금이 바뀌면 숫자가 굴러가고 +/− 금액이 떠오르며, 현금 규모만큼 지폐 다발이 쌓여 보인다.
import { useEffect, useRef, useState } from 'react';
import { assetValue, CARDS, formatMoney, type GameState } from '@classic-marble/rules';
import { colorOf } from '../players';
import { useCountUp } from './useCountUp';

export type Corner = 'tl' | 'tr' | 'bl' | 'br';

interface Props {
  state: GameState;
  index: number;
  rank: number;
  corner: Corner;
  me: boolean;
  bot: boolean;
  /** 차례일 때 남은 초 */
  secs: number | null;
}

interface Delta {
  id: number;
  amount: number;
}

let deltaSeq = 0;

export function PlayerCard({ state, index, rank, corner, me, bot, secs }: Props) {
  const p = state.players[index]!;
  const active = index === state.current && state.phase.kind !== 'gameOver';
  const color = colorOf(index);
  const total = assetValue(state, p.id);
  const cash = useCountUp(p.cash);
  const assets = useCountUp(total);

  // 현금 변화 → 떠오르는 금액
  const [deltas, setDeltas] = useState<Delta[]>([]);
  const prevCash = useRef(p.cash);
  const [mood, setMood] = useState<'' | 'up' | 'down'>('');
  useEffect(() => {
    const d = p.cash - prevCash.current;
    prevCash.current = p.cash;
    if (d === 0) return;
    const id = ++deltaSeq;
    setDeltas((list) => [...list, { id, amount: d }]);
    setMood(d > 0 ? 'up' : 'down');
    const t1 = setTimeout(() => setDeltas((list) => list.filter((x) => x.id !== id)), 1600);
    const t2 = setTimeout(() => setMood(''), 600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [p.cash]);

  // 현금 지폐 다발: 시작 자금 대비 0~8묶음
  const stacks = Math.max(0, Math.min(8, Math.ceil((p.cash / Math.max(1, state.config.startMoney)) * 3)));

  return (
    <div
      data-pid={p.id}
      className={`pcard pcard--${corner}${active ? ' pcard--active' : ''}${p.bankrupt ? ' pcard--out' : ''}${mood ? ` pcard--${mood}` : ''}`}
      style={{ ['--pc' as string]: color }}
    >
      <div className="pcard__face">
        <span className="pcard__initial">{bot ? '🤖' : [...p.name][0]}</span>
        <span className="pcard__rank">{p.bankrupt ? '파산' : `${rank}위`}</span>
      </div>
      <div className="pcard__body">
        <div className="pcard__name">
          {p.name}
          {me && <small> 나</small>}
          {active && <span className="pcard__turn">{secs !== null ? `⏱ ${secs}` : '차례'}</span>}
        </div>
        <div className="pcard__money">
          <span>총자산</span>
          <b>{formatMoney(Math.round(assets))}</b>
        </div>
        <div className="pcard__money pcard__money--cash">
          <span className="pcard__stack" title="현금">
            {Array.from({ length: stacks }, (_, k) => (
              <i key={k} style={{ bottom: k * 2.5 }} />
            ))}
          </span>
          <b>{formatMoney(Math.round(cash))}</b>
        </div>
        <div className="pcard__status">
          {p.islandTurns > 0 && <span title="무인도">🏝️{p.islandTurns}</span>}
          {p.travelPending && <span title="세계여행 대기">✈️</span>}
          {p.cards.map((c, k) => (
            <span key={k} title={`${CARDS[c].name}: ${CARDS[c].desc}`}>{CARDS[c].icon}</span>
          ))}
        </div>
      </div>
      {deltas.map((d) => (
        <span key={d.id} className={`pcard__delta ${d.amount > 0 ? 'plus' : 'minus'}`}>
          {d.amount > 0 ? '+' : '−'}
          {formatMoney(Math.abs(d.amount))}
        </span>
      ))}
    </div>
  );
}

/** 총자산 순위 (파산은 맨 뒤) */
export function ranks(state: GameState): number[] {
  const score = state.players.map((p) => (p.bankrupt ? -1 : assetValue(state, p.id)));
  return score.map((v) => 1 + score.filter((w) => w > v).length);
}

/** 내 자리를 오른쪽 아래로 두고 나머지를 왼쪽 위 → 오른쪽 위 → 왼쪽 아래 */
export function cornerOf(index: number, me: number, count: number): Corner {
  const order: Corner[] = ['br', 'tl', 'tr', 'bl'];
  return order[(index - me + count) % count]!;
}
