import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { AgentNode, AgentTransit, AgentVisualState } from '../types/cerberus';
import { resolveAvatarArchetype } from './avatarCatalog';
import { CrewAvatar } from './CrewAvatar';
import { getBrandMarkTexture, getProceduralSurfaces } from './textures';

function formatCtxCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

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

const COLOR_CYAN = new THREE.Color('#22d3ee');
const COLOR_EMERALD = new THREE.Color('#10b981');
const COLOR_AMBER = new THREE.Color('#f59e0b');
const COLOR_CRIMSON = new THREE.Color('#ef4444');
const COLOR_IDLE_EXEC = new THREE.Color('#38bdf8');
const COLOR_IDLE_SPEC = new THREE.Color('#64748b');
const _workColor = new THREE.Color();

/** Shared frosted-glass + brushed-slate cubicle walls with continuous LED edge accent trim */
function CubiclePartitionShell({
  width,
  depth,
  height,
  openFrontWidth,
  isLightTheme,
  edgeMatRef,
  isExecutive,
}: {
  width: number;
  depth: number;
  height: number;
  openFrontWidth: number;
  isLightTheme: boolean;
  edgeMatRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  isExecutive: boolean;
}) {
  const surfaces = useMemo(() => getProceduralSurfaces(), []);
  const wainscotH = 0.52;
  const glassH = height - wainscotH - 0.1;
  const glassY = wainscotH + glassH * 0.5;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const frontReturnW = Math.max(0.45, (width - openFrontWidth) * 0.5);

  const frameColor = isLightTheme ? '#64748b' : '#2b3648';
  const wainscotColor = isLightTheme ? '#cbd5e1' : '#151e2e';
  const floorPadColor = isLightTheme ? '#dde4ee' : '#111927';
  const glassColor = isLightTheme ? '#e0f2fe' : '#13263d';

  // Shared animated material instance so useFrame updates EVERY cubicle edge strip in one step
  const sharedEdgeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isExecutive ? '#38bdf8' : '#64748b',
        emissive: isExecutive ? '#38bdf8' : '#64748b',
        emissiveIntensity: isExecutive ? 0.45 : 0.28,
        roughness: 0.2,
        metalness: 0.3,
        toneMapped: false,
      }),
    [isExecutive]
  );

  // Bind the shared material into the parent's ref so useFrame animates EVERY edge strip in one step
  if (edgeMatRef && edgeMatRef.current !== sharedEdgeMat) {
    (edgeMatRef as React.MutableRefObject<THREE.MeshStandardMaterial | null>).current = sharedEdgeMat;
  }

  return (
    <group>
      {/* Clean low-profile architectural floor pad */}
      <mesh position={[0, 0.014, 0]} receiveShadow>
        <boxGeometry args={[width, 0.028, depth]} />
        <meshStandardMaterial
          color={floorPadColor}
          metalness={isLightTheme ? 0.14 : 0.65}
          roughness={isLightTheme ? 0.68 : 0.52}
          roughnessMap={surfaces.brushedRoughnessMap}
        />
      </mesh>

      {/* BACK WALL (-Z) */}
      <group position={[0, 0, -halfD]}>
        <mesh position={[0, wainscotH * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, wainscotH, 0.12]} />
          <meshStandardMaterial color={wainscotColor} metalness={isLightTheme ? 0.2 : 0.72} roughness={0.45} />
        </mesh>
        <mesh position={[0, glassY, 0]}>
          <boxGeometry args={[width - 0.16, glassH, 0.04]} />
          <meshPhysicalMaterial
            color={glassColor}
            metalness={0.04}
            roughness={0.22}
            transmission={0.62}
            thickness={0.14}
            ior={1.45}
            transparent
            opacity={0.38}
            depthWrite={false}
          />
        </mesh>
        {/* Top slate rail */}
        <mesh position={[0, height, 0]}>
          <boxGeometry args={[width + 0.04, 0.06, 0.12]} />
          <meshStandardMaterial color={frameColor} metalness={0.85} roughness={0.26} />
        </mesh>
        {/* Top LED Rim Accent Strip */}
        <mesh position={[0, height + 0.034, 0]} material={sharedEdgeMat}>
          <boxGeometry args={[width - 0.08, 0.026, 0.05]} />
        </mesh>
        {/* Inner baseboard LED Accent Strip */}
        <mesh position={[0, 0.055, 0.068]} material={sharedEdgeMat}>
          <boxGeometry args={[width - 0.16, 0.022, 0.018]} />
        </mesh>
      </group>

      {/* LEFT & RIGHT FROSTED GLASS SIDE WALLS (±X) */}
      {[-halfW, halfW].map((sx, idx) => {
        const inward = idx === 0 ? 1 : -1;
        return (
          <group key={idx} position={[sx, 0, 0]}>
            <mesh position={[0, wainscotH * 0.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.12, wainscotH, depth]} />
              <meshStandardMaterial color={wainscotColor} metalness={isLightTheme ? 0.2 : 0.72} roughness={0.45} />
            </mesh>
            <mesh position={[0, glassY, 0]}>
              <boxGeometry args={[0.04, glassH, depth - 0.16]} />
              <meshPhysicalMaterial
                color={glassColor}
                metalness={0.04}
                roughness={0.22}
                transmission={0.62}
                thickness={0.14}
                ior={1.45}
                transparent
                opacity={0.36}
                depthWrite={false}
              />
            </mesh>
            {/* Top rail */}
            <mesh position={[0, height, 0]}>
              <boxGeometry args={[0.12, 0.06, depth + 0.04]} />
              <meshStandardMaterial color={frameColor} metalness={0.85} roughness={0.26} />
            </mesh>
            {/* Top LED Rim Accent Strip */}
            <mesh position={[0, height + 0.034, 0]} material={sharedEdgeMat}>
              <boxGeometry args={[0.05, 0.026, depth - 0.08]} />
            </mesh>
            {/* Inner baseboard LED Strip */}
            <mesh position={[inward * 0.068, 0.055, 0]} material={sharedEdgeMat}>
              <boxGeometry args={[0.018, 0.022, depth - 0.18]} />
            </mesh>
          </group>
        );
      })}

      {/* FRONT ARCHITECTURAL RETURN FINS framing the wide open entrance (+Z) */}
      {[-1, 1].map((side) => {
        const rx = side * (halfW - frontReturnW * 0.5);
        const postX = side * (halfW - frontReturnW);
        return (
          <group key={side}>
            <mesh position={[rx, wainscotH * 0.5, halfD]} castShadow receiveShadow>
              <boxGeometry args={[frontReturnW, wainscotH, 0.12]} />
              <meshStandardMaterial color={wainscotColor} metalness={isLightTheme ? 0.2 : 0.72} roughness={0.45} />
            </mesh>
            <mesh position={[rx, glassY, halfD]}>
              <boxGeometry args={[Math.max(0.2, frontReturnW - 0.1), glassH, 0.04]} />
              <meshPhysicalMaterial
                color={glassColor}
                metalness={0.04}
                roughness={0.22}
                transmission={0.62}
                thickness={0.14}
                ior={1.45}
                transparent
                opacity={0.34}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[rx, height, halfD]}>
              <boxGeometry args={[frontReturnW + 0.04, 0.06, 0.12]} />
              <meshStandardMaterial color={frameColor} metalness={0.85} roughness={0.26} />
            </mesh>
            <mesh position={[rx, height + 0.034, halfD]} material={sharedEdgeMat}>
              <boxGeometry args={[frontReturnW - 0.04, 0.026, 0.05]} />
            </mesh>
            {/* Entrance Mullion Post + Vertical LED Edge Accent */}
            <mesh position={[postX, height * 0.5, halfD]} castShadow>
              <boxGeometry args={[0.09, height, 0.11]} />
              <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.24} />
            </mesh>
            <mesh position={[postX, height * 0.5, halfD + 0.06]} material={sharedEdgeMat}>
              <boxGeometry args={[0.026, height - 0.12, 0.018]} />
            </mesh>
          </group>
        );
      })}

      {/* 4 Architectural Corner Posts */}
      {[
        [-halfW, -halfD],
        [halfW, -halfD],
        [-halfW, halfD],
        [halfW, halfD],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, height * 0.5, cz]} castShadow>
          <boxGeometry args={[0.14, height + 0.04, 0.14]} />
          <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.24} />
        </mesh>
      ))}

      {/* Subtle Open Entrance Floor Threshold Accent Bar */}
      <mesh position={[0, 0.03, halfD]} material={sharedEdgeMat}>
        <boxGeometry args={[openFrontWidth - 0.18, 0.012, 0.045]} />
      </mesh>
    </group>
  );
}

