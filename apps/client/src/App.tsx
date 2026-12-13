import { useState } from 'react';
import { Lobby, type LobbyResult } from './Lobby';
import { GameScreen } from './GameScreen';

export function App() {
  const [setup, setSetup] = useState<LobbyResult | null>(null);
  return (
    <main className="app">
      {setup ? (
        <GameScreen key={setup.seed} setup={setup} onExit={() => setSetup(null)} />
      ) : (
        <Lobby onStart={setSetup} />
      )}
    </main>
  );
}
