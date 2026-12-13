import { matchMaker, Room, type Client, type Delayed } from 'colyseus';
import {
  animDurationMs,
  botAction,
  createGame,
  currentPlayer,
  DEFAULT_CONFIG,
  reduce,
  ROOM_CODE_CHARS,
  ROOM_CODE_LENGTH,
  RuleError,
  timeoutAction,
  TIMING,
  type Action,
  type ClientMessages,
  type GameConfig,
  type GameEvent,
  type GameMessage,
  type GameState,
  type JoinOptions,
  type LobbyView,
  type RoomSettings,
  type Seat,
} from '@classic-marble/rules';

const LOBBY_RECONNECT_SEC = 30;
const GAME_RECONNECT_SEC = 600;
/** 차례인 사람이 끊기면 이만큼 기다렸다가 봇이 대신 진행 (새로고침 정도는 버팀) */
const DISCONNECT_GRACE_MS = 10_000;

const TURN_OPTIONS = new Set<number | null>([10, 15, 20, 30, 45, 60, null]);
const SCALE_OPTIONS = new Set([0.5, 1, 2, 3, 5]);
const TIME_OPTIONS = new Set<number | null>([15, 30, 60, 90, null]);

function cleanName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().slice(0, 10) : '';
  return s || '플레이어';
}

/**
 * 한 판 = 방 하나. 서버가 규칙 엔진으로 모든 판정을 하고,
 * 클라이언트는 행동 요청(action)만 보낸다. 상태는 메시지(JSON)로 통째로 보낸다(작음: 칸 32개·4명).
 */
export class GameRoom extends Room {
  maxClients = 4;

  private seats: Seat[] = [];
  private settings: RoomSettings = {
    maxTurns: DEFAULT_CONFIG.maxTurns,
    moneyScale: DEFAULT_CONFIG.moneyScale,
    turnTimeLimitSec: DEFAULT_CONFIG.turnTimeLimitSec,
  };
  private game: GameState | null = null;
  private timer: Delayed | null = null;
  private deadlineAt: number | null = null;
  private botCount = 0;

  async onCreate() {
    this.roomId = await this.uniqueCode();
    this.autoDispose = true;

    this.onMessage('settings', (client, msg: ClientMessages['settings']) => {
      if (!this.isHost(client) || this.game) return;
      if (msg.maxTurns !== undefined && TURN_OPTIONS.has(msg.maxTurns)) this.settings.maxTurns = msg.maxTurns;
      if (msg.moneyScale !== undefined && SCALE_OPTIONS.has(msg.moneyScale)) this.settings.moneyScale = msg.moneyScale;
      if (msg.turnTimeLimitSec !== undefined && TIME_OPTIONS.has(msg.turnTimeLimitSec)) {
        this.settings.turnTimeLimitSec = msg.turnTimeLimitSec;
      }
      this.broadcastLobby();
    });

    this.onMessage('addBot', (client) => {
      if (!this.isHost(client) || this.game || this.seats.length >= 4) return;
      this.botCount += 1;
      this.seats.push({ id: `bot-${this.botCount}`, name: `봇${this.botCount}`, bot: true, connected: true, host: false });
      this.updateLock();
      this.broadcastLobby();
    });

    this.onMessage('removeBot', (client, msg: ClientMessages['removeBot']) => {
      if (!this.isHost(client) || this.game) return;
      this.seats = this.seats.filter((s) => !(s.bot && s.id === msg?.id));
      this.updateLock();
      this.broadcastLobby();
    });

    this.onMessage('start', (client) => {
      if (!this.isHost(client) || this.game) return;
      if (this.seats.length < 2) return this.sendError(client, '2명 이상이어야 시작할 수 있습니다');
      const config: GameConfig = { ...DEFAULT_CONFIG, ...this.settings };
      const seed = Math.floor(Math.random() * 2_147_483_647);
      this.game = createGame(this.seats.map((s) => ({ id: s.id, name: s.name })), seed, config);
      void this.lock();
      console.log(`[${this.roomId}] 시작: ${this.seats.map((s) => s.name).join(', ')}`);
      this.broadcastLobby();
      this.afterChange([]);
    });

    this.onMessage('action', (client, msg: ClientMessages['action']) => {
      if (!this.game) return;
      this.apply(client.sessionId, msg?.action, client);
    });

    this.onMessage('sync', (client) => {
      client.send('lobby', this.lobbyView());
      this.sendGame(client, []);
    });

    this.onMessage('backToLobby', (client) => {
      if (!this.isHost(client) || this.game?.phase.kind !== 'gameOver') return;
      this.clearTimer();
      this.game = null;
      this.seats = this.seats.filter((s) => s.bot || s.connected);
      this.updateLock();
      this.broadcastLobby();
    });
  }

