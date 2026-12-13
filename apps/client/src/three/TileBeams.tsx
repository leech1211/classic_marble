// 칸 위 빛기둥: 올림픽 개최지(분홍)·여행 도착지(파랑)·랜드마크(금색)에서 솟았다 사라진다
import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { onTileFx, type TileFx } from '../hud/fx';
import { TILE_TOP, tileXZ } from './layout';

const LIFE = 1800;

function Beam({ fx, born, onDone }: { fx: TileFx; born: number; onDone: () => void }) {
  const [x, z] = tileXZ(fx.tile);
  const g = useRef<Group>(null);
  const col = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  useFrame(() => {
    const t = (performance.now() - born) / LIFE;
    if (t >= 1) return onDone();
    const up = Math.min(1, t * 4);
    const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    if (col.current) {
      col.current.scale.set(1, up, 1);
      (col.current.material as MeshBasicMaterial).opacity = 0.55 * fade;
      col.current.rotation.y += 0.05;
    }
    if (ring.current) {
      const r = 0.4 + t * 1.6;
      ring.current.scale.set(r, r, r);
      (ring.current.material as MeshBasicMaterial).opacity = 0.8 * (1 - t);
    }
  });
  return (
    <group ref={g} position={[x, TILE_TOP + 0.01, z]}>
      <mesh ref={col} position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.42, 0.5, 3, 24, 1, true]} />
        <meshBasicMaterial color={fx.color} transparent opacity={0.5} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.8, 1, 40]} />
        <meshBasicMaterial color={fx.color} transparent opacity={0.8} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function TileBeams() {
  const [list, setList] = useState<{ id: number; fx: TileFx; born: number }[]>([]);
  useEffect(() => {
    let id = 0;
    return onTileFx((fx) => setList((l) => [...l, { id: ++id, fx, born: performance.now() }]));
  }, []);
  return (
    <>
      {list.map((b) => (
        <Beam key={b.id} fx={b.fx} born={b.born} onDone={() => setList((l) => l.filter((x) => x.id !== b.id))} />
      ))}
    </>
  );
}
