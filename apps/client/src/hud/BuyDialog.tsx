// 땅 구매·건설 창: 땅·별장·빌딩·호텔 칸을 눌러 지을 단계를 고르고, 아래에 합계와 구매 버튼.
// 이번 바퀴에 못 짓는 단계는 「n 바퀴를 더 돌아야 건설 가능」으로 잠근다.
import { useMemo, useState } from 'react';
import {
  buildCost,
  currentPlayer,
  formatMoney,
  LEVEL_NAMES,
  tollFor,
  type Action,
  type GameState,
  type Level,
} from '@classic-marble/rules';

const ICON = ['🚩', '🏠', '🏢', '🏨', '🗼'];

interface Props {
  state: GameState;
  tile: number;
  /** 지금 지어진 단계 (-1 = 빈 땅) */
  from: number;
  maxLevel: Level;
  buy: boolean;
  act: (a: Action) => void;
}

export function BuyDialog({ state: s, tile, from, maxLevel, buy, act }: Props) {
  const p = currentPlayer(s);
  const t = s.board[tile]!;
  const tourist = t.kind === 'tourist';
  const cols: Level[] = tourist ? [0] : from >= 3 ? [4] : [0, 1, 2, 3];
  const minSel = (from + 1) as Level;

  const costTo = (lv: Level) => buildCost(s, tile, from, lv);
  const best = (() => {
    let lv = minSel;
    for (let l = minSel; l <= maxLevel; l++) if (costTo(l as Level) <= p.cash) lv = l as Level;
    return Math.min(lv, maxLevel) as Level;
  })();
  const [sel, setSel] = useState<Level>(best);

  const lapsNeeded = (lv: number) => {
    const list = s.config.buildLimitByLap;
    const need = list.findIndex((v) => v >= lv);
    return need < 0 ? 0 : Math.max(0, need - p.laps);
  };

  const cost = costTo(sel);
  const toll = useMemo(() => {
    const t2 = structuredClone(s);
    t2.tiles[tile]!.owner = p.id;
    t2.tiles[tile]!.level = sel;
    return tollFor(t2, tile);
  }, [s, tile, sel, p.id]);

  const click = (lv: Level) => {
    if (lv <= from || lv > maxLevel) return;
    if (lv === sel && lv > minSel) setSel((lv - 1) as Level);
    else setSel(lv);
  };

  return (
    <div className="buy">
      <div className="buy__head">
        <span className="buy__badge" style={{ background: tourist ? '#22b8a7' : undefined }}>{tourist ? '🏝️' : '🏙️'}</span>
        <b>{t.name}</b>
        <button className="buy__close" aria-label="건너뛰기" onClick={() => act({ type: 'SKIP' })}>✕</button>
      </div>
      <div className="buy__cols">
        {cols.map((lv, k) => {
          const built = lv <= from;
          const locked = lv > maxLevel;
          const on = !built && !locked && lv <= sel;
          const more = locked ? lapsNeeded(lv) : 0;
          return (
            <button
              key={lv}
              className={`buy__col${on ? ' on' : ''}${locked ? ' locked' : ''}${built ? ' built' : ''}`}
              onClick={() => click(lv)}
              disabled={built || locked}
            >
              {locked && <span className="buy__lock">{more || "!"}</span>}
              <span className="buy__name">{tourist ? '관광지' : lv === 0 ? '땅값' : LEVEL_NAMES[lv]}</span>
              <span className="buy__pic">
                {locked ? (
                  <em>{more > 0 ? `${more} 바퀴를 더 돌아야 건설 가능` : '재방문 시 건설 가능'}</em>
                ) : (
                  <>
                    <i>{ICON[lv]}</i>
                    {on && <span className="buy__check">✔</span>}
                    {lv === minSel && buy && <span className="buy__must">필수 건설지</span>}
                    {built && <span className="buy__must">건설 완료</span>}
                  </>
                )}
              </span>
              <span className="buy__price">{formatMoney(buildCost(s, tile, lv - 1, lv))}</span>
            </button>
          );
        })}
      </div>
      <div className="buy__line">
        <span>건설 비용</span>➜<b>{formatMoney(cost)}</b>
      </div>
      <button
        className="buy__go"
        disabled={p.cash < cost}
        onClick={() => act(buy ? { type: 'BUY', level: sel } : { type: 'BUILD', level: sel })}
      >
        <span>{buy ? '구매' : '건설'}</span>
        <i>💵</i>
        <b>{formatMoney(cost)}</b>
      </button>
      <div className="buy__toll">
        통행료 ➜ <b>{formatMoney(toll)}</b>
        <small> · 보유현금 {formatMoney(p.cash)}</small>
      </div>
    </div>
  );
}
