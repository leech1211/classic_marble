// 시드 기반 난수 (mulberry32). 상태를 GameState에 숫자로 저장해 리플레이·재현이 가능하다.

/** [0, 1) 난수와 다음 상태를 돌려준다 */
export function nextRandom(state: number): [value: number, next: number] {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}