/** Spacious L-Shaped Executive Command Desk + Dual Monitors for OVERSEER */
function ExecutiveCommandDesk({
  isLightTheme,
  isActive,
  isApproval,
}: {
  isLightTheme: boolean;
  isActive: boolean;
  isApproval: boolean;
}) {
  const deskTop = isLightTheme ? '#ccb596' : '#242e3f';
  const frame = isLightTheme ? '#475569' : '#182130';
  const screenColor = isApproval ? '#f59e0b' : isActive ? '#22d3ee' : '#38bdf8';
  const screenIntensity = isActive || isApproval ? 1.35 : 0.72;

  return (
    <group position={[0, 0, -0.05]}>
      {/* Main front desk slab */}
      <mesh position={[-0.12, 0.76, 0.15]} castShadow receiveShadow>
        <boxGeometry args={[2.35, 0.075, 0.84]} />
        <meshStandardMaterial color={deskTop} roughness={0.42} metalness={isLightTheme ? 0.08 : 0.35} />
      </mesh>
      {/* Right L-return wing */}
      <mesh position={[0.92, 0.76, -0.52]} castShadow receiveShadow>
        <boxGeometry args={[0.76, 0.075, 1.25]} />
        <meshStandardMaterial color={deskTop} roughness={0.42} metalness={isLightTheme ? 0.08 : 0.35} />
      </mesh>
      {/* Front architectural modesty panel */}
      <mesh position={[-0.12, 0.42, 0.52]} castShadow receiveShadow>
        <boxGeometry args={[2.22, 0.62, 0.05]} />
        <meshStandardMaterial color={frame} metalness={0.78} roughness={0.34} />
      </mesh>
      {/* Brushed steel legs */}
      {[
        [-1.22, 0.37, 0.15, 0.08, 0.74, 0.76],
        [1.22, 0.37, 0.15, 0.08, 0.74, 0.76],
        [0.92, 0.37, -1.08, 0.7, 0.74, 0.08],
      ].map(([x, y, z, w, h, d], i) => (
        <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={frame} metalness={0.86} roughness={0.26} />
        </mesh>
      ))}
      {/* Leather/matte desk mat */}
      <mesh position={[-0.18, 0.802, -0.06]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.05, 0.34]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>
      {/* Dual Curved Ultrawide Executive Monitors (angled toward the Overseer seated at z = -0.82) */}
      {[
        [-0.56, 1.09, 0.28, -0.18],
        [0.18, 1.09, 0.28, 0.18],
      ].map(([mx, my, mz, ry], idx) => (
        <group key={idx} position={[mx, my, mz]} rotation={[0, ry + Math.PI, 0]}>
          <mesh position={[0, -0.17, -0.03]}>
            <boxGeometry args={[0.06, 0.28, 0.05]} />
            <meshStandardMaterial color="#1e293b" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.72, 0.38, 0.032]} />
            <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Screen facing Overseer */}
          <mesh position={[0, 0, 0.019]}>
            <planeGeometry args={[0.66, 0.32]} />
            <meshStandardMaterial
              color={idx === 0 ? screenColor : '#f59e0b'}
              emissive={idx === 0 ? screenColor : '#f59e0b'}
              emissiveIntensity={screenIntensity}
              toneMapped={false}
            />
          </mesh>
          {/* Subtle aluminum back accent strip visible from front entrance */}
          <mesh position={[0, 0, -0.019]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.42, 0.025]} />
            <meshStandardMaterial color={screenColor} emissive={screenColor} emissiveIntensity={0.85} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* Side console tablet on L-return */}
      <group position={[0.92, 0.85, -0.58]} rotation={[-0.45, -Math.PI / 2, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.48, 0.3, 0.025]} />
          <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0, 0.015]}>
          <planeGeometry args={[0.42, 0.24]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={isActive ? 1.15 : 0.48} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Sleek Specialist Workstation Desk inside each Department Cubicle */
function SpecialistDesk({
  isLightTheme,
  isActive,
  isApproval,
}: {
  isLightTheme: boolean;
  isActive: boolean;
  isApproval: boolean;
}) {
  const deskTop = isLightTheme ? '#d2be9e' : '#242f42';
  const frame = isLightTheme ? '#475569' : '#1b2434';
  const screenColor = isApproval ? '#f59e0b' : isActive ? '#22d3ee' : '#38bdf8';
  const screenIntensity = isActive || isApproval ? 1.3 : 0.68;

  return (
    <group position={[0, 0, 0.16]}>
      <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.76, 0.065, 0.78]} />
        <meshStandardMaterial color={deskTop} roughness={0.44} metalness={isLightTheme ? 0.08 : 0.36} />
      </mesh>
      <mesh position={[-0.8, 0.37, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.07, 0.74, 0.7]} />
        <meshStandardMaterial color={frame} metalness={0.85} roughness={0.26} />
      </mesh>
      <mesh position={[0.8, 0.37, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.07, 0.74, 0.7]} />
        <meshStandardMaterial color={frame} metalness={0.85} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.42, 0.35]} receiveShadow>
        <boxGeometry args={[1.56, 0.56, 0.04]} />
        <meshStandardMaterial color={frame} metalness={0.76} roughness={0.34} />
      </mesh>
      {/* Dual monitors facing specialist seated at z = -0.56 */}
      {[-0.36, 0.36].map((mx, idx) => (
        <group key={idx} position={[mx, 1.07, 0.18]} rotation={[0, (idx === 0 ? -0.15 : 0.15) + Math.PI, 0]}>
          <mesh position={[0, -0.16, -0.02]}>
            <boxGeometry args={[0.05, 0.25, 0.04]} />
            <meshStandardMaterial color="#1e293b" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.58, 0.34, 0.028]} />
            <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.52, 0.28]} />
            <meshStandardMaterial
              color={idx === 0 ? screenColor : '#f59e0b'}
              emissive={idx === 0 ? screenColor : '#f59e0b'}
              emissiveIntensity={screenIntensity}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.798, -0.12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.74, 0.26]} />
        <meshStandardMaterial color="#111827" roughness={0.85} />
      </mesh>
    </group>
  );
}

