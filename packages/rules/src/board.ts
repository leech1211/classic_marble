// 기본맵(월드맵) 32칸 데이터.
// 배치는 원작 카카오판 월드맵(5주년 개편 후)을 따른다. 땅값은 원작 값을 확인하지 못해 자체 표.
// 모든 금액은 화폐 배율(GameConfig.moneyScale)을 곱하기 전 기준값이다.

export type TileKind =
  | 'start'
  | 'island'
  | 'olympic'
  | 'worldTravel'
  | 'city'
  | 'tourist'
  | 'fortune'
  | 'bonusGame'
  | 'tax';

export type ColorGroup =
  | 'g1' | 'g2' | 'g3' | 'g4'
  | 'g5' | 'g6' | 'g7' | 'g8';

export interface Tile {
  index: number;
  kind: TileKind;
  name: string;
  /** 0~3. 코너 칸은 다음 라인의 시작으로 취급하지 않고 null */
  line: 0 | 1 | 2 | 3 | null;
  /** 도시만 */
  group?: ColorGroup;
  /** 도시·관광지 땅값(기준값) */
  price?: number;
}

const TOURIST_PRICE = 150_000;

const city = (index: number, name: string, line: 0 | 1 | 2 | 3, group: ColorGroup, price: number): Tile =>
  ({ index, kind: 'city', name, line, group, price });
const tourist = (index: number, name: string, line: 0 | 1 | 2 | 3): Tile =>
  ({ index, kind: 'tourist', name, line, price: TOURIST_PRICE });
const special = (index: number, kind: TileKind, name: string, line: 0 | 1 | 2 | 3 | null): Tile =>
  ({ index, kind, name, line });

export const WORLD_MAP: readonly Tile[] = [
  special(0, 'start', '출발', null),
  // 1라인
  city(1, '방콕', 0, 'g1', 50_000),
  special(2, 'bonusGame', '보너스게임', 0),
  city(3, '베이징', 0, 'g1', 60_000),
  special(4, 'fortune', '포츈카드', 0),
  tourist(5, '독도', 0),
  city(6, '두바이', 0, 'g2', 80_000),
  city(7, '카이로', 0, 'g2', 80_000),
  special(8, 'island', '무인도', null),
  // 2라인
  tourist(9, '발리', 1),
  city(10, '도쿄', 1, 'g3', 100_000),
  city(11, '시드니', 1, 'g3', 100_000),
  special(12, 'fortune', '포츈카드', 1),
  city(13, '퀘벡', 1, 'g4', 120_000),
  tourist(14, '하와이', 1),
  city(15, '상파울루', 1, 'g4', 120_000),
  special(16, 'olympic', '올림픽', null),
  // 3라인
  city(17, '프라하', 2, 'g5', 140_000),
  tourist(18, '푸켓', 2),
  city(19, '베를린', 2, 'g5', 140_000),
  special(20, 'fortune', '포츈카드', 2),
  city(21, '모스크바', 2, 'g6', 160_000),
  city(22, '제네바', 2, 'g6', 160_000),
  city(23, '로마', 2, 'g6', 160_000),
  special(24, 'worldTravel', '세계여행', null),
  // 4라인
  tourist(25, '타히티', 3),
  city(26, '런던', 3, 'g7', 180_000),
  city(27, '파리', 3, 'g7', 180_000),
  special(28, 'fortune', '포츈카드', 3),
  city(29, '뉴욕', 3, 'g8', 200_000),
  special(30, 'tax', '국세청', 3),
  city(31, '서울', 3, 'g8', 220_000),
];

export const BOARD_SIZE = WORLD_MAP.length;

export const isOwnable = (t: Tile): boolean => t.kind === 'city' || t.kind === 'tourist';

/** 라인별 구매 가능한 칸 (라인 독점 판정용, 관광지 포함) */
export function ownableByLine(board: readonly Tile[]): Tile[][] {
  const lines: Tile[][] = [[], [], [], []];
  for (const t of board) if (isOwnable(t) && t.line !== null) lines[t.line]!.push(t);
  return lines;
}

/** 컬러 그룹별 도시 (컬러 독점·트리플 독점 판정용) */
export function citiesByGroup(board: readonly Tile[]): Map<ColorGroup, Tile[]> {
  const m = new Map<ColorGroup, Tile[]>();
  for (const t of board) {
    if (t.kind !== 'city' || !t.group) continue;
    const arr = m.get(t.group) ?? [];
    arr.push(t);
    m.set(t.group, arr);
  }
  return m;
}
