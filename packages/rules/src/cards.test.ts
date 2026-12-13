import { describe, expect, it } from 'vitest';
import { buildCost, cardTargets, createGame, reduce, tollFor } from './engine';
import { DEFAULT_CONFIG, type CardId } from './config';
import { RuleError, type Action, type GameState, type Level, type PlayerId } from './types';

const FORTUNE = 4; // 1라인 포츈카드 칸

function game(): GameState {
  return createGame([{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }], 1, DEFAULT_CONFIG);
}
function edit(s: GameState, fn: (s: GameState) => void): GameState {
  const c = structuredClone(s);
  fn(c);
  return c;
}
const pl = (s: GameState, id: PlayerId) => s.players.find((p) => p.id === id)!;
function own(s: GameState, owner: PlayerId, tile: number, level: Level = 0) {
  s.tiles[tile] = { owner, level, invested: buildCost(s, tile, -1, level), olympicCount: 0 };
}
const act = (s: GameState, id: PlayerId, a: Action, dice?: [number, number]) =>
  reduce(s, id, a, dice ? { dice } : {});

/** A가 1번 칸에서 [1,2]를 굴려 포츈카드 칸(4)에 도착, 맨 위 카드가 card */
function draw(card: CardId, setup: (s: GameState) => void = () => {}) {
  const s = edit(game(), (g) => {
    g.players[0]!.position = 1;
    g.deck = [card, ...g.deck];
    setup(g);
  });
  return act(s, 'A', { type: 'ROLL' }, [1, 2]);
}

describe('보관 카드', () => {
  it('천사: 통행료 앞에서 쓰면 내지 않는다', () => {
    let s = edit(game(), (g) => { own(g, 'B', 3, 1); g.players[0]!.cards = ['angel']; });
    s = act(s, 'A', { type: 'ROLL' }, [1, 2]).state;
    expect(s.phase).toMatchObject({ kind: 'awaitShield', tile: 3, card: 'angel' });
    const r = act(s, 'A', { type: 'USE_CARD' });
    expect(pl(r.state, 'A').cash).toBe(2_000_000);
    expect(pl(r.state, 'A').cards).toEqual([]);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'cardUse', card: 'angel' }));
    expect(r.state.phase.kind).toBe('awaitTakeover'); // 통행료 뒤 인수는 그대로
  });

  it('할인 쿠폰: 반값, 안 쓰면 전액', () => {
    const base = edit(game(), (g) => { own(g, 'B', 3, 1); g.players[0]!.cards = ['discount']; });
    const toll = tollFor(base, 3);
    const s = act(base, 'A', { type: 'ROLL' }, [1, 2]).state;
    expect(pl(act(s, 'A', { type: 'USE_CARD' }).state, 'B').cash).toBe(2_000_000 + Math.round(toll / 2));
    const skipped = act(s, 'A', { type: 'SKIP' }).state;
    expect(pl(skipped, 'B').cash).toBe(2_000_000 + toll);
    expect(pl(skipped, 'A').cards).toEqual(['discount']);
  });

  it('무인도 탈출 카드로 바로 나가 굴린다', () => {
    const s = edit(game(), (g) => { g.players[0]!.position = 8; g.players[0]!.islandTurns = 3; g.players[0]!.cards = ['islandEscape']; });
    const r = act(s, 'A', { type: 'USE_CARD' });
    expect(pl(r.state, 'A').islandTurns).toBe(0);
    expect(r.state.phase).toEqual({ kind: 'awaitRoll' });
    expect(() => act(game(), 'A', { type: 'USE_CARD' })).toThrow(RuleError);
  });

  it('한 장만 보관: 새 카드가 들어오면 옛 카드를 버린다', () => {
    const r = draw('angel', (g) => { g.players[0]!.cards = ['discount']; });
    expect(pl(r.state, 'A').cards).toEqual(['angel']);
    expect(r.events).toContainEqual({ type: 'card', player: 'A', card: 'angel', replaced: 'discount' });
  });
});

describe('이동 카드', () => {
  it('출발지 이동: 월급 받고 바퀴 +1, 내 도시가 있으면 건설 선택', () => {
    const r = draw('goStart', (g) => own(g, 'A', 1, 0));
    const a = pl(r.state, 'A');
    expect(a.position).toBe(0);
    expect(a.laps).toBe(1);
    expect(a.cash).toBe(2_000_000 + 200_000);
    expect(r.state.phase).toEqual({ kind: 'awaitStartBuild' });
  });

  it('세계여행 초대: 세계여행 칸으로 가서 다음 차례에 여행', () => {
    const r = draw('goWorldTravel');
    expect(pl(r.state, 'A').position).toBe(24);
    expect(pl(r.state, 'A').travelPending).toBe(true);
  });

  it('강제 이동: 뒤로 가면 월급 없이 그 칸 처리', () => {
    let s = draw('forceMove').state;
    expect(s.phase).toMatchObject({ kind: 'awaitCardTarget', card: 'forceMove', targets: [1, 2, 3, 5, 6, 7] });
    s = act(s, 'A', { type: 'CHOOSE_TILE', tile: 1 }).state;
    expect(pl(s, 'A').position).toBe(1);
    expect(s.phase).toMatchObject({ kind: 'awaitBuy', tile: 1 });
    expect(() => act(draw('forceMove').state, 'A', { type: 'CHOOSE_TILE', tile: 10 })).toThrow(RuleError);
  });
});

