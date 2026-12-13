import { useEffect, useRef, useState } from 'react';
import { assetValue, CARDS, formatMoney, ownedTiles } from '@classic-marble/rules';
import { Board } from './Board';
import { ActionPanel, selectableTiles, tileAction } from './ActionPanel';
import { colorOf } from './players';
import type { GameController } from './anim';

const DICE_FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

interface Props {
  ctl: GameController;
  onExit: () => void;
  /** 게임이 끝났을 때 버튼 (없으면 새 게임 = onExit) */
  gameOverAction?: { label: string; onClick: () => void } | null;
  header?: React.ReactNode;
}

function useCountdown(deadline: number | null): number | null {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (deadline === null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [deadline]);
  return deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function GameScreen({ ctl, onExit, gameOverAction, header }: Props) {
  const { state, tokens, dice, busy, error, log, act, isBot, canAct, waitingText, deadline, myId, card } = ctl;
  const current = state.players[state.current]!;
  const selectable = canAct ? selectableTiles(state) : undefined;
  const secs = useCountdown(busy ? null : deadline);

  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [log]);

  return (
    <div className="game">
      <Board
        state={state}
        tokens={tokens}
        selectable={selectable}
        onSelect={(tile) => {
          const a = tileAction(state, tile);
          if (a) act(a);
        }}
      >
        <div className="center">
          <p className="center__turn">
            {state.turn} / {state.config.maxTurns ?? '∞'}턴 ·{' '}
            {state.phase.kind === 'gameOver' ? (
              <b>게임 종료</b>
            ) : (
              <b style={{ color: colorOf(state.current) }}>
                {current.name}
                {myId === current.id && ' (나)'}
              </b>
            )}
            {secs !== null && state.phase.kind !== 'gameOver' && (
              <span className={`timer${secs <= 5 ? ' timer--low' : ''}`}> ⏱ {secs}</span>
            )}
          </p>
          <p className={`dice${busy ? ' dice--rolling' : ''}`}>
            {dice ? `${DICE_FACES[dice[0]]} ${DICE_FACES[dice[1]]}` : '🎲'}
          </p>
          <ActionPanel
            state={state}
            canAct={canAct}
            waitingText={busy ? '…' : waitingText}
            act={act}
            gameOverAction={gameOverAction === undefined ? { label: '새 게임', onClick: onExit } : gameOverAction}
          />
          {error && <p className="error">{error}</p>}
          {card && (
            <div className="card-reveal" key={card}>
              <span className="card-reveal__icon">{CARDS[card].icon}</span>
              <b>{CARDS[card].name}</b>
              <span>{CARDS[card].desc}</span>
            </div>
          )}
        </div>
      </Board>

      <aside className="side">
        {header}
        <ul className="players">
          {state.players.map((p, i) => (
            <li
              key={p.id}
              className={`${i === state.current ? 'active' : ''}${p.bankrupt ? ' out' : ''}`}
              style={{ ['--pc' as string]: colorOf(i) }}
            >
              <span className="dot" style={{ background: colorOf(i) }} />
              <span className="players__name">
                {p.name}
                {isBot(p.id) && <small> 봇</small>}
                {myId === p.id && <small> 나</small>}
              </span>
              <span className="players__cash">{p.bankrupt ? '파산' : formatMoney(p.cash)}</span>
              <span className="players__meta">
                총자산 {formatMoney(assetValue(state, p.id))} · 땅 {ownedTiles(state, p.id).length} · {p.laps}바퀴
                {p.islandTurns > 0 && ' · 🏝️'}
                {p.travelPending && ' · ✈️'}
                {p.cards.map((c, k) => (
                  <span key={k} className="held-card" title={`${CARDS[c].name}: ${CARDS[c].desc}`}> · {CARDS[c].icon} {CARDS[c].name}</span>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <p className="pot">국세청 적립금 {formatMoney(state.taxPot)}</p>
        <ol className="log" ref={logRef}>
          {log.map((l) => (
            <li key={l.id} className={l.turnStart ? 'log__turn' : ''}>{l.text}</li>
          ))}
        </ol>
        <button className="ghost small" onClick={() => confirm('게임에서 나갈까요?') && onExit()}>
          나가기
        </button>
      </aside>
    </div>
  );
}
