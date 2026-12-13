// 간단한 규칙 기반 봇. 테스트·인원 채우기·접속 끊김 대리용.

import { scaled } from './config';
import {
  buildCost,
  currentPlayer,
  tollFor,
  levelCost,
  ownedTiles,
  reduce,
  sellValue,
  startBuildTargets,
  type ReduceResult,
} from './engine';
import type { Action, GameEvent, GameState, Level } from './types';

/** 이 금액은 남겨 두고 쓴다 (통행료 대비) */
function reserve(s: GameState): number {
  return Math.round(scaled(s.config, s.config.startMoney) * 0.15);
}

function bestAffordable(s: GameState, tile: number, from: number, max: Level, cash: number): Level | null {
  for (let l = max; l > from; l--) {
    if (cash - buildCost(s, tile, from, l as Level) >= reserve(s)) return l as Level;
  }
  return null;
}

export function botAction(s: GameState): Action {
  const p = currentPlayer(s);
  const ph = s.phase;
  switch (ph.kind) {
    case 'awaitRoll':
      if (p.islandTurns > 0 && p.cards.includes('islandEscape')) return { type: 'USE_CARD' };
      // 더블 두 번 뒤엔 홀수를 골라 세 번째 더블(무인도)을 피함
      return s.config.diceControl && p.doublesInRow >= 2 ? { type: 'ROLL', parity: 'odd' } : { type: 'ROLL' };

    case 'awaitShield':
      // 작은 통행료에는 아껴 둔다
      return ph.toll > p.cash || ph.toll >= scaled(s.config, s.config.startMoney) * 0.05
        ? { type: 'USE_CARD' }
        : { type: 'SKIP' };

    case 'awaitCardTarget':
      return { type: 'CHOOSE_TILE', tile: bestCardTarget(s, ph.card, ph.targets, ph.first) };

    case 'awaitTravel': {
      const cost = scaled(s.config, s.config.worldTravelCost);
      if (p.cash - cost < reserve(s)) return { type: 'SKIP' };
      // 살 수 있는 빈 땅 중 가장 비싼 곳, 없으면 출발(월급 + 건설)
      const empty = s.board
        .map((t, i) => ({ t, i }))
        .filter(({ t, i }) => (t.kind === 'city' || t.kind === 'tourist') && s.tiles[i]!.owner === null)
        .filter(({ i }) => p.cash - cost - levelCost(s, i, 0) >= reserve(s))
        .sort((a, b) => (b.t.price ?? 0) - (a.t.price ?? 0));
      return { type: 'TRAVEL', tile: empty[0]?.i ?? 0 };
    }

    case 'awaitBuy': {
      const level = bestAffordable(s, ph.tile, -1, ph.maxLevel, p.cash);
      return level === null ? { type: 'SKIP' } : { type: 'BUY', level };
    }

    case 'awaitBuild': {
      const level = bestAffordable(s, ph.tile, s.tiles[ph.tile]!.level, ph.maxLevel, p.cash);
      return level === null ? { type: 'SKIP' } : { type: 'BUILD', level };
    }

    case 'awaitTakeover':
      return p.cash - ph.cost >= reserve(s) ? { type: 'TAKEOVER' } : { type: 'SKIP' };

    case 'awaitOlympic': {
      const best = ownedTiles(s, p.id).sort((a, b) => s.tiles[b]!.invested - s.tiles[a]!.invested)[0];
      return best === undefined ? { type: 'SKIP' } : { type: 'CHOOSE_TILE', tile: best };
    }

    case 'awaitStartBuild': {
      const best = startBuildTargets(s, p.id).sort((a, b) => (s.board[b]!.price ?? 0) - (s.board[a]!.price ?? 0))[0];
      return best === undefined ? { type: 'SKIP' } : { type: 'CHOOSE_TILE', tile: best };
    }

    case 'awaitBonusBet':
      return { type: 'SKIP' };

    case 'awaitSell': {
      const cheapest = ownedTiles(s, p.id).sort((a, b) => sellValue(s, a) - sellValue(s, b))[0]!;
      return { type: 'SELL', tile: cheapest };
    }

    case 'gameOver':
      throw new Error('게임이 끝났습니다');
  }
}

function bestCardTarget(s: GameState, card: string, targets: number[], first?: number): number {
  const p = currentPlayer(s);
  const by = (score: (i: number) => number) => [...targets].sort((a, b) => score(b) - score(a))[0]!;
  const invested = (i: number) => s.tiles[i]!.invested;
  switch (card) {
    case 'forceMove':
      return by((i) => {
        const t = s.board[i]!;
        const ts = s.tiles[i]!;
        if (t.kind === 'island') return -1e9;
        if (ts.owner && ts.owner !== p.id) return -tollFor(s, i);
        if (ts.owner === null && (t.kind === 'city' || t.kind === 'tourist')) return t.price ?? 0;
        return 1;
      });
    case 'cityChange':
      // 먼저 내 가장 싼 도시, 다음 상대의 가장 비싼 도시
      return first === undefined ? by((i) => -invested(i)) : by(invested);
    case 'epidemic':
      return by((i) => tollFor(s, i));
    default:
      return by(invested);
  }
}

/**
 * 턴 제한 시간이 지났을 때 대신 하는 행동: 주사위는 굴리고, 선택은 건너뛰고,
 * 빚은 봇처럼 매각, 통행료 방어 카드는 사용, 카드 대상은 봇처럼 고름
 */
export function timeoutAction(s: GameState): Action {
  switch (s.phase.kind) {
    case 'awaitRoll':
      return { type: 'ROLL' };
    case 'awaitSell':
    case 'awaitCardTarget':
      return botAction(s);
    case 'awaitShield':
      return { type: 'USE_CARD' };
    default:
      return { type: 'SKIP' };
  }
}

export interface SimResult {
  state: GameState;
  events: GameEvent[];
  steps: number;
}

/** 봇끼리 끝까지 플레이 */
export function simulate(state: GameState, maxSteps = 20_000, onStep?: (r: ReduceResult) => void): SimResult {
  let s = state;
  const events: GameEvent[] = [];
  let steps = 0;
  while (s.phase.kind !== 'gameOver' && steps < maxSteps) {
    const r = reduce(s, currentPlayer(s).id, botAction(s));
    onStep?.(r);
    events.push(...r.events);
    s = r.state;
    steps++;
  }
  return { state: s, events, steps };
}
