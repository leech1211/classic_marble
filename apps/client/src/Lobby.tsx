import { useState } from 'react';
import { DEFAULT_CONFIG, formatMoney, type GameConfig } from '@classic-marble/rules';
import { colorOf } from './players';

export interface LobbySeat {
  name: string;
  bot: boolean;
}

export interface LobbyResult {
  seats: LobbySeat[];
  config: GameConfig;
  seed: number;
}

const TURN_OPTIONS: (number | null)[] = [10, 15, 20, 30, 45, 60, null];
const SCALE_OPTIONS = [0.5, 1, 2, 3, 5];

// 한 화면 핫시트 로비. 자세한 방 설정 화면은 P4.
export function Lobby({ onStart, onBack }: { onStart: (r: LobbyResult) => void; onBack: () => void }) {
  const [seats, setSeats] = useState<LobbySeat[]>([
    { name: '플레이어1', bot: false },
    { name: '봇2', bot: true },
    { name: '봇3', bot: true },
    { name: '봇4', bot: true },
  ]);
  const [count, setCount] = useState(4);
  const [maxTurns, setMaxTurns] = useState<number | null>(DEFAULT_CONFIG.maxTurns);
  const [moneyScale, setMoneyScale] = useState(1);

  const active = seats.slice(0, count);
  const update = (i: number, patch: Partial<LobbySeat>) =>
    setSeats((prev) => prev.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <section className="lobby">
      <h1>클래식마블</h1>
      <p className="lobby__sub">한 화면에서 돌아가며 하기</p>

      <div className="lobby__row">
        <span>인원</span>
        <div className="seg">
          {[2, 3, 4].map((n) => (
            <button key={n} className={n === count ? 'on' : ''} onClick={() => setCount(n)}>{n}명</button>
          ))}
        </div>
      </div>

      <ul className="lobby__seats">
        {active.map((s, i) => (
          <li key={i}>
            <span className="dot" style={{ background: colorOf(i) }} />
            <input value={s.name} maxLength={10} onChange={(e) => update(i, { name: e.target.value })} />
            <label className="check">
              <input type="checkbox" checked={s.bot} onChange={(e) => update(i, { bot: e.target.checked })} />
              봇
            </label>
          </li>
        ))}
      </ul>

      <div className="lobby__row">
        <span>최대 턴</span>
        <div className="seg">
          {TURN_OPTIONS.map((t) => (
            <button key={String(t)} className={t === maxTurns ? 'on' : ''} onClick={() => setMaxTurns(t)}>
              {t ?? '∞'}
            </button>
          ))}
        </div>
      </div>

      <div className="lobby__row">
        <span>화폐 배율</span>
        <div className="seg">
          {SCALE_OPTIONS.map((x) => (
            <button key={x} className={x === moneyScale ? 'on' : ''} onClick={() => setMoneyScale(x)}>×{x}</button>
          ))}
        </div>
      </div>
      <p className="lobby__hint">시작 자금 {formatMoney(DEFAULT_CONFIG.startMoney * moneyScale)} · 월급 {formatMoney(DEFAULT_CONFIG.salary * moneyScale)}</p>

      <button
        className="primary big"
        disabled={active.some((s) => !s.name.trim())}
        onClick={() =>
          onStart({
            seats: active.map((s) => ({ ...s, name: s.name.trim() })),
            config: { ...DEFAULT_CONFIG, maxTurns, moneyScale },
            seed: Date.now() % 2_147_483_647,
          })
        }
      >
        게임 시작
      </button>
      <button className="ghost small" onClick={onBack}>← 처음으로</button>
    </section>
  );
}