  onJoin(client: Client, options: JoinOptions) {
    if (this.game) throw new Error('이미 시작한 방입니다');
    this.seats.push({
      id: client.sessionId,
      name: cleanName(options?.nickname),
      bot: false,
      connected: true,
      host: !this.seats.some((s) => !s.bot),
    });
    this.updateLock();
    this.broadcastLobby();
  }

  async onLeave(client: Client, consented: boolean) {
    const seat = this.seats.find((s) => s.id === client.sessionId);
    if (!seat) return;
    seat.connected = false;
    this.broadcastLobby();
    // 게임 중 자기 차례에 나가면 봇이 대신 진행
    if (this.game && currentPlayer(this.game).id === seat.id) this.afterChange([]);

    try {
      if (consented && !this.game) throw new Error('left');
      await this.allowReconnection(client, this.game ? GAME_RECONNECT_SEC : LOBBY_RECONNECT_SEC);
      seat.connected = true;
      this.broadcastLobby();
      // 다시 붙은 사람 차례면 봇 대행을 멈추고 타이머부터 다시 (상태는 클라이언트가 sync로 받아 감)
      if (this.game && currentPlayer(this.game).id === seat.id) this.afterChange([]);
    } catch {
      if (!this.game) {
        this.seats = this.seats.filter((s) => s.id !== seat.id);
        if (seat.host) {
          const next = this.seats.find((s) => !s.bot);
          if (next) next.host = true;
        }
        this.updateLock();
        this.broadcastLobby();
      }
    }
  }

  onDispose() {
    this.clearTimer();
  }

  // ───────── 진행 ─────────

  private apply(playerId: string, action: Action | undefined, client?: Client) {
    if (!this.game || !action) return;
    let result;
    try {
      result = reduce(this.game, playerId, action);
    } catch (e) {
      if (client) this.sendError(client, e instanceof RuleError ? e.message : '처리할 수 없는 요청입니다');
      if (!(e instanceof RuleError)) console.error(e);
      return;
    }
    this.game = result.state;
    this.afterChange(result.events);
  }

  /** 상태가 바뀐 뒤: 다음 차례 예약(봇·접속 끊김은 자동, 사람은 타이머) 후 전송 */
  private afterChange(events: GameEvent[]) {
    this.clearTimer();
    const g = this.game;
    if (!g) return;

    if (g.phase.kind !== 'gameOver') {
      const anim = animDurationMs(events);
      const cur = currentPlayer(g);
      const seat = this.seats.find((s) => s.id === cur.id);
      if (!seat || seat.bot) {
        this.timer = this.clock.setTimeout(() => this.apply(cur.id, botAction(this.game!)), anim + TIMING.botThinkMs);
      } else if (!seat.connected) {
        this.timer = this.clock.setTimeout(() => this.apply(cur.id, botAction(this.game!)), anim + DISCONNECT_GRACE_MS);
      } else if (g.config.turnTimeLimitSec) {
        const wait = anim + g.config.turnTimeLimitSec * 1000;
        this.deadlineAt = Date.now() + wait;
        this.timer = this.clock.setTimeout(() => this.apply(cur.id, timeoutAction(this.game!)), wait);
      }
    }
    for (const c of this.clients) this.sendGame(c, events);
  }

  private clearTimer() {
    this.timer?.clear();
    this.timer = null;
    this.deadlineAt = null;
  }

  // ───────── 전송 ─────────

  private sendGame(client: Client, events: GameEvent[]) {
    if (!this.game) return;
    const msg: GameMessage = {
      state: { ...this.game, rngState: 0 },
      events,
      deadlineIn: this.deadlineAt === null ? null : Math.max(0, this.deadlineAt - Date.now()),
    };
    client.send('game', msg);
  }

  private lobbyView(): LobbyView {
    return { code: this.roomId, seats: this.seats, settings: this.settings, started: !!this.game };
  }

  private broadcastLobby() {
    this.broadcast('lobby', this.lobbyView());
  }

  private sendError(client: Client, message: string) {
    client.send('error', { message });
  }

  // ───────── 도우미 ─────────

  private isHost(client: Client) {
    return this.seats.find((s) => s.id === client.sessionId)?.host === true;
  }

  /** 봇이 자리를 차지하므로 사람 정원 = 4 - 봇 수 */
  private updateLock() {
    if (this.game) return;
    if (this.seats.length >= 4) void this.lock();
    else void this.unlock();
  }

  private async uniqueCode(): Promise<string> {
    for (;;) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      const existing = await matchMaker.query({ roomId: code });
      if (existing.length === 0) return code;
    }
  }
}
