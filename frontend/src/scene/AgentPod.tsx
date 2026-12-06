import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { AgentNode, AgentVisualState } from '../types/cerberus';

interface AgentPodProps {
  agent: AgentNode;
  position: [number, number, number];
  selected: boolean;
  onSelect: () => void;
}

const STATE_COLOR: Record<AgentVisualState, string> = {
  idle: '#475569',
  streaming: '#22d3ee',
  approval: '#f59e0b',
  error: '#ef4444',
};

export function AgentPod({ agent, position, selected, onSelect }: AgentPodProps) {
  const coreRef = useRef<THREE.Mesh>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const hex = STATE_COLOR[agent.visualState] || STATE_COLOR.idle;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * (agent.visualState === 'streaming' ? 0.9 : 0.18);
      coreRef.current.position.y = 0.95 + Math.sin(t * 2 + position[0]) * 0.04;
    }
    if (coreMatRef.current) {
      if (agent.visualState === 'streaming') {
        coreMatRef.current.emissiveIntensity = 1.35 + Math.sin(t * 5.2) * 0.65;
      } else if (agent.visualState === 'approval') {
        coreMatRef.current.emissiveIntensity = 1.4 + Math.sin(t * 7.5) * 0.7;
      } else if (agent.visualState === 'error') {
        coreMatRef.current.emissiveIntensity = 1.7;
      } else {
        coreMatRef.current.emissiveIntensity = 0.22;
      }
    }
    if (beaconMatRef.current) {
      beaconMatRef.current.opacity = agent.visualState === 'approval' ? 0.28 + Math.sin(t * 6) * 0.14 : 0;
    }
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Hexagonal obsidian pedestal */}
      <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.92, 1.08, 0.28, 6]} />
        <meshStandardMaterial color="#0f141d" metalness={0.88} roughness={0.3} />
      </mesh>

      {/* Titanium collar */}
      <mesh position={[0, 0.34, 0]} receiveShadow>
        <cylinderGeometry args={[0.7, 0.78, 0.12, 6]} />
        <meshStandardMaterial color="#273142" metalness={0.92} roughness={0.22} />
      </mesh>

      {/* Emissive state ring */}
      <mesh position={[0, 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.56, 0.66, 32]} />
        <meshStandardMaterial
          color={hex}
          emissive={hex}
          emissiveIntensity={agent.visualState === 'idle' ? 0.3 : 1.5}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Selected indicator outer ring */}
      {selected && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.18, 1.26, 48]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={1.2}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Faceted obsidian-and-emissive pod node */}
      <mesh ref={coreRef} position={[0, 0.95, 0]} castShadow>
        <dodecahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial
          ref={coreMatRef}
          color="#111827"
          emissive={hex}
          emissiveIntensity={0.25}
          metalness={0.86}
          roughness={0.18}
          toneMapped={false}
        />
      </mesh>

      {/* Amber vertical beacon column only on pending approval */}
      {agent.visualState === 'approval' && (
        <mesh position={[0, 2.2, 0]}>
          <cylinderGeometry args={[0.08, 0.35, 3.4, 16, 1, true]} />
          <meshStandardMaterial
            ref={beaconMatRef}
            color="#f59e0b"
            emissive="#f59e0b"
            emissiveIntensity={1.6}
            transparent
            opacity={0.3}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Spatial telemetry label */}
      <Html position={[0, 1.85, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
        <div
          className={`pointer-events-none select-none rounded border px-2 py-0.5 text-center font-mono text-[10px] backdrop-blur-md ${
            selected
              ? 'border-cyan-400/70 bg-[#0b1220]/90 text-cyan-100'
              : 'border-slate-700/60 bg-[#090c12]/80 text-slate-300'
          }`}
        >
          <div className="font-semibold">{agent.label}</div>
          <div className="text-[9px] text-slate-400">
            {agent.visualState.toUpperCase()} {agent.usd > 0 ? `· $${agent.usd.toFixed(4)}` : ''}
          </div>
        </div>
      </Html>
    </group>
  );
}
