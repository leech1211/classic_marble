// 모바일은 가로 화면으로 한다: 폰을 세로로 들면 돌려 달라는 안내를 덮고,
// 버튼을 누르면 전체 화면 + 가로 고정을 시도한다(안드로이드 크롬 지원, iOS는 안내만).
import { useEffect, useState } from 'react';

const QUERY = '(pointer: coarse) and (orientation: portrait)';

export async function goLandscape(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.('landscape');
  } catch {
    /* 지원하지 않는 브라우저: 사용자가 직접 돌린다 */
  }
}

export function RotateHint() {
  const [portrait, setPortrait] = useState(() => matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = matchMedia(QUERY);
    const on = () => setPortrait(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  if (!portrait) return null;
  return (
    <div className="rotate">
      <div className="rotate__phone">📱</div>
      <p>가로로 돌려 주세요</p>
      <button className="primary big" onClick={goLandscape}>가로 전체 화면으로</button>
    </div>
  );
}
