import { describe, expect, it } from 'vitest';
import { WORLD_MAP, BOARD_SIZE, ownableByLine, citiesByGroup } from './board';
import { DEFAULT_CONFIG, olympicMultiplier } from './config';

describe('기본맵(월드맵)', () => {
  it('32칸이고 index가 순서대로다', () => {
    expect(BOARD_SIZE).toBe(32);
    WORLD_MAP.forEach((t, i) => expect(t.index).toBe(i));
  });

  it('코너는 0·8·16·24 칸', () => {
    expect(WORLD_MAP[0]!.kind).toBe('start');
    expect(WORLD_MAP[8]!.kind).toBe('island');
    expect(WORLD_MAP[16]!.kind).toBe('olympic');
    expect(WORLD_MAP[24]!.kind).toBe('worldTravel');
  });

  it('칸 구성: 도시 17 · 관광지 5 · 포츈카드 4 · 보너스게임 1 · 국세청 1', () => {
    const count = (k: string) => WORLD_MAP.filter((t) => t.kind === k).length;
    expect(count('city')).toBe(17);
    expect(count('tourist')).toBe(5);
    expect(count('fortune')).toBe(4);
    expect(count('bonusGame')).toBe(1);
    expect(count('tax')).toBe(1);
  });

  it('라인마다 코너 사이 7칸', () => {
    for (let line = 0; line < 4; line++) {
      expect(WORLD_MAP.filter((t) => t.line === line)).toHaveLength(7);
    }
  });

  it('라인 독점 대상(관광지 포함) 칸 수', () => {
    expect(ownableByLine(WORLD_MAP).map((l) => l.length)).toEqual([5, 6, 6, 5]);
  });

  it('컬러 그룹 8개, 그룹당 2~3 도시', () => {
    const groups = citiesByGroup(WORLD_MAP);
    expect(groups.size).toBe(8);
    for (const cities of groups.values()) {
      expect(cities.length).toBeGreaterThanOrEqual(2);
      expect(cities.length).toBeLessThanOrEqual(3);
    }
  });
});

describe('올림픽 배수', () => {
  it('2 → 4 → 8 → 10 → 12', () => {
    expect([1, 2, 3, 4, 5].map((n) => olympicMultiplier(DEFAULT_CONFIG, n))).toEqual([2, 4, 8, 10, 12]);
  });
});
