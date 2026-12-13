// 간단한 규칙 기반 봇. 테스트·인원 채우기·접속 끊김 대리용.

import { scaled } from './config';
import {
  buildCost,
  currentPlayer,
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
      return { type: 'ROLL' };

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

/** 턴 제한 시간이 지났을 때 대신 하는 행동: 주사위는 굴리고, 선택은 건너뛰고, 빚은 봇처럼 매각 */
export function timeoutAction(s: GameState): Action {
  switch (s.phase.kind) {
    case 'awaitRoll':
      return { type: 'ROLL' };
    case 'awaitSell':
      return botAction(s);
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
