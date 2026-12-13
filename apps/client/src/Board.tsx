import type { ReactNode } from 'react';
import { epidemicActive, formatMoney, LEVEL_NAMES, olympicMultiplier, type GameState } from '@classic-marble/rules';
import { colorOf } from './players';

// 32칸을 9×9 격자 테두리에 배치한다.
// 0(출발)=오른쪽 아래, 아래 줄을 왼쪽으로 → 8(무인도)=왼쪽 아래 → 위로 → 16(올림픽)=왼쪽 위
// → 오른쪽으로 → 24(세계여행)=오른쪽 위 → 아래로 → 31(서울).
function gridPos(index: number): { row: number; col: number } {
  if (index <= 8) return { row: 9, col: 9 - index };
  if (index <= 16) return { row: 9 - (index - 8), col: 1 };
  if (index <= 24) return { row: 1, col: 1 + (index - 16) };
  return { row: 1 + (index - 24), col: 9 };
}

const KIND_LABEL: Record<string, string> = {
  tourist: '관광지',
  fortune: '카드',
  bonusGame: '미니게임',
  tax: '세금',
};

const LEVEL_SHORT = ['땅', '별장', '빌딩', '호텔', '★'];

interface BoardProps {
  state: GameState;
  tokens: number[];
  /** 고를 수 있는 칸 (세계여행·올림픽·출발 건설·매각) */
  selectable?: Set<number>;
  onSelect?: (tile: number) => void;
  onInspect?: (tile: number) => void;
  children?: ReactNode;
}

export function Board({ state, tokens, selectable, onSelect, onInspect, children }: BoardProps) {
  const ownerIndex = (id: string | null) => (id ? state.players.findIndex((p) => p.id === id) : -1);

  return (
    <div className="board">
      {state.board.map((t) => {
        const { row, col } = gridPos(t.index);
        const ts = state.tiles[t.index]!;
        const oi = ownerIndex(ts.owner);
        const pick = selectable?.has(t.index);
        const here = tokens.flatMap((pos, i) => (pos === t.index && !state.players[i]!.bankrupt ? [i] : []));
        const classes = [
          'tile',
          `tile--${t.kind}`,
          t.line === null && 'tile--corner',
          t.group && `group-${t.group}`,
          pick && 'tile--pick',
          selectable && !pick && 'tile--dim',
        ].filter(Boolean).join(' ');

        return (
          <button
            key={t.index}
            type="button"
            className={classes}
            style={{ gridRow: row, gridColumn: col, ...(oi >= 0 ? { ['--owner' as string]: colorOf(oi) } : {}) }}
            onClick={() => (pick ? onSelect?.(t.index) : onInspect?.(t.index))}
            title={t.name}
          >
            {t.group && <span className="tile__band" />}
            <span className="tile__name">{t.name}</span>
            {oi < 0 && KIND_LABEL[t.kind] && <span className="tile__kind">{KIND_LABEL[t.kind]}</span>}
            {oi < 0 && t.price !== undefined && (
              <span className="tile__price">{formatMoney(Math.round(t.price * state.config.moneyScale))}</span>
            )}
            {oi >= 0 && (
              <span className="tile__owner" title={LEVEL_NAMES[ts.level]}>
                {t.kind === 'tourist' ? '관광' : LEVEL_SHORT[ts.level]}
              </span>
            )}
            {epidemicActive(state, t.index) && ts.owner && <span className="tile__epidemic" title="전염병: 통행료 반값">🦠</span>}
            {ts.olympicCount > 0 && (
              <span className="tile__olympic">×{olympicMultiplier(state.config, ts.olympicCount)}</span>
            )}
            {here.length > 0 && (
              <span className="tile__tokens">
                {here.map((i) => (
                  <span
                    key={i}
                    className={`token${i === state.current ? ' token--active' : ''}`}
                    style={{ background: colorOf(i) }}
                  />
                ))}
              </span>
            )}
          </button>
        );
      })}
      <div className="board__center">{children}</div>
    </div>
  );
}
