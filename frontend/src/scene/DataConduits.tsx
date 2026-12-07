import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { commandActions, PERIPHERAL_NODES } from '../store/commandStore';
import type { ConduitPulse, ToolCallRecord } from '../types/cerberus';
import { buildConduitCurve } from './layout';

const PYLON_HELP: Record<string, { desc: string; actionLabel: string }> = {
  'tool:fs': { desc: 'Reads vendor invoices, contracts & workspace files', actionLabel: 'Click → Open Files' },
  'tool:shell': { desc: 'Executes gated shell commands & local verifiers', actionLabel: 'Click → Execution Logs' },
  'tool:web': { desc: 'Performs live web research & API lookups', actionLabel: 'Click → Execution Logs' },
  'tool:browser': { desc: 'Operates headless browser portals & login handoffs', actionLabel: 'Click → Execution Logs' },
  'mcp:connectors': { desc: 'Connects Odoo, NetSuite, SAP, QuickBooks & SQL', actionLabel: 'Click → ERP Workflows' },
  'outbox:handoff': { desc: 'Stages restock POs & deliverables for review', actionLabel: 'Click → Open Files / Outbox' },
};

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
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;
    const elapsed = performance.now() - pulse.createdAt;
    const t = Math.min(1, Math.max(0, elapsed / pulse.durationMs));
    if (t >= 1) {
      groupRef.current.visible = false;
      return;
    }
    groupRef.current.visible = true;
    const pt = curve.getPointAt(t);
    groupRef.current.position.copy(pt);
  });

  return (
    <group ref={groupRef}>
      <mesh>
        <sphereGeometry args={[0.11, 14, 14]} />
        <meshStandardMaterial
          color={pulse.color}
          emissive={pulse.color}
          emissiveIntensity={3.0}
          toneMapped={false}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial
          color={pulse.color}
          emissive={pulse.color}
          emissiveIntensity={1.4}
          transparent
          opacity={0.35}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export function DataConduits({
  agentPositions,
  peripheralPositions,
  tools,
  pulses,
}: DataConduitsProps) {
  const [hoveredPylon, setHoveredPylon] = useState<string | null>(null);

  const handlePylonClick = (nodeId: string) => {
    if (nodeId === 'mcp:connectors') {
      commandActions.setErpModalOpen(true);
    } else if (nodeId === 'outbox:handoff') {
      commandActions.setOutboxModalOpen(true);
    } else if (nodeId === 'tool:fs') {
      commandActions.setInspectorTab('files');
    } else {
      commandActions.setViewMode('graph');
    }
  };
  // Structural core -> agent pod conduits (smoked-glass casing + titanium core)
  const coreCurves = useMemo(() => {
    return Object.entries(agentPositions).map(([agentId, pos]) => ({
      id: `core:${agentId}`,
      curve: buildConduitCurve([0, 0, 0], pos, 0.55),
    }));
  }, [agentPositions]);

  // All baseline topology paths: every agent pod -> peripheral pylons so the network graph is readable at rest
  const topologyRoutes = useMemo(() => {
    const activeKeys = new Set<string>();
    for (const t of tools) {
      if (t.status === 'running') activeKeys.add(`${t.agentId}->${t.targetNodeId}`);
    }
    for (const p of pulses) {
      activeKeys.add(`${p.fromAgentId}->${p.toTargetId}`);
    }

    const routes = new Map<string, { curve: THREE.CatmullRomCurve3; active: boolean; toId: string }>();
    const agentIds = Object.keys(agentPositions);
    for (const agentId of agentIds) {
      const from = agentPositions[agentId];
      for (const node of PERIPHERAL_NODES) {
        const to = peripheralPositions[node.id];
        if (!from || !to) continue;
        const key = `${agentId}->${node.id}`;
        routes.set(key, {
          curve: buildConduitCurve(from, to, 1.15),
          active: activeKeys.has(key),
          toId: node.id,
        });
      }
    }
    return routes;
  }, [agentPositions, peripheralPositions, tools, pulses]);

  return (
    <group>
      {/* Multi-tiered architectural peripheral relay pylons */}
      {PERIPHERAL_NODES.map((node) => {
        const pos = peripheralPositions[node.id];
        if (!pos) return null;
        const isLit = Array.from(topologyRoutes.values()).some((r) => r.toId === node.id && r.active);
        const accent =
          node.category === 'outbox' ? '#34d399' : node.category === 'mcp' ? '#a78bfa' : '#38bdf8';

        const isHovered = hoveredPylon === node.id;
        const help = PYLON_HELP[node.id];

        return (
          <group
            key={node.id}
            position={pos}
            onClick={(e) => {
              e.stopPropagation();
              handlePylonClick(node.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredPylon(node.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredPylon((cur) => (cur === node.id ? null : cur));
              document.body.style.cursor = 'auto';
            }}
          >
            {/* Beveled obsidian hex plinth */}
            <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.56, 0.72, 0.24, 6]} />
              <meshStandardMaterial color="#0e141f" metalness={0.88} roughness={0.28} />
            </mesh>
            {/* Brushed titanium collar */}
            <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.42, 0.48, 0.14, 6]} />
              <meshStandardMaterial color="#2d394d" metalness={0.94} roughness={0.18} />
            </mesh>
            {/* Recessed glowing ring well */}
            <mesh position={[0, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.26, 0.37, 24]} />
              <meshStandardMaterial
                color={accent}
                emissive={accent}
                emissiveIntensity={isLit || isHovered ? 2.2 : 0.45}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Translucent glass cap shroud */}
            <mesh position={[0, 0.68, 0]}>
              <cylinderGeometry args={[0.3, 0.34, 0.56, 6, 1, true]} />
              <meshPhysicalMaterial
                color="#101c2d"
                metalness={0.1}
                roughness={0.08}
                transmission={0.72}
                thickness={0.2}
                ior={1.45}
                transparent
                opacity={0.4}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            {/* Inner glowing relay core */}
            <mesh position={[0, 0.68, 0]}>
              <octahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial
                color="#111827"
                emissive={accent}
                emissiveIntensity={isLit || isHovered ? 2.1 : 0.4}
                toneMapped={false}
              />
            </mesh>
            {/* Top titanium crown + spire */}
            <mesh position={[0, 1.0, 0]}>
              <cylinderGeometry args={[0.04, 0.18, 0.14, 6]} />
              <meshStandardMaterial color="#475569" metalness={0.94} roughness={0.2} />
            </mesh>
            <mesh position={[0, 1.18, 0]}>
              <cylinderGeometry args={[0.015, 0.02, 0.26, 8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.95} roughness={0.15} />
            </mesh>
            <Html position={[0, isHovered ? 1.8 : 1.52, 0]} center distanceFactor={16} zIndexRange={[15, 0]}>
              <div
                className={`pointer-events-none select-none rounded border px-2 py-0.5 text-center font-mono backdrop-blur-md transition ${
                  isHovered
                    ? 'border-cyan-400/75 bg-[#091220]/95 text-cyan-100 shadow-lg'
                    : 'whitespace-nowrap border-slate-700/80 bg-[#080c14]/82 text-slate-300'
                }`}
              >
                <div className="text-[9px] font-semibold tracking-wider">{node.label}</div>
                {isHovered && help && (
                  <div className="mt-0.5 max-w-[190px] text-[8px] font-normal text-slate-300">
                    <div>{help.desc}</div>
                    <div className="mt-0.5 text-cyan-300">{help.actionLabel}</div>
                  </div>
                )}
              </div>
            </Html>
          </group>
        );
      })}

      {/* Core-to-agent smoked-glass + titanium conduits */}
      {coreCurves.map(({ id, curve }) => (
        <group key={id}>
          <mesh>
            <tubeGeometry args={[curve, 24, 0.048, 10, false]} />
            <meshPhysicalMaterial
              color="#1e293b"
              metalness={0.25}
              roughness={0.12}
              transparent
              opacity={0.32}
              depthWrite={false}
            />
          </mesh>
          <mesh>
            <tubeGeometry args={[curve, 24, 0.018, 8, false]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0ea5e9"
              emissiveIntensity={0.45}
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* Visible smoked-glass fiber-optic casings along all topology paths */}
      {Array.from(topologyRoutes.entries()).map(([key, { curve, active }]) => (
        <group key={key}>
          {/* Outer smoked-glass casing */}
          <mesh>
            <tubeGeometry args={[curve, 28, active ? 0.046 : 0.032, 8, false]} />
            <meshPhysicalMaterial
              color={active ? '#0e7490' : '#1e293b'}
              metalness={0.2}
              roughness={0.14}
              transparent
              opacity={active ? 0.45 : 0.24}
              depthWrite={false}
            />
          </mesh>
          {/* Inner fiber core */}
          <mesh>
            <tubeGeometry args={[curve, 28, active ? 0.016 : 0.009, 6, false]} />
            <meshStandardMaterial
              color={active ? '#22d3ee' : '#334155'}
              emissive={active ? '#22d3ee' : '#1e293b'}
              emissiveIntensity={active ? 1.15 : 0.2}
              transparent
              opacity={active ? 0.95 : 0.5}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* High-energy data pulses STRICTLY bound to live tool_call / crew.tool_step / workitem.* events */}
      {pulses.map((pulse) => {
        const key = `${pulse.fromAgentId}->${pulse.toTargetId}`;
        const entry = topologyRoutes.get(key);
        if (!entry) return null;
        return <PulseOrb key={pulse.id} curve={entry.curve} pulse={pulse} />;
      })}
    </group>
  );
}
