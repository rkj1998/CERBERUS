import { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { BuildToolMode, FurnitureItem, FurnitureKind } from '../types/cerberus';
import type { EnvironmentThemeConfig } from './themes';
import type { FloorZoneDef } from './workspacePresets';
import { getBotanicalLeafTextures, getProceduralSurfaces, getWovenRugTexture } from './textures';
import { CORRIDOR_X, CORRIDOR_Z, LOUNGE_ZONE, OUTBOX_ZONE } from './navigation';

function ServerRackMesh({ isLight, accent }: { isLight: boolean; accent: string }) {
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state) => {
    if (ledRef.current) {
      ledRef.current.emissiveIntensity = 1.15 + Math.sin(state.clock.elapsedTime * 2.4) * 0.4;
    }
  });
  return (
    <group>
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 2.1, 0.78]} />
        <meshStandardMaterial color={isLight ? '#334155' : '#0f172a'} metalness={0.78} roughness={0.32} />
      </mesh>
      <mesh position={[0, 2.13, 0]}>
        <boxGeometry args={[0.96, 0.08, 0.82]} />
        <meshStandardMaterial color={isLight ? '#64748b' : '#334155'} metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[0, 1.05, 0.395]}>
        <planeGeometry args={[0.78, 1.85]} />
        <meshStandardMaterial color="#111827" metalness={0.75} roughness={0.4} />
      </mesh>
      <mesh position={[-0.28, 1.1, 0.402]}>
        <planeGeometry args={[0.04, 1.6]} />
        <meshStandardMaterial ref={ledRef} color={accent} emissive={accent} emissiveIntensity={1.35} toneMapped={false} />
      </mesh>
      {[0.45, 0.85, 1.25, 1.65].map((y, idx) => (
        <mesh key={idx} position={[0.08, y, 0.402]}>
          <planeGeometry args={[0.48, 0.035]} />
          <meshStandardMaterial
            color={idx === 1 ? '#f59e0b' : accent}
            emissive={idx === 1 ? '#f59e0b' : accent}
            emissiveIntensity={idx === 1 ? 1.5 : 0.9}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function ErgonomicDeskMesh({ isLight, accent }: { isLight: boolean; accent: string }) {
  const deskTop = isLight ? '#d6c3a5' : '#263042';
  const frame = isLight ? '#475569' : '#334155';
  const screenMat0Ref = useRef<THREE.MeshStandardMaterial>(null);
  const screenMat1Ref = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (screenMat0Ref.current) {
      screenMat0Ref.current.emissiveIntensity = 1.05 + Math.sin(t * 2.1) * 0.12;
    }
    if (screenMat1Ref.current) {
      screenMat1Ref.current.emissiveIntensity = 0.98 + Math.sin(t * 2.1 + 1.2) * 0.12;
    }
  });

  return (
    <group>
      {/* Legs */}
      <mesh position={[-0.78, 0.38, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.08, 0.76, 0.78]} />
        <meshStandardMaterial color={frame} metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0.78, 0.38, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.08, 0.76, 0.78]} />
        <meshStandardMaterial color={frame} metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Desktop slab */}
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.76, 0.07, 0.88]} />
        <meshStandardMaterial color={deskTop} roughness={0.48} metalness={isLight ? 0.08 : 0.42} />
      </mesh>
      {/* Under-desk cable management tray & vertical spine */}
      <mesh position={[0, 0.64, -0.3]} castShadow>
        <boxGeometry args={[1.24, 0.065, 0.11]} />
        <meshStandardMaterial color={isLight ? '#334155' : '#0f172a'} metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[0.42, 0.32, -0.32]}>
        <cylinderGeometry args={[0.022, 0.028, 0.62, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.35} />
      </mesh>
      {/* Dual curved monitors with subtle animated screen glow */}
      {[-0.36, 0.36].map((mx, idx) => (
        <group key={idx} position={[mx, 1.12, -0.22]} rotation={[0, idx === 0 ? 0.14 : -0.14, 0]}>
          <mesh position={[0, -0.18, -0.02]}>
            <boxGeometry args={[0.055, 0.28, 0.045]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.3, -0.01]}>
            <boxGeometry args={[0.16, 0.02, 0.12]} />
            <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.24} />
          </mesh>
          {/* Center screen segment */}
          <mesh castShadow>
            <boxGeometry args={[0.34, 0.35, 0.03]} />
            <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.3, 0.3]} />
            <meshStandardMaterial
              ref={idx === 0 ? screenMat0Ref : screenMat1Ref}
              color={idx === 0 ? accent : '#f59e0b'}
              emissive={idx === 0 ? accent : '#f59e0b'}
              emissiveIntensity={1.05}
              toneMapped={false}
            />
          </mesh>
          {/* Left & Right curved monitor wings */}
          {[-1, 1].map((side) => (
            <group
              key={side}
              position={[side * 0.255, 0, 0.018]}
              rotation={[0, -side * 0.2, 0]}
            >
              <mesh castShadow>
                <boxGeometry args={[0.18, 0.35, 0.03]} />
                <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0, 0.017]}>
                <planeGeometry args={[0.16, 0.3]} />
                <meshStandardMaterial
                  color={idx === 0 ? accent : '#f59e0b'}
                  emissive={idx === 0 ? accent : '#f59e0b'}
                  emissiveIntensity={0.95}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {/* Grounded desk task lamp */}
      <group position={[-0.74, 0.815, -0.18]}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 0.024, 12]} />
          <meshStandardMaterial color={frame} metalness={0.88} roughness={0.26} />
        </mesh>
        <mesh position={[0, 0.14, -0.02]} rotation={[0.18, 0, 0]} castShadow>
          <cylinderGeometry args={[0.012, 0.014, 0.25, 8]} />
          <meshStandardMaterial color={frame} metalness={0.9} roughness={0.22} />
        </mesh>
        <mesh position={[0.05, 0.3, 0.05]} rotation={[0.25, -0.3, 0]} castShadow>
          <boxGeometry args={[0.17, 0.022, 0.045]} />
          <meshStandardMaterial color="#0f172a" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0.05, 0.288, 0.05]} rotation={[0.25, -0.3, 0]}>
          <boxGeometry args={[0.14, 0.008, 0.03]} />
          <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.95} toneMapped={false} />
        </mesh>
      </group>
      {/* Grounded coffee mug */}
      <group position={[0.66, 0.815, 0.14]}>
        <mesh position={[0, 0.048, 0]} castShadow>
          <cylinderGeometry args={[0.038, 0.034, 0.095, 12]} />
          <meshStandardMaterial color={isLight ? '#f8fafc' : '#e2e8f0'} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.032, 10]} />
          <meshStandardMaterial color="#2c1810" roughness={0.25} />
        </mesh>
      </group>
      {/* Keyboard mat */}
      <mesh position={[0, 0.822, 0.14]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.76, 0.28]} />
        <meshStandardMaterial color="#111827" roughness={0.8} />
      </mesh>
      {/* Articulated ergonomic office chair tucked in front */}
      <group position={[0, 0, 0.64]}>
        {[0, 1, 2, 3, 4].map((i) => {
          const ang = (i * Math.PI * 2) / 5;
          return (
            <group key={i} rotation={[0, ang, 0]}>
              <mesh position={[0, 0.05, 0.13]} rotation={[0.12, 0, 0]}>
                <boxGeometry args={[0.034, 0.022, 0.26]} />
                <meshStandardMaterial color={frame} metalness={0.86} roughness={0.24} />
              </mesh>
              <mesh position={[0, 0.025, 0.24]}>
                <cylinderGeometry args={[0.022, 0.022, 0.02, 10]} />
                <meshStandardMaterial color="#0f172a" roughness={0.7} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.03, 0.036, 0.34, 8]} />
          <meshStandardMaterial color={frame} metalness={0.85} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.41, 0]} castShadow>
          <boxGeometry args={[0.46, 0.06, 0.44]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>
        {[-0.25, 0.25].map((ax, idx) => (
          <mesh key={idx} position={[ax, 0.54, 0]} castShadow>
            <boxGeometry args={[0.05, 0.024, 0.22]} />
            <meshStandardMaterial color="#0f172a" roughness={0.62} />
          </mesh>
        ))}
        <mesh position={[0, 0.72, 0.2]} rotation={[0.08, 0, 0]} castShadow>
          <boxGeometry args={[0.42, 0.56, 0.055]} />
          <meshStandardMaterial color="#1e293b" roughness={0.68} />
        </mesh>
        <mesh position={[0, 1.04, 0.22]} castShadow>
          <boxGeometry args={[0.24, 0.11, 0.045]} />
          <meshStandardMaterial color="#1e293b" roughness={0.68} />
        </mesh>
      </group>
    </group>
  );
}

