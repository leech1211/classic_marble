// 보드 위 물체: 칸, 건물(임시 도형), 말
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { TIMING, type Level } from '@classic-marble/rules';
import { ACCENT, TILE_SIZE, TILE_TOP, TOKEN_OFFSETS, tileXZ } from './layout';
import { lookKey, makeTileTexture, type TileLook } from './tileTexture';

// ───────── 칸 ─────────

interface TileProps {
  look: TileLook;
  pick: boolean;
  dim: boolean;
  fontVersion: number;
  onPick: () => void;
}

export function Tile3D({ look, pick, dim, fontVersion, onPick }: TileProps) {
  const [x, z] = tileXZ(look.tile.index);
  const key = lookKey(look);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(() => makeTileTexture(look), [key, fontVersion]);
  useEffect(() => () => tex.dispose(), [tex]);
  const top = useRef<MeshStandardMaterial>(null);
  const group = useRef<Group>(null);

  useFrame(({ clock }) => {
    const m = top.current;
    const g = group.current;
    if (!m || !g) return;
    if (pick) {
      m.emissiveIntensity = 0.25 + 0.2 * Math.sin(clock.elapsedTime * 6);
      g.position.y = 0.05;
    } else {
      m.emissiveIntensity = 0;
      g.position.y = 0;
    }
  });

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (pick) onPick();
  };

  return (
    <group ref={group} position={[x, 0, z]}>
      <mesh position={[0, TILE_TOP / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TILE_SIZE, TILE_TOP, TILE_SIZE]} />
        <meshStandardMaterial color={dim ? '#a59c8c' : '#e6dcc6'} roughness={0.9} />
      </mesh>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, TILE_TOP + 0.002, 0]}
        receiveShadow
        onClick={click}
        onPointerOver={() => { if (pick) document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}
      >
        <planeGeometry args={[TILE_SIZE, TILE_SIZE]} />
        <meshStandardMaterial ref={top} map={tex} color={dim ? '#8d8d8d' : '#ffffff'} emissive={ACCENT} emissiveIntensity={0} roughness={0.85} />
      </mesh>
    </group>
  );
}

// ───────── 건물 (임시 도형, P5 2단계에서 Sculta 모델로 교체) ─────────

function usePopIn(dep: unknown) {
  const ref = useRef<Group>(null);
  const t0 = useRef(performance.now());
  useEffect(() => {
    t0.current = performance.now();
  }, [dep]);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = Math.min(1, (performance.now() - t0.current) / 420);
    // 살짝 튀어나왔다 자리 잡는 크기 (back-out)
    const c = 1.7;
    const s = 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
    g.scale.setScalar(Math.max(0.001, s));
  });
  return ref;
}

const WHITE = '#fbf7ef';

export function Building({ index, level, color, tourist }: { index: number; level: Level; color: string; tourist: boolean }) {
  const [x, z] = tileXZ(index);
  const ref = usePopIn(`${level}-${color}`);
  const body = { color, roughness: 0.6 } as const;

  let shape: JSX.Element;
  if (tourist || level === 0) {
    // 깃발: 땅문서·관광지
    shape = (
      <group>
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 0.44, 8]} />
          <meshStandardMaterial color="#8a7a66" />
        </mesh>
        <mesh position={[0.1, 0.36, 0]} castShadow>
          <boxGeometry args={[0.2, 0.13, 0.02]} />
          <meshStandardMaterial {...body} />
        </mesh>
        {tourist && (
          <mesh position={[0, 0.46, 0]}>
            <sphereGeometry args={[0.035, 12, 12]} />
            <meshStandardMaterial color="#ffd54a" metalness={0.4} roughness={0.3} />
          </mesh>
        )}
      </group>
    );
  } else if (level === 1) {
    // 별장: 집 + 지붕
    shape = (
      <group>
        <mesh position={[0, 0.08, 0]} castShadow>
          <boxGeometry args={[0.28, 0.16, 0.22]} />
          <meshStandardMaterial {...body} />
        </mesh>
        <mesh position={[0, 0.23, 0]} rotation-y={Math.PI / 4} castShadow>
          <coneGeometry args={[0.24, 0.16, 4]} />
          <meshStandardMaterial color={WHITE} roughness={0.7} />
        </mesh>
      </group>
    );
  } else if (level === 2) {
    // 빌딩
    shape = (
      <group>
        <mesh position={[0, 0.19, 0]} castShadow>
          <boxGeometry args={[0.22, 0.38, 0.22]} />
          <meshStandardMaterial {...body} />
        </mesh>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[0.25, 0.04, 0.25]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
      </group>
    );
  } else if (level === 3) {
    // 호텔: 넓고 높은 건물 + 띠
    shape = (
      <group>
        <mesh position={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[0.36, 0.5, 0.22]} />
          <meshStandardMaterial {...body} />
        </mesh>
        {[0.16, 0.3, 0.44].map((y) => (
          <mesh key={y} position={[0, y, 0.112]}>
            <boxGeometry args={[0.3, 0.035, 0.005]} />
            <meshStandardMaterial color={WHITE} />
          </mesh>
        ))}
        <mesh position={[0, 0.52, 0]} castShadow>
          <boxGeometry args={[0.4, 0.04, 0.26]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
      </group>
    );
  } else {
    // 랜드마크: 탑 + 금색 꼭대기
    shape = (
      <group>
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.12, 20]} />
          <meshStandardMaterial {...body} />
        </mesh>
        <mesh position={[0, 0.34, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.14, 0.44, 16]} />
          <meshStandardMaterial {...body} />
        </mesh>
        <mesh position={[0, 0.66, 0]} castShadow>
          <coneGeometry args={[0.11, 0.22, 16]} />
          <meshStandardMaterial color="#ffc93c" metalness={0.5} roughness={0.25} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={[x, TILE_TOP, z + 0.24]}>
      <group ref={ref}>{shape}</group>
    </group>
  );
}

