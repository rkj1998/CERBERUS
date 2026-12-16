import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { AgentNode, AgentTransit, AgentVisualState } from '../types/cerberus';

function formatCtxCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}
import { resolveAvatarArchetype } from './avatarCatalog';
import { CrewAvatar } from './CrewAvatar';
import { getProceduralSurfaces } from './textures';

interface AgentPodProps {
  agent: AgentNode;
  position: [number, number, number];
  selected: boolean;
  isLightTheme?: boolean;
  transit?: AgentTransit;
  transitTargetPos?: [number, number, number];
  onSelect: () => void;
}

function shortModelName(model?: string): string {
  const m = String(model || '').trim();
  if (!m) return 'default';
  const tail = m.includes('/') ? m.split('/').pop() || m : m;
  return tail.length > 18 ? tail.slice(0, 17) + '…' : tail;
}

function statusDisplayLabel(state: AgentVisualState): { text: string; dot: string; textClass: string } {
  if (state === 'streaming') return { text: 'WORKING', dot: 'bg-cyan-400 animate-pulse', textClass: 'text-cyan-300' };
  if (state === 'approval') return { text: 'APPROVAL', dot: 'bg-amber-400 animate-pulse', textClass: 'text-amber-300' };
  if (state === 'error') return { text: 'ERROR', dot: 'bg-rose-400', textClass: 'text-rose-300' };
  return { text: 'IDLE', dot: 'bg-slate-400', textClass: 'text-slate-400' };
}

const STATE_COLOR: Record<AgentVisualState, string> = {
  idle: '#64748b',
  streaming: '#22d3ee',
  approval: '#f59e0b',
  error: '#ef4444',
};

const _scaleTarget = new THREE.Vector3();

