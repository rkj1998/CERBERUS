import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { BudgetSnapshot, PermissionsSnapshot } from '../types/cerberus';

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
  const innerRingRef = useRef<THREE.Mesh>(null);
  const crystalRef = useRef<THREE.Mesh>(null);
  const haloMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const accentHex = !healthOk
    ? '#ef4444'
    : hasApprovals
      ? '#f59e0b'
      : hasActiveRuns
        ? '#22d3ee'
        : '#64748b';

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += delta * (hasActiveRuns ? 0.42 : 0.12);
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.x += delta * (hasActiveRuns ? 0.35 : 0.1);
      innerRingRef.current.rotation.y -= delta * (hasActiveRuns ? 0.25 : 0.08);
    }
    if (crystalRef.current) {
      crystalRef.current.rotation.y += delta * 0.22;
      crystalRef.current.position.y = 1.45 + Math.sin(t * 1.4) * 0.08;
    }
    if (haloMatRef.current) {
      const pulse = hasActiveRuns || hasApprovals ? 1.15 + Math.sin(t * 3.5) * 0.35 : 0.55;
      haloMatRef.current.emissiveIntensity = pulse;
    }
  });

  const policyLabel = permissions.masterBypass || permissions.envFullAccess
    ? 'BYPASS'
    : `${permissions.grantsCount} GRANTS`;

  return (
    <group position={[0, 0, 0]} onClick={onSelectOverview}>
      {/* Stepped obsidian & titanium pedestal */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.65, 1.95, 0.24, 6]} />
        <meshStandardMaterial color="#0d1117" metalness={0.85} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.32, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.25, 1.45, 0.18, 6]} />
        <meshStandardMaterial color="#1b222e" metalness={0.9} roughness={0.24} />
      </mesh>

      {/* Emissive ledger halo ring */}
      <mesh position={[0, 0.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.16, 48]} />
        <meshStandardMaterial
          ref={haloMatRef}
          color={accentHex}
          emissive={accentHex}
          emissiveIntensity={0.6}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Gyroscopic titanium rings */}
      <mesh ref={outerRingRef} position={[0, 1.45, 0]} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[1.18, 0.04, 16, 64]} />
        <meshStandardMaterial color="#64748b" metalness={0.92} roughness={0.2} />
      </mesh>
      <mesh ref={innerRingRef} position={[0, 1.45, 0]}>
        <torusGeometry args={[0.88, 0.03, 16, 48]} />
        <meshStandardMaterial
          color="#94a3b8"
          emissive={accentHex}
          emissiveIntensity={0.35}
          metalness={0.88}
          roughness={0.22}
        />
      </mesh>

      {/* Central obsidian orchestrator crystal */}
      <mesh ref={crystalRef} position={[0, 1.45, 0]} castShadow>
        <octahedronGeometry args={[0.52, 0]} />
        <meshStandardMaterial
          color="#090d14"
          emissive={accentHex}
          emissiveIntensity={hasActiveRuns || hasApprovals ? 0.9 : 0.3}
          metalness={0.92}
          roughness={0.14}
        />
      </mesh>

      {/* Subtle spatial label */}
      <Html position={[0, 2.75, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
        <div className="pointer-events-none select-none rounded border border-slate-700/70 bg-[#090c12]/80 px-2.5 py-1 text-center font-mono text-[10px] tracking-wider text-slate-200 backdrop-blur-md">
          <div className="font-semibold text-slate-100">CERBERUS CORE</div>
          <div className="text-[9px] text-slate-400">
            ${budget.spentTodayUsd.toFixed(4)} · {policyLabel}
          </div>
        </div>
      </Html>
    </group>
  );
}
