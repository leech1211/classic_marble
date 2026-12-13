import { Room, type Client } from 'colyseus';
import { DEFAULT_CONFIG, type GameConfig } from '@classic-marble/rules';

// P0 뼈대: 방 생성·입장·퇴장만. 규칙 엔진 연결은 P3에서.
export class GameRoom extends Room {
  maxClients = DEFAULT_CONFIG.maxPlayers;
  private config: GameConfig = DEFAULT_CONFIG;

  onCreate(options: { config?: Partial<GameConfig> }) {
    this.config = { ...DEFAULT_CONFIG, ...options.config };
    this.maxClients = this.config.maxPlayers;
    this.onMessage('ping', (client) => client.send('pong', { at: Date.now() }));
    console.log(`[room ${this.roomId}] created, maxTurns=${this.config.maxTurns}`);
  }

  onJoin(client: Client, options: { nickname?: string }) {
    console.log(`[room ${this.roomId}] join ${client.sessionId} (${options.nickname ?? '익명'})`);
  }

  onLeave(client: Client) {
    console.log(`[room ${this.roomId}] leave ${client.sessionId}`);
  }
}
