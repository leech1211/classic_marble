import { describe, expect, it } from 'vitest';
import { BUILTIN_PRESETS, defaultSettings, sanitizeSettings, settingsToConfig } from './settings';
import { createGame } from './engine';
import { simulate } from './bot';

describe('방 설정', () => {
  it('선택지에 없는 값·잘못된 형식은 이전 값을 유지한다', () => {
    const base = { ...defaultSettings(), maxTurns: 15 };
    const r = sanitizeSettings(
      { maxTurns: 7, moneyScale: 3, startMoney: '100', win: { tripleGroupsNeeded: 9, lineMonopoly: false }, deck: { angel: 4, bonus: 99, hack: 3 } },
      base,
    );
    expect(r.maxTurns).toBe(15);
    expect(r.moneyScale).toBe(3);
    expect(r.startMoney).toBe(base.startMoney);
    expect(r.win.tripleGroupsNeeded).toBe(3);
    expect(r.win.lineMonopoly).toBe(false);
    expect(r.deck.angel).toBe(4);
    expect(r.deck.bonus).toBe(base.deck.bonus);
    expect('hack' in r.deck).toBe(false);
    expect(sanitizeSettings(null)).toEqual(defaultSettings());
  });

  it('설정이 게임에 반영된다: 시작 자금 × 화폐 배율, 덱 매수', () => {
    const st = { ...defaultSettings(), startMoney: 3_000_000, moneyScale: 2 };
    const g = createGame([{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }], 1, settingsToConfig(st));
    expect(g.players[0]!.cash).toBe(6_000_000);
    const noCards = BUILTIN_PRESETS.find((p) => p.id === 'classic')!.settings;
    expect(createGame([{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }], 1, settingsToConfig(noCards)).deck).toEqual([]);
  });

  it('모든 기본 프리셋으로 봇 게임이 끝까지 간다', () => {
    for (const p of BUILTIN_PRESETS) {
      const cfg = settingsToConfig(p.settings);
      for (let seed = 1; seed <= 20; seed++) {
        const r = simulate(createGame([{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }, { id: 'C', name: 'C' }], seed, cfg), 50_000);
        expect(r.state.phase.kind, `${p.name} 시드 ${seed}`).toBe('gameOver');
      }
    }
  });
});