function StrategyTableMesh({ isLight, accent }: { isLight: boolean; accent: string }) {
  const topColor = isLight ? '#c7b08e' : '#2a2420';
  return (
    <group>
      {/* Sculpted twin pedestals */}
      <mesh position={[-0.9, 0.38, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.34, 0.76, 12]} />
        <meshStandardMaterial color={isLight ? '#475569' : '#1f2937'} metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0.9, 0.38, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.34, 0.76, 12]} />
        <meshStandardMaterial color={isLight ? '#475569' : '#1f2937'} metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Architectural executive tabletop */}
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.1, 0.09, 1.55]} />
        <meshStandardMaterial color={topColor} roughness={0.38} metalness={0.18} />
      </mesh>
      {/* Recessed glowing centerline */}
      <mesh position={[0, 0.83, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.1, 0.14]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} toneMapped={false} />
      </mesh>
      {/* 4 Executive chairs */}
      {[
        [-0.8, -0.95, 0],
        [0.8, -0.95, 0],
        [-0.8, 0.95, Math.PI],
        [0.8, 0.95, Math.PI],
      ].map(([cx, cz, ry], idx) => (
        <group key={idx} position={[cx, 0, cz]} rotation={[0, ry, 0]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[0.46, 0.07, 0.44]} />
            <meshStandardMaterial color="#1f2937" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.74, -0.18]} castShadow>
            <boxGeometry args={[0.44, 0.58, 0.06]} />
            <meshStandardMaterial color="#1f2937" roughness={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function GlassDividerMesh({ isLight }: { isLight: boolean }) {
  const width = 3.2;
  const frameColor = isLight ? '#64748b' : '#334155';
  return (
    <group>
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <boxGeometry args={[width, 0.24, 0.14]} />
        <meshStandardMaterial color={frameColor} metalness={0.86} roughness={0.28} />
      </mesh>
      <mesh position={[0, 1.02, 0]}>
        <boxGeometry args={[width - 0.14, 1.56, 0.04]} />
        <meshPhysicalMaterial
          color={isLight ? '#e0f2fe' : '#12263f'}
          metalness={0.06}
          roughness={0.08}
          transmission={0.76}
          thickness={0.16}
          ior={1.45}
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 1.82, 0]}>
        <boxGeometry args={[width, 0.06, 0.09]} />
        <meshStandardMaterial color={frameColor} metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[-width / 2 + 0.05, 1.0, 0]}>
        <boxGeometry args={[0.08, 1.72, 0.1]} />
        <meshStandardMaterial color={frameColor} metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[width / 2 - 0.05, 1.0, 0]}>
        <boxGeometry args={[0.08, 1.72, 0.1]} />
        <meshStandardMaterial color={frameColor} metalness={0.9} roughness={0.22} />
      </mesh>
    </group>
  );
}

function PlanterMesh({
  isLight,
  species = 'monstera',
}: {
  isLight: boolean;
  species?: 'monstera' | 'fiddle' | 'snake';
}) {
  const leafTextures = useMemo(() => getBotanicalLeafTextures(), []);
  const leafTex = leafTextures[species];
  const potColor = isLight ? '#ebe8e2' : '#2c3645';
  const rimColor = isLight ? '#d6d2c9' : '#3b485c';
  const cardCount = species === 'snake' ? 9 : 11;

  return (
    <group>
      {/* Ribbed matte ceramic planter */}
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.37, 0.28, 0.68, 18]} />
        <meshStandardMaterial color={potColor} roughness={0.58} metalness={0.06} />
      </mesh>
      {[0.18, 0.34, 0.5, 0.65].map((ry) => (
        <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.295 + ry * 0.115, 0.014, 6, 22]} />
          <meshStandardMaterial color={rimColor} roughness={0.52} metalness={0.08} />
        </mesh>
      ))}
      {/* Dark soil bed */}
      <mesh position={[0, 0.675, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.34, 14]} />
        <meshStandardMaterial color="#2f2218" roughness={0.96} />
      </mesh>
      {/* Alpha-tested double-sided botanical foliage cards */}
      {Array.from({ length: cardCount }).map((_, i) => {
        const yaw = (i / cardCount) * Math.PI * 2 + (i % 2) * 0.18;
        const tier = i % 3;
        const tilt = species === 'snake' ? 0.08 + tier * 0.06 : 0.28 + tier * 0.26;
        const cardH = species === 'snake' ? 0.72 + (tier === 0 ? 0.22 : 0) : 0.58 + (tier === 1 ? 0.1 : 0);
        const cardW = species === 'snake' ? 0.28 : species === 'monstera' ? 0.56 : 0.48;
        const rad = species === 'snake' ? 0.08 + (i % 3) * 0.055 : 0.06 + tier * 0.04;
        return (
          <group
            key={i}
            position={[Math.sin(yaw) * rad, 0.66, Math.cos(yaw) * rad]}
            rotation={[0, yaw, 0]}
          >
            <mesh position={[0, cardH * 0.46, Math.sin(tilt) * cardH * 0.26]} rotation={[tilt, 0, 0]} castShadow>
              <planeGeometry args={[cardW, cardH]} />
              <meshStandardMaterial
                map={leafTex}
                alphaTest={0.45}
                side={THREE.DoubleSide}
                roughness={0.55}
                metalness={0.04}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function HoloTableMesh({ isLight, accent }: { isLight: boolean; accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.72, 1.1]} />
        <meshStandardMaterial color={isLight ? '#475569' : '#111827'} metalness={0.84} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.76, 0]} castShadow>
        <boxGeometry args={[2.1, 0.1, 1.45]} />
        <meshStandardMaterial color={isLight ? '#64748b' : '#334155'} metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.815, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.82, 1.18]} />
        <meshStandardMaterial color="#0c4a6e" emissive={accent} emissiveIntensity={0.75} toneMapped={false} />
      </mesh>
    </group>
  );
}

function TerminalModuleMesh({ accent }: { accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 0.28, 1.4]} />
        <meshStandardMaterial color="#182132" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.78, 0]} castShadow>
        <boxGeometry args={[0.96, 1.0, 0.84]} />
        <meshStandardMaterial color="#273449" metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.9, 0.43]}>
        <planeGeometry args={[0.72, 0.34]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.45} toneMapped={false} />
      </mesh>
    </group>
  );
}

export interface KpiWallboardMetrics {
  activeCrew: number;
  totalCrew: number;
  spentTodayUsd: number;
  pendingApprovals: number;
  healthOk: boolean;
}

