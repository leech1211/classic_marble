// 큰 글씨 알림: 주사위 합 말풍선(더블이면 「더블」 띠), 올림픽 개최 배너
import { useEffect, useState } from 'react';
import { onBanner, type BannerFx } from './fx';

export function Banners() {
  const [fx, setFx] = useState<(BannerFx & { id: number }) | null>(null);
  useEffect(() => {
    let id = 0;
    let t: ReturnType<typeof setTimeout>;
    const off = onBanner((b) => {
      clearTimeout(t);
      setFx({ ...b, id: ++id });
      t = setTimeout(() => setFx(null), b.kind === 'dice' ? 1300 : 1800);
    });
    return () => {
      off();
      clearTimeout(t);
    };
  }, []);
  if (!fx) return null;
  if (fx.kind === 'dice') {
    return (
      <div className="dice-ball" key={fx.id}>
        {fx.double && <span className="dice-ball__double">× 더블</span>}
        <span className="dice-ball__num">{fx.sum}</span>
      </div>
    );
  }
  return (
    <div className="festival" key={fx.id}>
      <b>올림픽</b>
      <span>×{fx.multiplier} FESTIVAL</span>
    </div>
  );
}
