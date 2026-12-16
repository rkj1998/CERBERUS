import { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { BuildToolMode, FurnitureItem, FurnitureKind } from '../types/cerberus';
import type { EnvironmentThemeConfig } from './themes';
import type { FloorZoneDef } from './workspacePresets';
import { getBrandMarkTexture, getProceduralSurfaces } from './textures';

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
      {/* Dual monitors */}
      {[-0.36, 0.36].map((mx, idx) => (
        <group key={idx} position={[mx, 1.12, -0.22]} rotation={[0, idx === 0 ? 0.14 : -0.14, 0]}>
          <mesh position={[0, -0.18, -0.02]}>
            <boxGeometry args={[0.06, 0.28, 0.05]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.64, 0.38, 0.035]} />
            <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[0.58, 0.32]} />
            <meshStandardMaterial
              color={idx === 0 ? accent : '#f59e0b'}
              emissive={idx === 0 ? accent : '#f59e0b'}
              emissiveIntensity={1.15}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      {/* Keyboard mat */}
      <mesh position={[0, 0.822, 0.14]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.76, 0.28]} />
        <meshStandardMaterial color="#111827" roughness={0.8} />
      </mesh>
      {/* Matching ergonomic chair tucked in front */}
      <group position={[0, 0, 0.62]}>
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.035, 0.04, 0.38, 8]} />
          <meshStandardMaterial color={frame} metalness={0.85} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[0.46, 0.06, 0.44]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.76, 0.18]} castShadow>
          <boxGeometry args={[0.42, 0.64, 0.06]} />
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

function PlanterMesh({ isLight }: { isLight: boolean }) {
  return (
    <group>
      {/* Architectural ceramic/stone planter pot */}
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.3, 0.68, 12]} />
        <meshStandardMaterial color={isLight ? '#f1f5f9' : '#2c3645'} roughness={0.62} metalness={0.12} />
      </mesh>
      {/* Soil bed */}
      <mesh position={[0, 0.68, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.33, 12]} />
        <meshStandardMaterial color="#3b2c20" roughness={0.95} />
      </mesh>
      {/* Sculpted woody trunk */}
      <mesh position={[0, 1.02, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.065, 0.72, 8]} />
        <meshStandardMaterial color="#5c4033" roughness={0.85} />
      </mesh>
      {/* Layered architectural greenery canopy */}
      <mesh position={[0, 1.48, 0]} castShadow>
        <dodecahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial color="#15803d" roughness={0.74} />
      </mesh>
      <mesh position={[0.2, 1.28, 0.14]} castShadow>
        <dodecahedronGeometry args={[0.26, 0]} />
        <meshStandardMaterial color="#16a34a" roughness={0.72} />
      </mesh>
      <mesh position={[-0.2, 1.32, -0.12]} castShadow>
        <dodecahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial color="#166534" roughness={0.76} />
      </mesh>
    </group>
  );
}

function HoloTableMesh({ isLight, accent }: { isLight: boolean; accent: string }) {
  const holoRingRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (holoRingRef.current) holoRingRef.current.rotation.z += delta * 0.4;
  });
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
        <meshStandardMaterial color="#0c4a6e" emissive={accent} emissiveIntensity={0.9} toneMapped={false} />
      </mesh>
      <mesh ref={holoRingRef} position={[0, 1.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.44, 32]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={1.6}
          transparent
          opacity={0.8}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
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
      {/* Overhead zone banner light bar on back wall */}
      <mesh position={[0, 1.84, -d / 2 + 0.09]}>
        <boxGeometry args={[w - 0.3, 0.12, 0.06]} />
        <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.84, -d / 2 + 0.13]}>
        <planeGeometry args={[w - 0.55, 0.045]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.65} toneMapped={false} />
      </mesh>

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

