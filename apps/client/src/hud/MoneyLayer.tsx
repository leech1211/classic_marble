// 지폐 연출: 돈이 오갈 때 출발 지점에서 도착 지점으로 지폐 다발이 포물선으로 날아간다.
// 큰돈일수록 장수가 많고, 도착하면 받는 카드가 반짝인다.
import { useEffect, useRef } from 'react';
import { onMoney, type MoneySpot } from './fx';

const FLY_MS = 760;

function spotRect(stage: HTMLElement, spot: MoneySpot): DOMRect | null {
  if (spot === 'bank') {
    const r = stage.getBoundingClientRect();
    return new DOMRect(r.x + r.width / 2 - 10, r.y + r.height * 0.42, 20, 20);
  }
  const sel = spot === 'pot' ? '.plaque__pot' : `[data-pid="${CSS.escape(spot.player)}"] .pcard__face`;
  return stage.querySelector(sel)?.getBoundingClientRect() ?? null;
}

export function MoneyLayer() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      onMoney((fx) => {
        const layer = ref.current;
        const stage = layer?.parentElement;
        if (!layer || !stage) return;
        const a = spotRect(stage, fx.from);
        const b = spotRect(stage, fx.to);
        if (!a || !b) return;
        const base = layer.getBoundingClientRect();
        const ax = a.x + a.width / 2 - base.x;
        const ay = a.y + a.height / 2 - base.y;
        const bx = b.x + b.width / 2 - base.x;
        const by = b.y + b.height / 2 - base.y;
        const ratio = fx.amount / Math.max(1, fx.scale);
        const count = Math.max(3, Math.min(22, Math.round(3 + ratio * 30)));
        const lift = Math.min(160, 60 + Math.hypot(bx - ax, by - ay) * 0.25);
        for (let i = 0; i < count; i++) {
          const bill = document.createElement('i');
          bill.className = 'bill';
          layer.appendChild(bill);
          const jx = (Math.random() - 0.5) * 36;
          const jy = (Math.random() - 0.5) * 24;
          const mx = (ax + bx) / 2 + jx * 2;
          const my = Math.min(ay, by) - lift + jy;
          const spin = (Math.random() - 0.5) * 540;
          const anim = bill.animate(
            [
              { transform: `translate(${ax}px, ${ay}px) rotate(0deg) scale(0.6)`, opacity: 0 },
              { transform: `translate(${ax + jx}px, ${ay + jy}px) rotate(${spin * 0.2}deg) scale(1)`, opacity: 1, offset: 0.12 },
              { transform: `translate(${mx}px, ${my}px) rotate(${spin * 0.6}deg) scale(1.15)`, opacity: 1, offset: 0.5 },
              { transform: `translate(${bx}px, ${by}px) rotate(${spin}deg) scale(0.7)`, opacity: 0.9, offset: 0.92 },
              { transform: `translate(${bx}px, ${by}px) rotate(${spin}deg) scale(0.4)`, opacity: 0 },
            ],
            { duration: FLY_MS, delay: i * Math.min(45, 500 / count), easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'both' },
          );
          anim.onfinish = () => bill.remove();
        }
        // 받는 쪽 반짝
        if (fx.to !== 'bank') {
          const sel = fx.to === 'pot' ? '.plaque' : `[data-pid="${CSS.escape(fx.to.player)}"]`;
          const el = stage.querySelector<HTMLElement>(sel);
          setTimeout(() => {
            el?.animate(
              [{ filter: 'brightness(1)' }, { filter: 'brightness(1.6) drop-shadow(0 0 12px #ffe066)' }, { filter: 'brightness(1)' }],
              { duration: 500 },
            );
          }, FLY_MS * 0.8);
        }
      }),
    [],
  );
  return <div className="money-layer" ref={ref} aria-hidden />;
}
