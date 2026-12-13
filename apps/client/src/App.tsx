import { lazy, Suspense, useState } from 'react';
import { Lobby, type LobbyResult } from './Lobby';
import { LocalGame } from './LocalGame';
import { OnlinePlay } from './online/OnlinePlay';
import { SoundControls } from './audio/SoundControls';
import './audio/sfx';

type Mode = 'home' | 'local' | 'online';

const roomParam = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
// 초대 링크로 왔거나 새로고침 전 온라인 방에 있었다면 바로 온라인으로
const initialMode: Mode = roomParam || sessionStorage.getItem('cm-reconnect') ? 'online' : 'home';

// 개발 서버에서만: 주소 뒤 ?models → Sculta 모델 미리보기
const ModelShowcase = import.meta.env.DEV && new URLSearchParams(location.search).has('models')
  ? lazy(() => import('./three/ModelShowcase'))
  : null;

export function App() {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [setup, setSetup] = useState<LobbyResult | null>(null);

  if (ModelShowcase) return <Suspense fallback={null}><ModelShowcase /></Suspense>;

  return (
    <main className="app">
      {mode === 'home' && (
        <section className="lobby">
          <h1>클래식마블</h1>
          <button className="primary big" onClick={() => setMode('online')}>온라인으로 친구와</button>
          <button className="big" onClick={() => setMode('local')}>한 화면에서 돌아가며</button>
          <SoundControls />
        </section>
      )}
      {mode === 'online' && <OnlinePlay initialCode={roomParam} onExit={() => setMode('home')} />}
      {mode === 'local' &&
        (setup ? (
          <LocalGame key={setup.seed} setup={setup} onExit={() => setSetup(null)} />
        ) : (
          <Lobby onStart={setSetup} onBack={() => setMode('home')} />
        ))}
    </main>
  );
}
