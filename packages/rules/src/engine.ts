// 규칙 엔진: reduce(state, player, action) → { state, events }
// 입력 state는 바꾸지 않는다(복사본을 고쳐 돌려줌). 같은 state·action이면 결과가 항상 같다.

import { WORLD_MAP, isOwnable, type Tile } from './board';
import { DEFAULT_CONFIG, olympicMultiplier, scaled, type CardId, type GameConfig } from './config';
import { CARDS, CARD_IDS } from './cards';
import { nextRandom } from './rng';
import { controlledDice, type Parity } from './dice';
import {
  LEVEL_NAMES,
  RuleError,
  type Action,
  type GameEvent,
  type GameState,
  type Level,
  type PlayerId,
  type PlayerState,
  type WinReason,
} from './types';

export interface ReduceResult {
  state: GameState;
  events: GameEvent[];
}

export interface ReduceOptions {
  /** 테스트·핫시트 디버그 전용. 서버는 절대 클라이언트 값을 넣지 않는다 */
  dice?: [number, number];
}

// ───────────────────────── 생성 ─────────────────────────

export function createGame(
  players: { id: PlayerId; name: string }[],
  seed: number,
  config: GameConfig = DEFAULT_CONFIG,
  board: readonly Tile[] = WORLD_MAP,
): GameState {
  if (players.length < config.minPlayers || players.length > config.maxPlayers) {
    throw new RuleError(`인원은 ${config.minPlayers}~${config.maxPlayers}명이어야 합니다`);
  }
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new RuleError('플레이어 id가 겹칩니다');
  const [deck, rngState] = shuffledDeck(config, seed | 0, []);
  return {
    config,
    board,
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      cash: scaled(config, config.startMoney),
      position: 0,
      laps: 0,
      bankrupt: false,
      islandTurns: 0,
      doublesInRow: 0,
      travelPending: false,
      cards: [],
    })),
    tiles: board.map(() => ({ owner: null, level: 0, invested: 0, olympicCount: 0 })),
    current: 0,
    turn: 1,
    phase: { kind: 'awaitRoll' },
    taxPot: 0,
    deck,
    rngState,
    lastRollDouble: false,
  };
}

