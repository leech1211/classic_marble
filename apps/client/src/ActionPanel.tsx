import {
  buildCost,
  CARDS,
  currentPlayer,
  formatMoney,
  LEVEL_NAMES,
  ownedTiles,
  scaled,
  sellValue,
  startBuildTargets,
  WIN_REASON_NAMES,
  type Action,
  type GameState,
  type Level,
} from '@classic-marble/rules';
import { RollControl } from './hud/RollControl';

interface Props {
  state: GameState;
  canAct: boolean;
  waitingText: string | null;
  act: (a: Action) => void;
  gameOverAction: { label: string; onClick: () => void } | null;
}

/** 지금 단계에서 할 수 있는 행동 버튼. 칸 고르기는 보드 클릭으로 (GameScreen이 처리) */
export function ActionPanel({ state, canAct, waitingText, act, gameOverAction }: Props) {
  const s = state;
  const p = currentPlayer(s);
  const ph = s.phase;
  const m = formatMoney;
  const skip = (label = '건너뛰기') => (
    <button className="ghost" onClick={() => act({ type: 'SKIP' })}>{label}</button>
  );

  if (ph.kind === 'gameOver') {
    const winner = s.players.find((x) => x.id === ph.winner);
    return (
      <div className="panel">
        <p className="panel__title">🏆 {winner ? `${winner.name} 승리!` : '무승부'}</p>
        <p className="panel__sub">{WIN_REASON_NAMES[ph.reason]}</p>
        {gameOverAction && <button className="primary" onClick={gameOverAction.onClick}>{gameOverAction.label}</button>}
      </div>
    );
  }

  if (!canAct) return <div className="panel"><p className="panel__sub">{waitingText ?? '…'}</p></div>;

  switch (ph.kind) {
    case 'awaitRoll': {
      const escape = scaled(s.config, s.config.islandEscapeCost);
      return (
        <div className="panel">
          {p.islandTurns > 0 && <p className="panel__sub">🏝️ 무인도 · 남은 {p.islandTurns}턴 (더블이면 탈출)</p>}
          <RollControl control={s.config.diceControl} onRoll={(power, parity) => act({ type: 'ROLL', power, parity })} />
          {p.islandTurns > 0 && p.cards.includes('islandEscape') && (
            <button onClick={() => act({ type: 'USE_CARD' })}>🚤 탈출 카드 사용</button>
          )}
          {p.islandTurns > 0 && (
            <button disabled={p.cash < escape} onClick={() => act({ type: 'ESCAPE_ISLAND' })}>
              탈출 비용 내기 ({m(escape)})
            </button>
          )}
        </div>
      );
    }

    case 'awaitTravel':
      return (
        <div className="panel">
          <p className="panel__title">✈️ 세계여행</p>
          <p className="panel__sub">갈 칸을 보드에서 고르세요 · {m(scaled(s.config, s.config.worldTravelCost))}</p>
          {skip('여행 안 하고 주사위')}
        </div>
      );

    case 'awaitBuy':
    case 'awaitBuild': {
      const tile = s.board[ph.tile]!;
      const from = ph.kind === 'awaitBuy' ? -1 : s.tiles[ph.tile]!.level;
      const levels = Array.from({ length: ph.maxLevel - from }, (_, k) => (from + 1 + k) as Level);
      return (
        <div className="panel">
          <p className="panel__title">{tile.name} {ph.kind === 'awaitBuy' ? '구매' : '건설'}</p>
          <p className="panel__sub">보유 {m(p.cash)}</p>
          <div className="choices">
            {levels.map((lv) => {
              const cost = buildCost(s, ph.tile, from, lv);
              const label = tile.kind === 'tourist' ? '관광지' : lv === 0 ? '땅문서' : `${LEVEL_NAMES[lv]}까지`;
              return (
                <button
                  key={lv}
                  className="choice"
                  disabled={p.cash < cost}
                  onClick={() => act(ph.kind === 'awaitBuy' ? { type: 'BUY', level: lv } : { type: 'BUILD', level: lv })}
                >
                  <b>{label}</b>
                  <span>{m(cost)}</span>
                </button>
              );
            })}
          </div>
          {skip()}
        </div>
      );
    }

    case 'awaitTakeover':
      return (
        <div className="panel">
          <p className="panel__title">{s.board[ph.tile]!.name} 인수?</p>
          <p className="panel__sub">보유 {m(p.cash)}</p>
          <button className="primary" disabled={p.cash < ph.cost} onClick={() => act({ type: 'TAKEOVER' })}>
            인수하기 ({m(ph.cost)})
          </button>
          {skip()}
        </div>
      );

    case 'awaitShield': {
      const c = CARDS[ph.card];
      const pay = ph.card === 'angel' ? 0 : Math.round(ph.toll / 2);
      return (
        <div className="panel">
          <p className="panel__title">{s.board[ph.tile]!.name} 통행료 {m(ph.toll)}</p>
          <p className="panel__sub">{c.icon} {c.name} 카드를 쓸까요? · 보유 {m(p.cash)}</p>
          <button className="primary" onClick={() => act({ type: 'USE_CARD' })}>
            {c.icon} {c.name} 사용 ({pay === 0 ? '면제' : `${m(pay)} 내기`})
          </button>
          {skip(`아껴 두고 ${m(ph.toll)} 내기`)}
        </div>
      );
    }

    case 'awaitCardTarget': {
      const c = CARDS[ph.card];
      const hint =
        ph.card === 'cityChange'
          ? ph.first === undefined ? '내줄 내 도시를 고르세요' : `${s.board[ph.first]!.name}와 바꿀 상대 도시를 고르세요`
          : ph.card === 'forceMove' ? '이동할 칸을 고르세요' : '대상 칸을 보드에서 고르세요';
      return (
        <div className="panel">
          <p className="panel__title">{c.icon} {c.name}</p>
          <p className="panel__sub">{c.desc}</p>
          <p className="panel__sub"><b>{hint}</b></p>
          {skip('카드 버리기')}
        </div>
      );
    }

    case 'awaitOlympic':
      return (
        <div className="panel">
          <p className="panel__title">🏅 올림픽</p>
          <p className="panel__sub">개최할 내 땅을 보드에서 고르세요</p>
          {skip()}
        </div>
      );

    case 'awaitStartBuild':
      return (
        <div className="panel">
          <p className="panel__title">🏁 출발 칸 보너스</p>
          <p className="panel__sub">건설할 내 도시를 보드에서 고르세요</p>
          {skip()}
        </div>
      );

    case 'awaitBonusBet': {
      const bets = [0.1, 0.25, 0.5].map((r) => Math.max(1, Math.floor((p.cash * r) / 10_000) * 10_000)).filter((b) => b <= p.cash);
      return (
        <div className="panel">
          <p className="panel__title">🪙 동전 던지기</p>
          <p className="panel__sub">이기면 2배, 지면 건 돈을 잃음</p>
          <div className="choices">
            {[...new Set(bets)].map((b) => (
              <button key={b} className="choice" onClick={() => act({ type: 'BET', amount: b })}>
                <b>{m(b)}</b>
              </button>
            ))}
          </div>
          {skip('안 함')}
        </div>
      );
    }

    case 'awaitSell': {
      const owned = ownedTiles(s, p.id);
      return (
        <div className="panel">
          <p className="panel__title">💸 돈이 부족합니다</p>
          <p className="panel__sub">
            내야 할 돈 {m(ph.debt)} · 보유 {m(p.cash)} — 팔 땅을 보드에서 고르세요
          </p>
          <ul className="sell-list">
            {owned.map((i) => (
              <li key={i}>
                <button onClick={() => act({ type: 'SELL', tile: i })}>
                  {s.board[i]!.name} <span>+{m(sellValue(s, i))}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      );
    }
  }
}

/** 칸을 고르는 단계면 고를 수 있는 칸 목록 */
export function selectableTiles(s: GameState): Set<number> | undefined {
  const p = currentPlayer(s);
  switch (s.phase.kind) {
    case 'awaitTravel':
      return new Set(s.board.flatMap((t, i) => (t.kind === 'worldTravel' ? [] : [i])));
    case 'awaitOlympic':
    case 'awaitSell':
      return new Set(ownedTiles(s, p.id));
    case 'awaitStartBuild':
      return new Set(startBuildTargets(s, p.id));
    case 'awaitCardTarget':
      return new Set(s.phase.targets);
    default:
      return undefined;
  }
}

/** 칸 클릭을 액션으로 */
export function tileAction(s: GameState, tile: number): Action | null {
  switch (s.phase.kind) {
    case 'awaitTravel': return { type: 'TRAVEL', tile };
    case 'awaitOlympic':
    case 'awaitStartBuild':
    case 'awaitCardTarget': return { type: 'CHOOSE_TILE', tile };
    case 'awaitSell': return { type: 'SELL', tile };
    default: return null;
  }
}
