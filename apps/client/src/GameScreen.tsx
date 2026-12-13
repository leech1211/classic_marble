import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { assetValue, CARDS, formatMoney, ownedTiles } from '@classic-marble/rules';
import { Board } from './Board';
import { webglAvailable } from './three/webgl';
import { SoundControls } from './audio/SoundControls';
import { wantMusic } from './audio/music';

const Board3D = lazy(() => import('./three/Board3D'));
import { ActionPanel, selectableTiles, tileAction } from './ActionPanel';
import { colorOf } from './players';
import type { GameController } from './anim';

const DICE_FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const VIEW_KEY = 'cm-view';
const CAN_3D = webglAvailable();

/** 2D/3D 보기 (브라우저에 기억, WebGL이 안 되면 2D) */
function useView(): ['2d' | '3d', () => void] {
  const [view, setView] = useState<'2d' | '3d'>(() =>
    CAN_3D && localStorage.getItem(VIEW_KEY) !== '2d' ? '3d' : '2d',
  );
  const toggle = () =>
    setView((v) => {
      const next = v === '3d' || !CAN_3D ? '2d' : '3d';
      localStorage.setItem(VIEW_KEY, next);
      return next;
    });
  return [view, toggle];
}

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
  const [view, toggleView] = useView();

  // 배경음악: 평소 게임 곡, 마지막 3턴은 긴박한 곡, 끝나면 멈춤(승리 팡파르가 들리게)
  const over = state.phase.kind === 'gameOver';
  const tense = state.config.maxTurns !== null && state.turn >= state.config.maxTurns - 2;
  const track = over ? null : tense ? 'tense' : 'game';
  useEffect(() => wantMusic(track), [track]);
  useEffect(() => () => wantMusic('lobby'), []);
  const onSelect = (tile: number) => {
    const a = tileAction(state, tile);
    if (a) act(a);
  };

  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [log]);

  const center = (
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
          {view === '2d' ? (
            <p className={`dice${busy ? ' dice--rolling' : ''}`}>
              {dice ? `${DICE_FACES[dice[0]]} ${DICE_FACES[dice[1]]}` : '🎲'}
            </p>
          ) : (
            dice && !busy && <p className="dice-sum">🎲 {dice[0]} + {dice[1]} = {dice[0] + dice[1]}{dice[0] === dice[1] && ' 더블!'}</p>
          )}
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
  );

  return (
    <div className="game">
      {view === '3d' ? (
        <Suspense fallback={<div className="board board3d board3d--loading">3D 보드 불러오는 중…</div>}>
          <Board3D state={state} tokens={tokens} selectable={selectable} onSelect={onSelect} dice={dice}>
            {center}
          </Board3D>
        </Suspense>
      ) : (
        <Board state={state} tokens={tokens} selectable={selectable} onSelect={onSelect}>
          {center}
        </Board>
      )}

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
        <SoundControls />
        {CAN_3D && (
          <button className="ghost small" onClick={toggleView}>{view === '3d' ? '2D 보드로 보기' : '3D 보드로 보기'}</button>
        )}
        <button className="ghost small" onClick={() => confirm('게임에서 나갈까요?') && onExit()}>
          나가기
        </button>
      </aside>
    </div>
  );
}
