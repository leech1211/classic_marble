import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { epidemicActive, formatMoney, olympicMultiplier, type GameState } from '@classic-marble/rules';
import { colorOf } from '../players';
import { Building, Tile3D, Token3D } from './Pieces';
import { Dice3D } from './Dice3D';
import { preloadModels } from './models';

preloadModels();
import type { TileLook } from './tileTexture';

interface Props {
  state: GameState;
  tokens: number[];
  selectable?: Set<number>;
  onSelect?: (tile: number) => void;
  dice: [number, number] | null;
  children?: ReactNode;
}

function Scene({ state, tokens, selectable, onSelect, dice, fontVersion }: Omit<Props, 'children'> & { fontVersion: number }) {
  const ownerIndex = (id: string | null) => (id ? state.players.findIndex((p) => p.id === id) : -1);
  const n = state.board.length;

  return (
    <>
      <hemisphereLight args={['#ffffff', '#cbbf9f', 1.1]} />
      <directionalLight
        position={[4, 10, 6]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0008}
      />

      {/* 판 */}
      <mesh position={[0, -0.12, 0]} receiveShadow>
        <boxGeometry args={[9.4, 0.24, 9.4]} />
        <meshStandardMaterial color="#cdbf9f" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[6.9, 0.01, 6.9]} />
        <meshStandardMaterial color="#f6f0e2" roughness={1} />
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
    </>
  );
}

/** 게임 화면에서 lazy import (three는 3D 보드를 열 때만 받음) */
export default function Board3D({ children, ...props }: Props) {
  // 웹폰트가 늦게 오면 칸 글씨를 다시 그린다
  const [fontVersion, setFontVersion] = useState(0);
  useEffect(() => {
    void document.fonts?.ready.then(() => setFontVersion((v) => v + 1));
  }, []);

  return (
    <div className="board board3d">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 13.4, 9.6], fov: 36 }}
        onCreated={({ camera }) => camera.lookAt(0, 0, 0.5)}
      >
        <Suspense fallback={null}>
          <Scene {...props} fontVersion={fontVersion} />
        </Suspense>
      </Canvas>
      <div className="board3d__center">{children}</div>
    </div>
  );
}
