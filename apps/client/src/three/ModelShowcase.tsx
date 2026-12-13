// 개발용: Sculta 모델을 가까이서 보는 화면 (주소 뒤에 ?models)
import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { colorOf } from '../players';
import { Model, MODEL_NAMES } from './models';

export default function ModelShowcase() {
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#f3ede2' }}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 3.2, 4.4], fov: 42 }} onCreated={({ camera }) => camera.lookAt(0, 0.15, 0)}>
        <hemisphereLight args={['#ffffff', '#cbbf9f', 1.1]} />
        <directionalLight position={[3, 6, 4]} intensity={1.7} castShadow shadow-mapSize={[1024, 1024]} />
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[10, 10]} />
          <meshStandardMaterial color="#e6dcc6" />
        </mesh>
        <Suspense fallback={null}>
          {MODEL_NAMES.map((n, i) =>
            [0, 1, 2, 3].map((p) => (
              <group key={`${n}-${p}`} position={[(i - 3) * 0.6, 0, (p - 1.5) * 0.6]}>
                <Model name={n} color={colorOf(p)} />
              </group>
            )),
          )}
        </Suspense>
      </Canvas>
    </div>
  );
}
