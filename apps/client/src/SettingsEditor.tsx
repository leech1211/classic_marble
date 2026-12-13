import { useState, type ReactNode } from 'react';
import {
  BUILTIN_PRESETS,
  CARD_IDS,
  CARDS,
  defaultSettings,
  formatMoney,
  sanitizeSettings,
  SETTING_OPTIONS as O,
  type Preset,
  type RoomSettings,
} from '@classic-marble/rules';

const PRESET_KEY = 'cm-presets';

function loadPresets(): Preset[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PRESET_KEY) ?? '[]') as Preset[];
    return raw.map((p) => ({ ...p, settings: sanitizeSettings(p.settings) }));
  } catch {
    return [];
  }
}

const same = (a: RoomSettings, b: RoomSettings) => JSON.stringify(a) === JSON.stringify(b);
const pct = (v: number) => `${Math.round(v * 100)}%`;

interface Props {
  value: RoomSettings;
  /** 없으면 읽기 전용 (방장이 아닌 사람) */
  onChange?: (s: RoomSettings) => void;
  /** 턴 제한 시간 항목 (온라인만) */
  showTimer?: boolean;
}

/** 방 설정 화면: 프리셋 + 기본 항목 + 접힌 상세(돈·승리 조건·포츈카드) */
export function SettingsEditor({ value: s, onChange, showTimer }: Props) {
  const ro = !onChange;
  const set = (patch: Partial<RoomSettings>) => onChange?.({ ...s, ...patch });
  const [mine, setMine] = useState<Preset[]>(loadPresets);

  const savePreset = () => {
    const name = prompt('프리셋 이름', '내 설정')?.trim();
    if (!name) return;
    const next = [...mine.filter((p) => p.name !== name), { id: `u-${Date.now()}`, name, desc: '', settings: s }];
    setMine(next);
    localStorage.setItem(PRESET_KEY, JSON.stringify(next));
  };
  const removePreset = (id: string) => {
    const next = mine.filter((p) => p.id !== id);
    setMine(next);
    localStorage.setItem(PRESET_KEY, JSON.stringify(next));
  };

  const seg = <T,>(options: readonly T[], value: T, label: (v: T) => string, onPick: (v: T) => void) => (
    <div className="seg">
      {options.map((v) => (
        <button key={String(v)} className={v === value ? 'on' : ''} disabled={ro} onClick={() => onPick(v)}>
          {label(v)}
        </button>
      ))}
    </div>
  );
  const row = (label: ReactNode, control: ReactNode) => (
    <div className="lobby__row">
      <span>{label}</span>
      {control}
    </div>
  );
  const toggle = (label: string, checked: boolean, onToggle: (v: boolean) => void, disabled = false) => (
    <label className="check toggle">
      <input type="checkbox" checked={checked} disabled={ro || disabled} onChange={(e) => onToggle(e.target.checked)} />
      {label}
    </label>
  );
  const setWin = (patch: Partial<RoomSettings['win']>) => set({ win: { ...s.win, ...patch } });
  const cardTotal = CARD_IDS.reduce((n, id) => n + s.deck[id], 0);
  const money = (v: number) => formatMoney(v * s.moneyScale);
  const winNames = [
    s.win.lineMonopoly && '라인',
    s.win.tripleMonopoly && '트리플',
    s.win.touristMonopoly && '관광지',
  ].filter(Boolean);

  return (
    <div className="settings">
      {!ro && (
        <div className="presets">
          {[...BUILTIN_PRESETS, ...mine].map((p) => (
            <span key={p.id} className={`preset${same(p.settings, s) ? ' on' : ''}`}>
              <button title={p.desc} onClick={() => onChange(p.settings)}>{p.name}</button>
              {p.id.startsWith('u-') && (
                <button className="preset__x" title="프리셋 삭제" onClick={() => removePreset(p.id)}>×</button>
              )}
            </span>
          ))}
          <button className="preset preset--save" onClick={savePreset}>+ 지금 설정 저장</button>
        </div>
      )}

      {row('최대 턴', seg(O.maxTurns, s.maxTurns, (v) => (v === null ? '∞' : String(v)), (v) => set({ maxTurns: v })))}
      {row('화폐 배율', seg(O.moneyScale, s.moneyScale, (v) => `×${v}`, (v) => set({ moneyScale: v })))}
      {showTimer &&
        row('턴 시간', seg(O.turnTimeLimitSec, s.turnTimeLimitSec, (v) => (v === null ? '없음' : `${v}초`), (v) => set({ turnTimeLimitSec: v })))}
      {toggle('🎯 주사위 조절 (꾹 눌러 게이지 · 홀/짝)', s.diceControl ?? true, (v) => set({ diceControl: v }))}

      <details>
        <summary>
          💰 돈 <small>시작 {money(s.startMoney)} · 월급 {money(s.salary)} · 통행료 ×{s.tollScale}</small>
        </summary>
        {row('시작 자금', seg(O.startMoney, s.startMoney, money, (v) => set({ startMoney: v })))}
        {row('월급', seg(O.salary, s.salary, money, (v) => set({ salary: v })))}
        {row('통행료 배율', seg(O.tollScale, s.tollScale, (v) => `×${v}`, (v) => set({ tollScale: v })))}
        {row('인수 비용', seg(O.takeoverMultiplier, s.takeoverMultiplier, (v) => `×${v}`, (v) => set({ takeoverMultiplier: v })))}
        {row('매각가', seg(O.sellRatio, s.sellRatio, pct, (v) => set({ sellRatio: v })))}
      </details>

      <details>
        <summary>
          🏆 승리 조건 <small>{winNames.length ? `${winNames.join('·')} 독점` : '독점 승리 없음'} + 파산·턴 종료</small>
        </summary>
        <div className="toggles">
          {toggle('라인 독점', s.win.lineMonopoly, (v) => setWin({ lineMonopoly: v }))}
          {toggle('라인에 관광지 포함', s.win.lineIncludesTourist, (v) => setWin({ lineIncludesTourist: v }), !s.win.lineMonopoly)}
        </div>
        <div className="toggles">
          {toggle('트리플 독점', s.win.tripleMonopoly, (v) => setWin({ tripleMonopoly: v }))}
          {s.win.tripleMonopoly && seg(O.tripleGroupsNeeded, s.win.tripleGroupsNeeded, (v) => `${v}그룹`, (v) => setWin({ tripleGroupsNeeded: v }))}
        </div>
        <div className="toggles">
          {toggle('관광지 독점', s.win.touristMonopoly, (v) => setWin({ touristMonopoly: v }))}
          {s.win.touristMonopoly && seg(O.touristNeeded, s.win.touristNeeded, (v) => (v === null ? '전부' : `${v}곳`), (v) => setWin({ touristNeeded: v }))}
        </div>
        <div className="toggles">
          {toggle('랜드마크는 호텔 후 재방문 시', s.landmarkNeedsRevisit, (v) => set({ landmarkNeedsRevisit: v }))}
        </div>
      </details>

      <details>
        <summary>
          🃏 포츈카드 <small>{cardTotal === 0 ? '사용 안 함' : `${cardTotal}장`}</small>
        </summary>
        {!ro && (
          <div className="toggles">
            <button className="ghost small" onClick={() => set({ deck: { ...defaultSettings().deck } })}>기본 매수</button>
            <button className="ghost small" onClick={() => set({ deck: Object.fromEntries(CARD_IDS.map((id) => [id, 0])) as RoomSettings['deck'] })}>
              전부 빼기
            </button>
          </div>
        )}
        <ul className="card-list">
          {CARD_IDS.map((id) => (
            <li key={id} title={CARDS[id].desc}>
              <span className="card-list__name">
                {CARDS[id].icon} {CARDS[id].name}
                <small>{CARDS[id].desc}</small>
              </span>
              {seg(O.deckCount, s.deck[id], String, (v) => set({ deck: { ...s.deck, [id]: v } }))}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
