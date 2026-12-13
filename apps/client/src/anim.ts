import { describeEvent, TIMING, type CardId, type GameEvent, type GameState } from '@classic-marble/rules';
import { eventSound } from './audio/events';
import { play } from './audio/sfx';
import { emitBanner, emitMoney, emitTileFx, type MoneyFx } from './hud/fx';

export interface LogLine {
  id: number;
  text: string;
  turnStart: boolean;
}

/** 게임 화면이 쓰는 공통 인터페이스 (한 화면 / 온라인) */
export interface GameController {
  state: GameState;
  tokens: number[];
  dice: [number, number] | null;
  busy: boolean;
  error: string | null;
  log: LogLine[];
  act: (a: import('@classic-marble/rules').Action) => void;
  isBot: (id: string) => boolean;
  /** 지금 이 화면에서 행동할 수 있는지 */
  canAct: boolean;
  /** 행동할 수 없을 때 보여줄 문구 */
  waitingText: string | null;
  /** 남은 시간 마감(로컬 시각 ms). 없으면 null */
  deadline: number | null;
  /** 온라인: 내 플레이어 id */
  myId: string | null;
  /** 지금 펼쳐 보여 주는 포츈카드 */
  card: CardId | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let logSeq = 0;

export interface AnimSinks {
  setDice: (d: [number, number]) => void;
  setTokens: (fn: (t: number[]) => number[]) => void;
  setCard: (c: CardId | null) => void;
  /** 이 화면의 사람 플레이어인지 (내 차례 알림음) */
  isMine?: (id: string) => boolean;
}

/**
 * 엔진 사건을 순서대로 연출한다(주사위 → 한 칸씩 이동). 끝나면 로그 줄을 돌려준다.
 * base: 사건이 일어나기 전 상태(말 인덱스 계산용), after: 사건 후 상태(문구용)
 */
export async function playEvents(
  base: GameState,
  after: GameState,
  events: readonly GameEvent[],
  sinks: AnimSinks,
): Promise<LogLine[]> {
  const indexOf = (id: string) => base.players.findIndex((p) => p.id === id);
  const lines: LogLine[] = [];
  for (const e of events) {
    const text = describeEvent(after, e);
    if (text) lines.push({ id: ++logSeq, text, turnStart: e.type === 'turnStart' });
    eventSound(e, after, sinks.isMine ?? (() => false));
    const money = moneyOf(e, after.config.startMoney);
    if (money) emitMoney(money);
    bannerOf(e, after);

    if (e.type === 'dice') {
      sinks.setDice(e.dice);
      await sleep(TIMING.diceMs * 0.75);
      emitBanner({ kind: 'dice', sum: e.dice[0] + e.dice[1], double: e.double });
      await sleep(TIMING.diceMs * 0.25);
    } else if (e.type === 'move') {
      const i = indexOf(e.player);
      const n = base.board.length;
      for (let k = 1; k <= e.steps; k++) {
        const pos = (e.from + k) % n;
        sinks.setTokens((t) => t.map((v, j) => (j === i ? pos : v)));
        play(k === e.steps ? 'land' : 'step');
        await sleep(TIMING.stepMs);
      }
    } else if (e.type === 'card') {
      sinks.setCard(e.card);
      await sleep(TIMING.cardMs);
      sinks.setCard(null);
    } else if ((e.type === 'toll' && e.amount > 0) || (e.type === 'takeover' && e.cost > 0)) {
      await sleep(TIMING.moneyMs);
    } else if (e.type === 'teleport') {
      const i = indexOf(e.player);
      sinks.setTokens((t) => t.map((v, j) => (j === i ? e.to : v)));
      await sleep(TIMING.teleportMs);
    }
  }
  return lines;
}

/** 돈이 오가는 사건 → 지폐가 날아갈 출발·도착 */
function moneyOf(e: GameEvent, scale: number): MoneyFx | null {
  const me = (id: string) => ({ player: id });
  switch (e.type) {
    case 'toll': return { from: me(e.from), to: me(e.to), amount: e.amount, scale };
    case 'takeover': return { from: me(e.player), to: me(e.from), amount: e.cost, scale };
    case 'salary': return { from: 'bank', to: me(e.player), amount: e.amount, scale };
    case 'buy': case 'build': return { from: me(e.player), to: 'bank', amount: e.cost, scale };
    case 'sell': return { from: 'bank', to: me(e.player), amount: e.amount, scale };
    case 'tax': return { from: me(e.player), to: 'pot', amount: e.amount, scale };
    case 'travel': return { from: me(e.player), to: 'bank', amount: e.cost, scale };
    case 'forcedSale': return { from: 'bank', to: me(e.owner), amount: e.amount, scale };
    case 'bonusGame': return e.won ? { from: 'bank', to: me(e.player), amount: e.bet, scale } : { from: me(e.player), to: 'bank', amount: e.bet, scale };
    case 'cardMoney':
      if (e.amount < 0) return { from: me(e.player), to: 'pot', amount: -e.amount, scale };
      return { from: e.card === 'taxRefund' ? 'pot' : 'bank', to: me(e.player), amount: e.amount, scale };
    default: return null;
  }
}

/** 큰 글씨 알림·칸 빛기둥을 띄울 사건 */
function bannerOf(e: GameEvent, after: GameState): void {
  switch (e.type) {
    case 'olympic':
      emitBanner({ kind: 'olympic', multiplier: e.multiplier });
      emitTileFx({ tile: e.tile, color: '#ff5fc8' });
      break;
    case 'salary':
      emitBanner({ kind: 'salary', amount: e.amount });
      break;
    case 'travelReady':
      emitBanner({ kind: 'travelReady' });
      break;
    case 'travel':
      emitBanner({ kind: 'travel', to: after.board[e.to]?.name ?? '' });
      emitTileFx({ tile: e.to, color: '#5ab8ff' });
      break;
    case 'island':
      emitBanner({ kind: 'island' });
      break;
    case 'tax':
      emitBanner({ kind: 'tax', amount: e.amount });
      break;
    case 'build':
    case 'buy':
      if (e.level === 4) {
        emitBanner({ kind: 'landmark', city: after.board[e.tile]?.name ?? '' });
        emitTileFx({ tile: e.tile, color: '#ffd23f' });
      }
      break;
  }
}
