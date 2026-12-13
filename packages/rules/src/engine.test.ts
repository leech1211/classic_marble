import { describe, expect, it } from 'vitest';
import { createGame, reduce, tollFor, buildCost } from './engine';
import { DEFAULT_CONFIG, type GameConfig } from './config';
import { RuleError, type Action, type GameState, type Level, type PlayerId } from './types';

function newGame(config: GameConfig = DEFAULT_CONFIG): GameState {
  return createGame([{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }], 1, config);
}

/** 상태를 직접 고칠 수 있게 복사본으로 */
function edit(s: GameState, fn: (s: GameState) => void): GameState {
  const c = structuredClone(s);
  fn(c);
  return c;
}

const player = (s: GameState, id: PlayerId) => s.players.find((p) => p.id === id)!;

function own(s: GameState, owner: PlayerId, tile: number, level: Level = 0) {
  s.tiles[tile] = { owner, level, invested: buildCost(s, tile, -1, level), olympicCount: 0 };
}

function act(s: GameState, id: PlayerId, a: Action, dice?: [number, number]) {
  return reduce(s, id, a, dice ? { dice } : {});
}

describe('구매·건설', () => {
  it('첫 바퀴에는 한 번에 별장까지 살 수 있다', () => {
    let s = newGame();
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state; // 0 → 3 베이징
    expect(s.phase).toEqual({ kind: 'awaitBuy', tile: 3, maxLevel: 1 });
    expect(() => act(s, 'A', { type: 'BUY', level: 2 })).toThrow(RuleError);
    s = act(s, 'A', { type: 'BUY', level: 1 }).state;
    expect(s.tiles[3]).toMatchObject({ owner: 'A', level: 1, invested: 60_000 + 30_000 });
    expect(player(s, 'A').cash).toBe(2_000_000 - 90_000);
    expect(s.current).toBe(1);
  });

  it('두 번째 바퀴는 빌딩까지, 세 번째 바퀴부터 호텔까지', () => {
    let s = edit(newGame(), (g) => { g.players[0]!.laps = 1; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state;
    expect(s.phase).toEqual({ kind: 'awaitBuy', tile: 3, maxLevel: 2 });

    s = edit(newGame(), (g) => { g.players[0]!.laps = 5; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state;
    expect(s.phase).toEqual({ kind: 'awaitBuy', tile: 3, maxLevel: 3 });
    s = act(s, 'A', { type: 'BUY', level: 3 }).state;
    expect(s.tiles[3]!.invested).toBe(60_000 + 30_000 + 60_000 + 90_000);
  });

  it('출발을 지나면 바퀴 수가 늘어 건설 한도가 오른다', () => {
    let s = edit(newGame(), (g) => { own(g, 'A', 1, 1); g.players[0]!.position = 29; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state; // 29 → 32 = 0? (3칸) → 출발 도착
    expect(player(s, 'A').laps).toBe(1);
    s = act(s, 'A', { type: 'CHOOSE_TILE', tile: 1 }).state;
    expect(s.phase).toEqual({ kind: 'awaitBuild', tile: 1, maxLevel: 2 });
  });

  it('내 땅 재방문: 바퀴 한도 안에서 추가 건설', () => {
    let s = edit(newGame(), (g) => { own(g, 'A', 6, 1); g.players[0]!.position = 4; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 1]).state; // 첫 바퀴, 별장 있음 → 더 못 지음
    expect(s.phase).toEqual({ kind: 'awaitRoll' }); // 더블이라 다시 굴림
    expect(s.current).toBe(0);
  });

  it('관광지에는 건물을 지을 수 없다', () => {
    let s = edit(newGame(), (g) => { g.players[0]!.position = 2; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state; // → 5 독도
    expect(() => act(s, 'A', { type: 'BUY', level: 1 })).toThrow(RuleError);
  });

  it('랜드마크는 호텔까지 지은 뒤 다시 방문해야 지을 수 있다', () => {
    let s = edit(newGame(), (g) => { own(g, 'A', 6, 2); g.players[0]!.position = 4; g.players[0]!.laps = 2; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 1]).state; // → 6 두바이 (빌딩까지 있음)
    expect(s.phase).toEqual({ kind: 'awaitBuild', tile: 6, maxLevel: 3 });

    s = edit(newGame(), (g) => { own(g, 'A', 6, 3); g.players[0]!.position = 4; g.players[0]!.laps = 2; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 1]).state;
    expect(s.phase).toEqual({ kind: 'awaitBuild', tile: 6, maxLevel: 4 });
    s = act(s, 'A', { type: 'BUILD', level: 4 }).state;
    expect(s.tiles[6]!.level).toBe(4);
  });
});

describe('통행료·인수', () => {
  it('컬러 독점이면 통행료 2배, 낸 뒤 인수할 수 있다', () => {
    let s = edit(newGame(), (g) => {
      own(g, 'A', 1, 1);
      own(g, 'A', 3, 1);
      g.current = 1; // B 차례
      g.players[1]!.laps = 2;
    });
    expect(tollFor(s, 3)).toBe(60_000 * 0.6 * 2);
    s = act(s, 'B', { type: 'ROLL' }, [1, 2]).state; // → 3 베이징
    expect(player(s, 'B').cash).toBe(2_000_000 - 72_000);
    expect(player(s, 'A').cash).toBe(2_000_000 + 72_000);
    expect(s.phase).toEqual({ kind: 'awaitTakeover', tile: 3, cost: 90_000 * 2 });

    s = act(s, 'B', { type: 'TAKEOVER' }).state;
    expect(s.tiles[3]!.owner).toBe('B');
    expect(s.phase).toEqual({ kind: 'awaitBuild', tile: 3, maxLevel: 3 });
  });

  it('랜드마크와 관광지는 인수할 수 없다', () => {
    let s = edit(newGame(), (g) => { own(g, 'A', 5, 0); g.current = 1; g.players[1]!.position = 2; });
    s = act(s, 'B', { type: 'ROLL' }, [1, 2]).state; // → 5 독도 (관광지)
    expect(s.phase.kind).toBe('awaitRoll');
    expect(s.current).toBe(0);
  });

  it('올림픽 배수는 2 → 4 → 8 … 로 통행료에 곱해진다', () => {
    const s = edit(newGame(), (g) => { own(g, 'B', 17, 0); g.tiles[17]!.olympicCount = 2; });
    expect(tollFor(s, 17)).toBe(140_000 * 0.2 * 4);
  });

  it('관광지 통행료는 가진 관광지 수에 비례한다', () => {
    const s = edit(newGame(), (g) => { own(g, 'B', 5); own(g, 'B', 9); });
    expect(tollFor(s, 5)).toBe(150_000 * 0.5 * 2);
  });
});

describe('매각·파산', () => {
  it('현금이 모자라면 땅을 팔아 통행료를 낸다', () => {
    let s = edit(newGame(), (g) => {
      own(g, 'B', 31, 4);
      own(g, 'A', 6, 2);
      g.players[0]!.cash = 800_000;
      g.players[0]!.position = 29;
    });
    const toll = tollFor(s, 31); // 220,000 × 4 = 880,000
    s = act(s, 'A', { type: 'ROLL' }, [1, 1]).state;
    expect(s.phase).toMatchObject({ kind: 'awaitSell', debt: toll });
    s = act(s, 'A', { type: 'SELL', tile: 6 }).state;
    expect(s.tiles[6]!.owner).toBeNull();
    expect(player(s, 'A').cash).toBe(800_000 + 100_000 - toll);
    expect(player(s, 'B').cash).toBe(2_000_000 + toll);
  });

  it('팔아도 못 내면 파산, 남은 한 명이 승리', () => {
    let s = edit(newGame(), (g) => {
      own(g, 'B', 31, 4);
      own(g, 'A', 1, 0);
      g.players[0]!.cash = 100_000;
      g.players[0]!.position = 29;
    });
    s = act(s, 'A', { type: 'ROLL' }, [1, 1]).state;
    expect(player(s, 'A').bankrupt).toBe(true);
    expect(s.tiles[1]!.owner).toBeNull();
    expect(player(s, 'B').cash).toBe(2_100_000);
    expect(s.phase).toEqual({ kind: 'gameOver', winner: 'B', reason: 'bankruptcy' });
  });
});

describe('특수 칸', () => {
  it('국세청: 현금 10%를 적립금에', () => {
    let s = edit(newGame(), (g) => { g.players[0]!.cash = 1_000_000; g.players[0]!.position = 28; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 1]).state; // → 30
    expect(player(s, 'A').cash).toBe(900_000);
    expect(s.taxPot).toBe(100_000);
  });

  it('무인도: 3턴 갇히고 더블이면 탈출', () => {
    let s = edit(newGame(), (g) => { g.players[0]!.position = 4; g.players[1]!.position = 2; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 3]).state; // → 8 무인도
    expect(player(s, 'A').islandTurns).toBe(3);
    s = act(s, 'B', { type: 'ROLL' }, [1, 2]).state; // → 5 독도
    s = act(s, 'B', { type: 'SKIP' }).state;
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state;
    expect(player(s, 'A').islandTurns).toBe(2);
    expect(player(s, 'A').position).toBe(8);
    s = act(s, 'B', { type: 'ROLL' }, [1, 3]).state; // → 9 발리
    s = act(s, 'B', { type: 'SKIP' }).state;
    s = act(s, 'A', { type: 'ROLL' }, [2, 2]).state; // 더블 탈출 → 12
    expect(player(s, 'A').islandTurns).toBe(0);
    expect(player(s, 'A').position).toBe(12);
    expect(s.current).toBe(1); // 탈출 더블은 한 번 더 굴리지 않음
  });

  it('더블 3번이면 무인도로', () => {
    let s = edit(newGame(), (g) => { g.players[0]!.position = 2; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 1]).state; // → 4 포츈카드, 더블
    expect(s.current).toBe(0);
    s = act(s, 'A', { type: 'ROLL' }, [3, 3]).state; // → 10 도쿄
    s = act(s, 'A', { type: 'SKIP' }).state;
    s = act(s, 'A', { type: 'ROLL' }, [6, 6]).state;
    expect(player(s, 'A').position).toBe(8);
    expect(player(s, 'A').islandTurns).toBe(3);
    expect(s.current).toBe(1);
  });

  it('출발 칸 도착: 월급 + 원하는 내 도시에 건설', () => {
    let s = edit(newGame(), (g) => { own(g, 'A', 1); g.players[0]!.position = 28; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 3]).state; // → 0
    expect(player(s, 'A').cash).toBe(2_200_000);
    expect(s.phase).toEqual({ kind: 'awaitStartBuild' });
    s = act(s, 'A', { type: 'CHOOSE_TILE', tile: 1 }).state;
    expect(s.phase).toEqual({ kind: 'awaitBuild', tile: 1, maxLevel: 2 }); // 출발 도착으로 1바퀴 완주
  });

  it('세계여행: 다음 차례에 원하는 칸으로', () => {
    let s = edit(newGame(), (g) => { g.players[0]!.position = 20; g.players[1]!.position = 2; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 3]).state; // → 24
    expect(player(s, 'A').travelPending).toBe(true);
    s = act(s, 'B', { type: 'ROLL' }, [1, 2]).state;
    s = act(s, 'B', { type: 'SKIP' }).state;
    expect(s.phase).toEqual({ kind: 'awaitTravel' });
    s = act(s, 'A', { type: 'TRAVEL', tile: 31 }).state;
    expect(player(s, 'A').position).toBe(31);
    expect(player(s, 'A').cash).toBe(2_000_000 - 200_000);
    expect(s.phase).toEqual({ kind: 'awaitBuy', tile: 31, maxLevel: 1 });
  });

  it('올림픽: 내 땅을 골라 배수 적용', () => {
    let s = edit(newGame(), (g) => { own(g, 'A', 17); g.players[0]!.position = 12; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 3]).state; // → 16
    s = act(s, 'A', { type: 'CHOOSE_TILE', tile: 17 }).state;
    expect(s.tiles[17]!.olympicCount).toBe(1);
  });
});

describe('승리 조건', () => {
  it('라인 독점 (관광지 포함)', () => {
    let s = edit(newGame(), (g) => { [1, 3, 6, 7].forEach((i) => own(g, 'A', i)); g.players[0]!.position = 2; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state; // → 5 독도
    s = act(s, 'A', { type: 'BUY', level: 0 }).state;
    expect(s.phase).toEqual({ kind: 'gameOver', winner: 'A', reason: 'line' });
  });

  it('관광지 독점 (5개)', () => {
    let s = edit(newGame(), (g) => { [9, 14, 18, 25].forEach((i) => own(g, 'A', i)); g.players[0]!.position = 2; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state;
    s = act(s, 'A', { type: 'BUY', level: 0 }).state;
    expect(s.phase).toEqual({ kind: 'gameOver', winner: 'A', reason: 'tourist' });
  });

  it('트리플 독점 (컬러 그룹 3개)', () => {
    let s = edit(newGame(), (g) => { [1, 3, 6, 7, 10].forEach((i) => own(g, 'A', i)); g.players[0]!.position = 6; });
    s = act(s, 'A', { type: 'ROLL' }, [2, 3]).state; // → 11 시드니
    s = act(s, 'A', { type: 'BUY', level: 0 }).state;
    expect(s.phase).toEqual({ kind: 'gameOver', winner: 'A', reason: 'triple' });
  });

  it('턴 제한에 도달하면 총자산 1위가 승리', () => {
    let s = edit(newGame({ ...DEFAULT_CONFIG, maxTurns: 1 }), (g) => {
      g.players[0]!.position = 2;
      g.players[1]!.position = 2;
    });
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state;
    s = act(s, 'A', { type: 'BUY', level: 0 }).state; // A: 독도 구매 (현금 → 땅, 총자산 같음)
    s = act(s, 'B', { type: 'ROLL' }, [2, 2]).state; // → 6 두바이, 더블
    s = act(s, 'B', { type: 'SKIP' }).state;
    s = act(s, 'B', { type: 'ROLL' }, [1, 2]).state; // → 9 발리
    s = act(s, 'B', { type: 'SKIP' }).state;
    expect(s.phase).toEqual({ kind: 'gameOver', winner: null, reason: 'turnLimit' }); // 둘 다 200만 → 무승부
  });
});

describe('검증', () => {
  it('내 차례가 아니면 거부', () => {
    expect(() => act(newGame(), 'B', { type: 'ROLL' })).toThrow('내 차례가 아닙니다');
  });

  it('단계에 맞지 않는 액션은 거부', () => {
    const s = act(newGame(), 'A', { type: 'ROLL' }, [1, 2]).state;
    expect(() => act(s, 'A', { type: 'ROLL' })).toThrow(RuleError);
  });

  it('입력 state를 바꾸지 않는다', () => {
    const s = newGame();
    const before = JSON.stringify(s);
    act(s, 'A', { type: 'ROLL' });
    expect(JSON.stringify(s)).toBe(before);
  });
});
