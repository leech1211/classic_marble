import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { CARDS, formatMoney } from '@classic-marble/rules';
import { Board } from './Board';
import { webglAvailable } from './three/webgl';
import { SoundControls } from './audio/SoundControls';
import { wantMusic } from './audio/music';
import { ActionPanel, selectableTiles, tileAction } from './ActionPanel';
import { cornerOf, PlayerCard, ranks } from './hud/PlayerCard';
import { Celebration } from './hud/Celebration';
import { MoneyLayer } from './hud/MoneyLayer';
import { Banners } from './hud/Banners';
import { TileInfo } from './hud/TileInfo';
import { goLandscape, RotateHint } from './hud/Landscape';
import type { GameController } from './anim';

const Board3D = lazy(() => import('./three/Board3D'));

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

/** 게임 시작부터 흐른 시간 mm:ss (끝나면 멈춤) */
function useElapsed(stop: boolean): string {
  const start = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (stop) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [stop]);
  const sec = Math.floor((now - start.current) / 1000);
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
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

/**
 * 게임 화면: 보드가 화면을 꽉 채우고 그 위에
 * 네 귀퉁이 플레이어 카드 · 가운데 위 턴/적립금 판 · 가운데 행동(굴리기 게이지) · 오른쪽 위 도구 버튼
 */
export function GameScreen({ ctl, onExit, gameOverAction, header }: Props) {
  const { state, tokens, dice, busy, error, log, act, isBot, canAct, waitingText, deadline, myId, card } = ctl;
  const selectable = canAct ? selectableTiles(state) : undefined;
  const secs = useCountdown(busy ? null : deadline);
  const [view, toggleView] = useView();
  const [logOpen, setLogOpen] = useState(false);
  const [inspect, setInspect] = useState<number | null>(null);

  // 배경음악: 평소 게임 곡, 마지막 3턴은 긴박한 곡, 끝나면 멈춤(승리 팡파르가 들리게)
  const over = state.phase.kind === 'gameOver';
  const tense = state.config.maxTurns !== null && state.turn >= state.config.maxTurns - 2;
  const track = over ? null : tense ? 'tense' : 'game';
  useEffect(() => wantMusic(track), [track]);
  useEffect(() => () => wantMusic('lobby'), []);

  // 폰: 게임 화면에서 처음 누를 때 전체 화면 + 가로 고정 시도 (브라우저가 사용자 동작을 요구함)
  useEffect(() => {
    if (!matchMedia('(pointer: coarse)').matches) return;
    const once = () => void goLandscape();
    window.addEventListener('pointerdown', once, { once: true });
    return () => window.removeEventListener('pointerdown', once);
  }, []);

  const onSelect = (tile: number) => {
    const a = tileAction(state, tile);
    if (a) act(a);
  };

  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [log, logOpen]);

  const myIndex = Math.max(0, state.players.findIndex((p) => p.id === myId));
  const rank = ranks(state);
  const corners = state.players.map((_, i) => cornerOf(i, myIndex, state.players.length));
  const elapsed = useElapsed(over);

  return (
    <div className={`game game--${view}`}>
      <div className="stage">
        <div className="stage__board">
          {view === '3d' ? (
            <Suspense fallback={<div className="board3d board3d--loading">3D 보드 불러오는 중…</div>}>
              <Board3D state={state} tokens={tokens} selectable={selectable} onSelect={onSelect} dice={dice} corners={corners} onInspect={setInspect} />
            </Suspense>
          ) : (
            <Board state={state} tokens={tokens} selectable={selectable} onSelect={onSelect} onInspect={setInspect}>
              <p className={`dice${busy ? ' dice--rolling' : ''}`}>
                {dice ? `${DICE_FACES[dice[0]]} ${DICE_FACES[dice[1]]}` : '🎲'}
              </p>
            </Board>
          )}
        </div>

        {state.players.map((p, i) => (
          <PlayerCard
            key={p.id}
            state={state}
            index={i}
            rank={rank[i]!}
            corner={corners[i]!}
            me={myId === p.id}
            bot={isBot(p.id)}
            secs={i === state.current ? secs : null}
          />
        ))}

        <div className="overlay">
        <div className="plaque">
          <div className="plaque__turn">
            <span>시간</span> <b>{elapsed}</b> <span>턴</span> <b>{state.turn}</b>
          </div>
          <div className="plaque__pot" title="국세청 적립금">{formatMoney(state.taxPot)}</div>
        </div>

        {card && (
          <div className="card-reveal" key={card}>
            <span className="card-reveal__icon">{CARDS[card].icon}</span>
            <b>{CARDS[card].name}</b>
            <span>{CARDS[card].desc}</span>
          </div>
        )}
        <div className="hud-center">
          <ActionPanel
            state={state}
            canAct={canAct}
            waitingText={waitingText}
            act={act}
            gameOverAction={gameOverAction === undefined ? { label: '새 게임', onClick: onExit } : gameOverAction}
          />
          {error && <p className="error">{error}</p>}
        </div>

        </div>

        <div className="tools">
          <button className="tool" title="메뉴" aria-pressed={logOpen} onClick={() => setLogOpen((v) => !v)}>⚙</button>
        </div>

        {logOpen && (
          <aside className="drawer">
            {header}
            <ol className="log" ref={logRef}>
              {log.map((l) => (
                <li key={l.id} className={l.turnStart ? 'log__turn' : ''}>{l.text}</li>
              ))}
            </ol>
            <SoundControls />
            <div className="drawer__row">
              {CAN_3D && (
                <button className="ghost small" onClick={toggleView}>{view === '3d' ? '2D 보드로' : '3D 보드로'}</button>
              )}
              <button className="ghost small" onClick={() => confirm('게임에서 나갈까요?') && onExit()}>나가기</button>
            </div>
          </aside>
        )}

        {inspect !== null && <TileInfo state={state} tile={inspect} onClose={() => setInspect(null)} />}
        <Banners />
        <MoneyLayer />
        <Celebration state={state} />
        <RotateHint />
      </div>
    </div>
  );
}