/** Cleanly inlaid CEREBERUS emblem on the Central Executive Cubicle floor */
function ExecutiveFloorCrest({ isLightTheme }: { isLightTheme: boolean }) {
  const brandTex = useMemo(() => getBrandMarkTexture(), []);
  return (
    <group position={[0, 0.032, 1.38]}>
      {/* Subtle architectural dark-glass inlay frame */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.56, 1.56]} />
        <meshStandardMaterial
          color={isLightTheme ? '#1e293b' : '#08101c'}
          metalness={0.6}
          roughness={0.35}
          transparent
          opacity={isLightTheme ? 0.22 : 0.65}
        />
      </mesh>
      {/* Crisp inlaid CEREBERUS hound crest */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.32, 1.32]} />
        <meshBasicMaterial map={brandTex} transparent opacity={0.94} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function AgentPod({
  agent,
  position,
  selected,
  isLightTheme = false,
  transit,
  transitTargetPos,
  onSelect,
}: AgentPodProps) {
  const store = useCommandStore();
  const edgeMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const isExecutive = agent.agentId === 'agent';
  const isActive = agent.visualState === 'streaming';
  const isApproval = agent.visualState === 'approval';

  // Specialist cubicles face cleanly toward the Central Executive Cubicle; Overseer faces +Z (front camera)
  const cubicleYaw = useMemo(() => {
    if (isExecutive) return 0;
    if (Math.abs(position[0]) < 0.1 && Math.abs(position[2]) < 0.1) return 0;
    return Math.atan2(-position[0], -position[2]);
  }, [isExecutive, position[0], position[2]]);

  // Rotate local seat offset [lx, lz] into world-aligned group space so CrewAvatar transit math stays exact
  const localSeat = isExecutive ? [-0.18, -0.78] : [0, -0.58];
  const worldSeatOffset = useMemo<[number, number]>(() => {
    const cos = Math.cos(cubicleYaw);
    const sin = Math.sin(cubicleYaw);
    return [
      localSeat[0] * cos + localSeat[1] * sin,
      -localSeat[0] * sin + localSeat[1] * cos,
    ];
  }, [cubicleYaw, localSeat[0], localSeat[1]]);

  // Animate Cubicle Rim & Partition Edge Accent Lighting based on live agent state
  useFrame((state) => {
    const mat = edgeMatRef.current;
    if (!mat) return;
    const t = state.clock.elapsedTime;
    if (agent.visualState === 'streaming') {
      const mix = 0.5 + 0.5 * Math.sin(t * 2.4 + position[0] * 0.4);
      _workColor.copy(COLOR_CYAN).lerp(COLOR_EMERALD, mix);
      mat.color.copy(_workColor);
      mat.emissive.copy(_workColor);
      mat.emissiveIntensity = 1.4 + Math.sin(t * 4.2 + position[2] * 0.3) * 0.55;
    } else if (agent.visualState === 'approval') {
      mat.color.copy(COLOR_AMBER);
      mat.emissive.copy(COLOR_AMBER);
      mat.emissiveIntensity = 1.45 + Math.sin(t * 5.8) * 0.65;
    } else if (agent.visualState === 'error') {
      mat.color.copy(COLOR_CRIMSON);
      mat.emissive.copy(COLOR_CRIMSON);
      mat.emissiveIntensity = 1.8;
    } else {
      const baseCol = selected || isExecutive ? COLOR_IDLE_EXEC : COLOR_IDLE_SPEC;
      mat.color.copy(baseCol);
      mat.emissive.copy(baseCol);
      mat.emissiveIntensity = selected ? 0.85 : isExecutive ? 0.45 : 0.26;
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
      {/* Rotated Architectural Cubicle Enclosure + Workstation Desk */}
      <group rotation={[0, cubicleYaw, 0]}>
        {isExecutive ? (
          <>
            <CubiclePartitionShell
              width={4.8}
              depth={4.4}
              height={1.96}
              openFrontWidth={2.75}
              isLightTheme={isLightTheme}
              edgeMatRef={edgeMatRef}
              isExecutive
            />
            <ExecutiveCommandDesk
              isLightTheme={isLightTheme}
              isActive={isActive}
              isApproval={isApproval}
            />
            <ExecutiveFloorCrest isLightTheme={isLightTheme} />
          </>
        ) : (
          <>
            <CubiclePartitionShell
              width={3.35}
              depth={3.05}
              height={1.76}
              openFrontWidth={2.05}
              isLightTheme={isLightTheme}
              edgeMatRef={edgeMatRef}
              isExecutive={false}
            />
            <SpecialistDesk
              isLightTheme={isLightTheme}
              isActive={isActive}
              isApproval={isApproval}
            />
          </>
        )}
      </group>

      {/* Stylized articulated 3D crew avatar seated cleanly behind the cubicle desk */}
      <CrewAvatar
        agentId={agent.agentId}
        avatarId={agent.avatarId}
        avatarColor={agent.avatarColor}
        homePos={position}
        visualState={agent.visualState}
        lastCompletedAt={agent.lastCompletedAt}
        transit={transit}
        targetPos={transitTargetPos}
        seatOffset={worldSeatOffset}
        seatRotationY={cubicleYaw}
      />

      {/* Crisp High-Contrast Floating Workstation Nameplate (strictly beneath HUD drawers) */}
      <Html position={[0, isExecutive ? 2.48 : 2.28, 0]} center distanceFactor={15} zIndexRange={[8, 0]}>
        {(() => {
          const arch = resolveAvatarArchetype(agent.avatarId, agent.agentId);
          const st = statusDisplayLabel(agent.visualState);
          const rolePill = isExecutive
            ? 'EXECUTIVE HUB'
            : (agent.role ? agent.role.split(/\s+/)[0] : arch.label).toUpperCase();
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
                      : isExecutive
                        ? 'bg-cyan-500/25 text-cyan-200'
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
                <span
                  className={`font-semibold ${
                    isLightTheme && !selected && agent.visualState === 'idle' ? 'text-slate-600' : st.textClass
                  }`}
                >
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