function CubicleBayMesh({ isLight, accent }: { isLight: boolean; accent: string }) {
  const frameColor = isLight ? '#64748b' : '#334155';
  const backWallColor = isLight ? '#cbd5e1' : '#162033';
  const w = 3.55;
  const d = 3.25;
  return (
    <group>
      {/* Subtle architectural cubicle floor pad */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial
          color={accent}
          transparent
          opacity={isLight ? 0.08 : 0.07}
          depthWrite={false}
        />
      </mesh>
      {/* Back partition wall */}
      <mesh position={[0, 0.96, -d / 2]} castShadow receiveShadow>
        <boxGeometry args={[w, 1.92, 0.14]} />
        <meshStandardMaterial color={backWallColor} metalness={isLight ? 0.18 : 0.72} roughness={0.5} />
      </mesh>
      {/* Refined architectural accent trim on back wall */}
      <mesh position={[0, 1.84, -d / 2 + 0.09]}>
        <boxGeometry args={[w - 0.3, 0.1, 0.05]} />
        <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.84, -d / 2 + 0.12]}>
        <planeGeometry args={[w - 0.55, 0.024]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.65} toneMapped={false} />
      </mesh>

      {/* Sleek overhead architectural pendant bar lamp casting downward light pool */}
      <group position={[0, 2.46, -0.5]}>
        {[-0.52, 0.52].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0.26, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.52, 8]} />
            <meshStandardMaterial color={frameColor} metalness={0.9} roughness={0.22} />
          </mesh>
        ))}
        <mesh castShadow>
          <boxGeometry args={[1.6, 0.055, 0.12]} />
          <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.24} />
        </mesh>
        <mesh position={[0, -0.029, 0]}>
          <boxGeometry args={[1.48, 0.01, 0.08]} />
          <meshStandardMaterial color="#fffbeb" emissive="#fde68a" emissiveIntensity={0.95} toneMapped={false} />
        </mesh>
        <pointLight position={[0, -0.18, 0]} color="#fffbeb" intensity={1.15} distance={4.2} decay={1.85} />
      </group>

      {/* Corner planter tucked inside cubicle */}
      <group position={[-w / 2 + 0.42, 0.014, -d / 2 + 0.42]} scale={0.88}>
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.2, 0.16, 0.4, 12]} />
          <meshStandardMaterial color={isLight ? '#f1f5f9' : '#263042'} roughness={0.64} metalness={0.12} />
        </mesh>
        <mesh position={[0, 0.58, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.032, 0.38, 8]} />
          <meshStandardMaterial color="#5c4033" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.82, 0]} castShadow>
          <dodecahedronGeometry args={[0.24, 1]} />
          <meshStandardMaterial color="#15803d" roughness={0.74} />
        </mesh>
      </group>

      {/* Left & Right smoked-glass-and-titanium side partitions */}
      {[-w / 2 + 0.06, w / 2 - 0.06].map((sx, idx) => (
        <group key={idx} position={[sx, 0, -0.25]}>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.12, 0.28, d - 0.5]} />
            <meshStandardMaterial color={frameColor} metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[0, 1.02, 0]}>
            <boxGeometry args={[0.04, 1.5, d - 0.64]} />
            <meshPhysicalMaterial
              color={isLight ? '#e0f2fe' : '#12263f'}
              metalness={0.06}
              roughness={0.08}
              transmission={0.74}
              thickness={0.14}
              ior={1.45}
              transparent
              opacity={0.34}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 1.8, 0]}>
            <boxGeometry args={[0.09, 0.06, d - 0.5]} />
            <meshStandardMaterial color={frameColor} metalness={0.9} roughness={0.22} />
          </mesh>
        </group>
      ))}

      {/* Inward-facing dual-monitor ergonomic desk tucked cleanly against back wall */}
      <group position={[0, 0, -0.96]}>
        <ErgonomicDeskMesh isLight={isLight} accent={accent} />
      </group>
    </group>
  );
}

function KpiWallboardMesh({
  isLight,
  accent,
  metrics,
}: {
  isLight: boolean;
  accent: string;
  metrics?: KpiWallboardMetrics;
}) {
  const m = metrics || {
    activeCrew: 0,
    totalCrew: 1,
    spentTodayUsd: 0,
    pendingApprovals: 0,
    healthOk: true,
  };
  const frameColor = isLight ? '#475569' : '#1e293b';
  return (
    <group>
      {/* Twin architectural floor stanchions */}
      {[-1.7, 1.7].map((px, i) => (
        <mesh key={i} position={[px, 1.05, -0.08]} castShadow receiveShadow>
          <boxGeometry args={[0.16, 2.1, 0.24]} />
          <meshStandardMaterial color={frameColor} metalness={0.86} roughness={0.26} />
        </mesh>
      ))}
      {/* Main obsidian display bezel */}
      <mesh position={[0, 1.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 1.65, 0.14]} />
        <meshStandardMaterial color="#0b111d" metalness={0.82} roughness={0.24} />
      </mesh>
      {/* Top & bottom cyan telemetry glow rails */}
      <mesh position={[0, 2.41, 0.08]}>
        <planeGeometry args={[4.15, 0.04]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.83, 0.08]}>
        <planeGeometry args={[4.15, 0.03]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
      {/* Subtle screen glass backplate */}
      <mesh position={[0, 1.62, 0.075]}>
        <planeGeometry args={[4.12, 1.44]} />
        <meshStandardMaterial color="#060b14" emissive="#0c1b30" emissiveIntensity={0.65} roughness={0.18} />
      </mesh>

      {/* Crisp Live KPI Wallboard Telemetry Readout */}
      <Html position={[0, 1.68, 0.14]} center distanceFactor={18} zIndexRange={[5, 0]}>
        <div className="pointer-events-none select-none whitespace-nowrap rounded-xl border border-cyan-400/45 bg-[#060c16]/94 px-3.5 py-2 font-mono shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-5 border-b border-slate-800/90 pb-1 text-[8.5px] font-bold tracking-[0.16em] text-cyan-300">
            <span>CERBERUS LIVE OPS WALLBOARD</span>
            <span className={m.healthOk ? 'text-emerald-400' : 'text-rose-400'}>
              ● {m.healthOk ? 'NOMINAL' : 'OFFLINE'}
            </span>
          </div>
          <div className="mt-1 grid grid-cols-4 gap-3 text-center">
            <div>
              <div className="text-[7.5px] uppercase text-slate-400">Crew</div>
              <div className="text-[11px] font-bold text-slate-100">{m.totalCrew}</div>
            </div>
            <div>
              <div className="text-[7.5px] uppercase text-slate-400">Active</div>
              <div className="text-[11px] font-bold text-cyan-300">{m.activeCrew}</div>
            </div>
            <div>
              <div className="text-[7.5px] uppercase text-slate-400">Spend</div>
              <div className="text-[11px] font-bold text-emerald-300">${m.spentTodayUsd.toFixed(3)}</div>
            </div>
            <div>
              <div className="text-[7.5px] uppercase text-slate-400">Gates</div>
              <div className={`text-[11px] font-bold ${m.pendingApprovals > 0 ? 'text-amber-300' : 'text-slate-300'}`}>
                {m.pendingApprovals}
              </div>
            </div>
          </div>
        </div>
      </Html>
    </group>
  );
}

function ApprovalPodiumMesh({ isLight }: { isLight: boolean }) {
  const bodyColor = isLight ? '#475569' : '#182235';
  return (
    <group>
      {/* Amber governance floor halo */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.62, 0.72, 24]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.5} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* Tiered architectural base */}
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.52, 0.6, 0.2, 8]} />
        <meshStandardMaterial color={bodyColor} metalness={0.86} roughness={0.28} />
      </mesh>
      {/* Pedestal column */}
      <mesh position={[0, 0.64, 0]} castShadow>
        <boxGeometry args={[0.38, 0.92, 0.34]} />
        <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.24} />
      </mesh>
      {/* Angled governance console top */}
      <mesh position={[0, 1.16, 0.04]} rotation={[0.34, 0, 0]} castShadow>
        <boxGeometry args={[0.88, 0.08, 0.62]} />
        <meshStandardMaterial color="#273449" metalness={0.88} roughness={0.22} />
      </mesh>
      {/* Glowing amber approval screen */}
      <mesh position={[0, 1.21, 0.05]} rotation={[-Math.PI / 2 + 0.34, 0, 0]}>
        <planeGeometry args={[0.72, 0.44]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.45} toneMapped={false} />
      </mesh>
    </group>
  );
}

