import { useCallback, useEffect, useRef, useState } from 'react';
import {
  botAction,
  createGame,
  currentPlayer,
  reduce,
  RuleError,
  TIMING,
  type Action,
  type CardId,
  type GameState,
} from '@classic-marble/rules';
import type { LobbyResult } from './Lobby';
import { playEvents, type GameController, type LogLine } from './anim';

/** 한 화면 핫시트: 브라우저 안에서 규칙 엔진을 직접 돌린다 */
export function useGame(setup: LobbyResult): GameController {
  const bots = useRef(new Set(setup.seats.flatMap((s, i) => (s.bot ? [`p${i}`] : []))));
  const [state, setState] = useState<GameState>(() =>
    createGame(setup.seats.map((s, i) => ({ id: `p${i}`, name: s.name })), setup.seed, setup.config),
  );
  const [tokens, setTokens] = useState<number[]>(() => state.players.map((p) => p.position));
  const [dice, setDice] = useState<[number, number] | null>(null);
  const [card, setCard] = useState<CardId | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;
  const busyRef = useRef(false);

  const isBot = useCallback((id: string) => bots.current.has(id), []);

  const act = useCallback(async (action: Action) => {
    if (busyRef.current) return;
    const s = stateRef.current;
    let result;
    try {
      result = reduce(s, currentPlayer(s).id, action);
    } catch (e) {
      setError(e instanceof RuleError ? e.message : String(e));
      return;
    }
    setError(null);
    busyRef.current = true;
    setBusy(true);
    const lines = await playEvents(s, result.state, result.events, { setDice, setTokens, setCard, isMine: (id) => !bots.current.has(id) });
    setLog((prev) => [...prev, ...lines].slice(-80));
    setState(result.state);
    setTokens(result.state.players.map((p) => p.position));
    busyRef.current = false;
    setBusy(false);
  }, []);

  // 봇 차례면 잠깐 생각한 뒤 자동 행동
  useEffect(() => {
    if (busy || state.phase.kind === 'gameOver') return;
    if (!isBot(currentPlayer(state).id)) return;
    const t = setTimeout(() => void act(botAction(stateRef.current)), TIMING.botThinkMs);
    return () => clearTimeout(t);
  }, [state, busy, act, isBot]);

  const cur = currentPlayer(state);
  const botTurn = isBot(cur.id);
  return {
    state,
    tokens,
    dice,
    busy,
    error,
    log,
    act: (a) => void act(a),
    isBot,
    canAct: !busy && !botTurn && state.phase.kind !== 'gameOver',
    waitingText: botTurn ? `${cur.name} 생각 중…` : null,
    deadline: null,
    myId: null,
    card,
  };
}
