// 온라인 스모크 테스트: 서버를 띄운 상태에서 npm run smoke -w @classic-marble/server
// 사람 2명(스크립트) + 봇 1명이 10턴짜리 한 판을 끝까지 진행한다.
// 확인: 방 코드 입장, 방장 설정·봇 추가, 남의 차례 행동 거부, 끊김 후 재접속, 게임 종료.
import { Client, type Room } from 'colyseus.js';
import { botAction, defaultSettings, currentPlayer, ROOM_NAME, type GameMessage, type LobbyView } from '@classic-marble/rules';

const url = process.env.SERVER_URL ?? 'ws://localhost:2567';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? '✅' : '❌'} ${what}`);
  if (!ok) process.exitCode = 1;
};

interface Player {
  name: string;
  room: Room;
  last: GameMessage | null;
  errors: string[];
  lobby: LobbyView | null;
}

function wire(p: Player) {
  p.room.onMessage('lobby', (v: LobbyView) => (p.lobby = v));
  p.room.onMessage('error', (m: { message: string }) => p.errors.push(m.message));
  p.room.onMessage('game', (m: GameMessage) => {
    p.last = m;
    const s = m.state;
    if (s.phase.kind !== 'gameOver' && currentPlayer(s).id === p.room.sessionId) {
      p.room.send('action', { action: botAction(s) });
    }
  });
}

async function main() {
  const client = new Client(url);
  const a: Player = { name: '앨리스', room: await client.create(ROOM_NAME, { nickname: '앨리스' }), last: null, errors: [], lobby: null };
  wire(a);
  const code = a.room.roomId;
  check(/^[A-Z2-9]{6}$/.test(code), `방 코드 6자리: ${code}`);

  const b: Player = { name: '밥', room: await client.joinById(code, { nickname: '밥' }), last: null, errors: [], lobby: null };
  wire(b);

  a.room.send('addBot', {});
  a.room.send('settings', { ...defaultSettings(), maxTurns: 10, turnTimeLimitSec: null, deck: { ...defaultSettings().deck, angel: 4 } });
  b.room.send('settings', { ...defaultSettings(), maxTurns: 60 }); // 방장 아님 → 무시돼야 함
  await sleep(300);
  check(a.lobby?.seats.length === 3, `대기실 3자리 (사람 2 + 봇 1): ${a.lobby?.seats.map((s) => s.name).join(', ')}`);
  check(a.lobby?.settings.maxTurns === 10 && a.lobby.settings.deck.angel === 4, '방장만 설정 변경 가능 (턴·카드 매수)');
  check(a.lobby?.seats[0]?.host === true && b.lobby?.seats[1]?.host === false, '첫 입장자가 방장');

  // 시작 전 우회 입장 차단 확인용: 시작
  a.room.send('start', {});
  await sleep(300);
  check(a.last?.state.rngState === 0, '난수 상태는 클라이언트에 가려서 전송');

  // 남의 차례에 행동 → 거부
  const s0 = a.last!.state;
  const notMine = currentPlayer(s0).id === a.room.sessionId ? b : a;
  notMine.room.send('action', { action: { type: 'ROLL' } });
  await sleep(300);
  check(notMine.errors.includes('내 차례가 아닙니다'), '남의 차례 행동 거부');

  // 3번째 사람 입장 시도 → 시작한 방은 잠김
  try {
    await client.joinById(code, { nickname: '늦은사람' });
    check(false, '시작한 방 입장 차단');
  } catch {
    check(true, '시작한 방 입장 차단');
  }

  // 밥 연결 강제 종료 → 재접속
  await sleep(1500);
  const token = b.room.reconnectionToken;
  b.room.connection.close();
  await sleep(1200);
  check(a.lobby?.seats.find((s) => s.name === '밥')?.connected === false, '끊김이 대기실 정보에 반영');
  b.room = await client.reconnect(token);
  b.last = null as GameMessage | null;
  wire(b);
  b.room.send('sync', {});
  await sleep(500);
  check(b.last !== null, '재접속하면 현재 게임 상태를 다시 받음');
  check(a.lobby?.seats.find((s) => s.name === '밥')?.connected === true, '재접속이 대기실 정보에 반영');

  // 끝까지 진행
  const t0 = Date.now();
  while (a.last?.state.phase.kind !== 'gameOver' && Date.now() - t0 < 180_000) await sleep(200);
  const end = a.last?.state.phase;
  check(end?.kind === 'gameOver', `게임 종료 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
  if (end?.kind === 'gameOver') {
    const winner = a.last!.state.players.find((p) => p.id === end.winner)?.name ?? '무승부';
    console.log(`   승자: ${winner} · ${end.reason} · ${a.last!.state.turn}턴`);
  }
  check(JSON.stringify(a.last?.state) === JSON.stringify(b.last?.state), '두 클라이언트 최종 상태 일치');

  await a.room.leave();
  await b.room.leave();
}

main()
  .catch((e) => {
    console.error('❌', e);
    process.exitCode = 1;
  })
  .finally(() => setTimeout(() => process.exit(), 100));
