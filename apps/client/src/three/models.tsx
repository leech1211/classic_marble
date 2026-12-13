// Sculta로 만든 GLB 모델 (art/sculta/*.sculta → public/models/*.glb, `npm run models`)
// 재질 이름이 "team"인 부분을 플레이어 색으로 칠한다.
import { useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { Color, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ModelName = 'pawn' | 'flag' | 'tourist' | 'villa' | 'building' | 'hotel' | 'landmark';

const url = (name: ModelName) => `${import.meta.env.BASE_URL}models/${name}.glb`;

export const MODEL_NAMES: ModelName[] = ['pawn', 'flag', 'tourist', 'villa', 'building', 'hotel', 'landmark'];

/** 미리 받아 두기 (첫 건물이 지어질 때 멈칫하지 않게) */
export function preloadModels() {
  for (const n of MODEL_NAMES) useLoader.preload(GLTFLoader, url(n));
}

export function Model({ name, color }: { name: ModelName; color: string }) {
  const gltf = useLoader(GLTFLoader, url(name));
  const obj = useMemo<Object3D>(() => {
    const root = gltf.scene.clone(true);
    const team = new Color(color);
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const recolor = (m: MeshStandardMaterial) => {
        if (m.name !== 'team') return m;
        const c = m.clone();
        c.color.copy(team);
        return c;
      };
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => recolor(m as MeshStandardMaterial))
        : recolor(o.material as MeshStandardMaterial);
    });
    return root;
  }, [gltf, color]);
  return <primitive object={obj} />;
}
