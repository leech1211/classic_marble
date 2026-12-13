import { DEFAULT_CONFIG, WORLD_MAP } from '@classic-marble/rules';
import { Board } from './Board';

export function App() {
  return (
    <main className="app">
      <Board tiles={WORLD_MAP}>
        <h1>클래식마블</h1>
        <p>
          기본맵 · {WORLD_MAP.length}칸 · 최대 {DEFAULT_CONFIG.maxTurns ?? '∞'}턴
        </p>
      </Board>
    </main>
  );
}
