import type { Tile } from './board';
import type { CardId, GameConfig } from './config';

export type PlayerId = string;

export interface PlayerState {
  id: PlayerId;
  name: string;
  cash: number;
  position: number;
  /** 출발 칸을 지나거나 도착한 횟수 (완주한 바퀴 수) */
  laps: number;
  bankrupt: boolean;
  /** 무인도에 남은 턴. 0이면 갇혀 있지 않음 */
  islandTurns: number;
  /** 이번 차례 연속 더블 횟수 */
  doublesInRow: number;
  /** 세계여행 칸에 도착해 다음 차례에 이동할 곳을 고른다 */
  travelPending: boolean;
  /** 보관 카드 (천사·할인·무인도 탈출) */
  cards: CardId[];
}

/** 건물 단계: 0=땅(땅문서), 1=별장, 2=빌딩, 3=호텔, 4=랜드마크 */
export type Level = 0 | 1 | 2 | 3 | 4;

export const LEVEL_NAMES = ['땅', '별장', '빌딩', '호텔', '랜드마크'] as const;

export interface TileState {
  owner: PlayerId | null;
  level: Level;
  /** 땅값+건설비 누적 (인수·매각·총자산 계산) */
  invested: number;
  /** 올림픽 개최 횟수 */
  olympicCount: number;
  /** 전염병: 이 턴까지 통행료 반값 (없으면 0/undefined) */
  epidemicUntil?: number;
}

export type WinReason = 'line' | 'triple' | 'tourist' | 'bankruptcy' | 'turnLimit';

export type Phase =
  | { kind: 'awaitRoll' }
  | { kind: 'awaitTravel' }
  | { kind: 'awaitBuy'; tile: number; maxLevel: Level }
  | { kind: 'awaitBuild'; tile: number; maxLevel: Level }
  | { kind: 'awaitTakeover'; tile: number; cost: number }
  | { kind: 'awaitOlympic' }
  | { kind: 'awaitStartBuild' }
  | { kind: 'awaitBonusBet' }
  | { kind: 'awaitSell'; debt: number; creditor: PlayerId | null; tile: number }
  /** 통행료를 내기 전: 천사·할인 카드를 쓸지 */
  | { kind: 'awaitShield'; tile: number; toll: number; card: 'angel' | 'discount' }
  /** 대상 칸을 골라 쓰는 카드. 도시 체인지는 내 도시(first 없음) → 상대 도시 순서 */
  | { kind: 'awaitCardTarget'; card: CardId; targets: number[]; first?: number }
  | { kind: 'gameOver'; winner: PlayerId | null; reason: WinReason };

export interface GameState {
  config: GameConfig;
  board: readonly Tile[];
  players: PlayerState[];
  tiles: TileState[];
  /** 지금 차례인 플레이어의 players 인덱스 */
  current: number;
  /** 라운드(모든 플레이어가 한 번씩 = 1턴), 1부터 */
  turn: number;
  phase: Phase;
  /** 국세청 적립금 */
  taxPot: number;
  /** 포츈카드 뽑을 더미 (앞에서부터 뽑음, 비면 다시 섞음) */
  deck: CardId[];
  rngState: number;
  /** 이번 이동이 더블이었는지 (한 번 더 굴림) */
  lastRollDouble: boolean;
}

export type Action =
  /** power: 게이지 0~1, parity: 홀/짝 (설정에서 주사위 조절을 켰을 때만 반영) */
  | { type: 'ROLL'; power?: number; parity?: 'odd' | 'even' }
  | { type: 'ESCAPE_ISLAND' }
  | { type: 'TRAVEL'; tile: number }
  | { type: 'BUY'; level: Level }
  | { type: 'BUILD'; level: Level }
  | { type: 'TAKEOVER' }
  | { type: 'SELL'; tile: number }
  | { type: 'CHOOSE_TILE'; tile: number }
  /** 보관 카드 사용 (통행료 앞 천사·할인, 무인도에서 탈출 카드) */
  | { type: 'USE_CARD' }
  | { type: 'BET'; amount: number }
  | { type: 'SKIP' };

/** 클라이언트가 연출에 쓰는 사건 로그 */
export type GameEvent =
  | { type: 'turnStart'; player: PlayerId; turn: number }
  | { type: 'dice'; player: PlayerId; dice: [number, number]; double: boolean }
  | { type: 'move'; player: PlayerId; from: number; to: number; steps: number }
  | { type: 'teleport'; player: PlayerId; from: number; to: number }
  | { type: 'salary'; player: PlayerId; amount: number }
  | { type: 'buy'; player: PlayerId; tile: number; level: Level; cost: number }
  | { type: 'build'; player: PlayerId; tile: number; level: Level; cost: number }
  | { type: 'toll'; from: PlayerId; to: PlayerId; tile: number; amount: number }
  | { type: 'takeover'; player: PlayerId; from: PlayerId; tile: number; cost: number }
  | { type: 'sell'; player: PlayerId; tile: number; amount: number }
  | { type: 'tax'; player: PlayerId; amount: number; pot: number }
  | { type: 'island'; player: PlayerId; reason: 'land' | 'tripleDouble' }
  | { type: 'islandStay'; player: PlayerId; turnsLeft: number }
  | { type: 'islandEscape'; player: PlayerId; how: 'double' | 'pay' | 'card' }
  | { type: 'travelReady'; player: PlayerId }
  | { type: 'travel'; player: PlayerId; to: number; cost: number }
  | { type: 'olympic'; player: PlayerId; tile: number; multiplier: number }
  | { type: 'bonusGame'; player: PlayerId; bet: number; won: boolean }
  | { type: 'fortune'; player: PlayerId }
  | { type: 'card'; player: PlayerId; card: CardId; replaced?: CardId }
  | { type: 'cardUse'; player: PlayerId; card: CardId; saved?: number }
  | { type: 'cardFizzle'; player: PlayerId; card: CardId }
  | { type: 'cardMoney'; player: PlayerId; card: CardId; amount: number }
  | { type: 'cityChange'; player: PlayerId; other: PlayerId; mine: number; theirs: number }
  | { type: 'forcedSale'; player: PlayerId; owner: PlayerId; tile: number; amount: number }
  | { type: 'demolish'; player: PlayerId; owner: PlayerId; tile: number; level: Level }
  | { type: 'epidemic'; player: PlayerId; tile: number; until: number }
  | { type: 'bankrupt'; player: PlayerId; creditor: PlayerId | null }
  | { type: 'gameOver'; winner: PlayerId | null; reason: WinReason };

export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}
