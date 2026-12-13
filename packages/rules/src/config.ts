// 방 설정. 원작에서 못 바꾸던 값(턴 수, 화폐 규모, 승리 조건, 카드 덱)을 전부 여기서 정한다.
// 규칙 코드는 숫자를 직접 쓰지 않고 이 값만 읽는다.

export type CardId =
  | 'angel'            // 천사: 통행료 1회 면제 (보관)
  | 'discount'         // 할인 쿠폰: 통행료 반값 1회 (보관)
  | 'islandEscape'     // 무인도 탈출 (보관)
  | 'goWorldTravel'    // 세계여행 칸으로 이동
  | 'goOlympic'        // 올림픽 칸으로 이동
  | 'goStart'          // 출발 칸으로 이동 (도착 시 원하는 내 지역 건설)
  | 'forceMove'        // 강제 이동
  | 'cityChange'       // 도시 체인지
  | 'halfPriceSale'    // 반값 매각
  | 'earthquake'       // 지진·태풍: 건물 1단계 파괴
  | 'epidemic'         // 전염병: 통행료 n턴 감소
  | 'donate'           // 기부
  | 'bonus'            // 보너스: 은행에서 돈 받음
  | 'taxRefund';       // 국세청 적립금 전액 수령

export interface GameConfig {
  /** 최대 턴 수. null이면 무제한 (턴 제한 도달 시 총자산 1위 승리) */
  maxTurns: number | null;
  /** 모든 금액(땅값·건물값·통행료·월급·시작 자금)에 곱하는 배율 */
  moneyScale: number;
  startMoney: number;
  salary: number;
  /** 통행료만 따로 곱하는 배율 */
  tollScale: number;
  /** 인수 비용 = 건물 포함 가치 × 이 값 */
  takeoverMultiplier: number;
  /** 매각가 = 투자금 × 이 값 */
  sellRatio: number;
  /** 별장·빌딩·호텔·랜드마크 건설비 = 땅값 × 배수 */
  buildCostMultipliers: { villa: number; building: number; hotel: number; landmark: number };
  /** 단계별 통행료 = 땅값 × 배수 (땅만, +별장, +빌딩, +호텔, 랜드마크) */
  tollMultipliers: [number, number, number, number, number];
  /** 관광지 통행료 = 땅값 × 이 값 × 소유한 관광지 수 */
  touristTollRate: number;
  /** 컬러 독점 시 통행료 배수 */
  colorMonopolyTollMultiplier: number;
  /** 올림픽 개최 횟수별 배수 (마지막 이후는 +olympicStepAfter 씩 증가) */
  olympicMultipliers: number[];
  olympicStepAfter: number;
  /** 국세청: 보유 현금의 비율, 중앙 적립금에 쌓임 */
  taxRate: number;
  islandMaxTurns: number;
  islandEscapeCost: number;
  worldTravelCost: number;
  /**
   * 바퀴별 한 번에 지을 수 있는 최고 단계 (index = 완주한 바퀴 수, 마지막 값이 이후 계속 적용).
   * 기본: 첫 바퀴 별장(1), 두 번째 바퀴 빌딩(2), 세 번째 바퀴부터 호텔(3)
   */
  buildLimitByLap: number[];
  /** 랜드마크: 호텔까지 지은 뒤 재방문 시 건설 */
  landmarkNeedsRevisit: boolean;
  win: {
    lineMonopoly: boolean;
    /** 라인 독점에 관광지 포함 */
    lineIncludesTourist: boolean;
    tripleMonopoly: boolean;
    tripleGroupsNeeded: number;
    touristMonopoly: boolean;
    /** null = 맵의 관광지 전부 */
    touristNeeded: number | null;
  };
  /** 카드별 덱 매수. 0이면 사용 안 함 */
  deck: Record<CardId, number>;
  cardEffects: {
    /** 기부 카드 금액 (화폐 배율 적용 전) */
    donate: number;
    /** 보너스 카드 금액 (화폐 배율 적용 전) */
    bonus: number;
    /** 전염병: 통행료 반감 턴 수 */
    epidemicTurns: number;
    /** 반값 매각: 땅 주인이 받는 비율 (투자금 대비) */
    halfSaleRatio: number;
    /** 강제 이동 범위 (앞뒤 n칸) */
    forceMoveRange: number;
    /** 보관 카드 최대 장수 */
    maxHeld: number;
  };
  /** 턴 제한 시간(초). null이면 없음 */
  turnTimeLimitSec: number | null;
  /** 주사위 조절(꾹 눌러 게이지 + 홀/짝) 허용 */
  diceControl: boolean;
  /** 게이지가 먹힐 확률 (노린 합 ±1) */
  diceControlAccuracy: number;
  minPlayers: number;
  maxPlayers: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  maxTurns: 30,
  moneyScale: 1,
  startMoney: 2_000_000,
  salary: 200_000,
  tollScale: 1,
  takeoverMultiplier: 2,
  sellRatio: 0.5,
  buildCostMultipliers: { villa: 0.5, building: 1, hotel: 1.5, landmark: 2 },
  tollMultipliers: [0.2, 0.6, 1.4, 2.6, 4],
  touristTollRate: 0.5,
  colorMonopolyTollMultiplier: 2,
  olympicMultipliers: [2, 4, 8],
  olympicStepAfter: 2,
  taxRate: 0.1,
  islandMaxTurns: 3,
  islandEscapeCost: 200_000,
  worldTravelCost: 200_000,
  buildLimitByLap: [1, 2, 3],
  landmarkNeedsRevisit: true,
  win: {
    lineMonopoly: true,
    lineIncludesTourist: true,
    tripleMonopoly: true,
    tripleGroupsNeeded: 3,
    touristMonopoly: true,
    touristNeeded: null,
  },
  deck: {
    angel: 2,
    discount: 2,
    islandEscape: 2,
    goWorldTravel: 1,
    goOlympic: 1,
    goStart: 2,
    forceMove: 2,
    cityChange: 1,
    halfPriceSale: 1,
    earthquake: 1,
    epidemic: 1,
    donate: 1,
    bonus: 2,
    taxRefund: 1,
  },
  cardEffects: {
    donate: 200_000,
    bonus: 300_000,
    epidemicTurns: 3,
    halfSaleRatio: 0.5,
    forceMoveRange: 3,
    maxHeld: 1,
  },
  turnTimeLimitSec: 30,
  diceControl: true,
  diceControlAccuracy: 0.6,
  minPlayers: 2,
  maxPlayers: 4,
};

/** 올림픽 n번째 개최(1부터) 배수: 2 → 4 → 8 → 10 → 12 … */
export function olympicMultiplier(config: GameConfig, timesHosted: number): number {
  if (timesHosted <= 0) return 1;
  const list = config.olympicMultipliers;
  if (timesHosted <= list.length) return list[timesHosted - 1]!;
  const last = list[list.length - 1] ?? 1;
  return last + (timesHosted - list.length) * config.olympicStepAfter;
}

/** 화폐 배율을 적용한 금액 */
export const scaled = (config: GameConfig, amount: number): number => Math.round(amount * config.moneyScale);
