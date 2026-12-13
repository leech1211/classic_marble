// 봇 4명 자동 플레이를 로그로 출력: npm run sim -w @classic-marble/rules -- [seed]
import { createGame } from './engine';
import { simulate } from './bot';
import { describeEvent, formatMoney } from './format';

const seed = Number(process.argv[2] ?? Date.now() % 100000);
const game = createGame(
  ['A', 'B', 'C', 'D'].map((id) => ({ id, name: `봇${id}` })),
  seed,
);

const result = simulate(game, 20_000, (r) => {
  for (const e of r.events) {
    const line = describeEvent(r.state, e);
    if (line) console.log(e.type === 'turnStart' ? `\n── ${line}` : line);
  }
});

console.log(`\n시드 ${seed} · 액션 ${result.steps}개 · ${result.state.turn}턴`);
for (const p of result.state.players) {
  console.log(`${p.name}: 현금 ${formatMoney(p.cash)} · ${p.laps}바퀴${p.bankrupt ? ' (파산)' : ''}`);
}
