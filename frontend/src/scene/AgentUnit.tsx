import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AgentTransit, AgentVisualState } from '../types/cerberus';

interface AgentUnitProps {
  homePos: [number, number, number];
  visualState: AgentVisualState;
  transit?: AgentTransit;
  targetPos?: [number, number, number];
}

const VISOR_HEX: Record<AgentVisualState, string> = {
  idle: '#64748b',
  streaming: '#22d3ee',
  approval: '#f59e0b',
  error: '#ef4444',
};

/* Sleek 3D architectural agent unit stationed at its bay console.
   Physically traverses illuminated floor pathways ONLY during live AgentTransit events
   (triggered by real agent.tool_call / crew.tool_step / workitem.* SSE events). */
export function AgentUnit({ homePos, visualState, transit, targetPos }: AgentUnitProps) {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const visorColor = VISOR_HEX[visualState] || VISOR_HEX.idle;

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    const baseOffsetX = 0.55;
    const baseOffsetZ = 0.55;

    if (transit && targetPos) {
      const elapsed = performance.now() - transit.createdAt;
      const p = Math.min(1, Math.max(0, elapsed / transit.durationMs));
      // Out-and-back triangle curve along the floor walkway
      const leg = p < 0.5 ? p * 2 : (1 - p) * 2;
      const eased = leg * leg * (3 - 2 * leg);
      const dx = (targetPos[0] - homePos[0]) * 0.72;
      const dz = (targetPos[2] - homePos[2]) * 0.72;
      groupRef.current.position.set(
        baseOffsetX + dx * eased,
        0.12 + Math.abs(Math.sin(t * 10)) * 0.05,
        baseOffsetZ + dz * eased
      );
      groupRef.current.rotation.y = Math.atan2(dx, dz) + (p >= 0.5 ? Math.PI : 0);
    } else {
      // Stationed cleanly facing the bay workstation console
      groupRef.current.position.set(baseOffsetX, 0.12 + Math.sin(t * 2) * 0.015, baseOffsetZ);
      groupRef.current.rotation.y = -Math.PI * 0.75;
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 1.4) * 0.18;
    }
  });

  return (
    <group ref={groupRef} position={[0.55, 0.12, 0.55]}>
      {/* Base footplate */}
      <mesh position={[0, 0.06, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.19, 0.12, 8]} />
        <meshStandardMaterial color="#1e293b" metalness={0.92} roughness={0.22} />
      </mesh>
      {/* Lower chassis */}
      <mesh position={[0, 0.32, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.16, 0.42, 8]} />
        <meshStandardMaterial color="#0f172a" metalness={0.86} roughness={0.3} />
      </mesh>
      {/* Armored torso */}
      <mesh position={[0, 0.68, 0]} castShadow>
        <boxGeometry args={[0.34, 0.34, 0.22]} />
        <meshStandardMaterial color="#273449" metalness={0.92} roughness={0.2} />
      </mesh>
      {/* Shoulder telemetry strips */}
      <mesh position={[0, 0.76, 0.115]}>
        <planeGeometry args={[0.24, 0.04]} />
        <meshStandardMaterial color={visorColor} emissive={visorColor} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      {/* Head + glowing visor */}
      <mesh ref={headRef} position={[0, 0.98, 0]} castShadow>
        <boxGeometry args={[0.22, 0.2, 0.22]} />
        <meshStandardMaterial color="#111827" metalness={0.9} roughness={0.18} />
        <mesh position={[0, 0.01, 0.115]}>
          <planeGeometry args={[0.18, 0.065]} />
          <meshStandardMaterial color={visorColor} emissive={visorColor} emissiveIntensity={2.0} toneMapped={false} />
        </mesh>
      </mesh>
    </group>
  );
}
