import { useState } from 'react';
import { defaultSettings, settingsToConfig, type GameConfig, type RoomSettings } from '@classic-marble/rules';
import { colorOf } from './players';
import { SettingsEditor } from './SettingsEditor';

export interface LobbySeat {
  name: string;
  bot: boolean;
}

export interface LobbyResult {
  seats: LobbySeat[];
  config: GameConfig;
  seed: number;
}

const SETTINGS_KEY = 'cm-local-settings';

// 한 화면 핫시트 로비
export function Lobby({ onStart, onBack }: { onStart: (r: LobbyResult) => void; onBack: () => void }) {
  const [seats, setSeats] = useState<LobbySeat[]>([
    { name: '플레이어1', bot: false },
    { name: '봇2', bot: true },
    { name: '봇3', bot: true },
    { name: '봇4', bot: true },
  ]);
  const [count, setCount] = useState(4);
  // 마지막에 쓴 설정을 기억 (턴 시간은 한 화면 모드에서 쓰지 않음)
  const [settings, setSettings] = useState<RoomSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      return saved ? { ...defaultSettings(), ...(JSON.parse(saved) as RoomSettings) } : defaultSettings();
    } catch {
      return defaultSettings();
    }
  });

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

      <SettingsEditor value={settings} onChange={setSettings} />

      <button
        className="primary big"
        disabled={active.some((s) => !s.name.trim())}
        onClick={() => {
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
          onStart({
            seats: active.map((s) => ({ ...s, name: s.name.trim() })),
            config: { ...settingsToConfig(settings), turnTimeLimitSec: null },
            seed: Date.now() % 2_147_483_647,
          });
        }}
      >
        게임 시작
      </button>
      <button className="ghost small" onClick={onBack}>← 처음으로</button>
    </section>
  );
}
