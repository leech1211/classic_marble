import { useState } from 'react';
import { currentPlayer, formatMoney, DEFAULT_CONFIG } from '@classic-marble/rules';
import { useOnline, type Online } from './useOnline';
import { GameScreen } from '../GameScreen';
import { colorOf } from '../players';
import type { GameController } from '../anim';

const NAME_KEY = 'cm-nickname';
const TURN_OPTIONS: (number | null)[] = [10, 15, 20, 30, 45, 60, null];
const SCALE_OPTIONS = [0.5, 1, 2, 3, 5];
const TIME_OPTIONS: (number | null)[] = [15, 30, 60, 90, null];

/** 온라인: 입장 → 대기실 → 게임 */
export function OnlinePlay({ initialCode, onExit }: { initialCode: string; onExit: () => void }) {
  const o = useOnline();
  const exit = () => {
    o.leave();
    history.replaceState(null, '', location.pathname);
    onExit();
  };

  if (o.status === 'reconnecting') return <Notice text="다시 연결하는 중…" />;
  if (o.status !== 'connected' || !o.lobby) return <Entrance o={o} initialCode={initialCode} onBack={exit} />;
  if (o.state) return <OnlineGame o={o} onExit={exit} />;
  return <WaitingRoom o={o} onExit={exit} />;
}

function Notice({ text }: { text: string }) {
  return <section className="lobby"><p className="lobby__sub">{text}</p></section>;
}

function Entrance({ o, initialCode, onBack }: { o: Online; initialCode: string; onBack: () => void }) {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const [code, setCode] = useState(initialCode);
  const busy = o.status === 'connecting';
  const ok = name.trim().length > 0;
  const remember = () => localStorage.setItem(NAME_KEY, name.trim());

  return (
    <section className="lobby">
      <h1>온라인</h1>
      <label className="field">
        <span>닉네임</span>
        <input value={name} maxLength={10} placeholder="최대 10자" onChange={(e) => setName(e.target.value)} />
      </label>
      <button className="primary big" disabled={!ok || busy} onClick={() => { remember(); void o.create(name.trim()); }}>
        방 만들기
      </button>
      <div className="join">
        <input
          value={code}
          maxLength={6}
          placeholder="방 코드"
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <button disabled={!ok || busy || code.trim().length !== 6} onClick={() => { remember(); void o.join(code, name.trim()); }}>
          참가
        </button>
      </div>
      {busy && <p className="lobby__hint">연결 중…</p>}
      {o.error && <p className="error">{o.error}</p>}
      <button className="ghost small" onClick={onBack}>← 처음으로</button>
    </section>
  );
}

function WaitingRoom({ o, onExit }: { o: Online; onExit: () => void }) {
  const lobby = o.lobby!;
  const me = lobby.seats.find((s) => s.id === o.myId);
  const host = !!me?.host;
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}?room=${lobby.code}`;
  const s = lobby.settings;

  const seg = <T,>(options: T[], value: T, label: (v: T) => string, onPick: (v: T) => void) => (
    <div className="seg">
      {options.map((v) => (
        <button key={String(v)} className={v === value ? 'on' : ''} disabled={!host} onClick={() => onPick(v)}>
          {label(v)}
        </button>
      ))}
    </div>
  );

  return (
    <section className="lobby">
      <p className="lobby__sub">방 코드</p>
      <p className="code">{lobby.code}</p>
      <button
        onClick={() => {
          void navigator.clipboard?.writeText(link).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
      >
        {copied ? '복사했습니다 ✓' : '초대 링크 복사'}
      </button>

      <ul className="lobby__seats">
        {lobby.seats.map((seat, i) => (
          <li key={seat.id}>
            <span className="dot" style={{ background: colorOf(i) }} />
            <span className="seat__name">
              {seat.host && '👑 '}
              {seat.name}
              {seat.id === o.myId && ' (나)'}
              {seat.bot && <small> 봇</small>}
              {!seat.connected && <small> 연결 끊김</small>}
            </span>
            {host && seat.bot && (
              <button className="ghost small" onClick={() => o.send('removeBot', { id: seat.id })}>빼기</button>
            )}
          </li>
        ))}
        {Array.from({ length: 4 - lobby.seats.length }, (_, i) => (
          <li key={`empty-${i}`} className="seat--empty">빈 자리</li>
        ))}
      </ul>
      {host && lobby.seats.length < 4 && (
        <button className="ghost" onClick={() => o.send('addBot', {})}>+ 봇 추가</button>
      )}

      <div className="lobby__row">
        <span>최대 턴</span>
        {seg(TURN_OPTIONS, s.maxTurns, (v) => (v === null ? '∞' : String(v)), (v) => o.send('settings', { maxTurns: v }))}
      </div>
      <div className="lobby__row">
        <span>화폐 배율</span>
        {seg(SCALE_OPTIONS, s.moneyScale, (v) => `×${v}`, (v) => o.send('settings', { moneyScale: v }))}
      </div>
      <div className="lobby__row">
        <span>턴 시간</span>
        {seg(TIME_OPTIONS, s.turnTimeLimitSec, (v) => (v === null ? '없음' : `${v}초`), (v) => o.send('settings', { turnTimeLimitSec: v }))}
      </div>
      <p className="lobby__hint">
        시작 자금 {formatMoney(DEFAULT_CONFIG.startMoney * s.moneyScale)} · 월급 {formatMoney(DEFAULT_CONFIG.salary * s.moneyScale)}
      </p>

      {host ? (
        <button className="primary big" disabled={lobby.seats.length < 2} onClick={() => o.send('start', {})}>
          게임 시작
        </button>
      ) : (
        <p className="lobby__hint">방장이 시작하기를 기다리는 중…</p>
      )}
      {o.error && <p className="error">{o.error}</p>}
      <button className="ghost small" onClick={onExit}>방 나가기</button>
    </section>
  );
}

function OnlineGame({ o, onExit }: { o: Online; onExit: () => void }) {
  const state = o.state!;
  const lobby = o.lobby!;
  const seatOf = (id: string) => lobby.seats.find((s) => s.id === id);
  const cur = currentPlayer(state);
  const curSeat = seatOf(cur.id);
  const mine = cur.id === o.myId;
  const over = state.phase.kind === 'gameOver';
  const host = !!seatOf(o.myId ?? '')?.host;

  const ctl: GameController = {
    state,
    tokens: o.tokens,
    dice: o.dice,
    busy: o.busy,
    error: o.error,
    log: o.log,
    act: o.act,
    isBot: (id) => !!seatOf(id)?.bot,
    canAct: !o.busy && mine && !over,
    waitingText: curSeat?.bot
      ? `${cur.name} 생각 중…`
      : curSeat && !curSeat.connected
        ? `${cur.name} 연결 끊김 · 봇이 대신 진행`
        : `${cur.name} 차례…`,
    deadline: o.deadline,
    myId: o.myId,
  };

  return (
    <GameScreen
      ctl={ctl}
      onExit={onExit}
      gameOverAction={host ? { label: '대기실로', onClick: () => o.send('backToLobby', {}) } : null}
      header={<p className="room-tag">방 {lobby.code} · {lobby.seats.filter((s) => !s.bot && s.connected).length}명 접속</p>}
    />
  );
}
