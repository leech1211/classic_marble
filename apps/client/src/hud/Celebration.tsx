// 게임이 끝나면 크게 띄우는 축하 배너 (독점 승리면 독점 이름을 크게)
import { useEffect, useMemo, useState } from 'react';
import { WIN_REASON_NAMES, type GameState } from '@classic-marble/rules';
import { colorOf } from '../players';

const TITLE: Record<string, string> = {
  line: '라인 독점',
  triple: '트리플 독점',
  tourist: '관광지 독점',
  bankruptcy: '최후의 1인',
  turnLimit: '게임 종료',
};

export function Celebration({ state }: { state: GameState }) {
  const ph = state.phase;
  const over = ph.kind === 'gameOver';
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!over) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 5000);
    return () => clearTimeout(t);
  }, [over]);
  const bits = useMemo(
    () => Array.from({ length: 40 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 1.2, hue: (i * 47) % 360, dur: 1.6 + Math.random() * 1.4 })),
    [],
  );
  if (!over || !show) return null;
  const wi = state.players.findIndex((p) => p.id === ph.winner);
  const winner = state.players[wi];
  return (
    <div className="celebrate" onClick={() => setShow(false)}>
      {bits.map((b, i) => (
        <i key={i} style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, background: `hsl(${b.hue} 90% 60%)` }} />
      ))}
      <div className="celebrate__box">
        <p className="celebrate__hi">{winner ? '축하합니다!' : '무승부'}</p>
        <p className="celebrate__title">{TITLE[ph.reason]}</p>
        {winner && (
          <p className="celebrate__who">
            <b style={{ color: colorOf(wi) }}>{winner.name}</b> 승리 · {WIN_REASON_NAMES[ph.reason]}
          </p>
        )}
      </div>
    </div>
  );
}
