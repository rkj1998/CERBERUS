import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { PERIPHERAL_NODES } from '../store/commandStore';
import type { ConduitPulse, ToolCallRecord } from '../types/cerberus';
import { buildConduitCurve } from './layout';

interface DataConduitsProps {
  agentPositions: Record<string, [number, number, number]>;
  peripheralPositions: Record<string, [number, number, number]>;
  tools: ToolCallRecord[];
  pulses: ConduitPulse[];
}

function PulseOrb({
  curve,
  pulse,
}: {
  curve: THREE.CatmullRomCurve3;
  pulse: ConduitPulse;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (!meshRef.current) return;
    const elapsed = performance.now() - pulse.createdAt;
    const t = Math.min(1, Math.max(0, elapsed / pulse.durationMs));
    if (t >= 1) {
      meshRef.current.visible = false;
      return;
    }
    meshRef.current.visible = true;
    const pt = curve.getPointAt(t);
    meshRef.current.position.copy(pt);
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[0.12, 12, 12]} />
      <meshStandardMaterial
        color={pulse.color}
        emissive={pulse.color}
        emissiveIntensity={2.6}
        toneMapped={false}
      />
    </mesh>
  );
}

export function DataConduits({
  agentPositions,
  peripheralPositions,
  tools,
  pulses,
}: DataConduitsProps) {
  // Structural core -> agent pod conduits
  const coreCurves = useMemo(() => {
    return Object.entries(agentPositions).map(([agentId, pos]) => ({
      id: `core:${agentId}`,
      curve: buildConduitCurve([0, 0, 0], pos, 0.55),
    }));
  }, [agentPositions]);

  // Active agent -> peripheral tool/MCP/outbox conduits
  const activePairs = useMemo(() => {
    const seen = new Set<string>();
    const pairs: Array<{ key: string; fromId: string; toId: string; active: boolean }> = [];
    for (const t of tools) {
      const key = `${t.agentId}->${t.targetNodeId}`;
      if (!seen.has(key) && agentPositions[t.agentId] && peripheralPositions[t.targetNodeId]) {
        seen.add(key);
        pairs.push({ key, fromId: t.agentId, toId: t.targetNodeId, active: t.status === 'running' });
      }
    }
    for (const p of pulses) {
      const key = `${p.fromAgentId}->${p.toTargetId}`;
      if (!seen.has(key) && agentPositions[p.fromAgentId] && peripheralPositions[p.toTargetId]) {
        seen.add(key);
        pairs.push({ key, fromId: p.fromAgentId, toId: p.toTargetId, active: true });
      }
    }
    return pairs;
  }, [tools, pulses, agentPositions, peripheralPositions]);

  const pairCurves = useMemo(() => {
    const map = new Map<string, { curve: THREE.CatmullRomCurve3; active: boolean }>();
    for (const pair of activePairs) {
      const from = agentPositions[pair.fromId];
      const to = peripheralPositions[pair.toId];
      if (from && to) {
        map.set(pair.key, { curve: buildConduitCurve(from, to, 1.35), active: pair.active });
      }
    }
    return map;
  }, [activePairs, agentPositions, peripheralPositions]);

  return (
    <group>
      {/* Peripheral tool / MCP / outbox pylons */}
      {PERIPHERAL_NODES.map((node) => {
        const pos = peripheralPositions[node.id];
        if (!pos) return null;
        const isLit = activePairs.some((p) => p.toId === node.id && p.active);
        const accent = node.category === 'outbox' ? '#34d399' : node.category === 'mcp' ? '#a78bfa' : '#38bdf8';
        return (
          <group key={node.id} position={pos}>
            <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.42, 0.56, 0.44, 6]} />
              <meshStandardMaterial color="#0f141e" metalness={0.88} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.52, 0]}>
              <cylinderGeometry args={[0.18, 0.24, 0.22, 6]} />
              <meshStandardMaterial
                color="#1e293b"
                emissive={isLit ? accent : '#334155'}
                emissiveIntensity={isLit ? 1.8 : 0.2}
                toneMapped={false}
              />
            </mesh>
            <Html position={[0, 1.05, 0]} center distanceFactor={16} zIndexRange={[5, 0]}>
              <div className="pointer-events-none select-none whitespace-nowrap rounded border border-slate-800/80 bg-[#070a10]/75 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-slate-400">
                {node.label}
              </div>
            </Html>
          </group>
        );
      })}

      {/* Core-to-agent structural spline conduits */}
      {coreCurves.map(({ id, curve }) => (
        <mesh key={id}>
          <tubeGeometry args={[curve, 24, 0.024, 8, false]} />
          <meshStandardMaterial color="#273244" metalness={0.9} roughness={0.25} />
        </mesh>
      ))}

      {/* Agent-to-tool / MCP / outbox spline conduits */}
      {Array.from(pairCurves.entries()).map(([key, { curve, active }]) => (
        <mesh key={key}>
          <tubeGeometry args={[curve, 32, active ? 0.032 : 0.02, 8, false]} />
          <meshStandardMaterial
            color={active ? '#0ea5e9' : '#334155'}
            emissive={active ? '#22d3ee' : '#1e293b'}
            emissiveIntensity={active ? 0.9 : 0.12}
            transparent
            opacity={active ? 0.9 : 0.45}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Event-driven light pulses ONLY when real tool_call / crew.tool_step / workitem.* events fire */}
      {pulses.map((pulse) => {
        const key = `${pulse.fromAgentId}->${pulse.toTargetId}`;
        const entry = pairCurves.get(key);
        if (!entry) return null;
        return <PulseOrb key={pulse.id} curve={entry.curve} pulse={pulse} />;
      })}
    </group>
  );
}
