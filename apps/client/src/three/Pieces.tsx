// 보드 위 물체: 칸, 건물, 말 (건물·말은 Sculta로 만든 GLB)
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { TIMING, type Level } from '@classic-marble/rules';
import { ACCENT, GROUP_COLORS, TILE_SIZE, TILE_TOP, TOKEN_OFFSETS, tileXZ, tileYaw } from './layout';
import { lookKey, makeTileTexture, type TileLook } from './tileTexture';
import { Model, type ModelName } from './models';

// ───────── 칸 ─────────

interface TileProps {
  look: TileLook;
  pick: boolean;
  dim: boolean;
  fontVersion: number;
  onPick: () => void;
  /** 고르는 단계가 아닐 때 누르면 칸 정보 */
  onInfo?: () => void;
}

export function Tile3D({ look, pick, dim, fontVersion, onPick, onInfo }: TileProps) {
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
    else onInfo?.();
  };

  return (
    <group ref={group} position={[x, 0, z]} rotation-y={tileYaw(look.tile.index)}>
      <mesh position={[0, TILE_TOP / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TILE_SIZE, TILE_TOP, TILE_SIZE]} />
        <meshStandardMaterial color={dim ? '#6d6458' : look.tile.group ? GROUP_COLORS[look.tile.group] : '#efe4cc'} roughness={0.8} />
      </mesh>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, TILE_TOP + 0.002, 0]}
        receiveShadow
        onClick={click}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}
      >
        <planeGeometry args={[TILE_SIZE, TILE_SIZE]} />
        <meshStandardMaterial ref={top} map={tex} color={dim ? '#8d8d8d' : '#ffffff'} emissive={ACCENT} emissiveIntensity={0} roughness={0.85} />
      </mesh>
    </group>
  );
}

// ───────── 건물 (Sculta 모델) ─────────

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

function BuildingPart({ name, color, at, scale, turn }: { name: ModelName; color: string; at: [number, number, number]; scale: number; turn: number }) {
  const ref = usePopIn(`${name}-${color}`);
  return (
    <group position={at} rotation-y={turn} scale={scale}>
      <group ref={ref}>
        <Model name={name} color={color} />
      </group>
    </group>
  );
}

/**
 * 칸 위 건물: 단계마다 건물이 따로 선다 (별장·빌딩·호텔을 지으면 셋이 나란히).
 * 땅만 있으면 깃발, 랜드마크는 하나만 크게. 칸의 글씨 아래쪽(카메라 쪽) 절반에 세우고 문은 카메라 쪽으로
 */
export function Building({ index, level, color, tourist }: { index: number; level: Level; color: string; tourist: boolean }) {
  const [x, z] = tileXZ(index);
  const yaw = tileYaw(index);
  const turn = Math.PI / 4 - yaw;
  const parts: ModelName[] = tourist
    ? ['tourist']
    : level === 0
      ? ['flag']
      : level === 4
        ? ['landmark']
        : (['villa', 'building', 'hotel'] as const).slice(0, level);
  const many = parts.length > 1;
  return (
    <group position={[x, TILE_TOP, z]} rotation-y={yaw}>
      {parts.map((name, k) => {
        const ox = many ? (k - (parts.length - 1) / 2) * 0.3 : 0;
        return <BuildingPart key={name} name={name} color={color} at={[ox, 0, 0.22]} scale={many ? 0.72 : 1} turn={turn} />;
      })}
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

  return (
    <group ref={ref} visible={visible}>
      <Model name="pawn" color={color} />
      {active && (
        <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.005, 0]}>
          <ringGeometry args={[0.15, 0.19, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
        </mesh>
      )}
    </group>
  );
}
