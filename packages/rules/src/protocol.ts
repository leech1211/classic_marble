// 온라인 메시지 형식 (서버 ↔ 클라이언트 공용)
import type { GameConfig } from './config';
import type { Action, GameEvent, GameState } from './types';

export const ROOM_NAME = 'game';

export interface Seat {
  /** 사람은 Colyseus sessionId, 봇은 bot-N */
  id: string;
  name: string;
  bot: boolean;
  connected: boolean;
  host: boolean;
}

/** 방장이 대기실에서 바꿀 수 있는 설정 (상세 설정은 P4) */
export type RoomSettings = Pick<GameConfig, 'maxTurns' | 'moneyScale' | 'turnTimeLimitSec'>;

export interface LobbyView {
  code: string;
  seats: Seat[];
  settings: RoomSettings;
  started: boolean;
}

export interface GameMessage {
  /** rngState는 0으로 가려서 보낸다 (주사위 예측 방지) */
  state: GameState;
  events: GameEvent[];
  /** 지금 차례 사람의 남은 시간(ms, 연출 포함). 제한 없음·봇 차례면 null */
  deadlineIn: number | null;
}

export interface JoinOptions {
  nickname: string;
}

/** 클라이언트 → 서버 */
export interface ClientMessages {
  settings: Partial<RoomSettings>;
  addBot: Record<string, never>;
  removeBot: { id: string };
  start: Record<string, never>;
  action: { action: Action };
  backToLobby: Record<string, never>;
  /** 핸들러 등록 후 현재 대기실·게임 상태를 다시 요청 (입장·재접속 직후) */
  sync: Record<string, never>;
}

/** 서버 → 클라이언트 */
export interface ServerMessages {
  lobby: LobbyView;
  game: GameMessage;
  error: { message: string };
}

export const ROOM_CODE_LENGTH = 6;
/** 헷갈리는 글자(0/O, 1/I/L) 제외 */
export const ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
