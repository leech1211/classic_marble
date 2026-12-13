// 3D 보드 좌표. 2D 보드와 같은 배치: 9×9 테두리, 0(출발)=오른쪽 아래(카메라 쪽), 반시계 방향.
// x: 왼쪽 -, 오른쪽 + / z: 카메라 쪽 + / 칸 간격 1

export const TILE = 1;
export const TILE_SIZE = 0.94;
export const TILE_TOP = 0.12;

export function tileXZ(index: number): [number, number] {
  let row: number;
  let col: number;
  if (index <= 8) { row = 9; col = 9 - index; }
  else if (index <= 16) { row = 9 - (index - 8); col = 1; }
  else if (index <= 24) { row = 1; col = 1 + (index - 16); }
  else { row = 1 + (index - 24); col = 9; }
  return [(col - 5) * TILE, (row - 5) * TILE];
}

/** 말 여러 개가 한 칸에 있을 때 겹치지 않게 (플레이어 순서별 자리) */
export const TOKEN_OFFSETS: [number, number][] = [
  [-0.2, -0.16],
  [0.2, -0.16],
  [-0.2, 0.2],
  [0.2, 0.2],
];

/** 도시 그룹 색 (진한 색, 2D 보드의 --g1~--g8과 같은 값) */
export const GROUP_COLORS: Record<string, string> = {
  g1: '#ff5d73', g2: '#ff9334', g3: '#ffc93c', g4: '#5cc85a',
  g5: '#22b8a7', g6: '#3f86f2', g7: '#8f5ff0', g8: '#ee55c8',
};

export const ACCENT = '#ff7a45';

/**
 * 칸 글씨를 카메라(화면 아래) 쪽에서 바로 읽히게 돌리는 각도.
 * 마름모 시점이라 글씨 아래쪽이 +x 또는 +z(카메라 쪽)를 향해야 한다:
 * 1라인(z=+4)·2라인(x=-4)은 +z/+x 쪽, 3라인(z=-4)·4라인(x=+4)도 같은 방향. 모서리는 대각선
 */
export function tileYaw(index: number): number {
  if (index % 8 === 0) return Math.PI / 4;
  if (index < 8) return 0;
  if (index < 16) return Math.PI / 2;
  if (index < 24) return 0;
  return Math.PI / 2;
}

/** 마름모 시점: 출발(오른쪽 아래 모서리)이 화면 아래쪽, 카메라는 대각선 위 */
export const VIEW_DIR: [number, number, number] = [0.53, 0.74, 0.53];
/** 화면 오른쪽 방향(바닥 기준) */
export const SCREEN_RIGHT: [number, number] = [Math.SQRT1_2, -Math.SQRT1_2];
/** 화면 위쪽 방향(바닥 기준) */
export const SCREEN_UP: [number, number] = [-Math.SQRT1_2, -Math.SQRT1_2];
