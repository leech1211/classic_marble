import { GameScreen } from './GameScreen';
import { useGame } from './useGame';
import type { LobbyResult } from './Lobby';

export function LocalGame({ setup, onExit }: { setup: LobbyResult; onExit: () => void }) {
  const ctl = useGame(setup);
  return <GameScreen ctl={ctl} onExit={onExit} />;
}
