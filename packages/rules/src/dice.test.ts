import { describe, expect, it } from 'vitest';
import { controlledDice, gaugeTarget } from './dice';
import { createGame, reduce } from './engine';
import { DEFAULT_CONFIG } from './config';
import { nextRandom } from './rng';
import { RuleError, type GameEvent } from './types';

function mulberry32(seed: number): () => number {
  let st = seed;
  return () => {
    const [v, n] = nextRandom(st);
    st = n;
    return v;
  };
}

const sum = (d: [number, number]) => d[0] + d[1];

describe('주사위 조절', () => {
  it('게이지 0 → 2, 1 → 12, 가운데 → 7', () => {
    expect(gaugeTarget(0)).toBe(2);
    expect(gaugeTarget(1)).toBe(12);
    expect(gaugeTarget(0.5)).toBe(7);
  });

  it('홀을 고르면 합은 항상 홀수(더블 없음), 짝이면 짝수', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 500; i++) {
      const odd = controlledDice(r, undefined, 'odd', 0.6);
      expect(sum(odd) % 2).toBe(1);
      expect(odd[0]).not.toBe(odd[1]);
      expect(sum(controlledDice(r, 0.3, 'even', 0.6)) % 2).toBe(0);
    }
  });

  it('게이지를 맞추면 노린 합 근처가 확실히 자주 나온다', () => {
    const r = mulberry32(3);
    let near = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) if (Math.abs(sum(controlledDice(r, 0.9, undefined, 0.6)) - gaugeTarget(0.9)) <= 1) near++;
    // 11 노림: 보통 굴림이면 10~12가 6/36 ≈ 17%, 조절이면 0.6 + 0.4×17% ≈ 67%
    expect(near / n).toBeGreaterThan(0.6);
    expect(near / n).toBeLessThan(0.75);
  });

  it('엔진: 설정이 켜져 있을 때만 반영, 잘못된 값은 거절', () => {
    const roll = (cfg: typeof DEFAULT_CONFIG) => {
      let odd = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const g = createGame([{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }], seed, cfg);
        const { events } = reduce(g, 'A', { type: 'ROLL', parity: 'odd' });
        const d = events.find((e): e is Extract<GameEvent, { type: 'dice' }> => e.type === 'dice')!;
        if (sum(d.dice) % 2 === 1) odd++;
      }
      return odd;
    };
    expect(roll(DEFAULT_CONFIG)).toBe(60);
    expect(roll({ ...DEFAULT_CONFIG, diceControl: false })).toBeLessThan(60);

    const g = createGame([{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }], 1, DEFAULT_CONFIG);
    expect(() => reduce(g, 'A', { type: 'ROLL', power: 2 })).toThrow(RuleError);
    expect(() => reduce(g, 'A', { type: 'ROLL', parity: 'x' as 'odd' })).toThrow(RuleError);
  });
});