// ───────── 말 ─────────

interface TokenProps {
  slot: number;
  tile: number;
  boardSize: number;
  color: string;
  active: boolean;
  visible: boolean;
}

interface Hop {
  from: Vector3;
  to: Vector3;
  t0: number;
  dur: number;
  height: number;
}

function tokenTarget(tile: number, slot: number): Vector3 {
  const [x, z] = tileXZ(tile);
  const [ox, oz] = TOKEN_OFFSETS[slot % TOKEN_OFFSETS.length]!;
  return new Vector3(x + ox, TILE_TOP, z + oz);
}

/** 칸이 바뀌면 옆 칸은 통통 한 번, 멀리면(순간이동·여행) 높게 날아간다 */
export function Token3D({ slot, tile, boardSize, color, active, visible }: TokenProps) {
  const ref = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const hop = useRef<Hop | null>(null);
  const prev = useRef<number | null>(null);

  useLayoutEffect(() => {
    const g = ref.current;
    if (!g) return;
    const to = tokenTarget(tile, slot);
    if (prev.current === null) {
      g.position.copy(to);
    } else if (prev.current !== tile) {
      const d = (tile - prev.current + boardSize) % boardSize;
      const near = d === 1 || d === boardSize - 1;
      hop.current = {
        from: g.position.clone(),
        to,
        t0: performance.now(),
        dur: near ? TIMING.stepMs * 0.95 : TIMING.teleportMs,
        height: near ? 0.42 : 1.8,
      };
    }
    prev.current = tile;
  }, [tile, slot, boardSize]);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const h = hop.current;
    if (h) {
      const t = Math.min(1, (performance.now() - h.t0) / h.dur);
      g.position.lerpVectors(h.from, h.to, t);
      g.position.y = TILE_TOP + 4 * h.height * t * (1 - t);
      // 착지할 때 살짝 눌림
      const squash = t > 0.85 ? 1 - (1 - t) * 0.6 : 1;
      g.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      if (t >= 1) {
        hop.current = null;
        g.scale.set(1, 1, 1);
      }
    } else {
      g.position.y = TILE_TOP + (active ? 0.03 + 0.03 * Math.sin(clock.elapsedTime * 4) : 0);
    }
    if (ring.current) ring.current.scale.setScalar(1 + 0.12 * Math.sin(clock.elapsedTime * 4));
  });

  const mat = { color, roughness: 0.35, metalness: 0.05 } as const;
  return (
    <group ref={ref} visible={visible}>
      <mesh position={[0, 0.03, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.13, 0.06, 24]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[0, 0.17, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.1, 0.22, 24]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[0, 0.32, 0]} castShadow>
        <sphereGeometry args={[0.085, 24, 24]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      {active && (
        <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.005, 0]}>
          <ringGeometry args={[0.15, 0.19, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
        </mesh>
      )}
    </group>
  );
}
