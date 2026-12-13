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

export const GROUP_COLORS: Record<string, string> = {
  g1: '#f28b82', g2: '#f6ae63', g3: '#f7d55c', g4: '#9ed36a',
  g5: '#5ec6b8', g6: '#6aa8f0', g7: '#a68bf0', g8: '#e47fc4',
};

export const ACCENT = '#ff7a45';
