import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ConduitPulse, ToolCallRecord } from '../types/cerberus';
import {
  OUTBOX_DELIVERY_POS,
  buildWalkwayPath,
  getOutboxNavPoints,
  getWorkstationNavPoints,
} from './navigation';

interface DataConduitsProps {
  agentPositions: Record<string, [number, number, number]>;
  peripheralPositions: Record<string, [number, number, number]>;
  tools: ToolCallRecord[];
  pulses: ConduitPulse[];
  isLightTheme?: boolean;
}

function buildCorridorFloorCurve(
  from: [number, number, number],
  to: [number, number, number],
  fromIsExecutive: boolean,
  toIsOutbox: boolean
): { curve: THREE.CatmullRomCurve3; doorwayPos: [number, number, number] } {
  const fromNav = getWorkstationNavPoints(fromIsExecutive, from);
  const toNav = toIsOutbox ? getOutboxNavPoints() : getWorkstationNavPoints(false, to);
  const pts = buildWalkwayPath(fromNav, toNav, 'seat-to-doorway');
  const vecs = pts.map(([x, z]) => new THREE.Vector3(x, 0.038, z));
  if (vecs.length < 2) {
    vecs.push(new THREE.Vector3(to[0], 0.038, to[2]));
  }
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'catmullrom', 0.08);
  const last = vecs[vecs.length - 1];
  return { curve, doorwayPos: [last.x, 0.04, last.z] };
}

function ActiveFloorPathIndicator({
  from,
  to,
  fromIsExecutive,
  toIsOutbox,
  pulse,
}: {
  from: [number, number, number];
  to: [number, number, number];
  fromIsExecutive: boolean;
  toIsOutbox: boolean;
  pulse: ConduitPulse;
}) {
  const orbRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const trailMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const { curve, doorwayPos } = useMemo(
    () => buildCorridorFloorCurve(from, to, fromIsExecutive, toIsOutbox),
    [from[0], from[2], to[0], to[2], fromIsExecutive, toIsOutbox]
  );
  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 28, 0.02, 8, false), [curve]);

  useFrame(() => {
    const elapsed = performance.now() - pulse.createdAt;
    const t = Math.min(1, Math.max(0, elapsed / pulse.durationMs));
    if (orbRef.current) {
      if (t >= 1) {
        orbRef.current.visible = false;
      } else {
        orbRef.current.visible = true;
        // Glide smoothly to doorway in first 55% of pulse, then settle
        const moveT = Math.min(1, t / 0.55);
        orbRef.current.position.copy(curve.getPointAt(moveT));
      }
    }
    if (trailMatRef.current) {
      const fade = t < 0.78 ? 0.6 : Math.max(0, (1 - t) * 2.7);
      trailMatRef.current.opacity = fade * 0.55;
    }
    if (ringRef.current && ringMatRef.current) {
      if (t >= 0.45 && t <= 0.92) {
        const p = (t - 0.45) / 0.47;
        ringRef.current.visible = true;
        const scale = 0.5 + p * 1.1;
        ringRef.current.scale.set(scale, scale, 1);
        ringMatRef.current.opacity = (1 - p) * 0.75;
      } else {
        ringRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      {/* Subtle animated floor corridor path indicator connecting sender and receiver */}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          ref={trailMatRef}
          color={pulse.color}
          emissive={pulse.color}
          emissiveIntensity={1.25}
          transparent
          opacity={0.45}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={orbRef}>
        <mesh>
          <sphereGeometry args={[0.065, 12, 12]} />
          <meshStandardMaterial
            color={pulse.color}
            emissive={pulse.color}
            emissiveIntensity={2.1}
            toneMapped={false}
          />
        </mesh>
      </group>
      {/* Subtle doorway arrival ring pulse */}
      <mesh ref={ringRef} position={doorwayPos} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.32, 0.44, 24]} />
        <meshStandardMaterial
          ref={ringMatRef}
          color={pulse.color}
          emissive={pulse.color}
          emissiveIntensity={1.45}
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/* Zero glowing capability pylons/cylinders on the studio floor.
   Only subtle animated floor corridor path indicators render between active cubicles during real dispatches. */
export function DataConduits({
  agentPositions,
  pulses,
}: DataConduitsProps) {
  return (
    <group>
      {pulses.map((pulse) => {
        const from = agentPositions[pulse.fromAgentId];
        const toIsOutbox = pulse.toTargetId === 'outbox:handoff';
        const to = toIsOutbox ? OUTBOX_DELIVERY_POS : agentPositions[pulse.toTargetId];
        // Only draw floor paths between stationed cubicles or to the Outbox Delivery zone
        if (!from || !to || (from[0] === to[0] && from[2] === to[2])) return null;
        return (
          <ActiveFloorPathIndicator
            key={pulse.id}
            from={from}
            to={to}
            fromIsExecutive={pulse.fromAgentId === 'agent'}
            toIsOutbox={toIsOutbox}
            pulse={pulse}
          />
        );
      })}
    </group>
  );
}
