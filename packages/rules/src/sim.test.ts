import { describe, expect, it } from 'vitest';
import { createGame } from './engine';
import { simulate } from './bot';

describe('봇 자동 플레이', () => {
  it('2~4명, 시드 300개 모두 끝까지 가고 규칙 불변식을 지킨다', () => {
    const reasons: Record<string, number> = {};
    for (let seed = 1; seed <= 300; seed++) {
      const n = 2 + (seed % 3);
      const game = createGame(
        Array.from({ length: n }, (_, i) => ({ id: `P${i}`, name: `봇${i}` })),
        seed,
      );
      const r = simulate(game, 20_000, ({ state }) => {
        for (const p of state.players) {
          expect(p.cash).toBeGreaterThanOrEqual(0);
          if (p.bankrupt) expect(state.tiles.some((t) => t.owner === p.id)).toBe(false);
        }
        for (const t of state.tiles) {
          if (t.owner === null) expect(t.level).toBe(0);
        }
      });
      expect(r.state.phase.kind).toBe('gameOver');
      if (r.state.phase.kind === 'gameOver') reasons[r.state.phase.reason] = (reasons[r.state.phase.reason] ?? 0) + 1;
    }
    console.log('승리 사유 분포:', reasons);
  });

  it('같은 시드면 같은 결과 (리플레이 가능)', () => {
    const players = [{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }, { id: 'C', name: 'C' }];
    const a = simulate(createGame(players, 777));
    const b = simulate(createGame(players, 777));
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
  });
});