function ConferenceTableMesh({ isLight, accent }: { isLight: boolean; accent: string }) {
  const topColor = isLight ? '#c9b393' : '#26211e';
  const chairPositions: Array<[number, number, number]> = [
    [-1.25, -1.05, 0],
    [0, -1.05, 0],
    [1.25, -1.05, 0],
    [-1.25, 1.05, Math.PI],
    [0, 1.05, Math.PI],
    [1.25, 1.05, Math.PI],
  ];
  return (
    <group>
      {[-1.35, 1.35].map((px, i) => (
        <mesh key={i} position={[px, 0.38, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.38, 0.76, 12]} />
          <meshStandardMaterial color={isLight ? '#475569' : '#1f2937'} metalness={0.86} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.1, 0.1, 1.72]} />
        <meshStandardMaterial color={topColor} roughness={0.36} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.836, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.1, 0.16]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.25} toneMapped={false} />
      </mesh>
      {chairPositions.map(([cx, cz, ry], idx) => (
        <group key={idx} position={[cx, 0, cz]} rotation={[0, ry, 0]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[0.46, 0.07, 0.44]} />
            <meshStandardMaterial color="#1f2937" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.74, -0.18]} castShadow>
            <boxGeometry args={[0.44, 0.58, 0.06]} />
            <meshStandardMaterial color="#1f2937" roughness={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FloorAccentMesh({ isLight, accent }: { isLight: boolean; accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <boxGeometry args={[3.1, 0.02, 0.28]} />
        <meshStandardMaterial color={isLight ? '#64748b' : '#1e293b'} metalness={0.86} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.9, 0.085]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={isLight ? 0.9 : 1.7} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function FurnitureModel({
  kind,
  isLight,
  accent,
  kpiMetrics,
}: {
  kind: FurnitureKind;
  isLight: boolean;
  accent: string;
  kpiMetrics?: KpiWallboardMetrics;
}) {
  switch (kind) {
    case 'cubicle_bay':
      return <CubicleBayMesh isLight={isLight} accent={accent} />;
    case 'kpi_wallboard':
      return <KpiWallboardMesh isLight={isLight} accent={accent} metrics={kpiMetrics} />;
    case 'approval_podium':
      return <ApprovalPodiumMesh isLight={isLight} />;
    case 'conference_table':
      return <ConferenceTableMesh isLight={isLight} accent={accent} />;
    case 'floor_accent':
      return <FloorAccentMesh isLight={isLight} accent={accent} />;
    case 'desk':
      return <ErgonomicDeskMesh isLight={isLight} accent={accent} />;
    case 'strategy_table':
      return <StrategyTableMesh isLight={isLight} accent={accent} />;
    case 'divider':
      return <GlassDividerMesh isLight={isLight} />;
    case 'server_rack':
      return <ServerRackMesh isLight={isLight} accent={accent} />;
    case 'planter':
      return <PlanterMesh isLight={isLight} />;
    case 'holo_table':
      return <HoloTableMesh isLight={isLight} accent={accent} />;
    case 'erp_gateway':
      return <TerminalModuleMesh accent="#f59e0b" />;
    case 'outbox_terminal':
      return <TerminalModuleMesh accent="#10b981" />;
    default:
      return <ErgonomicDeskMesh isLight={isLight} accent={accent} />;
  }
}

function FloorZoneOverlay({ zone, isLight }: { zone: FloorZoneDef; isLight: boolean }) {
  const [cx, cz] = zone.center;
  const [w, d] = zone.size;
  const [hx, hz] = zone.headerPos;
  const t = 0.055; // crisp floor border trim thickness

  return (
    <group>
      {/* Subtle translucent floor zone inlay */}
      <mesh position={[cx, 0.006, cz]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial
          color={zone.accent}
          transparent
          opacity={isLight ? 0.065 : 0.055}
          depthWrite={false}
        />
      </mesh>
      {/* 4 Perimeter Floor Trim Strips */}
      <mesh position={[cx, 0.009, cz - d / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, t]} />
        <meshStandardMaterial color={zone.accent} emissive={zone.accent} emissiveIntensity={isLight ? 0.45 : 0.95} toneMapped={false} />
      </mesh>
      <mesh position={[cx, 0.009, cz + d / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, t]} />
        <meshStandardMaterial color={zone.accent} emissive={zone.accent} emissiveIntensity={isLight ? 0.45 : 0.95} toneMapped={false} />
      </mesh>
      <mesh position={[cx - w / 2, 0.009, cz]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[t, d]} />
        <meshStandardMaterial color={zone.accent} emissive={zone.accent} emissiveIntensity={isLight ? 0.45 : 0.95} toneMapped={false} />
      </mesh>
      <mesh position={[cx + w / 2, 0.009, cz]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[t, d]} />
        <meshStandardMaterial color={zone.accent} emissive={zone.accent} emissiveIntensity={isLight ? 0.45 : 0.95} toneMapped={false} />
      </mesh>

      {/* Architectural Entrance Zone Header Placard (zIndexRange kept strictly below HUD drawers) */}
      <Html position={[hx, 0.24, hz]} center distanceFactor={19} zIndexRange={[5, 0]}>
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[9px] font-semibold tracking-[0.14em] shadow-sm backdrop-blur-md ${
            isLight
              ? 'border-slate-400/75 bg-white/88 text-slate-800'
              : 'border-slate-700/80 bg-[#080d17]/86 text-slate-200'
          }`}
        >
          <span
            className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle"
            style={{ backgroundColor: zone.accent }}
          />
          {zone.label}
        </div>
      </Html>
    </group>
  );
}

function WalkwayGridOverlay({ isLight, accent }: { isLight: boolean; accent: string }) {
  const laneColor = isLight ? '#cbd5e1' : '#182233';
  const railColor = isLight ? '#94a3b8' : '#324868';
  const tickColor = isLight ? '#64748b' : '#4a6b96';
  const w = 1.6;
  const ringSpan = CORRIDOR_X * 2 + w;
  const edgeOffset = w * 0.5 - 0.03;
  const hRunnerLen = ringSpan + 6.4;
  const hTicks = useMemo(() => {
    const arr: number[] = [];
    for (let x = -7.2; x <= 7.2; x += 1.2) arr.push(x);
    return arr;
  }, []);
  const vTicks = useMemo(() => {
    const arr: number[] = [];
    for (let z = -3.6; z <= 3.6; z += 1.2) arr.push(z);
    return arr;
  }, []);

  return (
    <group>
      {/* Horizontal North & South corridor lanes (z = ±4.6) */}
      {[-CORRIDOR_Z, CORRIDOR_Z].map((rz) => (
        <group key={`h-${rz}`} position={[0, 0.005, rz]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[hRunnerLen, w]} />
            <meshStandardMaterial color={laneColor} roughness={isLight ? 0.78 : 0.6} metalness={isLight ? 0.08 : 0.34} />
          </mesh>
          {/* Outer brushed-metal runner inlay rails */}
          {[-edgeOffset, edgeOffset].map((ez) => (
            <mesh key={ez} position={[0, 0.002, ez]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[hRunnerLen, 0.045]} />
              <meshStandardMaterial color={railColor} emissive={accent} emissiveIntensity={isLight ? 0.12 : 0.28} metalness={0.82} roughness={0.28} toneMapped={false} />
            </mesh>
          ))}
          {/* Subtle recessed center guide ticks */}
          {hTicks.map((tx) => (
            <mesh key={tx} position={[tx, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.38, 0.05]} />
              <meshStandardMaterial color={tickColor} emissive={accent} emissiveIntensity={isLight ? 0.08 : 0.2} roughness={0.4} metalness={0.6} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Vertical West & East corridor lanes (x = ±4.6) */}
      {[-CORRIDOR_X, CORRIDOR_X].map((rx) => (
        <group key={`v-${rx}`} position={[rx, 0.005, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[w, CORRIDOR_Z * 2]} />
            <meshStandardMaterial color={laneColor} roughness={isLight ? 0.78 : 0.6} metalness={isLight ? 0.08 : 0.34} />
          </mesh>
          {[-edgeOffset, edgeOffset].map((ex) => (
            <mesh key={ex} position={[ex, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.045, CORRIDOR_Z * 2 - w]} />
              <meshStandardMaterial color={railColor} emissive={accent} emissiveIntensity={isLight ? 0.12 : 0.28} metalness={0.82} roughness={0.28} toneMapped={false} />
            </mesh>
          ))}
          {vTicks.map((tz) => (
            <mesh key={tz} position={[0, 0.002, tz]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.05, 0.38]} />
              <meshStandardMaterial color={tickColor} emissive={accent} emissiveIntensity={isLight ? 0.08 : 0.2} roughness={0.4} metalness={0.6} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Connector spurs with runner trim: Hub, Lounge, Outbox */}
      {[
        { x: 0, z: 3.55, w: 2.0, d: 2.1 },
        { x: LOUNGE_ZONE.center[0], z: 5.5, w: 2.2, d: 1.9 },
        { x: OUTBOX_ZONE.center[0], z: 5.5, w: 2.2, d: 1.9 },
      ].map((spur, i) => (
        <group key={`spur-${i}`} position={[spur.x, 0.005, spur.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[spur.w, spur.d]} />
            <meshStandardMaterial color={laneColor} roughness={isLight ? 0.78 : 0.6} metalness={isLight ? 0.08 : 0.34} />
          </mesh>
          {[-spur.w * 0.5 + 0.04, spur.w * 0.5 - 0.04].map((ex) => (
            <mesh key={ex} position={[ex, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.04, spur.d]} />
              <meshStandardMaterial color={railColor} emissive={accent} emissiveIntensity={isLight ? 0.12 : 0.24} metalness={0.82} roughness={0.28} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function GlassLoungeWallSegment({
  position,
  rotationY = 0,
  width,
  height = 1.6,
  isLight,
  accent,
}: {
  position: [number, number, number];
  rotationY?: number;
  width: number;
  height?: number;
  isLight: boolean;
  accent: string;
}) {
  const wainscotH = 0.48;
  const glassH = height - wainscotH - 0.08;
  const glassY = wainscotH + glassH * 0.5;
  const frameColor = isLight ? '#64748b' : '#2b3648';
  const wainscotColor = isLight ? '#cbd5e1' : '#182130';
  const glassColor = isLight ? '#fef3c7' : '#1c2a3a';

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, wainscotH * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, wainscotH, 0.12]} />
        <meshStandardMaterial color={wainscotColor} metalness={isLight ? 0.16 : 0.65} roughness={0.48} />
      </mesh>
      <mesh position={[0, glassY, 0]}>
        <boxGeometry args={[Math.max(0.2, width - 0.12), glassH, 0.04]} />
        <meshPhysicalMaterial
          color={glassColor}
          metalness={0.04}
          roughness={0.18}
          transmission={0.62}
          thickness={0.12}
          ior={1.45}
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, height, 0]}>
        <boxGeometry args={[width + 0.04, 0.06, 0.12]} />
        <meshStandardMaterial color={frameColor} metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, height + 0.032, 0]}>
        <boxGeometry args={[Math.max(0.2, width - 0.1), 0.014, 0.026]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={isLight ? 0.25 : 0.45} toneMapped={false} />
      </mesh>
    </group>
  );
}

function LoungeArmchair({
  position,
  rotationY = 0,
  isLight,
}: {
  position: [number, number, number];
  rotationY?: number;
  isLight: boolean;
}) {
  const fabric = isLight ? '#78716c' : '#334155';
  const cushion = isLight ? '#d6d3d1' : '#475569';
  const leg = isLight ? '#5c4632' : '#2c221b';
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Tapered warm wood legs */}
      {[
        [-0.27, -0.24],
        [0.27, -0.24],
        [-0.27, 0.24],
        [0.27, 0.24],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.09, lz]} castShadow>
          <cylinderGeometry args={[0.024, 0.016, 0.18, 8]} />
          <meshStandardMaterial color={leg} roughness={0.62} />
        </mesh>
      ))}
      {/* Plush rounded base & seat cushion */}
      <RoundedBox position={[0, 0.2, 0]} args={[0.72, 0.14, 0.68]} radius={0.04} smoothness={3} castShadow>
        <meshStandardMaterial color={fabric} roughness={0.86} />
      </RoundedBox>
      <RoundedBox position={[0, 0.32, 0.04]} args={[0.62, 0.14, 0.58]} radius={0.055} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial color={cushion} roughness={0.88} />
      </RoundedBox>
      {/* Rounded backrest */}
      <RoundedBox position={[0, 0.59, -0.25]} rotation={[-0.1, 0, 0]} args={[0.68, 0.52, 0.16]} radius={0.06} smoothness={3} castShadow>
        <meshStandardMaterial color={fabric} roughness={0.88} />
      </RoundedBox>
      {/* Rounded armrests */}
      {[-0.36, 0.36].map((ax, i) => (
        <RoundedBox key={i} position={[ax, 0.42, -0.01]} args={[0.11, 0.32, 0.64]} radius={0.045} smoothness={3} castShadow>
          <meshStandardMaterial color={fabric} roughness={0.86} />
        </RoundedBox>
      ))}
    </group>
  );
}

function IdleLoungeRoom({ isLight }: { isLight: boolean }) {
  const rugTex = useMemo(() => getWovenRugTexture(), []);
  const [cx, cz] = LOUNGE_ZONE.center;
  const [w, d] = LOUNGE_ZONE.size;
  const halfW = w * 0.5;
  const halfD = d * 0.5;
  const doorW = 2.6;
  const northFinW = (w - doorW) * 0.5;
  const floorColor = isLight ? '#e7dcc8' : '#231f1c';
  const sofaFabric = isLight ? '#57534e' : '#3b3530';
  const sofaCushion = isLight ? '#a8a29e' : '#574e47';
  const tableTop = isLight ? '#c2a680' : '#3f3228';
  const legColor = isLight ? '#5c4632' : '#29201a';
  const accent = '#f59e0b';

  return (
    <group position={[cx, 0, cz]}>
      {/* Warm wood/carpet-tinted lounge floor pad */}
      <mesh position={[0, 0.014, 0]} receiveShadow>
        <boxGeometry args={[w, 0.028, d]} />
        <meshStandardMaterial color={floorColor} roughness={0.84} metalness={0.04} />
      </mesh>

      {/* Soft woven area rug beneath the coffee table */}
      <mesh position={[0, 0.032, -0.1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.8, 2.5]} />
        <meshStandardMaterial map={rugTex} roughness={0.94} metalness={0.02} />
      </mesh>

      {/* Low glass-and-slate walls with wide open North doorway facing corridor */}
      <GlassLoungeWallSegment position={[0, 0, halfD]} width={w} isLight={isLight} accent={accent} />
      <GlassLoungeWallSegment position={[-halfW, 0, 0]} rotationY={Math.PI / 2} width={d} isLight={isLight} accent={accent} />
      <GlassLoungeWallSegment position={[halfW, 0, 0]} rotationY={Math.PI / 2} width={d} isLight={isLight} accent={accent} />
      <GlassLoungeWallSegment position={[-(doorW * 0.5 + northFinW * 0.5), 0, -halfD]} width={northFinW} isLight={isLight} accent={accent} />
      <GlassLoungeWallSegment position={[doorW * 0.5 + northFinW * 0.5, 0, -halfD]} width={northFinW} isLight={isLight} accent={accent} />

      {/* South 3-seat plush sofa (aligned with LOUNGE_SEATS 0, 1, 2 at local z = +1.55) */}
      <group position={[0, 0.028, 1.55]}>
        {[-1.55, 0, 1.55].map((lx) => (
          <mesh key={lx} position={[lx, 0.06, 0.08]} castShadow>
            <cylinderGeometry args={[0.028, 0.02, 0.12, 8]} />
            <meshStandardMaterial color={legColor} roughness={0.62} />
          </mesh>
        ))}
        <RoundedBox position={[0, 0.17, 0.08]} args={[3.42, 0.2, 0.86]} radius={0.05} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color={sofaFabric} roughness={0.88} />
        </RoundedBox>
        {[-1.08, 0, 1.08].map((sx) => (
          <RoundedBox key={sx} position={[sx, 0.33, 0.02]} args={[1.04, 0.15, 0.72]} radius={0.055} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color={sofaCushion} roughness={0.86} />
          </RoundedBox>
        ))}
        <RoundedBox position={[0, 0.62, 0.37]} args={[3.42, 0.54, 0.19]} radius={0.065} smoothness={3} castShadow>
          <meshStandardMaterial color={sofaFabric} roughness={0.88} />
        </RoundedBox>
        {[-1.74, 1.74].map((ax, i) => (
          <RoundedBox key={i} position={[ax, 0.44, 0.08]} args={[0.16, 0.42, 0.84]} radius={0.05} smoothness={3} castShadow>
            <meshStandardMaterial color={sofaFabric} roughness={0.88} />
          </RoundedBox>
        ))}
        {/* Plush angled throw cushions */}
        <RoundedBox position={[-1.38, 0.54, 0.14]} rotation={[-0.22, 0.34, 0.08]} args={[0.38, 0.34, 0.12]} radius={0.05} smoothness={3} castShadow>
          <meshStandardMaterial color="#d97706" roughness={0.86} />
        </RoundedBox>
        <RoundedBox position={[1.38, 0.54, 0.14]} rotation={[-0.2, -0.28, -0.06]} args={[0.38, 0.34, 0.12]} radius={0.05} smoothness={3} castShadow>
          <meshStandardMaterial color={isLight ? '#0ea5e9' : '#334155'} roughness={0.86} />
        </RoundedBox>
      </group>

      {/* West 2-seat plush sofa (aligned with LOUNGE_SEATS 3, 4 at local x = -2.85) */}
      <group position={[-2.85, 0.028, -0.1]} rotation={[0, Math.PI / 2, 0]}>
        {[-1.0, 1.0].map((lx) => (
          <mesh key={lx} position={[lx, 0.06, -0.08]} castShadow>
            <cylinderGeometry args={[0.028, 0.02, 0.12, 8]} />
            <meshStandardMaterial color={legColor} roughness={0.62} />
          </mesh>
        ))}
        <RoundedBox position={[0, 0.17, -0.08]} args={[2.36, 0.2, 0.84]} radius={0.05} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color={sofaFabric} roughness={0.88} />
        </RoundedBox>
        {[-0.56, 0.56].map((sx) => (
          <RoundedBox key={sx} position={[sx, 0.33, -0.02]} args={[1.08, 0.15, 0.7]} radius={0.055} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color={sofaCushion} roughness={0.86} />
          </RoundedBox>
        ))}
        <RoundedBox position={[0, 0.62, -0.37]} args={[2.36, 0.54, 0.19]} radius={0.065} smoothness={3} castShadow>
          <meshStandardMaterial color={sofaFabric} roughness={0.88} />
        </RoundedBox>
        {[-1.2, 1.2].map((ax, i) => (
          <RoundedBox key={i} position={[ax, 0.44, -0.08]} args={[0.16, 0.42, 0.82]} radius={0.05} smoothness={3} castShadow>
            <meshStandardMaterial color={sofaFabric} roughness={0.88} />
          </RoundedBox>
        ))}
        {/* Plush throw cushion on West sofa */}
        <RoundedBox position={[-0.86, 0.54, -0.14]} rotation={[0.2, 0.32, -0.06]} args={[0.36, 0.32, 0.12]} radius={0.05} smoothness={3} castShadow>
          <meshStandardMaterial color="#10b981" roughness={0.86} />
        </RoundedBox>
      </group>

      {/* East pair of lounge armchairs */}
      <LoungeArmchair position={[2.85, 0.028, -0.7]} rotationY={-Math.PI / 2} isLight={isLight} />
      <LoungeArmchair position={[2.85, 0.028, 0.5]} rotationY={-Math.PI / 2} isLight={isLight} />

      {/* North pair of lounge armchairs */}
      <LoungeArmchair position={[-2.0, 0.028, -1.65]} rotationY={0} isLight={isLight} />
      <LoungeArmchair position={[2.2, 0.028, -1.65]} rotationY={0} isLight={isLight} />

      {/* Rounded low coffee table with stacked magazines & ceramic mugs */}
      <group position={[0, 0.028, -0.1]}>
        <RoundedBox position={[0, 0.18, 0]} args={[1.4, 0.34, 0.68]} radius={0.04} smoothness={2} castShadow receiveShadow>
          <meshStandardMaterial color={isLight ? '#44403c' : '#1f2937'} metalness={0.78} roughness={0.34} />
        </RoundedBox>
        <RoundedBox position={[0, 0.385, 0]} args={[1.82, 0.068, 0.96]} radius={0.028} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color={tableTop} roughness={0.4} metalness={0.08} />
        </RoundedBox>
        <mesh position={[0, 0.422, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.1, 0.05]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={isLight ? 0.32 : 0.6} toneMapped={false} />
        </mesh>
        {/* Stacked magazines / dossier folio */}
        <RoundedBox position={[-0.28, 0.435, 0.22]} rotation={[0, 0.14, 0]} args={[0.38, 0.032, 0.28]} radius={0.006} smoothness={2} castShadow>
          <meshStandardMaterial color="#e2e8f0" roughness={0.68} />
        </RoundedBox>
        <RoundedBox position={[-0.26, 0.462, 0.21]} rotation={[0, -0.08, 0]} args={[0.34, 0.022, 0.25]} radius={0.005} smoothness={2} castShadow>
          <meshStandardMaterial color="#0ea5e9" roughness={0.55} />
        </RoundedBox>
        {/* Ceramic coffee mugs */}
        {[-0.48, 0.44].map((mx, i) => (
          <group key={i} position={[mx, 0.42, i === 0 ? -0.18 : 0.14]}>
            <mesh position={[0, 0.046, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.035, 0.092, 12]} />
              <meshStandardMaterial color={i === 0 ? '#f8fafc' : '#e2e8f0'} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.088, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.034, 10]} />
              <meshStandardMaterial color="#2c1810" roughness={0.26} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Compact espresso / sideboard console tucked cleanly in SE corner of Lounge */}
      <group position={[2.65, 0.028, 1.85]}>
        <RoundedBox position={[0, 0.4, 0]} args={[1.18, 0.78, 0.46]} radius={0.03} smoothness={2} castShadow receiveShadow>
          <meshStandardMaterial color={isLight ? '#8b7355' : '#2a2420'} roughness={0.52} metalness={0.14} />
        </RoundedBox>
        {/* Espresso machine silhouette */}
        <RoundedBox position={[-0.28, 0.94, 0]} args={[0.28, 0.3, 0.26]} radius={0.02} smoothness={2} castShadow>
          <meshStandardMaterial color="#1f2937" metalness={0.84} roughness={0.26} />
        </RoundedBox>
        <mesh position={[-0.28, 0.92, 0.135]}>
          <planeGeometry args={[0.14, 0.04]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.85} toneMapped={false} />
        </mesh>
        {/* Cup tray */}
        <mesh position={[0.24, 0.805, 0]} castShadow>
          <boxGeometry args={[0.38, 0.024, 0.26]} />
          <meshStandardMaterial color={isLight ? '#cbd5e1' : '#334155'} metalness={0.7} roughness={0.32} />
        </mesh>
        {[0.15, 0.31].map((cxCup) => (
          <mesh key={cxCup} position={[cxCup, 0.855, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.028, 0.075, 10]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
        ))}
        {/* Small binder/book stack on sideboard */}
        <RoundedBox position={[-0.02, 0.81, 0.1]} args={[0.18, 0.032, 0.14]} radius={0.006} smoothness={2} castShadow>
          <meshStandardMaterial color="#0284c7" roughness={0.62} />
        </RoundedBox>
        <RoundedBox position={[-0.01, 0.838, 0.1]} rotation={[0, 0.12, 0]} args={[0.16, 0.026, 0.13]} radius={0.005} smoothness={2} castShadow>
          <meshStandardMaterial color="#f59e0b" roughness={0.62} />
        </RoundedBox>
      </group>

      {/* Corner lounge planter */}
      <group position={[-3.2, 0.028, -1.9]} scale={0.72}>
        <PlanterMesh isLight={isLight} species="fiddle" />
      </group>

      {/* Warm brass floor lamp with tapered fabric shade + single shared warm pointLight */}
      <group position={[-3.15, 0.028, 1.95]}>
        <mesh position={[0, 0.025, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.05, 16]} />
          <meshStandardMaterial color={isLight ? '#a17f2c' : '#8c6d27'} metalness={0.86} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.94, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.024, 1.84, 12]} />
          <meshStandardMaterial color={isLight ? '#a17f2c' : '#8c6d27'} metalness={0.88} roughness={0.26} />
        </mesh>
        <mesh position={[0, 1.92, 0]}>
          <cylinderGeometry args={[0.19, 0.3, 0.34, 18, 1, true]} />
          <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={isLight ? 0.72 : 1.25} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
      <pointLight position={[0, 2.5, 0]} color="#fde68a" intensity={isLight ? 0.65 : 1.15} distance={8.5} decay={2} />
    </group>
  );
}

function OutboxDeliveryZone({ isLight }: { isLight: boolean }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const bar0Ref = useRef<THREE.MeshStandardMaterial>(null);
  const bar1Ref = useRef<THREE.MeshStandardMaterial>(null);
  const bar2Ref = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      const s = 0.88 + Math.sin(t * 2.2) * 0.08;
      ringRef.current.scale.set(s, s, 1);
    }
    const pulse = (offset: number) => 0.55 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.0 + offset));
    if (bar0Ref.current) bar0Ref.current.emissiveIntensity = pulse(0);
    if (bar1Ref.current) bar1Ref.current.emissiveIntensity = pulse(1.1);
    if (bar2Ref.current) bar2Ref.current.emissiveIntensity = pulse(2.2);
  });

  const [cx, cz] = OUTBOX_ZONE.center;
  const [w, d] = OUTBOX_ZONE.size;
  const halfW = w * 0.5;
  const halfD = d * 0.5;
  const doorW = 2.6;
  const northFinW = (w - doorW) * 0.5;
  const floorColor = isLight ? '#d9ede5' : '#101f1b';
  const accent = '#10b981';

  return (
    <group position={[cx, 0, cz]}>
      {/* Emerald-tinted delivery floor pad */}
      <mesh position={[0, 0.014, 0]} receiveShadow>
        <boxGeometry args={[w, 0.028, d]} />
        <meshStandardMaterial color={floorColor} roughness={0.68} metalness={isLight ? 0.08 : 0.38} />
      </mesh>

      {/* Subtle animated floor transfer ring in front of delivery pedestal */}
      <mesh ref={ringRef} position={[0, 0.033, -0.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 0.82, 32]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={isLight ? 0.45 : 0.95} side={THREE.DoubleSide} transparent opacity={0.65} toneMapped={false} />
      </mesh>

      {/* Low glass/slate partitions with wide open North entrance */}
      <GlassLoungeWallSegment position={[0, 0, halfD]} width={w} height={1.45} isLight={isLight} accent={accent} />
      <GlassLoungeWallSegment position={[-halfW, 0, 0]} rotationY={Math.PI / 2} width={d} height={1.45} isLight={isLight} accent={accent} />
      <GlassLoungeWallSegment position={[halfW, 0, 0]} rotationY={Math.PI / 2} width={d} height={1.45} isLight={isLight} accent={accent} />
      <GlassLoungeWallSegment position={[-(doorW * 0.5 + northFinW * 0.5), 0, -halfD]} width={northFinW} height={1.45} isLight={isLight} accent={accent} />
      <GlassLoungeWallSegment position={[doorW * 0.5 + northFinW * 0.5, 0, -halfD]} width={northFinW} height={1.45} isLight={isLight} accent={accent} />

      {/* Sleek illuminated pedestal / terminal console with animated status bars */}
      <group position={[0, 0.028, 0.72]}>
        <RoundedBox position={[0, 0.44, 0]} args={[2.22, 0.86, 0.9]} radius={0.04} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color={isLight ? '#475569' : '#142420'} metalness={0.78} roughness={0.32} />
        </RoundedBox>
        <RoundedBox position={[0, 0.9, 0]} args={[2.36, 0.068, 0.98]} radius={0.028} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color={isLight ? '#cbd5e1' : '#1f352f'} metalness={0.84} roughness={0.26} />
        </RoundedBox>
        {/* Glowing emerald intake tray */}
        <mesh position={[-0.22, 0.938, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.38, 0.56]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={isLight ? 0.55 : 1.05} toneMapped={false} />
        </mesh>
        {/* Angled status terminal display */}
        <group position={[0.78, 1.18, -0.14]} rotation={[-0.36, -0.28, 0]}>
          <RoundedBox args={[0.52, 0.34, 0.036]} radius={0.012} smoothness={2} castShadow>
            <meshStandardMaterial color="#0f172a" metalness={0.86} roughness={0.24} />
          </RoundedBox>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[0.44, 0.26]} />
            <meshStandardMaterial color="#064e3b" emissive="#10b981" emissiveIntensity={0.45} toneMapped={false} />
          </mesh>
        </group>
        {/* Pulsing front status bars */}
        {[-0.58, 0, 0.58].map((bx, i) => (
          <mesh key={bx} position={[bx, 0.52, -0.456]}>
            <planeGeometry args={[0.42, 0.045]} />
            <meshStandardMaterial
              ref={i === 0 ? bar0Ref : i === 1 ? bar1Ref : bar2Ref}
              color={accent}
              emissive={accent}
              emissiveIntensity={0.85}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {/* Corner planter */}
      <group position={[-2.5, 0.028, 1.85]} scale={0.7}>
        <PlanterMesh isLight={isLight} species="snake" />
      </group>
    </group>
  );
}

function MullionedWindowWall({
  theme,
  hasCenterPier = false,
  position,
  rotationY = 0,
}: {
  theme: EnvironmentThemeConfig;
  hasCenterPier?: boolean;
  position: [number, number, number];
  rotationY?: number;
}) {
  const frameColor = theme.isLight ? '#94a3b8' : '#334155';
  const glassColor = theme.isLight ? '#e0f2fe' : '#1e3a5f';
  const mullionXs = [-12.8, -9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6, 12.8];

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Low architectural window sill */}
      <mesh position={[0, 0.21, 0]} castShadow receiveShadow>
        <boxGeometry args={[26.2, 0.42, 0.42]} />
        <meshStandardMaterial color={theme.wallColor} roughness={theme.isLight ? 0.68 : 0.56} metalness={theme.isLight ? 0.08 : 0.42} />
      </mesh>
      {/* Top window header beam */}
      <mesh position={[0, 2.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[26.2, 0.24, 0.42]} />
        <meshStandardMaterial color={theme.wallColor} roughness={theme.isLight ? 0.68 : 0.56} metalness={theme.isLight ? 0.08 : 0.42} />
      </mesh>
      {/* Horizontal transom bar */}
      <mesh position={[0, 2.05, 0]}>
        <boxGeometry args={[26.2, 0.075, 0.16]} />
        <meshStandardMaterial color={frameColor} metalness={0.86} roughness={0.28} />
      </mesh>
      {/* Solid center architectural pier on North wall for KPI Wallboard */}
      {hasCenterPier && (
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 2.68, 0.44]} />
          <meshStandardMaterial color={theme.wallColor} roughness={theme.isLight ? 0.68 : 0.58} metalness={theme.isLight ? 0.08 : 0.4} />
        </mesh>
      )}
      {/* Clear/tinted architectural glass panes */}
      <mesh position={[0, 1.44, 0]}>
        <boxGeometry args={[26.0, 2.04, 0.04]} />
        <meshPhysicalMaterial
          color={glassColor}
          transmission={0.68}
          thickness={0.08}
          ior={1.45}
          roughness={0.08}
          metalness={0.04}
          transparent
          opacity={theme.isLight ? 0.22 : 0.26}
          depthWrite={false}
        />
      </mesh>
      {/* Brushed aluminum vertical mullions */}
      {mullionXs.map((x) => (
        <mesh key={x} position={[x, 1.44, 0.04]} castShadow>
          <boxGeometry args={[0.14, 2.1, 0.2]} />
          <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.26} />
        </mesh>
      ))}
      {/* Subtle architectural accent trim lines */}
      <mesh position={[0, 2.48, 0.22]}>
        <planeGeometry args={[25.2, 0.04]} />
        <meshStandardMaterial color={theme.accentPrimary} emissive={theme.accentPrimary} emissiveIntensity={theme.isLight ? 0.5 : 1.1} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.22, 0.22]}>
        <planeGeometry args={[25.2, 0.032]} />
        <meshStandardMaterial color={theme.accentSecondary} emissive={theme.accentSecondary} emissiveIntensity={theme.isLight ? 0.4 : 0.9} toneMapped={false} />
      </mesh>
    </group>
  );
}

function WaterCoolerProp({ position, isLight }: { position: [number, number, number]; isLight: boolean }) {
  return (
    <group position={position}>
      <RoundedBox position={[0, 0.5, 0]} args={[0.42, 0.98, 0.4]} radius={0.04} smoothness={2} castShadow receiveShadow>
        <meshStandardMaterial color={isLight ? '#f1f5f9' : '#334155'} roughness={0.38} metalness={0.22} />
      </RoundedBox>
      <mesh position={[0, 1.24, 0]} castShadow>
        <cylinderGeometry args={[0.155, 0.165, 0.48, 16]} />
        <meshPhysicalMaterial
          color="#bae6fd"
          transmission={0.78}
          thickness={0.18}
          ior={1.33}
          roughness={0.08}
          transparent
          opacity={0.72}
        />
      </mesh>
      <mesh position={[-0.06, 0.72, -0.21]}>
        <boxGeometry args={[0.04, 0.06, 0.03]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.45} toneMapped={false} />
      </mesh>
      <mesh position={[0.06, 0.72, -0.21]}>
        <boxGeometry args={[0.04, 0.06, 0.03]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.45} toneMapped={false} />
      </mesh>
    </group>
  );
}

function WallClockProp({ position, isLight }: { position: [number, number, number]; isLight: boolean }) {
  const hourRef = useRef<THREE.Mesh>(null);
  const minRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (minRef.current) minRef.current.rotation.z = -t * 0.18;
    if (hourRef.current) hourRef.current.rotation.z = -t * 0.015 - 0.8;
  });
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.06, 24]} />
        <meshStandardMaterial color={isLight ? '#475569' : '#1e293b'} metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0, 0.034]}>
        <circleGeometry args={[0.255, 24]} />
        <meshStandardMaterial color={isLight ? '#f8fafc' : '#e2e8f0'} roughness={0.45} />
      </mesh>
      <mesh ref={hourRef} position={[0, 0.04, 0.04]}>
        <boxGeometry args={[0.022, 0.12, 0.01]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} />
      </mesh>
      <mesh ref={minRef} position={[0, 0.06, 0.044]}>
        <boxGeometry args={[0.014, 0.18, 0.01]} />
        <meshStandardMaterial color="#0284c7" roughness={0.4} />
      </mesh>
    </group>
  );
}

export function OperationsComplex({
  theme,
  zones,
  items,
  kpiMetrics,
  buildMode,
  buildToolMode,
  buildSelectedKind,
  buildRotation,
  onPlaceAt,
  onRemoveItem,
}: {
  theme: EnvironmentThemeConfig;
  zones: FloorZoneDef[];
  items: FurnitureItem[];
  kpiMetrics?: KpiWallboardMetrics;
  buildMode: boolean;
  buildToolMode: BuildToolMode;
  buildSelectedKind: FurnitureKind;
  buildRotation: number;
  onPlaceAt: (x: number, z: number) => void;
  onRemoveItem: (id: string) => void;
}) {
  const surfaces = useMemo(() => getProceduralSurfaces(), []);
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

  const handleFloorPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!buildMode || buildToolMode !== 'place') return;
    e.stopPropagation();
    const gx = Math.max(-12, Math.min(12, Math.round(e.point.x)));
    const gz = Math.max(-12, Math.min(12, Math.round(e.point.z)));
    setHoverCell([gx, gz]);
  };

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    if (!buildMode || buildToolMode !== 'place') return;
    e.stopPropagation();
    const gx = Math.max(-12, Math.min(12, Math.round(e.point.x)));
    const gz = Math.max(-12, Math.min(12, Math.round(e.point.z)));
    onPlaceAt(gx, gz);
  };

  return (
    <group>
      {/* Heavy Isometric Architectural Base Slab */}
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <boxGeometry args={[26.4, 0.68, 26.4]} />
        <meshStandardMaterial
          color={theme.slabColor}
          metalness={theme.isLight ? 0.16 : 0.78}
          roughness={theme.isLight ? 0.72 : 0.68}
          roughnessMap={surfaces.brushedRoughnessMap}
          bumpMap={surfaces.brushedBumpMap}
          bumpScale={0.01}
        />
      </mesh>
      {/* Slab perimeter bevel trim */}
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[26.6, 0.06, 26.6]} />
        <meshStandardMaterial
          color={theme.bevelColor}
          metalness={theme.isLight ? 0.25 : 0.88}
          roughness={0.45}
          roughnessMap={surfaces.brushedRoughnessMap}
        />
      </mesh>

      {/* Floor-to-ceiling Mullioned Office Windows on North & West Perimeter */}
      <MullionedWindowWall theme={theme} hasCenterPier position={[0, 0, -13.0]} />
      <MullionedWindowWall theme={theme} position={[-13.0, 0, 0]} rotationY={Math.PI / 2} />

      {/* Lived-in Props (outside walkways & seats) */}
      <WaterCoolerProp position={[-2.6, 0, 9.6]} isLight={theme.isLight} />
      <WallClockProp position={[2.25, 2.05, -12.74]} isLight={theme.isLight} />

      {/* Flush Architectural Walkway Corridor Grid */}
      <WalkwayGridOverlay isLight={theme.isLight} accent={theme.accentPrimary} />

      {/* Dedicated Glass-Walled Idle Lounge Room & Outbox Delivery Zone */}
      <IdleLoungeRoom isLight={theme.isLight} />
      <OutboxDeliveryZone isLight={theme.isLight} />

      {/* Subtle Floor Zone Trim & Architectural Cubicle Zone Headers */}
      {zones.map((z) => (
        <FloorZoneOverlay key={z.id} zone={z} isLight={theme.isLight} />
      ))}

      {/* Placed Architectural Furniture & Preset Items */}
      {items.map((item) => {
        const isRemovableHover = buildMode && buildToolMode === 'remove' && hoveredItemId === item.id;
        return (
          <group
            key={item.id}
            position={[item.x, 0, item.z]}
            rotation={[0, item.rotation * (Math.PI / 2), 0]}
            onPointerOver={(e) => {
              if (!buildMode || buildToolMode !== 'remove') return;
              e.stopPropagation();
              setHoveredItemId(item.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              if (hoveredItemId === item.id) setHoveredItemId(null);
              document.body.style.cursor = 'auto';
            }}
            onClick={(e) => {
              if (!buildMode || buildToolMode !== 'remove') return;
              e.stopPropagation();
              onRemoveItem(item.id);
              setHoveredItemId(null);
            }}
          >
            <FurnitureModel kind={item.kind} isLight={theme.isLight} accent={theme.accentPrimary} kpiMetrics={kpiMetrics} />
            {isRemovableHover && (
              <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.85, 1.05, 24]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.0} side={THREE.DoubleSide} toneMapped={false} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Snap-to-Grid Build Mode Floor Plane & Placement Ghost */}
      {buildMode && (
        <group>
          <gridHelper args={[24, 24, '#38bdf8', theme.isLight ? '#94a3b8' : '#1e3a5f']} position={[0, 0.018, 0]} />
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.016, 0]}
            onPointerMove={handleFloorPointerMove}
            onPointerOut={() => setHoverCell(null)}
            onClick={handleFloorClick}
          >
            <planeGeometry args={[24, 24]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>

          {buildToolMode === 'place' && hoverCell && (
            <group position={[hoverCell[0], 0.02, hoverCell[1]]} rotation={[0, buildRotation * (Math.PI / 2), 0]}>
              <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.48, 0.6, 4]} />
                <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.8} side={THREE.DoubleSide} toneMapped={false} />
              </mesh>
              <group scale={[0.98, 0.98, 0.98]}>
                <FurnitureModel kind={buildSelectedKind} isLight={theme.isLight} accent="#38bdf8" kpiMetrics={kpiMetrics} />
              </group>
            </group>
          )}
        </group>
      )}
    </group>
  );
}
