import type { ReactNode } from 'react';
import type { Tile } from '@classic-marble/rules';

// 32칸을 9×9 격자 테두리에 배치한다.
// 0(출발)=오른쪽 아래, 아래 줄을 왼쪽으로 → 8(무인도)=왼쪽 아래 → 위로 → 16(올림픽)=왼쪽 위
// → 오른쪽으로 → 24(세계여행)=오른쪽 위 → 아래로 → 31(서울).
function gridPos(index: number): { row: number; col: number } {
  if (index <= 8) return { row: 9, col: 9 - index };
  if (index <= 16) return { row: 9 - (index - 8), col: 1 };
  if (index <= 24) return { row: 1, col: 1 + (index - 16) };
  return { row: 1 + (index - 24), col: 9 };
}

const KIND_LABEL: Partial<Record<Tile['kind'], string>> = {
  tourist: '관광지',
  fortune: '카드',
  bonusGame: '게임',
  tax: '세금',
};

export function Board({ tiles, children }: { tiles: readonly Tile[]; children?: ReactNode }) {
  return (
    <div className="board">
      {tiles.map((t) => {
        const { row, col } = gridPos(t.index);
        const corner = t.line === null;
        return (
          <div
            key={t.index}
            className={`tile tile--${t.kind}${corner ? ' tile--corner' : ''}${t.group ? ` group-${t.group}` : ''}`}
            style={{ gridRow: row, gridColumn: col }}
          >
            {t.group && <span className="tile__band" />}
            <span className="tile__name">{t.name}</span>
            {KIND_LABEL[t.kind] && <span className="tile__kind">{KIND_LABEL[t.kind]}</span>}
            {t.price !== undefined && <span className="tile__price">{(t.price / 10_000).toLocaleString()}만</span>}
          </div>
        );
      })}
      <div className="board__center">{children}</div>
    </div>
  );
}
