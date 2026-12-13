// 3D 주사위: 굴림 사건이 오면 던져져 구르다가 나온 눈이 위로 오게 멈춘다
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3, type Group } from 'three';
import { TIMING } from '@classic-marble/rules';

// BoxGeometry 면 순서: +x, -x, +y, -y, +z, -z → 마주보는 면 합이 7
const FACE_VALUES = [3, 4, 1, 6, 2, 5];
const NORMALS: Record<number, Vector3> = {
  3: new Vector3(1, 0, 0),
  4: new Vector3(-1, 0, 0),
  1: new Vector3(0, 1, 0),
  6: new Vector3(0, -1, 0),
  2: new Vector3(0, 0, 1),
  5: new Vector3(0, 0, -1),
};
const UP = new Vector3(0, 1, 0);
const SIZE = 0.5;

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
  6: [[0.27, 0.22], [0.73, 0.22], [0.27, 0.5], [0.73, 0.5], [0.27, 0.78], [0.73, 0.78]],
};

let materials: MeshStandardMaterial[] | null = null;
function diceMaterials(): MeshStandardMaterial[] {
  if (materials) return materials;
  materials = FACE_VALUES.map((v) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = v === 1 ? '#e5484d' : '#2b2b2b';
    const r = v === 1 ? 17 : 11;
    for (const [x, y] of PIPS[v]!) {
      ctx.beginPath();
      ctx.arc(x * 128, y * 128, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return new MeshStandardMaterial({ map: tex, roughness: 0.4 });
  });
  return materials;
}

function restQuat(value: number, yaw: number): Quaternion {
  const align = new Quaternion().setFromUnitVectors(NORMALS[value]!, UP);
  return new Quaternion().setFromAxisAngle(UP, yaw).multiply(align);
}

interface Roll {
  t0: number;
  from: Vector3;
  to: Vector3;
  axis: Vector3;
  spins: number;
  final: Quaternion;
}

function Die({ value, rollKey, rest }: { value: number; rollKey: unknown; rest: [number, number, number] }) {
  const ref = useRef<Group>(null);
  const roll = useRef<Roll | null>(null);
  const first = useRef(true);
  const mats = useMemo(diceMaterials, []);

  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const to = new Vector3(...rest);
    const final = restQuat(value, Math.PI / 4 + (Math.random() - 0.5) * 0.6);
    // 처음 그릴 때(재접속 등)는 굴리지 않고 놓아 둔다
    if (first.current) {
      first.current = false;
      g.position.copy(to);
      g.quaternion.copy(final);
      return;
    }
    roll.current = {
      t0: performance.now(),
      from: new Vector3(rest[0] * 2.2, 1.8, rest[2] + 2.4),
      to,
      axis: new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      spins: 2 + Math.random() * 1.5,
      final,
    };
  }, [rollKey, value, rest]);

  useFrame(() => {
    const g = ref.current;
    const r = roll.current;
    if (!g || !r) return;
    const t = Math.min(1, (performance.now() - r.t0) / (TIMING.diceMs * 0.92));
    const e = 1 - Math.pow(1 - t, 3);
    g.position.lerpVectors(r.from, r.to, e);
    // 통통 튀며 높이가 줄어든다
    g.position.y = r.to.y + 1.5 * Math.pow(1 - t, 2) * Math.abs(Math.cos(t * Math.PI * 2.5));
    const spin = new Quaternion().setFromAxisAngle(r.axis, (1 - e) * r.spins * Math.PI * 2);
    g.quaternion.copy(spin.multiply(r.final));
    if (t >= 1) {
      g.position.copy(r.to);
      g.quaternion.copy(r.final);
      roll.current = null;
    }
  });

  return (
    <group ref={ref}>
      <mesh material={mats} castShadow>
        <boxGeometry args={[SIZE, SIZE, SIZE]} />
      </mesh>
    </group>
  );
}

// 마름모 시점에서 보드 가운데 조금 위(화면 기준)에 나란히
const LEFT: [number, number, number] = [-0.82, SIZE / 2, -0.24];
const RIGHT: [number, number, number] = [-0.24, SIZE / 2, -0.82];

export function Dice3D({ dice }: { dice: [number, number] | null }) {
  const d = dice ?? [1, 1];
  return (
    <group>
      <Die value={d[0]} rollKey={dice} rest={LEFT} />
      <Die value={d[1]} rollKey={dice} rest={RIGHT} />
    </group>
  );
}