export function AgentPod({ agent, position, selected, isLightTheme = false, transit, transitTargetPos, onSelect }: AgentPodProps) {
  const store = useCommandStore();
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const holoOuterRef = useRef<THREE.Mesh>(null);
  const holoInnerRef = useRef<THREE.Mesh>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const surfaces = useMemo(() => getProceduralSurfaces(), []);
  const hex = STATE_COLOR[agent.visualState] || STATE_COLOR.idle;
  const isActive = agent.visualState === 'streaming' || agent.visualState === 'approval';

  const stanchions = useMemo(() => [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3], []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * (agent.visualState === 'streaming' ? 1.15 : 0.24);
      coreRef.current.position.y = 1.12 + Math.sin(t * 2.1 + position[0]) * 0.045;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= delta * (agent.visualState === 'streaming' ? 0.95 : 0.2);
      ringRef.current.rotation.x = Math.PI / 2.2 + Math.sin(t * 1.2) * 0.12;
    }
    if (holoOuterRef.current) {
      holoOuterRef.current.rotation.z += delta * (isActive ? 1.1 : 0.18);
      holoOuterRef.current.position.y = 1.88 + Math.sin(t * 2.4 + position[2]) * 0.04;
      const targetScale = isActive ? 1 : 0.001;
      _scaleTarget.set(targetScale, targetScale, targetScale);
      holoOuterRef.current.scale.lerp(_scaleTarget, Math.min(1, delta * 6));
    }
    if (holoInnerRef.current) {
      holoInnerRef.current.rotation.z -= delta * (isActive ? 1.65 : 0.25);
      holoInnerRef.current.position.y = 1.98 + Math.cos(t * 2.8 + position[0]) * 0.035;
      const targetScale = isActive ? 1 : 0.001;
      _scaleTarget.set(targetScale, targetScale, targetScale);
      holoInnerRef.current.scale.lerp(_scaleTarget, Math.min(1, delta * 6));
    }
    if (coreMatRef.current) {
      if (agent.visualState === 'streaming') {
        coreMatRef.current.emissiveIntensity = 1.45 + Math.sin(t * 5.2) * 0.65;
      } else if (agent.visualState === 'approval') {
        coreMatRef.current.emissiveIntensity = 1.5 + Math.sin(t * 7.5) * 0.7;
      } else if (agent.visualState === 'error') {
        coreMatRef.current.emissiveIntensity = 1.8;
      } else {
        coreMatRef.current.emissiveIntensity = 0.35;
      }
    }
    if (beaconMatRef.current) {
      beaconMatRef.current.opacity =
        agent.visualState === 'approval' ? 0.28 + Math.sin(t * 6) * 0.14 : 0;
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
      {/* Tier 1: Beveled hexagonal obsidian plinth */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.0, 1.18, 0.24, 6]} />
        <meshStandardMaterial
          color="#101827"
          metalness={0.88}
          roughness={0.62}
          roughnessMap={surfaces.brushedRoughnessMap}
          bumpMap={surfaces.brushedBumpMap}
          bumpScale={0.01}
        />
      </mesh>

      {/* Tier 2: Brushed titanium collar */}
      <mesh position={[0, 0.3, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.78, 0.88, 0.14, 6]} />
        <meshStandardMaterial
          color="#33435a"
          metalness={0.94}
          roughness={0.42}
          roughnessMap={surfaces.brushedRoughnessMap}
        />
      </mesh>

      {/* Recessed glowing state light well */}
      <mesh position={[0, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.52, 0.68, 36]} />
        <meshStandardMaterial
          color={hex}
          emissive={hex}
          emissiveIntensity={agent.visualState === 'idle' ? 0.45 : 1.65}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 3 Vertical titanium stanchion ribs */}
      {stanchions.map((angle, i) => (
        <group key={i} rotation={[0, angle, 0]}>
          <mesh position={[0.68, 1.04, 0]} castShadow>
            <boxGeometry args={[0.07, 1.32, 0.11]} />
            <meshStandardMaterial color="#3c4a60" metalness={0.94} roughness={0.18} />
          </mesh>
        </group>
      ))}

      {/* Translucent glass containment shroud */}
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.62, 0.66, 1.24, 24, 1, true]} />
        <meshPhysicalMaterial
          color="#101d30"
          metalness={0.08}
          roughness={0.08}
          transmission={0.75}
          thickness={0.3}
          ior={1.45}
          clearcoat={1}
          transparent
          opacity={0.38}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Upper titanium crown ring */}
      <mesh position={[0, 1.69, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.65, 0.036, 12, 24]} />
        <meshStandardMaterial color="#475569" metalness={0.94} roughness={0.18} />
      </mesh>

      {/* Animated holographic telemetry rings hovering above active agents */}
      <mesh ref={holoOuterRef} position={[0, 1.88, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.001, 0.001, 0.001]}>
        <ringGeometry args={[0.72, 0.78, 48, 1, 0, Math.PI * 1.55]} />
        <meshStandardMaterial
          color={hex}
          emissive={hex}
          emissiveIntensity={1.7}
          transparent
          opacity={0.82}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={holoInnerRef} position={[0, 1.98, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.001, 0.001, 0.001]}>
        <ringGeometry args={[0.48, 0.53, 36, 1, 0, Math.PI * 1.25]} />
        <meshStandardMaterial
          color={agent.visualState === 'approval' ? '#f59e0b' : '#38bdf8'}
          emissive={agent.visualState === 'approval' ? '#f59e0b' : '#38bdf8'}
          emissiveIntensity={1.85}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Selected indicator floor halo */}
      {selected && (
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.26, 1.36, 48]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={1.3}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Gyroscopic inner telemetry ring */}
      <mesh ref={ringRef} position={[0, 1.12, 0]}>
        <torusGeometry args={[0.48, 0.02, 12, 36]} />
        <meshStandardMaterial
          color={hex}
          emissive={hex}
          emissiveIntensity={agent.visualState === 'idle' ? 0.35 : 1.3}
          toneMapped={false}
        />
      </mesh>

      {/* Suspended faceted core */}
      <mesh ref={coreRef} position={[0, 1.12, 0]} castShadow>
        <dodecahedronGeometry args={[0.32, 0]} />
        <meshStandardMaterial
          ref={coreMatRef}
          color="#111827"
          emissive={hex}
          emissiveIntensity={0.35}
          metalness={0.9}
          roughness={0.14}
          toneMapped={false}
        />
      </mesh>

      {/* Warm Amber (#F59E0B) Dual-Monitor Operations Workstation Console */}
      <group position={[-0.78, 0.36, 0.62]} rotation={[0, Math.PI / 4, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.46, 0.42]} />
          <meshStandardMaterial color="#151d2b" metalness={0.88} roughness={0.28} />
        </mesh>
        {/* Left amber display */}
        <mesh position={[-0.22, 0.42, -0.05]} rotation={[-0.12, 0.14, 0]}>
          <boxGeometry args={[0.42, 0.28, 0.03]} />
          <meshStandardMaterial color="#1e293b" metalness={0.92} roughness={0.2} />
          <mesh position={[0, 0, 0.018]}>
            <planeGeometry args={[0.37, 0.22]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.3} toneMapped={false} />
          </mesh>
        </mesh>
        {/* Right amber display */}
        <mesh position={[0.22, 0.42, -0.05]} rotation={[-0.12, -0.14, 0]}>
          <boxGeometry args={[0.42, 0.28, 0.03]} />
          <meshStandardMaterial color="#1e293b" metalness={0.92} roughness={0.2} />
          <mesh position={[0, 0, 0.018]}>
            <planeGeometry args={[0.37, 0.22]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.15} toneMapped={false} />
          </mesh>
        </mesh>
      </group>

      {/* Stylized articulated 3D crew avatar seated at workstation (walks floor paths on live tool/workitem events) */}
      <CrewAvatar
        agentId={agent.agentId}
        avatarId={agent.avatarId}
        avatarColor={agent.avatarColor}
        homePos={position}
        visualState={agent.visualState}
        lastCompletedAt={agent.lastCompletedAt}
        transit={transit}
        targetPos={transitTargetPos}
      />

      {/* Amber vertical beacon column strictly on pending approval */}
      {agent.visualState === 'approval' && (
        <mesh position={[0, 2.5, 0]}>
          <cylinderGeometry args={[0.08, 0.34, 3.6, 16, 1, true]} />
          <meshStandardMaterial
            ref={beaconMatRef}
            color="#f59e0b"
            emissive="#f59e0b"
            emissiveIntensity={1.7}
            transparent
            opacity={0.32}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Crisp High-Contrast Floating Workstation Nameplate (strictly beneath HUD drawers) */}
      <Html position={[0, 2.28, 0]} center distanceFactor={15} zIndexRange={[8, 0]}>
        {(() => {
          const arch = resolveAvatarArchetype(agent.avatarId, agent.agentId);
          const st = statusDisplayLabel(agent.visualState);
          const rolePill = (agent.role ? agent.role.split(/\s+/)[0] : arch.label).toUpperCase();
          const modelLabel = shortModelName(agent.model);
          const runsLabel = `${agent.turns || 0} ${agent.turns === 1 ? 'run' : 'runs'}`;
          const ctx = store.agentContexts[agent.agentId];
          const ctxUsed = ctx?.contextTokensUsed ?? agent.contextTokensUsed ?? 0;
          const ctxMax = ctx?.modelMaxContext ?? agent.modelMaxContext ?? 128000;
          const ctxPct = ctxMax > 0 ? Math.min(100, Number(((ctxUsed / ctxMax) * 100).toFixed(1))) : 0;
          const ctxBarColor = ctxPct >= 85 ? 'bg-rose-500' : ctxPct >= 65 ? 'bg-amber-400' : 'bg-cyan-400';
          return (
            <div
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
              }}
              className={`cursor-pointer select-none rounded-xl border px-2.5 py-1.5 font-mono shadow-xl backdrop-blur-md transition ${
                selected
                  ? 'border-cyan-400/85 bg-[#091322]/94 text-slate-50 ring-1 ring-cyan-400/35'
                  : isLightTheme
                    ? 'border-slate-400/85 bg-white/92 text-slate-900 hover:border-cyan-500/80'
                    : 'border-slate-600/75 bg-[#090e18]/90 text-slate-100 hover:border-cyan-400/60'
              }`}
            >
              {/* Top Row: Callsign + Role/Archetype Pill */}
              <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                <span className="text-[11px] font-bold tracking-wide">{agent.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[8.5px] font-semibold tracking-wider ${
                    isLightTheme && !selected
                      ? 'bg-slate-200/90 text-slate-700'
                      : 'bg-cyan-500/20 text-cyan-200'
                  }`}
                >
                  {rolePill}
                </span>
              </div>
              {/* Bottom Mini-Metrics Strip */}
              <div
                className={`mt-1 flex items-center gap-1.5 whitespace-nowrap border-t pt-1 text-[9px] ${
                  isLightTheme && !selected ? 'border-slate-200 text-slate-600' : 'border-slate-700/70 text-slate-400'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                <span className={`font-semibold ${isLightTheme && !selected && agent.visualState === 'idle' ? 'text-slate-600' : st.textClass}`}>
                  {st.text}
                </span>
                <span>·</span>
                <span className="max-w-[96px] truncate">{modelLabel}</span>
                <span>·</span>
                <span>{runsLabel}</span>
              </div>
              {/* Live Context Window Micro-Meter */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  commandActions.openContextHandoff(agent.agentId);
                }}
                title="Click to compact or reset agent context window"
                className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[8px] text-slate-400 hover:text-cyan-200"
              >
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className={`h-full rounded-full ${ctxBarColor}`}
                    style={{ width: `${Math.max(ctxUsed > 0 ? 5 : 0, ctxPct)}%` }}
                  />
                </div>
                <span>
                  {formatCtxCompact(ctxUsed)}/{formatCtxCompact(ctxMax)}
                </span>
                {ctxPct >= 85 && (
                  <span className="rounded bg-rose-500/25 px-1 text-[7.5px] font-semibold text-rose-200">
                    RESET
                  </span>
                )}
              </div>
            </div>
          );
        })()}
      </Html>
    </group>
  );
}
