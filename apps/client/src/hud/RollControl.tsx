// 굴리기 버튼: 꾹 누르면 반원 게이지가 2 ↔ 12를 오가고, 손을 떼는 순간 값으로 굴린다.
// 짧게 누르면 그냥 굴림. 홀/짝을 고르면 합이 그 홀짝으로 나온다(홀이면 더블 없음).
import { useEffect, useRef, useState } from 'react';
import { gaugeTarget, type Parity } from '@classic-marble/rules';

interface Props {
  control: boolean;
  onRoll: (power?: number, parity?: Parity) => void;
}

const SWEEP_MS = 900; // 한쪽 끝에서 반대쪽 끝까지
const TAP_MS = 160;
const R = 100;
const CX = 120;
const CY = 112;

/** 게이지 값(0~1) → 반원 위 점 (왼쪽 2, 오른쪽 12) */
function arcPoint(v: number, r = R): [number, number] {
  const a = Math.PI * (1 - v);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
}

function arcPath(v: number): string {
  const [x0, y0] = arcPoint(0);
  const [x1, y1] = arcPoint(v);
  return `M ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1}`;
}

export function RollControl({ control, onRoll }: Props) {
  const [parity, setParity] = useState<Parity | undefined>();
  const [power, setPower] = useState<number | null>(null);
  const start = useRef(0);
  const raf = useRef(0);
  const holding = useRef(false);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const tick = () => {
    const t = (performance.now() - start.current) / SWEEP_MS;
    const phase = t % 2;
    setPower(phase <= 1 ? phase : 2 - phase);
    raf.current = requestAnimationFrame(tick);
  };

  const press = () => {
    if (holding.current) return;
    holding.current = true;
    start.current = performance.now();
    if (control) raf.current = requestAnimationFrame(tick);
  };

  const release = () => {
    if (!holding.current) return;
    holding.current = false;
    cancelAnimationFrame(raf.current);
    const held = performance.now() - start.current;
    const t = held / SWEEP_MS;
    const v = t % 2 <= 1 ? t % 2 : 2 - (t % 2);
    setPower(null);
    if (!control || held < TAP_MS) onRoll(undefined, control ? parity : undefined);
    else onRoll(Math.round(v * 1000) / 1000, parity);
  };

  const cancel = () => {
    holding.current = false;
    cancelAnimationFrame(raf.current);
    setPower(null);
  };

  const button = (
    <button
      className="roll-btn"
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        press();
      }}
      onPointerUp={release}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          press();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') release();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="roll-btn__icon">🎲</span>
      <span>굴리기</span>
    </button>
  );

  if (!control) return <div className="roll">{button}</div>;

  const target = power === null ? null : gaugeTarget(power);
  return (
    <div className="roll">
      <svg className="roll__gauge" viewBox="0 0 240 124" aria-hidden>
        <path d={arcPath(1)} className="roll__track" />
        {power !== null && power > 0.001 && <path d={arcPath(power)} className="roll__fill" />}
        {Array.from({ length: 11 }, (_, k) => {
          const [x, y] = arcPoint(k / 10, R - 24);
          return (
            <text key={k} x={x} y={y} className={`roll__num${target === k + 2 ? ' on' : ''}`}>
              {k + 2}
            </text>
          );
        })}
        {power !== null && (() => {
          const [x, y] = arcPoint(power);
          return <circle cx={x} cy={y} r={9} className="roll__knob" />;
        })()}
      </svg>
      <div className="roll__row">
        <button
          className={`parity${parity === 'odd' ? ' on' : ''}`}
          aria-pressed={parity === 'odd'}
          onClick={() => setParity((p) => (p === 'odd' ? undefined : 'odd'))}
        >
          홀
        </button>
        {button}
        <button
          className={`parity${parity === 'even' ? ' on' : ''}`}
          aria-pressed={parity === 'even'}
          onClick={() => setParity((p) => (p === 'even' ? undefined : 'even'))}
        >
          짝
        </button>
      </div>
      <p className="roll__hint">{target !== null ? `노리는 합 ${target}` : '꾹 눌러 게이지 · 짧게 누르면 그냥 굴림'}</p>
    </div>
  );
}
