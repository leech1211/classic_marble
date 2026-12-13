import { useCallback, useEffect, useRef, useState } from 'react';
import {
  botAction,
  createGame,
  currentPlayer,
  describeEvent,
  reduce,
  RuleError,
  type Action,
  type GameState,
} from '@classic-marble/rules';
import type { LobbyResult } from './Lobby';

export interface LogLine {
  id: number;
  text: string;
  turnStart: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const STEP_MS = 110;
const DICE_MS = 450;
const BOT_THINK_MS = 550;

/**
 * 한 화면 플레이용 게임 훅.
 * 규칙 엔진 결과(events)를 순서대로 연출한 뒤 새 상태를 화면에 반영한다.
 */
export function useGame(setup: LobbyResult) {
  const bots = useRef(new Set(setup.seats.flatMap((s, i) => (s.bot ? [`p${i}`] : []))));
  const [state, setState] = useState<GameState>(() =>
    createGame(setup.seats.map((s, i) => ({ id: `p${i}`, name: s.name })), setup.seed, setup.config),
  );
  const [tokens, setTokens] = useState<number[]>(() => state.players.map((p) => p.position));
  const [dice, setDice] = useState<[number, number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const logId = useRef(0);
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

    const indexOf = (id: string) => s.players.findIndex((p) => p.id === id);
    const lines: LogLine[] = [];
    for (const e of result.events) {
      const text = describeEvent(result.state, e);
      if (text) lines.push({ id: ++logId.current, text, turnStart: e.type === 'turnStart' });

      if (e.type === 'dice') {
        setDice(e.dice);
        await sleep(DICE_MS);
      } else if (e.type === 'move') {
        const i = indexOf(e.player);
        const n = s.board.length;
        for (let k = 1; k <= e.steps; k++) {
          const pos = (e.from + k) % n;
          setTokens((t) => t.map((v, j) => (j === i ? pos : v)));
          await sleep(STEP_MS);
        }
      } else if (e.type === 'teleport') {
        const i = indexOf(e.player);
        setTokens((t) => t.map((v, j) => (j === i ? e.to : v)));
        await sleep(300);
      }
    }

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
    const t = setTimeout(() => void act(botAction(stateRef.current)), BOT_THINK_MS);
    return () => clearTimeout(t);
  }, [state, busy, act, isBot]);

  return { state, tokens, dice, busy, error, log, act, isBot };
}
