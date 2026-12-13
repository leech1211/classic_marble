import { Suspense, useEffect, useMemo, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace, Vector3, type PerspectiveCamera } from 'three';
import { epidemicActive, formatMoney, olympicMultiplier, type GameState } from '@classic-marble/rules';
import { colorOf } from '../players';
import { Building, Tile3D, Token3D } from './Pieces';
import { Dice3D } from './Dice3D';
import { CashStacks } from './CashStacks';
import { TileBeams } from './TileBeams';
import type { Corner } from '../hud/PlayerCard';
import { preloadModels } from './models';
import { VIEW_DIR } from './layout';
import type { TileLook } from './tileTexture';

preloadModels();

interface Props {
  state: GameState;
  tokens: number[];
  selectable?: Set<number>;
  onSelect?: (tile: number) => void;
  /** 칸 정보 보기 */
  onInspect?: (tile: number) => void;
  dice: [number, number] | null;
  /** 플레이어별 화면 귀퉁이 (지폐 더미 자리) */
  corners: Corner[];
}

const FOV = 30;
const BOARD = 9.4;

/** 화면 비율에 맞춰 마름모 보드가 꽉 차게: 보드 모서리 점을 화면에 투영해 가장 바깥 점이 가장자리 안에 오도록 거리를 맞춘다 */
function CameraRig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as PerspectiveCamera;
    const h = BOARD / 2 + 0.25;
    const pts: Vector3[] = [];
    for (const y of [-0.4, 0.7]) for (const [x, z] of [[h, h], [h, -h], [-h, h], [-h, -h]] as const) pts.push(new Vector3(x, y, z));
    const dir = new Vector3(...VIEW_DIR).normalize();
    cam.fov = FOV;
    cam.aspect = size.width / Math.max(1, size.height);
    let dist = 20;
    for (let k = 0; k < 6; k++) {
      cam.position.copy(dir).multiplyScalar(dist);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      let m = 0;
      for (const p of pts) {
        const v = p.clone().project(cam);
        m = Math.max(m, Math.abs(v.x), Math.abs(v.y));
      }
      dist *= m / 0.97;
    }
    cam.position.copy(dir).multiplyScalar(dist);
    cam.near = 1;
    cam.far = dist * 3;
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

/** 가운데 판의 게임 이름 (원작 로고 대신 우리 이름) */
function useLogoTexture(fontVersion: number) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 150px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#6f6b66';
    ctx.strokeText('클래식마블', 512, 128);
    ctx.fillStyle = '#b5b1ac';
    ctx.fillText('클래식마블', 512, 128);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [fontVersion]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

function Scene({ state, tokens, selectable, onSelect, onInspect, dice, corners, fontVersion }: Props & { fontVersion: number }) {
  const ownerIndex = (id: string | null) => (id ? state.players.findIndex((p) => p.id === id) : -1);
  const n = state.board.length;
  const logo = useLogoTexture(fontVersion);

  return (
    <>
      <CameraRig />
      <hemisphereLight args={['#fff6e8', '#7a5a3a', 1.15]} />
      <directionalLight
        position={[-3, 11, 6]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0008}
      />

      {/* 탁자 + 나무 판 테두리 + 회색 가운데 판 */}
      <mesh position={[0, -0.401, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#6e4a2c" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.2, 0]} receiveShadow castShadow>
        <boxGeometry args={[BOARD + 0.5, 0.4, BOARD + 0.5]} />
        <meshStandardMaterial color="#8a5a32" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[6.95, 0.01, 6.95]} />
        <meshStandardMaterial color="#8f8c88" roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[7.1, 0.1, 7.1]} />
        <meshStandardMaterial color="#6a4426" roughness={0.8} />
      </mesh>
      <group position={[0, -0.4, 0]}>
        <CashStacks cash={state.players.map((p) => (p.bankrupt ? 0 : p.cash))} corners={corners} unit={state.config.startMoney / 18} />
      </group>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
        <planeGeometry args={[5.2, 1.3]} />
        <meshStandardMaterial map={logo} transparent opacity={0.75} roughness={1} depthWrite={false} />
      </mesh>

      {state.board.map((t) => {
        const ts = state.tiles[t.index]!;
        const oi = ownerIndex(ts.owner);
        const look: TileLook = {
          tile: t,
          priceText: t.price !== undefined ? formatMoney(Math.round(t.price * state.config.moneyScale)) : null,
          ownerColor: oi >= 0 ? colorOf(oi) : null,
          olympic: ts.olympicCount > 0 ? olympicMultiplier(state.config, ts.olympicCount) : null,
          epidemic: oi >= 0 && epidemicActive(state, t.index),
        };
        const pick = !!selectable?.has(t.index);
        return (
          <group key={t.index}>
            <Tile3D
              look={look}
              pick={pick}
              dim={!!selectable && !pick}
              fontVersion={fontVersion}
              onPick={() => onSelect?.(t.index)}
              onInfo={() => onInspect?.(t.index)}
            />
            {oi >= 0 && (
              <Building index={t.index} level={ts.level} color={colorOf(oi)} tourist={t.kind === 'tourist'} />
            )}
          </group>
        );
      })}

      {state.players.map((p, i) => (
        <Token3D
          key={p.id}
          slot={i}
          tile={tokens[i] ?? p.position}
          boardSize={n}
          color={colorOf(i)}
          active={i === state.current && state.phase.kind !== 'gameOver'}
          visible={!p.bankrupt}
        />
      ))}

      <Dice3D dice={dice} />
      <TileBeams />
    </>
  );
}

/** 게임 화면에서 lazy import (three는 3D 보드를 열 때만 받음). 부모 크기를 꽉 채운다 */
export default function Board3D(props: Props) {
  // 웹폰트가 늦게 오면 칸 글씨를 다시 그린다
  const [fontVersion, setFontVersion] = useState(0);
  useEffect(() => {
    void document.fonts?.ready.then(() => setFontVersion((v) => v + 1));
  }, []);

  return (
    <div className="board3d">
      <Canvas shadows dpr={[1, 2]} camera={{ fov: FOV, position: [10, 14, 10] }}>
        <Suspense fallback={null}>
          <Scene {...props} fontVersion={fontVersion} />
        </Suspense>
      </Canvas>
    </div>
  );
}
