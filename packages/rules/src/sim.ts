// 봇 4명 자동 플레이를 로그로 출력: npm run sim -w @classic-marble/rules -- [seed]
import { createGame } from './engine';
import { simulate } from './bot';
import type { GameEvent, GameState } from './types';

const seed = Number(process.argv[2] ?? Date.now() % 100000);
const game = createGame(
  ['A', 'B', 'C', 'D'].map((id) => ({ id, name: `봇${id}` })),
  seed,
);

const name = (s: GameState, i: number) => s.board[i]!.name;
const won = (n: number) => `${Math.round(n / 10_000).toLocaleString()}만`;

function line(s: GameState, e: GameEvent): string | null {
  switch (e.type) {
    case 'turnStart': return `\n── ${e.turn}턴 · ${e.player}`;
    case 'dice': return `${e.player} 🎲 ${e.dice.join('+')}${e.double ? ' 더블!' : ''}`;
    case 'move': return `${e.player} → ${name(s, e.to)}`;
    case 'teleport': return `${e.player} ⇒ ${name(s, e.to)}`;
    case 'salary': return `${e.player} 월급 +${won(e.amount)}`;
    case 'buy': return `${e.player} ${name(s, e.tile)} 구매(단계 ${e.level}) -${won(e.cost)}`;
    case 'build': return `${e.player} ${name(s, e.tile)} 건설(단계 ${e.level}) -${won(e.cost)}`;
    case 'toll': return `${e.from} → ${e.to} 통행료 ${won(e.amount)} (${name(s, e.tile)})`;
    case 'takeover': return `${e.player} ${name(s, e.tile)} 인수 (${e.from}에게 ${won(e.cost)})`;
    case 'sell': return `${e.player} ${name(s, e.tile)} 매각 +${won(e.amount)}`;
    case 'tax': return `${e.player} 국세청 -${won(e.amount)} (적립 ${won(e.pot)})`;
    case 'island': return `${e.player} 무인도 (${e.reason === 'tripleDouble' ? '더블 3번' : '도착'})`;
    case 'islandStay': return `${e.player} 무인도 남은 ${e.turnsLeft}턴`;
    case 'islandEscape': return `${e.player} 무인도 탈출 (${e.how})`;
    case 'travelReady': return `${e.player} 세계여행 대기`;
    case 'travel': return `${e.player} 세계여행 → ${name(s, e.to)}`;
    case 'olympic': return `${e.player} 올림픽 개최: ${name(s, e.tile)} ×${e.multiplier}`;
    case 'bonusGame': return `${e.player} 보너스게임 ${won(e.bet)} ${e.won ? '승' : '패'}`;
    case 'fortune': return `${e.player} 포츈카드 (P4)`;
    case 'bankrupt': return `💥 ${e.player} 파산 (채권자 ${e.creditor ?? '은행'})`;
    case 'gameOver': return `\n🏆 승자 ${e.winner ?? '없음(무승부)'} · ${e.reason}`;
  }
}

const result = simulate(game, 20_000, (r) => {
  for (const e of r.events) {
    const l = line(r.state, e);
    if (l) console.log(l);
  }
});

console.log(`\n시드 ${seed} · 액션 ${result.steps}개 · ${result.state.turn}턴`);
for (const p of result.state.players) {
  console.log(`${p.id}: 현금 ${won(p.cash)}${p.bankrupt ? ' (파산)' : ''}`);
}
