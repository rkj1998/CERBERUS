import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { commandActions, PERIPHERAL_NODES } from '../store/commandStore';
import type { ConduitPulse, ToolCallRecord } from '../types/cerberus';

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
    new THREE.Vector3(midX, 0.12, midZ),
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
  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 28, 0.032, 8, false), [curve]);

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
      trailMatRef.current.opacity = fade * 0.72;
    }
  });

  return (
    <group>
      {/* Transient floor-level energy path ONLY while live event is in flight */}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          ref={trailMatRef}
          color={pulse.color}
          emissive={pulse.color}
          emissiveIntensity={2.0}
          transparent
          opacity={0.7}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={orbRef}>
        <mesh>
          <sphereGeometry args={[0.1, 14, 14]} />
          <meshStandardMaterial
            color={pulse.color}
            emissive={pulse.color}
            emissiveIntensity={3.0}
            toneMapped={false}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.2, 12, 12]} />
          <meshStandardMaterial
            color={pulse.color}
            emissive={pulse.color}
            emissiveIntensity={1.5}
            transparent
            opacity={0.35}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/* Zero permanent spiderweb lines: peripheral pylons stand cleanly on the deck,
   and floor-level energy pulses appear strictly during live tool calls or team_dispatch handoffs. */
export function DataConduits({
  agentPositions,
  peripheralPositions,
  tools,
  pulses,
  isLightTheme = false,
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

  const activeTargets = useMemo(() => {
    const s = new Set<string>();
    for (const t of tools) {
      if (t.status === 'running') s.add(t.targetNodeId);
    }
    for (const p of pulses) {
      s.add(p.toTargetId);
    }
    return s;
  }, [tools, pulses]);

  const plinthColor = isLightTheme ? '#cbd5e1' : '#151e2e';
  const collarColor = isLightTheme ? '#94a3b8' : '#2d3b52';

  return (
    <group>
      {/* Clean peripheral capability relay pylons */}
      {PERIPHERAL_NODES.map((node) => {
        const pos = peripheralPositions[node.id];
        if (!pos) return null;
        const isLit = activeTargets.has(node.id);
        const accent =
          node.category === 'outbox' ? '#10b981' : node.category === 'mcp' ? '#8b5cf6' : '#0ea5e9';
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
            <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.56, 0.72, 0.24, 6]} />
              <meshStandardMaterial color={plinthColor} metalness={isLightTheme ? 0.35 : 0.85} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.42, 0.48, 0.14, 6]} />
              <meshStandardMaterial color={collarColor} metalness={isLightTheme ? 0.45 : 0.92} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.26, 0.37, 24]} />
              <meshStandardMaterial
                color={accent}
                emissive={accent}
                emissiveIntensity={isLit || isHovered ? 2.1 : 0.55}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0.68, 0]}>
              <cylinderGeometry args={[0.3, 0.34, 0.56, 6, 1, true]} />
              <meshPhysicalMaterial
                color={isLightTheme ? '#e0f2fe' : '#101c2d'}
                metalness={0.08}
                roughness={0.08}
                transmission={0.72}
                thickness={0.2}
                ior={1.45}
                transparent
                opacity={0.38}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0.68, 0]}>
              <octahedronGeometry args={[0.15, 0]} />
              <meshStandardMaterial
                color={accent}
                emissive={accent}
                emissiveIntensity={isLit || isHovered ? 2.2 : 0.5}
                toneMapped={false}
              />
            </mesh>
            <Html position={[0, 1.38, 0]} center distanceFactor={16} zIndexRange={[8, 0]}>
              <div className="pointer-events-none relative flex flex-col items-center">
                {isHovered && help && (
                  <div className="mb-1.5 w-52 rounded-lg border border-cyan-400/55 bg-[#09111f]/95 px-2.5 py-1.5 text-center font-mono text-[9.5px] text-slate-200 shadow-xl backdrop-blur-md">
                    <div className="text-slate-100">{help.desc}</div>
                    <div className="mt-0.5 text-[9px] font-semibold text-cyan-300">{help.actionLabel}</div>
                  </div>
                )}
                <div
                  className={`select-none whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] backdrop-blur-sm ${
                    isLit || isHovered
                      ? 'border-cyan-400/75 bg-[#0b1526]/92 text-cyan-200'
                      : isLightTheme
                        ? 'border-slate-400/70 bg-white/85 text-slate-700 shadow-sm'
                        : 'border-slate-700/70 bg-[#080c14]/80 text-slate-300'
                  }`}
                >
                  {node.label}
                </div>
              </div>
            </Html>
          </group>
        );
      })}

      {/* Live floor-level energy pulses ONLY during active tool calls / team_dispatch handoffs */}
      {pulses.map((pulse) => {
        const from = agentPositions[pulse.fromAgentId] || [0, 0, 0];
        const to =
          peripheralPositions[pulse.toTargetId] ||
          agentPositions[pulse.toTargetId] ||
          [0, 0, 0];
        if (from[0] === to[0] && from[2] === to[2]) return null;
        return <ActiveFloorPulse key={pulse.id} from={from} to={to} pulse={pulse} />;
      })}
    </group>
  );
}
