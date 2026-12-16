import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { BudgetSnapshot, PermissionsSnapshot } from '../types/cerberus';
import { getBrandMarkTexture } from './textures';

interface CentralCoreProps {
  healthOk: boolean;
  hasApprovals: boolean;
  hasActiveRuns: boolean;
  budget: BudgetSnapshot;
  permissions: PermissionsSnapshot;
  onSelectOverview: () => void;
}

export function CentralCore({
  healthOk,
  hasApprovals,
  hasActiveRuns,
  budget,
  permissions,
  onSelectOverview,
}: CentralCoreProps) {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const midRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const crystalRef = useRef<THREE.Mesh>(null);
  const holoCrestRef = useRef<THREE.Mesh>(null);
  const wellMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const brandTex = useMemo(() => getBrandMarkTexture(), []);

  const accentHex = !healthOk
    ? '#ef4444'
    : hasApprovals
      ? '#f59e0b'
      : hasActiveRuns
        ? '#22d3ee'
        : '#38bdf8';

  const buttresses = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < 6; i++) out.push((i / 6) * Math.PI * 2);
    return out;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const speed = hasActiveRuns ? 1 : 0.32;
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += delta * 0.42 * speed;
    }
    if (midRingRef.current) {
      midRingRef.current.rotation.x -= delta * 0.34 * speed;
      midRingRef.current.rotation.y += delta * 0.22 * speed;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.y -= delta * 0.55 * speed;
      innerRingRef.current.rotation.z += delta * 0.2 * speed;
    }
    if (crystalRef.current) {
      crystalRef.current.rotation.y += delta * 0.26;
      crystalRef.current.position.y = 1.62 + Math.sin(t * 1.5) * 0.06;
    }
    if (holoCrestRef.current) {
      holoCrestRef.current.rotation.y = Math.sin(t * 0.45) * 0.35;
      holoCrestRef.current.position.y = 1.66 + Math.sin(t * 1.5 + 0.6) * 0.05;
    }
    if (wellMatRef.current) {
      wellMatRef.current.emissiveIntensity =
        hasActiveRuns || hasApprovals ? 1.35 + Math.sin(t * 3.8) * 0.4 : 0.72;
    }
  });

  const policyLabel =
    permissions.masterBypass || permissions.envFullAccess
      ? 'BYPASS'
      : `${permissions.grantsCount} GRANTS`;

  return (
    <group position={[0, 0, 0]} onClick={onSelectOverview}>
      {/* Tier 1: Heavy beveled obsidian foundation */}
      <mesh position={[0, 0.11, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.9, 2.2, 0.22, 6]} />
        <meshStandardMaterial color="#0c1119" metalness={0.88} roughness={0.28} />
      </mesh>

      {/* Tier 2: Brushed titanium collar */}
      <mesh position={[0, 0.3, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.52, 1.72, 0.18, 6]} />
        <meshStandardMaterial color="#2a3649" metalness={0.94} roughness={0.18} />
      </mesh>

      {/* Tier 3: Recessed glowing light well */}
      <mesh position={[0, 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.02, 1.32, 48]} />
        <meshStandardMaterial
          ref={wellMatRef}
          color={accentHex}
          emissive={accentHex}
          emissiveIntensity={0.8}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inner pedestal cap */}
      <mesh position={[0, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.98, 1.06, 0.16, 6]} />
        <meshStandardMaterial color="#141c28" metalness={0.9} roughness={0.22} />
      </mesh>

      {/* 6 Architectural titanium buttress fins */}
      {buttresses.map((angle, idx) => (
        <group key={idx} rotation={[0, angle, 0]}>
          <mesh position={[1.48, 0.56, 0]} rotation={[0, 0, -0.32]} castShadow>
            <boxGeometry args={[0.12, 0.78, 0.22]} />
            <meshStandardMaterial color="#3b495e" metalness={0.94} roughness={0.18} />
          </mesh>
        </group>
      ))}

      {/* Translucent glass containment shroud */}
      <mesh position={[0, 1.58, 0]}>
        <cylinderGeometry args={[1.02, 1.12, 2.05, 6, 1, true]} />
        <meshPhysicalMaterial
          color="#0f1b2d"
          metalness={0.1}
          roughness={0.08}
          transmission={0.72}
          thickness={0.4}
          ior={1.45}
          clearcoat={1}
          clearcoatRoughness={0.08}
          transparent
          opacity={0.42}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Upper crown titanium cap ring */}
      <mesh position={[0, 2.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.04, 0.045, 12, 6]} />
        <meshStandardMaterial color="#475569" metalness={0.95} roughness={0.16} />
      </mesh>

      {/* Counter-rotating gyroscopic telemetry rings */}
      <mesh ref={outerRingRef} position={[0, 1.62, 0]} rotation={[Math.PI / 2.35, 0, 0]}>
        <torusGeometry args={[1.38, 0.036, 16, 64]} />
        <meshStandardMaterial color="#64748b" metalness={0.94} roughness={0.16} />
      </mesh>
      <mesh ref={midRingRef} position={[0, 1.62, 0]} rotation={[0.6, 0.4, 0]}>
        <torusGeometry args={[0.88, 0.028, 16, 48]} />
        <meshStandardMaterial
          color="#94a3b8"
          emissive={accentHex}
          emissiveIntensity={0.45}
          metalness={0.92}
          roughness={0.18}
        />
      </mesh>
      <mesh ref={innerRingRef} position={[0, 1.62, 0]}>
        <torusGeometry args={[0.66, 0.02, 12, 48]} />
        <meshStandardMaterial
          color={accentHex}
          emissive={accentHex}
          emissiveIntensity={1.2}
          toneMapped={false}
        />
      </mesh>

      {/* Central obsidian orchestrator crystal */}
      <mesh ref={crystalRef} position={[0, 1.62, 0]} castShadow>
        <octahedronGeometry args={[0.48, 0]} />
        <meshStandardMaterial
          color="#0a0f18"
          emissive={accentHex}
          emissiveIntensity={hasActiveRuns || hasApprovals ? 1.15 : 0.45}
          metalness={0.94}
          roughness={0.12}
        />
      </mesh>

      {/* Central Core Hologram Brand Emblem inside containment shroud */}
      <mesh ref={holoCrestRef} position={[0, 1.66, 0.56]}>
        <planeGeometry args={[1.18, 1.18]} />
        <meshBasicMaterial
          map={brandTex}
          transparent
          opacity={0.92}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Floating telemetry label */}
      <Html position={[0, 3.15, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
        <div className="pointer-events-none select-none rounded-md border border-slate-600/70 bg-[#080c14]/86 px-2.5 py-1 text-center font-mono text-[10px] tracking-wider text-slate-200 shadow-lg backdrop-blur-md">
          <div className="flex items-center justify-center gap-1.5 font-semibold text-slate-100">
            <img src="/brand/cereberus-mark.png" alt="" className="h-3.5 w-3.5 object-contain" />
            <span className="bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-400 bg-clip-text text-transparent">
              CEREBERUS CORE
            </span>
          </div>
          <div className="text-[9px] text-slate-400">
            ${budget.spentTodayUsd.toFixed(4)} · {policyLabel}
          </div>
        </div>
      </Html>
    </group>
  );
}