describe('대상 카드', () => {
  it('도시 체인지: 내 도시 → 상대 도시 순서로 고르고 건물째 맞바꾼다', () => {
    let s = draw('cityChange', (g) => { own(g, 'A', 1, 0); own(g, 'B', 29, 2); }).state;
    expect(s.phase).toMatchObject({ kind: 'awaitCardTarget', targets: [1] });
    s = act(s, 'A', { type: 'CHOOSE_TILE', tile: 1 }).state;
    expect(s.phase).toMatchObject({ kind: 'awaitCardTarget', targets: [29], first: 1 });
    const r = act(s, 'A', { type: 'CHOOSE_TILE', tile: 29 });
    expect(r.state.tiles[29]).toMatchObject({ owner: 'A', level: 2 });
    expect(r.state.tiles[1]).toMatchObject({ owner: 'B', level: 0 });
  });

  it('반값 매각: 상대 땅을 은행으로, 주인은 투자금 절반', () => {
    let s = draw('halfPriceSale', (g) => own(g, 'B', 29, 2)).state;
    const invested = s.tiles[29]!.invested;
    s = act(s, 'A', { type: 'CHOOSE_TILE', tile: 29 }).state;
    expect(s.tiles[29]!.owner).toBeNull();
    expect(pl(s, 'B').cash).toBe(2_000_000 + Math.floor(invested / 2));
  });

  it('지진: 건물 한 단계 파괴, 랜드마크·빈 땅문서는 대상 아님', () => {
    let s = draw('earthquake', (g) => { own(g, 'B', 29, 2); own(g, 'B', 31, 0); own(g, 'B', 26, 4); }).state;
    expect(s.phase).toMatchObject({ targets: [29] });
    s = act(s, 'A', { type: 'CHOOSE_TILE', tile: 29 }).state;
    expect(s.tiles[29]).toMatchObject({ level: 1, invested: buildCost(s, 29, -1, 1) });
  });

  it('전염병: 정해진 턴 동안 통행료 반값', () => {
    let s = draw('epidemic', (g) => own(g, 'B', 29, 1)).state;
    const before = tollFor(s, 29);
    s = act(s, 'A', { type: 'CHOOSE_TILE', tile: 29 }).state;
    expect(tollFor(s, 29)).toBe(Math.round(before / 2));
    const later = edit(s, (g) => { g.turn += DEFAULT_CONFIG.cardEffects.epidemicTurns; });
    expect(tollFor(later, 29)).toBe(before);
  });

  it('대상이 없으면 그냥 버린다', () => {
    const r = draw('halfPriceSale');
    expect(r.events).toContainEqual({ type: 'cardFizzle', player: 'A', card: 'halfPriceSale' });
    expect(r.state.current).toBe(1);
  });

  it('도시 체인지는 상대 도시가 없으면 대상 없음', () => {
    const s = edit(game(), (g) => own(g, 'A', 1));
    expect(cardTargets(s, 'cityChange', 'A')).toEqual([]);
  });
});

describe('돈 카드', () => {
  it('기부는 적립금으로, 국세청 환급은 적립금 전부', () => {
    let r = draw('donate');
    expect(pl(r.state, 'A').cash).toBe(1_800_000);
    expect(r.state.taxPot).toBe(200_000);
    r = draw('taxRefund', (g) => { g.taxPot = 500_000; });
    expect(pl(r.state, 'A').cash).toBe(2_500_000);
    expect(r.state.taxPot).toBe(0);
  });

  it('보너스는 화폐 배율 적용', () => {
    const s = edit(game(), (g) => { g.config = { ...g.config, moneyScale: 2 }; g.players[0]!.cash = 0; });
    const r = reduce(edit(s, (g) => { g.players[0]!.position = 1; g.deck = ['bonus']; }), 'A', { type: 'ROLL' }, { dice: [1, 2] });
    expect(pl(r.state, 'A').cash).toBe(600_000);
  });
});

describe('덱', () => {
  it('설정 매수대로 만들고, 다 쓰면 들고 있는 카드를 빼고 다시 섞는다', () => {
    const s = game();
    const total = Object.values(DEFAULT_CONFIG.deck).reduce((a, b) => a + b, 0);
    expect(s.deck).toHaveLength(total);
    const empty = edit(game(), (g) => { g.players[0]!.position = 1; g.deck = []; g.players[1]!.cards = ['angel', 'angel']; });
    const r2 = act(empty, 'A', { type: 'ROLL' }, [1, 2]);
    const all = [...r2.state.deck, ...r2.events.flatMap((e) => (e.type === 'card' ? [e.card] : []))];
    expect(all).toHaveLength(total - 2);
    expect(all.filter((c) => c === 'angel')).toHaveLength(0);
  });

  it('덱 매수를 모두 0으로 하면 포츈카드는 아무 일 없음', () => {
    const zero = Object.fromEntries(Object.keys(DEFAULT_CONFIG.deck).map((k) => [k, 0])) as typeof DEFAULT_CONFIG.deck;
    let s = createGame([{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }], 1, { ...DEFAULT_CONFIG, deck: zero });
    s = edit(s, (g) => { g.players[0]!.position = 1; });
    const r = act(s, 'A', { type: 'ROLL' }, [1, 2]);
    expect(r.events).toContainEqual({ type: 'fortune', player: 'A' });
    expect(r.state.current).toBe(1);
  });
});

it('포츈카드 칸 번호 확인', () => {
  expect(game().board[FORTUNE]!.kind).toBe('fortune');
});
