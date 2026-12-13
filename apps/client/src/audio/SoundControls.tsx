import { useEffect, useState } from 'react';
import { getPrefs, onPrefsChange, setPrefs } from './engine';

/** 음악·효과음 켜고 끄기, 음량 */
export function SoundControls() {
  const [p, setP] = useState(getPrefs);
  useEffect(() => onPrefsChange(() => setP(getPrefs())), []);
  return (
    <div className="sound">
      <button
        className={`ghost small${p.music ? '' : ' off'}`}
        title="배경음악"
        aria-pressed={p.music}
        onClick={() => setPrefs({ music: !p.music })}
      >
        {p.music ? '🎵' : '🔇'} 음악
      </button>
      <button
        className={`ghost small${p.sfx ? '' : ' off'}`}
        title="효과음"
        aria-pressed={p.sfx}
        onClick={() => setPrefs({ sfx: !p.sfx })}
      >
        {p.sfx ? '🔔' : '🔕'} 효과음
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={p.volume}
        aria-label="음량"
        onChange={(e) => setPrefs({ volume: Number(e.target.value) })}
      />
    </div>
  );
}
