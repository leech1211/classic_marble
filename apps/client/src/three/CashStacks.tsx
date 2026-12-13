// 보드 바깥 탁자 위, 플레이어 자리(화면 귀퉁이) 쪽에 보유 현금만큼 지폐 다발을 쌓는다.
// 다발 하나 = 시작 자금의 1/14. 8더미에 고르게 올리고(최대 5층), 늘어난 다발은 위에서 떨어진다.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { Corner } from '../hud/PlayerCard';

const BUNDLE: [number, number, number] = [0.78, 0.17, 0.4];
const PILES = 6;
const MAX = PILES * 7;
const DIST = 6.7;

/** 화면 귀퉁이 → 보드 바깥 변 가운데 (출발이 화면 아래인 마름모 시점 기준) */
function placeOf(corner: Corner): { pos: [number, number, number]; yaw: number } {
  switch (corner) {
    case 'bl': return { pos: [0, 0, DIST], yaw: 0 };
    case 'tl': return { pos: [-DIST, 0, 0], yaw: Math.PI / 2 };
    case 'tr': return { pos: [0, 0, -DIST], yaw: 0 };
    case 'br': return { pos: [DIST, 0, 0], yaw: Math.PI / 2 };
  }
}

function Bundle({ x, y, z, delay }: { x: number; y: number; z: number; delay: number }) {
  const ref = useRef<Group>(null);
  const born = useRef(performance.now() + delay);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = Math.min(1, Math.max(0, (performance.now() - born.current) / 260));
    g.position.y = y + (1 - t * t) * 1.2;
    g.visible = performance.now() >= born.current;
  });
  return (
    <group ref={ref} position={[x, y, z]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={BUNDLE} />
        <meshStandardMaterial color="#cfdfe0" roughness={0.75} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.1, BUNDLE[1] + 0.006, BUNDLE[2] + 0.006]} />
        <meshStandardMaterial color="#4f7f8c" roughness={0.6} />
      </mesh>
      <mesh position={[0, BUNDLE[1] / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.56, 0.26]} />
        <meshStandardMaterial color="#9fbec2" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Stack({ corner, count }: { corner: Corner; count: number }) {
  const { pos, yaw } = placeOf(corner);
  const n = Math.max(0, Math.min(MAX, count));
  // 이전보다 늘어난 다발만 떨어지는 연출
  const prev = useRef(n);
  const fresh = useMemo(() => {
    const from = prev.current;
    prev.current = n;
    return from;
  }, [n]);
  const items = Array.from({ length: n }, (_, k) => {
    const pile = k % PILES;
    const layer = Math.floor(k / PILES);
    const col = pile % 3;
    const row = Math.floor(pile / 3);
    // 더미마다 살짝 어긋나게
    const jx = ((pile * 37) % 7) * 0.012;
    return {
      x: (col - 1) * 0.84 + jx,
      z: (row - 0.5) * 0.46,
      y: BUNDLE[1] / 2 + layer * (BUNDLE[1] + 0.005),
      delay: k >= fresh ? (k - fresh) * 40 : -1000,
    };
  });
  return (
    <group position={pos} rotation-y={yaw}>
      {items.map((it, k) => (
        <Bundle key={k} x={it.x} y={it.y} z={it.z} delay={it.delay} />
      ))}
    </group>
  );
}

export function CashStacks({ cash, corners, unit }: { cash: number[]; corners: Corner[]; unit: number }) {
  return (
    <>
      {cash.map((c, i) => (
        <Stack key={i} corner={corners[i]!} count={Math.round(c / Math.max(1, unit))} />
      ))}
    </>
  );
}
