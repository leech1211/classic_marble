import { useEffect, useRef } from 'react';
import { assetValue, formatMoney, ownedTiles } from '@classic-marble/rules';
import { Board } from './Board';
import { ActionPanel, selectableTiles, tileAction } from './ActionPanel';
import { useGame } from './useGame';
import { colorOf } from './players';
import type { LobbyResult } from './Lobby';

const DICE_FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function GameScreen({ setup, onExit }: { setup: LobbyResult; onExit: () => void }) {
  const { state, tokens, dice, busy, error, log, act, isBot } = useGame(setup);
  const current = state.players[state.current]!;
  const botTurn = isBot(current.id);
  const canPick = !busy && !botTurn && state.phase.kind !== 'gameOver';
  const selectable = canPick ? selectableTiles(state) : undefined;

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
          if (a) void act(a);
        }}
      >
        <div className="center">
          <p className="center__turn">
            {state.turn} / {state.config.maxTurns ?? '∞'}턴 ·{' '}
            {state.phase.kind === 'gameOver' ? (
              <b>게임 종료</b>
            ) : (
              <b style={{ color: colorOf(state.current) }}>{current.name}</b>
            )}
          </p>
          <p className={`dice${busy ? ' dice--rolling' : ''}`}>
            {dice ? `${DICE_FACES[dice[0]]} ${DICE_FACES[dice[1]]}` : '🎲'}
          </p>
          <ActionPanel state={state} busy={busy} isBotTurn={botTurn} act={(a) => void act(a)} onExit={onExit} />
          {error && <p className="error">{error}</p>}
        </div>
      </Board>

      <aside className="side">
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
              </span>
              <span className="players__cash">{p.bankrupt ? '파산' : formatMoney(p.cash)}</span>
              <span className="players__meta">
                총자산 {formatMoney(assetValue(state, p.id))} · 땅 {ownedTiles(state, p.id).length} · {p.laps}바퀴
                {p.islandTurns > 0 && ' · 🏝️'}
                {p.travelPending && ' · ✈️'}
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
        <button className="ghost small" onClick={() => confirm('게임을 끝내고 로비로 갈까요?') && onExit()}>
          로비로
        </button>
      </aside>
    </div>
  );
}
