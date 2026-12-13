// 주사위 조절: 게이지(0~1)로 노리는 합을 정하고, 홀/짝으로 합의 홀짝을 정한다.
// 결과는 엔진의 시드 난수로만 정해지므로 서버·클라이언트가 같은 값을 얻는다.

export type Parity = 'odd' | 'even';

/** 게이지 값 → 노리는 합 (2~12) */
export function gaugeTarget(power: number): number {
  return 2 + Math.round(Math.min(1, Math.max(0, power)) * 10);
}

const ALL_PAIRS: [number, number][] = [];
for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) ALL_PAIRS.push([a, b]);

/**
 * 조절된 주사위.
 * - parity: 합이 반드시 그 홀짝 (홀이면 더블이 나올 수 없음)
 * - power: accuracy 확률로 합이 노린 값 ±1 안, 아니면 보통 굴림
 * 후보 쌍 중 하나를 고르므로 합별 확률은 실제 주사위 조합 수를 따른다.
 */
export function controlledDice(
  rand: () => number,
  power: number | undefined,
  parity: Parity | undefined,
  accuracy: number,
): [number, number] {
  let pool = ALL_PAIRS;
  if (parity) pool = pool.filter(([a, b]) => (a + b) % 2 === (parity === 'odd' ? 1 : 0));
  if (power !== undefined && rand() < accuracy) {
    const target = gaugeTarget(power);
    for (const spread of [1, 2]) {
      const near = pool.filter(([a, b]) => Math.abs(a + b - target) <= spread);
      if (near.length > 0) {
        pool = near;
        break;
      }
    }
  }
  return pool[Math.floor(rand() * pool.length)]!;
}
