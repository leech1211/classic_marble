// 보드 네 귀퉁이의 플레이어 카드: 얼굴(색 원 + 첫 글자), 순위, 총자산·현금, 상태
import { assetValue, CARDS, formatMoney, type GameState } from '@classic-marble/rules';
import { colorOf } from '../players';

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

export function PlayerCard({ state, index, rank, corner, me, bot, secs }: Props) {
  const p = state.players[index]!;
  const active = index === state.current && state.phase.kind !== 'gameOver';
  const color = colorOf(index);
  return (
    <div
      className={`pcard pcard--${corner}${active ? ' pcard--active' : ''}${p.bankrupt ? ' pcard--out' : ''}`}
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
          <b>{formatMoney(assetValue(state, p.id))}</b>
        </div>
        <div className="pcard__money pcard__money--cash">
          <span>현금</span>
          <b>{formatMoney(p.cash)}</b>
        </div>
        <div className="pcard__status">
          {p.islandTurns > 0 && <span title="무인도">🏝️{p.islandTurns}</span>}
          {p.travelPending && <span title="세계여행 대기">✈️</span>}
          {p.cards.map((c, k) => (
            <span key={k} title={`${CARDS[c].name}: ${CARDS[c].desc}`}>{CARDS[c].icon}</span>
          ))}
        </div>
      </div>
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
