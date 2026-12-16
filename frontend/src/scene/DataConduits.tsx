import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ConduitPulse, ToolCallRecord } from '../types/cerberus';

interface DataConduitsProps {
  agentPositions: Record<string, [number, number, number]>;
  peripheralPositions: Record<string, [number, number, number]>;
  tools: ToolCallRecord[];
  pulses: ConduitPulse[];
  isLightTheme?: boolean;
}

function buildFloorPulseCurve(
  from: [number, number, number],
  to: [number, number, number]
): THREE.CatmullRomCurve3 {
  const midX = (from[0] + to[0]) * 0.5;
  const midZ = (from[2] + to[2]) * 0.5;
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(from[0], 0.08, from[2]),
    new THREE.Vector3(midX, 0.14, midZ),
    new THREE.Vector3(to[0], 0.08, to[2]),
  ]);
}

function ActiveFloorPulse({
  from,
  to,
  pulse,
}: {
  from: [number, number, number];
  to: [number, number, number];
  pulse: ConduitPulse;
}) {
  const orbRef = useRef<THREE.Group>(null);
  const trailMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const curve = useMemo(() => buildFloorPulseCurve(from, to), [from[0], from[2], to[0], to[2]]);
  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 28, 0.028, 8, false), [curve]);

  useFrame(() => {
    const elapsed = performance.now() - pulse.createdAt;
    const t = Math.min(1, Math.max(0, elapsed / pulse.durationMs));
    if (orbRef.current) {
      if (t >= 1) {
        orbRef.current.visible = false;
      } else {
        orbRef.current.visible = true;
        orbRef.current.position.copy(curve.getPointAt(t));
      }
    }
    if (trailMatRef.current) {
      const fade = t < 0.8 ? 0.85 : Math.max(0, (1 - t) * 4.25);
      trailMatRef.current.opacity = fade * 0.65;
    }
  });

  return (
    <group>
      {/* Transient floor-level handoff light pulse ONLY while a live event is in flight */}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          ref={trailMatRef}
          color={pulse.color}
          emissive={pulse.color}
          emissiveIntensity={1.85}
          transparent
          opacity={0.65}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={orbRef}>
        <mesh>
          <sphereGeometry args={[0.085, 14, 14]} />
          <meshStandardMaterial
            color={pulse.color}
            emissive={pulse.color}
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/* Milestone I: Zero glowing capability pylons/cylinders on the studio floor.
   Only transient floor-level handoff pulses render between active cubicles during real dispatches. */
export function DataConduits({
  agentPositions,
  pulses,
}: DataConduitsProps) {
  return (
    <group>
      {pulses.map((pulse) => {
        const from = agentPositions[pulse.fromAgentId] || [0, 0, 0];
        const to = agentPositions[pulse.toTargetId];
        // Only draw floor conduits between actual stationed cubicles (never dangling to removed pylons)
        if (!to || (from[0] === to[0] && from[2] === to[2])) return null;
        return <ActiveFloorPulse key={pulse.id} from={from} to={to} pulse={pulse} />;
      })}
    </group>
  );
}
