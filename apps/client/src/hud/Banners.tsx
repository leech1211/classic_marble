// 큰 글씨 알림: 주사위 합 말풍선, 월급, 올림픽, 세계여행, 무인도, 국세청, 랜드마크
import { useEffect, useMemo, useState } from 'react';
import { formatMoney } from '@classic-marble/rules';
import { onBanner, type BannerFx } from './fx';

const DURATION: Record<BannerFx['kind'], number> = {
  dice: 1300,
  olympic: 2200,
  salary: 1500,
  travelReady: 1800,
  travel: 1800,
  island: 1800,
  tax: 1500,
  landmark: 2200,
};

/** 터지는 조각 (불꽃·동전·구름) */
function Burst({ kind, n }: { kind: string; n: number }) {
  const parts = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const d = 120 + Math.random() * 160;
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.7, delay: Math.random() * 0.25, hue: (i * 53) % 360 };
      }),
    [n],
  );
  return (
    <div className={`burst burst--${kind}`}>
      {parts.map((p, i) => (
        <i
          key={i}
          style={{
            ['--dx' as string]: `${p.dx}px`,
            ['--dy' as string]: `${p.dy}px`,
            animationDelay: `${p.delay}s`,
            ['--hue' as string]: p.hue,
          }}
        />
      ))}
    </div>
  );
}

export function Banners() {
  const [fx, setFx] = useState<(BannerFx & { id: number }) | null>(null);
  useEffect(() => {
    let id = 0;
    let t: ReturnType<typeof setTimeout>;
    const off = onBanner((b) => {
      clearTimeout(t);
      setFx({ ...b, id: ++id });
      t = setTimeout(() => setFx(null), DURATION[b.kind]);
    });
    return () => {
      off();
      clearTimeout(t);
    };
  }, []);
  if (!fx) return null;

  switch (fx.kind) {
    case 'dice':
      return (
        <div className="dice-ball" key={fx.id}>
          {fx.double && <span className="dice-ball__double">× 더블</span>}
          <span className="dice-ball__num">{fx.sum}</span>
        </div>
      );
    case 'olympic':
      return (
        <div className="bigfx bigfx--olympic" key={fx.id}>
          <Burst kind="firework" n={36} />
          <div className="bigfx__rays" />
          <b>🏅 올림픽</b>
          <span>통행료 ×{fx.multiplier} FESTIVAL</span>
        </div>
      );
    case 'salary':
      return (
        <div className="bigfx bigfx--salary" key={fx.id}>
          <Burst kind="coin" n={18} />
          <b>월급</b>
          <span>+{formatMoney(fx.amount)}</span>
        </div>
      );
    case 'travelReady':
      return (
        <div className="bigfx bigfx--travel" key={fx.id}>
          <i className="bigfx__plane">✈️</i>
          <b>세계여행</b>
          <span>다음 턴에 원하는 곳으로!</span>
        </div>
      );
    case 'travel':
      return (
        <div className="bigfx bigfx--travel" key={fx.id}>
          <i className="bigfx__plane">✈️</i>
          <b>{fx.to}</b>
          <span>으로 출발!</span>
        </div>
      );
    case 'island':
      return (
        <div className="bigfx bigfx--island" key={fx.id}>
          <Burst kind="wave" n={14} />
          <b>🏝️ 무인도</b>
          <span>갇혔습니다…</span>
        </div>
      );
    case 'tax':
      return (
        <div className="bigfx bigfx--tax" key={fx.id}>
          <b>국세청</b>
          <span>−{formatMoney(fx.amount)}</span>
        </div>
      );
    case 'landmark':
      return (
        <div className="bigfx bigfx--landmark" key={fx.id}>
          <Burst kind="firework" n={30} />
          <div className="bigfx__rays" />
          <b>🗼 랜드마크</b>
          <span>{fx.city} 건설!</span>
        </div>
      );
  }
}