function CommandHubFloorCrest({ isLight, accent }: { isLight: boolean; accent: string }) {
  const brandTex = useMemo(() => getBrandMarkTexture(), []);
  return (
    <group position={[0, 0.015, 3.05]}>
      {/* Subtle architectural dark medallion inlay so neon crest stays legible in Daylight & Dark themes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
        <circleGeometry args={[1.28, 48]} />
        <meshStandardMaterial
          color={isLight ? '#0f172a' : '#050912'}
          transparent
          opacity={isLight ? 0.55 : 0.48}
          depthWrite={false}
        />
      </mesh>
      {/* Outer subtle cyan/violet crest bezel ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <ringGeometry args={[1.24, 1.3, 48]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={isLight ? 0.65 : 1.15}
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {/* CEREBERUS Three-Headed Hound Architectural Floor Emblem */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <planeGeometry args={[2.05, 2.05]} />
        <meshBasicMaterial
          map={brandTex}
          transparent
          opacity={isLight ? 0.88 : 0.78}
          depthWrite={false}
          toneMapped={false}
        />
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

      {/* Cutaway North & West Perimeter Architectural Walls */}
      <group position={[0, 0, -13.0]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[26.2, 2.7, 0.45]} />
          <meshStandardMaterial
            color={theme.wallColor}
            metalness={theme.isLight ? 0.1 : 0.76}
            roughness={theme.isLight ? 0.75 : 0.64}
            roughnessMap={surfaces.brushedRoughnessMap}
          />
        </mesh>
        <mesh position={[0, 2.52, 0.24]}>
          <planeGeometry args={[25.2, 0.065]} />
          <meshStandardMaterial color={theme.accentPrimary} emissive={theme.accentPrimary} emissiveIntensity={1.55} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.22, 0.24]}>
          <planeGeometry args={[25.2, 0.045]} />
          <meshStandardMaterial color={theme.accentSecondary} emissive={theme.accentSecondary} emissiveIntensity={1.2} toneMapped={false} />
        </mesh>
        {[-9.6, -4.8, 0, 4.8, 9.6].map((x) => (
          <mesh key={x} position={[x, 1.35, 0.24]} castShadow>
            <boxGeometry args={[0.24, 2.66, 0.14]} />
            <meshStandardMaterial color={theme.pilasterColor} metalness={theme.isLight ? 0.28 : 0.88} roughness={0.38} />
          </mesh>
        ))}
      </group>

      <group position={[-13.0, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[26.2, 2.7, 0.45]} />
          <meshStandardMaterial
            color={theme.wallColor}
            metalness={theme.isLight ? 0.1 : 0.76}
            roughness={theme.isLight ? 0.75 : 0.64}
            roughnessMap={surfaces.brushedRoughnessMap}
          />
        </mesh>
        <mesh position={[0, 2.52, 0.24]}>
          <planeGeometry args={[25.2, 0.065]} />
          <meshStandardMaterial color={theme.accentPrimary} emissive={theme.accentPrimary} emissiveIntensity={1.55} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.22, 0.24]}>
          <planeGeometry args={[25.2, 0.045]} />
          <meshStandardMaterial color={theme.accentSecondary} emissive={theme.accentSecondary} emissiveIntensity={1.2} toneMapped={false} />
        </mesh>
        {[-9.6, -4.8, 0, 4.8, 9.6].map((x) => (
          <mesh key={x} position={[x, 1.35, 0.24]} castShadow>
            <boxGeometry args={[0.24, 2.66, 0.14]} />
            <meshStandardMaterial color={theme.pilasterColor} metalness={theme.isLight ? 0.28 : 0.88} roughness={0.38} />
          </mesh>
        ))}
      </group>

      {/* Subtle Floor Zone Trim & Architectural Cubicle Zone Headers */}
      {zones.map((z) => (
        <FloorZoneOverlay key={z.id} zone={z} isLight={theme.isLight} />
      ))}

      {/* CEREBERUS Architectural Command Hub Floor Crest */}
      <CommandHubFloorCrest isLight={theme.isLight} accent={theme.accentPrimary} />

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
