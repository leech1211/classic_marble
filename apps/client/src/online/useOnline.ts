import { useCallback, useEffect, useRef, useState } from 'react';
import { Client, type Room } from 'colyseus.js';
import {
  ROOM_NAME,
  type Action,
  type CardId,
  type ClientMessages,
  type GameMessage,
  type GameState,
  type LobbyView,
} from '@classic-marble/rules';
import { playEvents, type LogLine } from '../anim';

const TOKEN_KEY = 'cm-reconnect';

/** 서버 주소: VITE_SERVER_URL 또는 같은 호스트의 2567 포트 (같은 와이파이 폰에서도 접속 가능) */
function serverUrl(): string {
  const env = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (env) return env;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.hostname}:2567`;
}

export type OnlineStatus = 'idle' | 'connecting' | 'reconnecting' | 'connected';

function errorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/not found|invalid/i.test(msg)) return '방을 찾을 수 없습니다. 코드를 확인해 주세요';
  if (/locked|full/i.test(msg)) return '방이 꽉 찼거나 이미 시작했습니다';
  if (/failed|ECONNREFUSED|network|websocket/i.test(msg)) return '서버에 연결할 수 없습니다';
  return msg;
}

export function useOnline() {
  const client = useRef(new Client(serverUrl()));
  const roomRef = useRef<Room | null>(null);
  const leaving = useRef(false);
  const reconnecting = useRef(false);
  const [status, setStatus] = useState<OnlineStatus>('idle');
  const [lobby, setLobby] = useState<LobbyView | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const myIdRef = useRef<string | null>(null);
  myIdRef.current = myId;
  const [error, setError] = useState<string | null>(null);

  // 게임 화면 상태 (서버 메시지를 순서대로 연출)
  const [state, setState] = useState<GameState | null>(null);
  const [tokens, setTokens] = useState<number[]>([]);
  const [dice, setDice] = useState<[number, number] | null>(null);
  const [card, setCard] = useState<CardId | null>(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<LogLine[]>([]);
  const [deadline, setDeadline] = useState<number | null>(null);
  const shown = useRef<GameState | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const onGame = useCallback((msg: GameMessage) => {
    const receivedAt = Date.now();
    queue.current = queue.current.then(async () => {
      const prev = shown.current;
      if (prev && msg.events.length > 0) {
        setBusy(true);
        const lines = await playEvents(prev, msg.state, msg.events, { setDice, setTokens, setCard, isMine: (id) => id === myIdRef.current });
        setLog((l) => [...l, ...lines].slice(-80));
      }
      shown.current = msg.state;
      setState(msg.state);
      setTokens(msg.state.players.map((p) => p.position));
      setDeadline(msg.deadlineIn === null ? null : receivedAt + msg.deadlineIn);
      setBusy(false);
    });
  }, []);

  const resetGame = useCallback(() => {
    shown.current = null;
    setState(null);
    setLog([]);
    setDice(null);
    setDeadline(null);
  }, []);

  const attach = useCallback(
    (room: Room) => {
      roomRef.current = room;
      leaving.current = false;
      sessionStorage.setItem(TOKEN_KEY, room.reconnectionToken);
      history.replaceState(null, '', `${location.pathname}?room=${room.roomId}`);
      setMyId(room.sessionId);
      setStatus('connected');
      setError(null);
      room.onMessage('lobby', (v: LobbyView) => {
        setLobby(v);
        if (!v.started) resetGame();
      });
      room.onMessage('game', onGame);
      room.onMessage('error', (m: { message: string }) => setError(m.message));
      room.send('sync', {});
      room.onLeave(() => {
        roomRef.current = null;
        if (leaving.current) return;
        // 의도하지 않은 끊김: 몇 번 다시 붙어 본다
        void reconnectRef.current(true);
      });
    },
    [onGame, resetGame],
  );

  /**
   * 저장된 토큰으로 재접속. 새로고침 직후에는 서버가 이전 연결 끊김을 아직 모를 수 있어
   * (자리 예약 전) 첫 시도가 실패하므로 간격을 늘려 가며 여러 번 시도한다.
   */
  const reconnectRef = useRef<(lost: boolean) => Promise<void>>(async () => {});
  reconnectRef.current = async (lost: boolean) => {
    if (reconnecting.current) return;
    reconnecting.current = true;
    setStatus('reconnecting');
    try {
      for (let i = 0; i < 6; i++) {
        const token = sessionStorage.getItem(TOKEN_KEY);
        if (!token || leaving.current) break;
        try {
          attach(await client.current.reconnect(token));
          return;
        } catch {
          await new Promise((r) => setTimeout(r, 500 + i * 700));
        }
      }
      sessionStorage.removeItem(TOKEN_KEY);
      setStatus('idle');
      setLobby(null);
      resetGame();
      if (lost) setError('연결이 끊겼습니다');
    } finally {
      reconnecting.current = false;
    }
  };

  // 새로고침해도 같은 자리로
  useEffect(() => {
    if (sessionStorage.getItem(TOKEN_KEY) && !roomRef.current) void reconnectRef.current(false);
  }, []);

  const create = useCallback(
    async (nickname: string) => {
      setStatus('connecting');
      try {
        attach(await client.current.create(ROOM_NAME, { nickname }));
      } catch (e) {
        setStatus('idle');
        setError(errorText(e));
      }
    },
    [attach],
  );

  const join = useCallback(
    async (code: string, nickname: string) => {
      setStatus('connecting');
      try {
        attach(await client.current.joinById(code.trim().toUpperCase(), { nickname }));
      } catch (e) {
        setStatus('idle');
        setError(errorText(e));
      }
    },
    [attach],
  );

  const leave = useCallback(() => {
    leaving.current = true;
    sessionStorage.removeItem(TOKEN_KEY);
    void roomRef.current?.leave(true);
    roomRef.current = null;
    setStatus('idle');
    setLobby(null);
    resetGame();
  }, [resetGame]);

  const send = useCallback(<K extends keyof ClientMessages>(type: K, msg: ClientMessages[K]) => {
    roomRef.current?.send(type, msg);
  }, []);

  const act = useCallback((action: Action) => {
    setError(null);
    roomRef.current?.send('action', { action });
  }, []);

  return { status, lobby, myId, error, setError, create, join, leave, send, act, state, tokens, dice, card, busy, log, deadline };
}

export type Online = ReturnType<typeof useOnline>;