/** 설정의 매수대로 카드를 만들어 섞는다. 플레이어가 들고 있는 카드는 뺀다 */
function shuffledDeck(config: GameConfig, rngState: number, held: CardId[]): [CardId[], number] {
  const pool: CardId[] = [];
  for (const id of CARD_IDS) {
    const n = Math.max(0, config.deck[id] ?? 0) - held.filter((h) => h === id).length;
    for (let i = 0; i < n; i++) pool.push(id);
  }
  let r = rngState;
  for (let i = pool.length - 1; i > 0; i--) {
    const [v, next] = nextRandom(r);
    r = next;
    const j = Math.floor(v * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return [pool, r];
}

// ───────────────────────── 계산 도우미 (UI·봇도 사용) ─────────────────────────

/** 해당 단계 하나를 짓는 비용 (0=땅) */
export function levelCost(s: GameState, tileIndex: number, level: Level): number {
  const tile = s.board[tileIndex]!;
  const price = scaled(s.config, tile.price ?? 0);
  const m = s.config.buildCostMultipliers;
  const mult = [1, m.villa, m.building, m.hotel, m.landmark][level]!;
  return Math.round(price * mult);
}

/** 현재 단계 다음부터 target까지 짓는 비용. 빈 땅이면 from = -1 */
export function buildCost(s: GameState, tileIndex: number, from: number, to: Level): number {
  let sum = 0;
  for (let l = from + 1; l <= to; l++) sum += levelCost(s, tileIndex, l as Level);
  return sum;
}

export function ownsWholeGroup(s: GameState, playerId: PlayerId, tileIndex: number): boolean {
  const group = s.board[tileIndex]!.group;
  if (!group) return false;
  return s.board.every((t, i) => t.group !== group || s.tiles[i]!.owner === playerId);
}

export function tollFor(s: GameState, tileIndex: number): number {
  const tile = s.board[tileIndex]!;
  const ts = s.tiles[tileIndex]!;
  if (!ts.owner) return 0;
  const price = scaled(s.config, tile.price ?? 0);
  let toll: number;
  if (tile.kind === 'tourist') {
    const owned = s.board.filter((t, i) => t.kind === 'tourist' && s.tiles[i]!.owner === ts.owner).length;
    toll = price * s.config.touristTollRate * owned;
  } else {
    toll = price * s.config.tollMultipliers[ts.level];
    if (ownsWholeGroup(s, ts.owner, tileIndex)) toll *= s.config.colorMonopolyTollMultiplier;
  }
  toll *= olympicMultiplier(s.config, ts.olympicCount);
  if (epidemicActive(s, tileIndex)) toll *= 0.5;
  toll *= s.config.tollScale;
  return Math.round(toll);
}

export function epidemicActive(s: GameState, tileIndex: number): boolean {
  return (s.tiles[tileIndex]!.epidemicUntil ?? 0) >= s.turn;
}

export function takeoverCost(s: GameState, tileIndex: number): number {
  return Math.round(s.tiles[tileIndex]!.invested * s.config.takeoverMultiplier);
}

export function sellValue(s: GameState, tileIndex: number): number {
  return Math.floor(s.tiles[tileIndex]!.invested * s.config.sellRatio);
}

export function canBeTakenOver(s: GameState, tileIndex: number): boolean {
  return s.board[tileIndex]!.kind === 'city' && s.tiles[tileIndex]!.level < 4;
}

/** 총자산 = 현금 + 투자금 */
export function assetValue(s: GameState, playerId: PlayerId): number {
  const p = s.players.find((x) => x.id === playerId)!;
  return p.cash + s.tiles.reduce((sum, t) => sum + (t.owner === playerId ? t.invested : 0), 0);
}

export function ownedTiles(s: GameState, playerId: PlayerId): number[] {
  return s.tiles.flatMap((t, i) => (t.owner === playerId ? [i] : []));
}

/** 바퀴 수에 따른 한 번에 지을 수 있는 최고 단계 (땅~호텔) */
export function lapBuildLimit(s: GameState, playerId: PlayerId): Level {
  const p = s.players.find((x) => x.id === playerId)!;
  const list = s.config.buildLimitByLap;
  const v = list[Math.min(p.laps, list.length - 1)] ?? 3;
  return Math.max(0, Math.min(3, v)) as Level;
}

/** 이 칸에서 지금 지을 수 있는 최고 단계. 랜드마크는 호텔이 이미 있을 때(재방문)만 */
export function maxBuildLevel(s: GameState, tileIndex: number, playerId: PlayerId): Level {
  const tile = s.board[tileIndex]!;
  if (tile.kind === 'tourist') return 0;
  const level = s.tiles[tileIndex]!.level;
  if (level === 3 && s.tiles[tileIndex]!.owner === playerId) return 4;
  const cap = lapBuildLimit(s, playerId);
  if (!s.config.landmarkNeedsRevisit && cap === 3) return 4;
  return cap;
}

/** 출발 칸에서 건설할 수 있는 내 도시 */
export function startBuildTargets(s: GameState, playerId: PlayerId): number[] {
  return ownedTiles(s, playerId).filter(
    (i) => s.board[i]!.kind === 'city' && maxBuildLevel(s, i, playerId) > s.tiles[i]!.level,
  );
}

export function currentPlayer(s: GameState): PlayerState {
  return s.players[s.current]!;
}

// ───────────────────────── reduce ─────────────────────────

export function reduce(state: GameState, playerId: PlayerId, action: Action, opts: ReduceOptions = {}): ReduceResult {
  if (state.phase.kind === 'gameOver') throw new RuleError('게임이 끝났습니다');
  if (currentPlayer(state).id !== playerId) throw new RuleError('내 차례가 아닙니다');
  const s: GameState = structuredClone(state);
  const ev: GameEvent[] = [];
  const ctx: Ctx = { s, ev, opts };
  handle(ctx, action);
  return { state: s, events: ev };
}

interface Ctx {
  s: GameState;
  ev: GameEvent[];
  opts: ReduceOptions;
}

function fail(msg: string): never {
  throw new RuleError(msg);
}

function handle(c: Ctx, a: Action): void {
  const { s } = c;
  const p = currentPlayer(s);
  const ph = s.phase;

  switch (a.type) {
    case 'ROLL': {
      if (ph.kind !== 'awaitRoll') fail('지금은 주사위를 굴릴 수 없습니다');
      if (a.power !== undefined && !(typeof a.power === 'number' && a.power >= 0 && a.power <= 1)) fail('게이지 값이 잘못되었습니다');
      if (a.parity !== undefined && a.parity !== 'odd' && a.parity !== 'even') fail('홀/짝 값이 잘못되었습니다');
      return roll(c, s.config.diceControl ? a : {});
    }

    case 'ESCAPE_ISLAND': {
      if (ph.kind !== 'awaitRoll' || p.islandTurns === 0) fail('무인도에 있지 않습니다');
      const cost = scaled(s.config, s.config.islandEscapeCost);
      if (p.cash < cost) fail('탈출 비용이 부족합니다');
      p.cash -= cost;
      p.islandTurns = 0;
      c.ev.push({ type: 'islandEscape', player: p.id, how: 'pay' });
      return; // 그대로 awaitRoll
    }

    case 'TRAVEL': {
      if (ph.kind !== 'awaitTravel') fail('세계여행 중이 아닙니다');
      if (!Number.isInteger(a.tile) || a.tile < 0 || a.tile >= s.board.length || s.board[a.tile]!.kind === 'worldTravel') {
        fail('갈 수 없는 칸입니다');
      }
      const cost = scaled(s.config, s.config.worldTravelCost);
      if (p.cash < cost) fail('여행 비용이 부족합니다');
      p.cash -= cost;
      p.travelPending = false;
      s.lastRollDouble = false;
      c.ev.push({ type: 'travel', player: p.id, to: a.tile, cost });
      moveTo(c, a.tile);
      return;
    }

    case 'BUY': {
      if (ph.kind !== 'awaitBuy') fail('살 수 있는 칸이 아닙니다');
      const tile = s.board[ph.tile]!;
      if (tile.kind === 'tourist' && a.level !== 0) fail('관광지에는 건물을 지을 수 없습니다');
      if (a.level < 0 || a.level > ph.maxLevel) fail(`이번 바퀴에는 ${LEVEL_NAMES[ph.maxLevel]}까지 지을 수 있습니다`);
      const cost = buildCost(s, ph.tile, -1, a.level);
      if (p.cash < cost) fail('돈이 부족합니다');
      p.cash -= cost;
      s.tiles[ph.tile] = { owner: p.id, level: a.level, invested: cost, olympicCount: 0 };
      c.ev.push({ type: 'buy', player: p.id, tile: ph.tile, level: a.level, cost });
      if (checkMonopoly(c, p.id)) return;
      return endTurn(c);
    }

    case 'BUILD': {
      if (ph.kind !== 'awaitBuild') fail('건설할 수 있는 칸이 아닙니다');
      const ts = s.tiles[ph.tile]!;
      if (a.level <= ts.level || a.level > ph.maxLevel) fail('지을 수 없는 단계입니다');
      const cost = buildCost(s, ph.tile, ts.level, a.level);
      if (p.cash < cost) fail('돈이 부족합니다');
      p.cash -= cost;
      ts.level = a.level;
      ts.invested += cost;
      c.ev.push({ type: 'build', player: p.id, tile: ph.tile, level: a.level, cost });
      return endTurn(c);
    }

    case 'TAKEOVER': {
      if (ph.kind !== 'awaitTakeover') fail('인수할 수 있는 칸이 아닙니다');
      const ts = s.tiles[ph.tile]!;
      const owner = s.players.find((x) => x.id === ts.owner)!;
      if (p.cash < ph.cost) fail('돈이 부족합니다');
      p.cash -= ph.cost;
      owner.cash += ph.cost;
      ts.owner = p.id;
      c.ev.push({ type: 'takeover', player: p.id, from: owner.id, tile: ph.tile, cost: ph.cost });
      if (checkMonopoly(c, p.id)) return;
      const max = maxBuildLevel(s, ph.tile, p.id);
      if (max > ts.level && p.cash >= levelCost(s, ph.tile, (ts.level + 1) as Level)) {
        s.phase = { kind: 'awaitBuild', tile: ph.tile, maxLevel: max };
        return;
      }
      return endTurn(c);
    }

    case 'SELL': {
      if (ph.kind !== 'awaitSell') fail('지금은 매각할 수 없습니다');
      if (s.tiles[a.tile]?.owner !== p.id) fail('내 땅이 아닙니다');
      const amount = sellValue(s, a.tile);
      p.cash += amount;
      s.tiles[a.tile] = { owner: null, level: 0, invested: 0, olympicCount: 0 };
      c.ev.push({ type: 'sell', player: p.id, tile: a.tile, amount });
      if (p.cash >= ph.debt) {
        payDebt(c, ph.debt, ph.creditor, ph.tile);
        return afterToll(c, ph.tile);
      }
      if (ownedTiles(s, p.id).length === 0) return goBankrupt(c, ph.creditor);
      return;
    }

    case 'USE_CARD': {
      if (ph.kind === 'awaitShield') {
        const i = p.cards.indexOf(ph.card);
        if (i < 0) fail('카드가 없습니다');
        p.cards.splice(i, 1);
        const pay = ph.card === 'angel' ? 0 : Math.round(ph.toll / 2);
        c.ev.push({ type: 'cardUse', player: p.id, card: ph.card, saved: ph.toll - pay });
        return settleToll(c, ph.tile, pay);
      }
      if (ph.kind === 'awaitRoll' && p.islandTurns > 0) {
        const i = p.cards.indexOf('islandEscape');
        if (i < 0) fail('무인도 탈출 카드가 없습니다');
        p.cards.splice(i, 1);
        p.islandTurns = 0;
        c.ev.push({ type: 'cardUse', player: p.id, card: 'islandEscape' });
        c.ev.push({ type: 'islandEscape', player: p.id, how: 'card' });
        return; // 그대로 awaitRoll
      }
      return fail('지금은 카드를 쓸 수 없습니다');
    }

    case 'CHOOSE_TILE': {
      if (ph.kind === 'awaitCardTarget') {
        if (!ph.targets.includes(a.tile)) fail('고를 수 없는 칸입니다');
        return applyTargetCard(c, ph.card, a.tile, ph.first);
      }
      if (ph.kind === 'awaitOlympic') {
        if (s.tiles[a.tile]?.owner !== p.id) fail('내 땅만 고를 수 있습니다');
        const ts = s.tiles[a.tile]!;
        ts.olympicCount += 1;
        c.ev.push({ type: 'olympic', player: p.id, tile: a.tile, multiplier: olympicMultiplier(s.config, ts.olympicCount) });
        return endTurn(c);
      }
      if (ph.kind === 'awaitStartBuild') {
        if (!startBuildTargets(s, p.id).includes(a.tile)) fail('건설할 수 없는 칸입니다');
        s.phase = { kind: 'awaitBuild', tile: a.tile, maxLevel: maxBuildLevel(s, a.tile, p.id) };
        return;
      }
      return fail('지금은 칸을 고를 수 없습니다');
    }

    case 'BET': {
      if (ph.kind !== 'awaitBonusBet') fail('보너스게임 중이 아닙니다');
      if (!Number.isInteger(a.amount) || a.amount <= 0 || a.amount > p.cash) fail('걸 수 없는 금액입니다');
      const won = rand(c) < 0.5;
      p.cash += won ? a.amount : -a.amount;
      c.ev.push({ type: 'bonusGame', player: p.id, bet: a.amount, won });
      return endTurn(c);
    }

    case 'SKIP': {
      switch (ph.kind) {
        case 'awaitTravel':
          p.travelPending = false;
          s.phase = { kind: 'awaitRoll' };
          return;
        case 'awaitBuy':
        case 'awaitBuild':
        case 'awaitTakeover':
        case 'awaitOlympic':
        case 'awaitStartBuild':
        case 'awaitBonusBet':
          return endTurn(c);
        case 'awaitShield':
          return settleToll(c, ph.tile, ph.toll);
        case 'awaitCardTarget':
          c.ev.push({ type: 'cardFizzle', player: p.id, card: ph.card });
          return endTurn(c);
        default:
          return fail('건너뛸 수 없습니다');
      }
    }
  }
}

// ───────────────────────── 흐름 ─────────────────────────

function rand(c: Ctx): number {
  const [v, next] = nextRandom(c.s.rngState);
  c.s.rngState = next;
  return v;
}

function rollDice(c: Ctx, ctl: { power?: number; parity?: Parity } = {}): [number, number] {
  if (c.opts.dice) {
    const d = c.opts.dice;
    c.opts = { ...c.opts, dice: undefined }; // 한 번만 사용
    return d;
  }
  if (ctl.power !== undefined || ctl.parity) {
    return controlledDice(() => rand(c), ctl.power, ctl.parity, c.s.config.diceControlAccuracy);
  }
  return [1 + Math.floor(rand(c) * 6), 1 + Math.floor(rand(c) * 6)];
}

function roll(c: Ctx, ctl: { power?: number; parity?: Parity } = {}): void {
  const { s } = c;
  const p = currentPlayer(s);
  const dice = rollDice(c, ctl);
  const double = dice[0] === dice[1];
  c.ev.push({ type: 'dice', player: p.id, dice, double });

  if (p.islandTurns > 0) {
    if (double) {
      p.islandTurns = 0;
      s.lastRollDouble = false; // 탈출 더블은 한 번 더 굴리지 않음
      c.ev.push({ type: 'islandEscape', player: p.id, how: 'double' });
      return moveBy(c, dice[0] + dice[1]);
    }
    p.islandTurns -= 1;
    s.lastRollDouble = false;
    c.ev.push({ type: 'islandStay', player: p.id, turnsLeft: p.islandTurns });
    return endTurn(c);
  }

  if (double) {
    p.doublesInRow += 1;
    if (p.doublesInRow >= 3) return sendToIsland(c, 'tripleDouble');
  }
  s.lastRollDouble = double;
  moveBy(c, dice[0] + dice[1]);
}

function sendToIsland(c: Ctx, reason: 'land' | 'tripleDouble'): void {
  const { s } = c;
  const p = currentPlayer(s);
  const island = s.board.findIndex((t) => t.kind === 'island');
  if (reason === 'tripleDouble') {
    c.ev.push({ type: 'teleport', player: p.id, from: p.position, to: island });
    p.position = island;
  }
  p.islandTurns = s.config.islandMaxTurns;
  p.doublesInRow = 0;
  s.lastRollDouble = false;
  c.ev.push({ type: 'island', player: p.id, reason });
  endTurn(c);
}

function moveBy(c: Ctx, steps: number): void {
  const { s } = c;
  const p = currentPlayer(s);
  const n = s.board.length;
  const from = p.position;
  const to = (from + steps) % n;
  p.position = to;
  c.ev.push({ type: 'move', player: p.id, from, to, steps });
  if (from + steps >= n) paySalary(c);
  landOn(c);
}

function moveTo(c: Ctx, target: number): void {
  const n = c.s.board.length;
  moveBy(c, (target - currentPlayer(c.s).position + n) % n);
}

function paySalary(c: Ctx): void {
  const p = currentPlayer(c.s);
  const amount = scaled(c.s.config, c.s.config.salary);
  p.cash += amount;
  p.laps += 1;
  c.ev.push({ type: 'salary', player: p.id, amount });
}

function landOn(c: Ctx): void {
  const { s } = c;
  const p = currentPlayer(s);
  const idx = p.position;
  const tile = s.board[idx]!;
  const ts = s.tiles[idx]!;

  switch (tile.kind) {
    case 'start':
      if (startBuildTargets(s, p.id).length > 0) {
        s.phase = { kind: 'awaitStartBuild' };
        return;
      }
      return endTurn(c);

    case 'island':
      return sendToIsland(c, 'land');

    case 'olympic':
      if (ownedTiles(s, p.id).length > 0) {
        s.phase = { kind: 'awaitOlympic' };
        return;
      }
      return endTurn(c);

    case 'worldTravel':
      p.travelPending = true;
      s.lastRollDouble = false;
      c.ev.push({ type: 'travelReady', player: p.id });
      return endTurn(c);

    case 'tax': {
      const amount = Math.floor(p.cash * s.config.taxRate);
      p.cash -= amount;
      s.taxPot += amount;
      c.ev.push({ type: 'tax', player: p.id, amount, pot: s.taxPot });
      return endTurn(c);
    }

    case 'fortune':
      return drawCard(c);

    case 'bonusGame':
      if (p.cash > 0) {
        s.phase = { kind: 'awaitBonusBet' };
        return;
      }
      return endTurn(c);

    case 'city':
    case 'tourist': {
      if (ts.owner === null) {
        if (p.cash >= levelCost(s, idx, 0)) {
          s.phase = { kind: 'awaitBuy', tile: idx, maxLevel: maxBuildLevel(s, idx, p.id) === 4 ? 3 : maxBuildLevel(s, idx, p.id) };
          return;
        }
        return endTurn(c);
      }
      if (ts.owner === p.id) {
        const max = maxBuildLevel(s, idx, p.id);
        if (tile.kind === 'city' && max > ts.level && p.cash >= levelCost(s, idx, (ts.level + 1) as Level)) {
          s.phase = { kind: 'awaitBuild', tile: idx, maxLevel: max };
          return;
        }
        return endTurn(c);
      }
      return chargeToll(c, idx);
    }
  }
}

function chargeToll(c: Ctx, idx: number): void {
  const { s } = c;
  const p = currentPlayer(s);
  const amount = tollFor(s, idx);
  // 천사·할인 카드가 있으면 쓸지 먼저 묻는다 (천사 우선)
  const card = p.cards.includes('angel') ? 'angel' : p.cards.includes('discount') ? 'discount' : null;
  if (card && amount > 0) {
    s.phase = { kind: 'awaitShield', tile: idx, toll: amount, card };
    return;
  }
  settleToll(c, idx, amount);
}

/** 정해진 금액의 통행료를 낸다. 모자라면 매각 단계, 팔아도 안 되면 파산 */
function settleToll(c: Ctx, idx: number, amount: number): void {
  const { s } = c;
  const p = currentPlayer(s);
  const creditor = s.tiles[idx]!.owner;
  if (p.cash >= amount) {
    payDebt(c, amount, creditor, idx);
    return afterToll(c, idx);
  }
  const liquid = p.cash + ownedTiles(s, p.id).reduce((sum, i) => sum + sellValue(s, i), 0);
  if (liquid < amount) return goBankrupt(c, creditor);
  s.phase = { kind: 'awaitSell', debt: amount, creditor, tile: idx };
}

function payDebt(c: Ctx, amount: number, creditor: PlayerId | null, tile: number): void {
  const p = currentPlayer(c.s);
  p.cash -= amount;
  if (creditor) {
    c.s.players.find((x) => x.id === creditor)!.cash += amount;
    c.ev.push({ type: 'toll', from: p.id, to: creditor, tile, amount });
  }
}

function afterToll(c: Ctx, idx: number): void {
  const { s } = c;
  const p = currentPlayer(s);
  const ts = s.tiles[idx]!;
  // 매각하느라 땅이 은행으로 돌아갔거나 이미 내 땅이면 인수 없음
  if (ts.owner && ts.owner !== p.id && canBeTakenOver(s, idx)) {
    const cost = takeoverCost(s, idx);
    if (p.cash >= cost) {
      s.phase = { kind: 'awaitTakeover', tile: idx, cost };
      return;
    }
  }
  endTurn(c);
}

function goBankrupt(c: Ctx, creditor: PlayerId | null): void {
  const { s } = c;
  const p = currentPlayer(s);
  if (creditor) s.players.find((x) => x.id === creditor)!.cash += p.cash;
  p.cash = 0;
  p.bankrupt = true;
  p.islandTurns = 0;
  p.travelPending = false;
  s.tiles.forEach((t, i) => {
    if (t.owner === p.id) s.tiles[i] = { owner: null, level: 0, invested: 0, olympicCount: 0 };
  });
  s.lastRollDouble = false;
  c.ev.push({ type: 'bankrupt', player: p.id, creditor });
  const alive = s.players.filter((x) => !x.bankrupt);
  if (alive.length === 1) return finish(c, alive[0]!.id, 'bankruptcy');
  endTurn(c);
}

// ───────────────────────── 포츈카드 ─────────────────────────

/** 대상 칸을 고르는 카드의 후보. 도시 체인지는 first(내 도시)를 고른 뒤 상대 도시 */
export function cardTargets(s: GameState, card: CardId, playerId: PlayerId, first?: number): number[] {
  const n = s.board.length;
  const me = s.players.find((x) => x.id === playerId)!;
  const theirCity = (i: number) => {
    const ts = s.tiles[i]!;
    return s.board[i]!.kind === 'city' && ts.owner !== null && ts.owner !== playerId && ts.level < 4;
  };
  const all = s.board.map((_, i) => i);
  switch (card) {
    case 'forceMove': {
      const r = s.config.cardEffects.forceMoveRange;
      const set = new Set<number>();
      for (let d = 1; d <= r; d++) {
        set.add((me.position + d) % n);
        set.add((me.position - d + n) % n);
      }
      set.delete(me.position);
      return [...set].sort((a, b) => a - b);
    }
    case 'cityChange': {
      const theirs = all.filter(theirCity);
      if (first !== undefined) return theirs;
      if (theirs.length === 0) return [];
      return all.filter((i) => s.board[i]!.kind === 'city' && s.tiles[i]!.owner === playerId && s.tiles[i]!.level < 4);
    }
    case 'halfPriceSale':
      return all.filter(theirCity);
    case 'earthquake':
      return all.filter((i) => theirCity(i) && s.tiles[i]!.level >= 1);
    case 'epidemic':
      return all.filter((i) => isOwnable(s.board[i]!) && s.tiles[i]!.owner !== null && s.tiles[i]!.owner !== playerId);
    default:
      return [];
  }
}

function drawCard(c: Ctx): void {
  const { s } = c;
  const p = currentPlayer(s);
  if (s.deck.length === 0) {
    const held = s.players.flatMap((x) => x.cards);
    const [deck, r] = shuffledDeck(s.config, s.rngState, held);
    s.deck = deck;
    s.rngState = r;
  }
  const card = s.deck.shift();
  if (!card) {
    c.ev.push({ type: 'fortune', player: p.id });
    return endTurn(c);
  }
  const info = CARDS[card];
  const fx = s.config.cardEffects;

  switch (info.kind) {
    case 'keep': {
      if (fx.maxHeld <= 0) {
        c.ev.push({ type: 'card', player: p.id, card });
        c.ev.push({ type: 'cardFizzle', player: p.id, card });
        return endTurn(c);
      }
      const replaced = p.cards.length >= fx.maxHeld ? p.cards.shift() : undefined;
      p.cards.push(card);
      c.ev.push(replaced ? { type: 'card', player: p.id, card, replaced } : { type: 'card', player: p.id, card });
      return endTurn(c);
    }

    case 'move': {
      c.ev.push({ type: 'card', player: p.id, card });
      const kind = card === 'goWorldTravel' ? 'worldTravel' : card === 'goOlympic' ? 'olympic' : 'start';
      const target = s.board.findIndex((t) => t.kind === kind);
      if (target < 0 || target === p.position) return endTurn(c);
      return moveTo(c, target);
    }

    case 'target': {
      c.ev.push({ type: 'card', player: p.id, card });
      const targets = cardTargets(s, card, p.id);
      if (targets.length === 0) {
        c.ev.push({ type: 'cardFizzle', player: p.id, card });
        return endTurn(c);
      }
      s.phase = { kind: 'awaitCardTarget', card, targets };
      return;
    }

    case 'money': {
      c.ev.push({ type: 'card', player: p.id, card });
      let amount = 0;
      if (card === 'donate') {
        amount = -Math.min(p.cash, scaled(s.config, fx.donate));
        s.taxPot -= amount;
      } else if (card === 'bonus') {
        amount = scaled(s.config, fx.bonus);
      } else if (card === 'taxRefund') {
        amount = s.taxPot;
        s.taxPot = 0;
      }
      p.cash += amount;
      c.ev.push({ type: 'cardMoney', player: p.id, card, amount });
      return endTurn(c);
    }
  }
}

function applyTargetCard(c: Ctx, card: CardId, tile: number, first?: number): void {
  const { s } = c;
  const p = currentPlayer(s);
  const n = s.board.length;
  const fx = s.config.cardEffects;
  const ts = s.tiles[tile]!;

  switch (card) {
    case 'forceMove': {
      const ahead = (tile - p.position + n) % n;
      if (ahead <= fx.forceMoveRange) return moveBy(c, ahead); // 앞으로: 출발을 지나면 월급
      c.ev.push({ type: 'teleport', player: p.id, from: p.position, to: tile });
      p.position = tile;
      return landOn(c);
    }

    case 'cityChange': {
      if (first === undefined) {
        s.phase = { kind: 'awaitCardTarget', card, targets: cardTargets(s, card, p.id, tile), first: tile };
        return;
      }
      const other = ts.owner!;
      s.tiles[first]!.owner = other;
      ts.owner = p.id;
      c.ev.push({ type: 'cityChange', player: p.id, other, mine: first, theirs: tile });
      if (checkMonopoly(c, p.id) || checkMonopoly(c, other)) return;
      return endTurn(c);
    }

    case 'halfPriceSale': {
      const owner = ts.owner!;
      const amount = Math.floor(ts.invested * fx.halfSaleRatio);
      s.players.find((x) => x.id === owner)!.cash += amount;
      s.tiles[tile] = { owner: null, level: 0, invested: 0, olympicCount: 0 };
      c.ev.push({ type: 'forcedSale', player: p.id, owner, tile, amount });
      return endTurn(c);
    }

    case 'earthquake': {
      const lost = ts.level;
      ts.invested -= levelCost(s, tile, lost);
      ts.level = (lost - 1) as Level;
      c.ev.push({ type: 'demolish', player: p.id, owner: ts.owner!, tile, level: ts.level });
      return endTurn(c);
    }

    case 'epidemic': {
      ts.epidemicUntil = s.turn + fx.epidemicTurns - 1;
      c.ev.push({ type: 'epidemic', player: p.id, tile, until: ts.epidemicUntil });
      return endTurn(c);
    }

    default:
      return fail('대상을 고르는 카드가 아닙니다');
  }
}

/** 독점 승리 판정. 이기면 true */
function checkMonopoly(c: Ctx, playerId: PlayerId): boolean {
  const { s } = c;
  const w = s.config.win;
  const mine = (i: number) => s.tiles[i]!.owner === playerId;

  if (w.lineMonopoly) {
    for (let line = 0; line < 4; line++) {
      const cells = s.board
        .map((t, i) => ({ t, i }))
        .filter(({ t }) => t.line === line && isOwnable(t) && (w.lineIncludesTourist || t.kind === 'city'));
      if (cells.length > 0 && cells.every(({ i }) => mine(i))) {
        finish(c, playerId, 'line');
        return true;
      }
    }
  }

  if (w.tripleMonopoly) {
    const groups = new Set(s.board.flatMap((t) => (t.group ? [t.group] : [])));
    let full = 0;
    for (const g of groups) if (s.board.every((t, i) => t.group !== g || mine(i))) full++;
    if (full >= w.tripleGroupsNeeded) {
      finish(c, playerId, 'triple');
      return true;
    }
  }

  if (w.touristMonopoly) {
    const tourists = s.board.flatMap((t, i) => (t.kind === 'tourist' ? [i] : []));
    const need = w.touristNeeded ?? tourists.length;
    if (tourists.length > 0 && tourists.filter(mine).length >= need) {
      finish(c, playerId, 'tourist');
      return true;
    }
  }
  return false;
}

function finish(c: Ctx, winner: PlayerId | null, reason: WinReason): void {
  c.s.phase = { kind: 'gameOver', winner, reason };
  c.ev.push({ type: 'gameOver', winner, reason });
}

function endTurn(c: Ctx): void {
  const { s } = c;
  if (s.phase.kind === 'gameOver') return;
  const p = currentPlayer(s);

  // 더블이면 같은 플레이어가 한 번 더
  if (s.lastRollDouble && !p.bankrupt && p.islandTurns === 0 && !p.travelPending) {
    s.lastRollDouble = false;
    s.phase = { kind: 'awaitRoll' };
    return;
  }

  p.doublesInRow = 0;
  s.lastRollDouble = false;
  const n = s.players.length;
  let next = s.current;
  do {
    next = (next + 1) % n;
    if (next === 0) s.turn += 1;
  } while (s.players[next]!.bankrupt);
  s.current = next;

  if (s.config.maxTurns !== null && s.turn > s.config.maxTurns) {
    s.turn = s.config.maxTurns;
    return finishByAssets(c);
  }

  const np = currentPlayer(s);
  c.ev.push({ type: 'turnStart', player: np.id, turn: s.turn });
  s.phase = np.travelPending ? { kind: 'awaitTravel' } : { kind: 'awaitRoll' };
}

function finishByAssets(c: Ctx): void {
  const { s } = c;
  const ranked = s.players
    .filter((p) => !p.bankrupt)
    .map((p) => ({ id: p.id, value: assetValue(s, p.id) }))
    .sort((a, b) => b.value - a.value);
  const top = ranked[0];
  // 공동 1위면 승자 없음(무승부)
  const winner = top && ranked[1]?.value !== top.value ? top.id : null;
  finish(c, winner, 'turnLimit');
}
