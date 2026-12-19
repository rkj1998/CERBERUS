import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { AgentNode, AgentTransit, AgentVisualState } from '../types/cerberus';
import { resolveAvatarArchetype } from './avatarCatalog';
import { CrewAvatar } from './CrewAvatar';
import {
  getBotanicalLeafTextures,
  getBrandMarkTexture,
  getMonitorScreenTextures,
  getProceduralSurfaces,
  getWoodSlatTexture,
} from './textures';
import {
  buildWalkwayPath,
  getBayYaw,
  getOutboxNavPoints,
  getWorkstationNavPoints,
  samplePolyline,
} from './navigation';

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
  loungeSeatIndex?: number;
  showAgentBadges?: boolean;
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

/** Allow ONLY real inter-agent handoffs and outbox deliveries; reject tool/peripheral waypoints */
function isMeaningfulCorridorTransit(
  agentId: string,
  transit: AgentTransit | undefined,
  homePos: [number, number, number],
  targetPos: [number, number, number] | undefined
): boolean {
  if (!transit || !targetPos) return false;
  const tid = String(transit.targetNodeId || '').trim().toLowerCase();
  if (!tid) return false;
  if (tid === 'outbox:handoff') return true;
  if (
    tid.startsWith('tool:') ||
    tid.startsWith('mcp:') ||
    tid.startsWith('cap') ||
    tid.startsWith('pylon') ||
    tid.startsWith('cylinder') ||
    tid.startsWith('peripheral')
  ) {
    return false;
  }
  if (tid === agentId.toLowerCase()) return false;
  const dx = targetPos[0] - homePos[0];
  const dz = targetPos[2] - homePos[2];
  return Math.hypot(dx, dz) > 0.5;
}

/** Physical 3D dossier/file-folder handoff animation following the orthogonal walkway grid */
function DossierHandoffRunner({
  isExecutive,
  homePos,
  targetPos,
  transit,
}: {
  isExecutive: boolean;
  homePos: [number, number, number];
  targetPos: [number, number, number];
  transit: AgentTransit;
}) {
  const folderRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const startedAtRef = useRef<number>(performance.now());
  const lastKeyRef = useRef<string>('');

  const key = `${targetPos[0].toFixed(2)},${targetPos[2].toFixed(2)},${String(transit.id ?? '')}`;
  if (lastKeyRef.current !== key) {
    lastKeyRef.current = key;
    startedAtRef.current = performance.now();
  }

  const durationMs = transit.durationMs ?? 3200;
  const isOutbox = transit.targetNodeId === 'outbox:handoff';

  const { localPath, doorwayLocalX, doorwayLocalZ } = useMemo(() => {
    const fromNav = getWorkstationNavPoints(isExecutive, homePos);
    const toNav = isOutbox ? getOutboxNavPoints() : getWorkstationNavPoints(false, targetPos);
    const worldPts = buildWalkwayPath(fromNav, toNav, 'seat-to-doorway');
    const localPts = worldPts.map(([wx, wz]): [number, number] => [wx - homePos[0], wz - homePos[2]]);
    const last = localPts[localPts.length - 1] || [0, 0];
    return { localPath: localPts, doorwayLocalX: last[0], doorwayLocalZ: last[1] };
  }, [isExecutive, isOutbox, homePos[0], homePos[2], targetPos[0], targetPos[2]]);

  useFrame((state) => {
    const elapsed = performance.now() - startedAtRef.current;
    const t = Math.min(1, Math.max(0, elapsed / durationMs));

    if (folderRef.current) {
      if (t <= 0.44) {
        const p = t / 0.44;
        const ease = p * p * (3 - 2 * p);
        const s = samplePolyline(localPath, ease);
        folderRef.current.visible = true;
        folderRef.current.position.set(
          s.x,
          0.94 + Math.abs(Math.sin(p * Math.PI * 6)) * 0.035,
          s.z
        );
        folderRef.current.rotation.set(0.12, s.yaw, 0.06 * Math.sin(p * Math.PI * 6));
        folderRef.current.scale.setScalar(1);
      } else if (t <= 0.64) {
        const p = (t - 0.44) / 0.2;
        folderRef.current.visible = p < 0.85;
        folderRef.current.position.set(doorwayLocalX, 0.96 + Math.sin(p * Math.PI) * 0.08, doorwayLocalZ);
        folderRef.current.rotation.set(0.05, p * 0.35, 0);
        folderRef.current.scale.setScalar(Math.max(0.01, 1 - p * 0.9));
      } else {
        folderRef.current.visible = false;
      }
    }

    if (ringRef.current && ringMatRef.current) {
      if (t >= 0.4 && t <= 0.78) {
        const p = (t - 0.4) / 0.38;
        ringRef.current.visible = true;
        const scale = 0.45 + p * 1.15;
        ringRef.current.scale.set(scale, scale, 1);
        ringMatRef.current.opacity = (1 - p) * 0.85;
        ringMatRef.current.emissiveIntensity = 1.6 + Math.sin(state.clock.elapsedTime * 8) * 0.3;
      } else {
        ringRef.current.visible = false;
      }
    }
  });

  const folderColor = isOutbox ? '#10b981' : '#22d3ee';

  return (
    <group>
      {/* Glowing 3D Dossier / File-Folder carried along the corridor */}
      <group ref={folderRef} visible={false}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.31, 0.042]} />
          <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.3} />
        </mesh>
        <mesh position={[-0.115, 0, 0]}>
          <boxGeometry args={[0.022, 0.315, 0.048]} />
          <meshStandardMaterial color={folderColor} emissive={folderColor} emissiveIntensity={1.65} toneMapped={false} />
        </mesh>
        <mesh position={[0.04, 0.165, 0]}>
          <boxGeometry args={[0.12, 0.028, 0.03]} />
          <meshStandardMaterial color={folderColor} emissive={folderColor} emissiveIntensity={1.35} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.023]}>
          <planeGeometry args={[0.17, 0.22]} />
          <meshStandardMaterial color={folderColor} emissive={folderColor} emissiveIntensity={0.85} toneMapped={false} />
        </mesh>
      </group>

      {/* Subtle doorway transfer ring pulse */}
      <mesh ref={ringRef} position={[doorwayLocalX, 0.04, doorwayLocalZ]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.38, 0.52, 28]} />
        <meshStandardMaterial
          ref={ringMatRef}
          color={folderColor}
          emissive={folderColor}
          emissiveIntensity={1.6}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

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

  // Shared animated material instance so useFrame updates EVERY cubicle trim strip in one step
  const sharedEdgeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isExecutive ? '#38bdf8' : '#64748b',
        emissive: isExecutive ? '#38bdf8' : '#64748b',
        emissiveIntensity: isExecutive ? 0.18 : 0.1,
        roughness: 0.34,
        metalness: 0.45,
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
        {/* Refined Top Architectural Accent Trim */}
        <mesh position={[0, height + 0.032, 0]} material={sharedEdgeMat}>
          <boxGeometry args={[width - 0.12, 0.014, 0.028]} />
        </mesh>
        {/* Subtle Inner Baseboard Accent Trim */}
        <mesh position={[0, 0.05, 0.064]} material={sharedEdgeMat}>
          <boxGeometry args={[width - 0.2, 0.012, 0.012]} />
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
            {/* Refined Top Architectural Accent Trim */}
            <mesh position={[0, height + 0.032, 0]} material={sharedEdgeMat}>
              <boxGeometry args={[0.028, 0.014, depth - 0.12]} />
            </mesh>
            {/* Subtle Inner Baseboard Trim */}
            <mesh position={[inward * 0.064, 0.05, 0]} material={sharedEdgeMat}>
              <boxGeometry args={[0.012, 0.012, depth - 0.22]} />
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
            <mesh position={[rx, height + 0.032, halfD]} material={sharedEdgeMat}>
              <boxGeometry args={[frontReturnW - 0.08, 0.014, 0.028]} />
            </mesh>
            {/* Entrance Mullion Post + Refined Vertical Accent Trim */}
            <mesh position={[postX, height * 0.5, halfD]} castShadow>
              <boxGeometry args={[0.09, height, 0.11]} />
              <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.24} />
            </mesh>
            <mesh position={[postX, height * 0.5, halfD + 0.058]} material={sharedEdgeMat}>
              <boxGeometry args={[0.014, height - 0.16, 0.012]} />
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
        <boxGeometry args={[openFrontWidth - 0.24, 0.008, 0.028]} />
      </mesh>

      {/* Glowing Perimeter Floor Border Strips framing the entire bay */}
      <mesh position={[0, 0.032, -halfD + 0.08]} rotation={[-Math.PI / 2, 0, 0]} material={sharedEdgeMat}>
        <planeGeometry args={[width - 0.12, 0.055]} />
      </mesh>
      <mesh position={[0, 0.032, halfD - 0.08]} rotation={[-Math.PI / 2, 0, 0]} material={sharedEdgeMat}>
        <planeGeometry args={[width - 0.12, 0.055]} />
      </mesh>
      <mesh position={[-halfW + 0.08, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]} material={sharedEdgeMat}>
        <planeGeometry args={[0.055, depth - 0.12]} />
      </mesh>
      <mesh position={[halfW - 0.08, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]} material={sharedEdgeMat}>
        <planeGeometry args={[0.055, depth - 0.12]} />
      </mesh>
    </group>
  );
}

/** Sleek overhead architectural pendant bar lamp casting a soft downward light pool onto the desk & avatar */
function CubicleOverheadLamp({
  isExecutive,
  isLightTheme,
  visualState,
}: {
  isExecutive: boolean;
  isLightTheme: boolean;
  visualState: AgentVisualState;
}) {
  const pointLightRef = useRef<THREE.PointLight>(null);
  const diffuserMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const poolMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const barLength = isExecutive ? 2.15 : 1.55;
  const lampY = isExecutive ? 2.66 : 2.42;
  const lampZ = isExecutive ? -0.22 : -0.14;
  const rodHeight = 0.56;
  const rodX = barLength * 0.34;
  const housingColor = isLightTheme ? '#475569' : '#1e293b';

  const targetColor = useMemo(() => new THREE.Color(), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const isWorking = visualState === 'streaming';
    const isApproval = visualState === 'approval';
    const isError = visualState === 'error';

    let targetIntensity = 0;
    let targetEmissive = 0.08;
    let targetPoolOpacity = 0;

    if (isWorking) {
      targetColor.set('#e0f7ff');
      targetIntensity = (isExecutive ? 3.0 : 2.3) + Math.sin(t * 2.6) * 0.18;
      targetEmissive = 1.85 + Math.sin(t * 2.6) * 0.12;
      targetPoolOpacity = 0.11;
    } else if (isApproval) {
      targetColor.set('#fbbf24');
      targetIntensity = (isExecutive ? 2.4 : 2.0) + Math.sin(t * 4.5) * 0.45;
      targetEmissive = 1.65 + Math.sin(t * 4.5) * 0.25;
      targetPoolOpacity = 0.12;
    } else if (isError) {
      targetColor.set('#f87171');
      targetIntensity = isExecutive ? 2.0 : 1.55;
      targetEmissive = 1.4;
      targetPoolOpacity = 0.09;
    } else {
      targetColor.set(isLightTheme ? '#94a3b8' : '#64748b');
    }

    if (pointLightRef.current) {
      pointLightRef.current.color.lerp(targetColor, 0.12);
      pointLightRef.current.intensity = THREE.MathUtils.lerp(pointLightRef.current.intensity, targetIntensity, 0.12);
      pointLightRef.current.visible = pointLightRef.current.intensity > 0.02;
    }
    if (diffuserMatRef.current) {
      diffuserMatRef.current.color.lerp(targetColor, 0.12);
      diffuserMatRef.current.emissive.lerp(targetColor, 0.12);
      diffuserMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        diffuserMatRef.current.emissiveIntensity,
        targetEmissive,
        0.12
      );
    }
    if (poolMatRef.current) {
      poolMatRef.current.color.lerp(targetColor, 0.12);
      poolMatRef.current.opacity = THREE.MathUtils.lerp(poolMatRef.current.opacity, targetPoolOpacity, 0.12);
    }
  });

  return (
    <group>
      <group position={[0, lampY, lampZ]}>
        {/* Twin slender brushed-metal suspension rods */}
        {[-rodX, rodX].map((rx, idx) => (
          <group key={idx} position={[rx, rodHeight * 0.5, 0]}>
            <mesh>
              <cylinderGeometry args={[0.012, 0.012, rodHeight, 8]} />
              <meshStandardMaterial color={housingColor} metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[0, rodHeight * 0.5, 0]}>
              <cylinderGeometry args={[0.036, 0.036, 0.025, 10]} />
              <meshStandardMaterial color={housingColor} metalness={0.88} roughness={0.26} />
            </mesh>
          </group>
        ))}

        {/* Sleek anodized pendant bar housing */}
        <mesh castShadow>
          <boxGeometry args={[barLength, 0.055, 0.13]} />
          <meshStandardMaterial color={housingColor} metalness={0.88} roughness={0.24} />
        </mesh>
        {/* Top architectural trim bevel */}
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[barLength - 0.08, 0.012, 0.09]} />
          <meshStandardMaterial color={isLightTheme ? '#94a3b8' : '#334155'} metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Downward recessed glowing diffuser lens */}
        <mesh position={[0, -0.029, 0]}>
          <boxGeometry args={[barLength - 0.1, 0.01, 0.085]} />
          <meshStandardMaterial
            ref={diffuserMatRef}
            color="#fffbeb"
            emissive="#fffbeb"
            emissiveIntensity={0.6}
            toneMapped={false}
          />
        </mesh>

        {/* Downward light pool casting onto desk, monitors & seated avatar */}
        <pointLight
          ref={pointLightRef}
          position={[0, -0.18, 0]}
          color="#fffbeb"
          intensity={isExecutive ? 1.15 : 0.9}
          distance={isExecutive ? 5.2 : 4.1}
          decay={1.85}
        />
      </group>

      {/* Subtle soft light pool halo on the cubicle floor around the desk/seat */}
      <mesh position={[0, 0.031, lampZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[isExecutive ? 1.65 : 1.18, 28]} />
        <meshBasicMaterial
          ref={poolMatRef}
          color="#fffbeb"
          transparent
          opacity={0.035}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Curved 3-segment monitor with live dynamic CanvasTexture code/telemetry/charts screen visuals */
function CurvedMonitorAssembly({
  width,
  height,
  screenColor,
  baseIntensity,
  isActive,
  isApproval,
  screenVariant = 'code',
  phaseOffset = 0,
}: {
  width: number;
  height: number;
  screenColor: string;
  baseIntensity: number;
  isActive: boolean;
  isApproval: boolean;
  screenVariant?: 'code' | 'telemetry' | 'charts';
  phaseOffset?: number;
}) {
  const screenTextures = useMemo(() => getMonitorScreenTextures(), []);
  const tex = screenTextures[screenVariant];
  const centerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const leftMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime + phaseOffset;
    const pulse = isActive
      ? 0.14 * Math.sin(t * 3.1)
      : isApproval
        ? 0.2 * Math.sin(t * 4.4)
        : 0.03 * Math.sin(t * 1.2);
    const val = Math.max(0.08, baseIntensity + pulse);
    if (centerMatRef.current) centerMatRef.current.emissiveIntensity = val;
    if (leftMatRef.current) leftMatRef.current.emissiveIntensity = val * 0.92;
    if (rightMatRef.current) rightMatRef.current.emissiveIntensity = val * 0.92;
  });

  const centerW = width * 0.48;
  const wingW = width * 0.28;
  const wingAngle = 0.22;
  const wingOffsetX = centerW * 0.5 + (wingW * 0.5) * Math.cos(wingAngle) - 0.01;
  const wingOffsetZ = (wingW * 0.5) * Math.sin(wingAngle);
  const useTint = isActive ? '#e0f7ff' : screenColor;

  return (
    <group>
      {/* Articulated monitor arm & base */}
      <mesh position={[0, -height * 0.52, -0.04]}>
        <boxGeometry args={[0.05, height * 0.72, 0.045]} />
        <meshStandardMaterial color="#1e293b" metalness={0.88} roughness={0.22} />
      </mesh>
      <RoundedBox position={[0, -height * 0.86, -0.02]} args={[0.17, 0.022, 0.13]} radius={0.006} smoothness={2}>
        <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.24} />
      </RoundedBox>

      {/* Center panel */}
      <RoundedBox args={[centerW, height, 0.028]} radius={0.006} smoothness={2} castShadow>
        <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.22} />
      </RoundedBox>
      <mesh position={[0, 0, 0.016]}>
        <planeGeometry args={[centerW - 0.026, height - 0.036]} />
        <meshStandardMaterial
          ref={centerMatRef}
          map={tex}
          emissiveMap={tex}
          color={useTint}
          emissive={useTint}
          emissiveIntensity={baseIntensity}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>

      {/* Left curved wing */}
      <group position={[-wingOffsetX, 0, wingOffsetZ]} rotation={[0, wingAngle, 0]}>
        <RoundedBox args={[wingW, height, 0.028]} radius={0.006} smoothness={2} castShadow>
          <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.22} />
        </RoundedBox>
        <mesh position={[0, 0, 0.016]}>
          <planeGeometry args={[wingW - 0.02, height - 0.036]} />
          <meshStandardMaterial
            ref={leftMatRef}
            map={tex}
            emissiveMap={tex}
            color={useTint}
            emissive={useTint}
            emissiveIntensity={baseIntensity * 0.92}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Right curved wing */}
      <group position={[wingOffsetX, 0, wingOffsetZ]} rotation={[0, -wingAngle, 0]}>
        <RoundedBox args={[wingW, height, 0.028]} radius={0.006} smoothness={2} castShadow>
          <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.22} />
        </RoundedBox>
        <mesh position={[0, 0, 0.016]}>
          <planeGeometry args={[wingW - 0.02, height - 0.036]} />
          <meshStandardMaterial
            ref={rightMatRef}
            map={tex}
            emissiveMap={tex}
            color={useTint}
            emissive={useTint}
            emissiveIntensity={baseIntensity * 0.92}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Grounded low-profile mechanical keyboard and curved ergonomic mouse */
function KeyboardAndMouseProps({
  position,
  isLightTheme,
  accentColor,
}: {
  position: [number, number, number];
  isLightTheme: boolean;
  accentColor: string;
}) {
  const chassis = isLightTheme ? '#334155' : '#182130';
  const keycap = isLightTheme ? '#475569' : '#263245';
  return (
    <group position={position}>
      {/* Low-profile keyboard chassis */}
      <RoundedBox position={[-0.08, 0.012, 0]} args={[0.42, 0.022, 0.145]} radius={0.006} smoothness={2} castShadow>
        <meshStandardMaterial color={chassis} metalness={0.62} roughness={0.38} />
      </RoundedBox>
      {/* Subtle keycap deck */}
      <mesh position={[-0.08, 0.024, 0]}>
        <boxGeometry args={[0.385, 0.008, 0.115]} />
        <meshStandardMaterial color={keycap} roughness={0.72} metalness={0.1} />
      </mesh>
      {/* Subtle front accent strip on keyboard */}
      <mesh position={[-0.08, 0.014, -0.074]}>
        <boxGeometry args={[0.26, 0.005, 0.004]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.45} toneMapped={false} />
      </mesh>
      {/* Sculpted ergonomic mouse */}
      <mesh position={[0.24, 0.012, 0]} scale={[0.72, 0.52, 1.15]} castShadow>
        <sphereGeometry args={[0.042, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
        <meshStandardMaterial color={chassis} roughness={0.34} metalness={0.45} />
      </mesh>
    </group>
  );
}

/** Grounded desk task lamp, coffee mug, and under-desk cable tray props */
function DeskTaskLamp({
  position,
  isLightTheme,
  isActive,
}: {
  position: [number, number, number];
  isLightTheme: boolean;
  isActive: boolean;
}) {
  const metal = isLightTheme ? '#475569' : '#334155';
  return (
    <group position={position}>
      {/* Weighted base */}
      <mesh position={[0, 0.012, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.085, 0.024, 14]} />
        <meshStandardMaterial color={metal} metalness={0.88} roughness={0.26} />
      </mesh>
      {/* Lower angled arm */}
      <mesh position={[0, 0.14, -0.02]} rotation={[0.18, 0, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.014, 0.26, 8]} />
        <meshStandardMaterial color={metal} metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Upper cantilevered arm */}
      <mesh position={[0.04, 0.28, 0.04]} rotation={[-0.45, 0, -0.25]} castShadow>
        <cylinderGeometry args={[0.01, 0.012, 0.2, 8]} />
        <meshStandardMaterial color={metal} metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Sleek linear lamp head */}
      <mesh position={[0.08, 0.34, 0.08]} rotation={[0.25, -0.35, 0]} castShadow>
        <boxGeometry args={[0.18, 0.022, 0.045]} />
        <meshStandardMaterial color="#0f172a" metalness={0.86} roughness={0.24} />
      </mesh>
      {/* Warm task light lens */}
      <mesh position={[0.08, 0.328, 0.08]} rotation={[0.25, -0.35, 0]}>
        <boxGeometry args={[0.15, 0.008, 0.03]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fde68a"
          emissiveIntensity={isActive ? 1.45 : 0.12}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function CoffeeMugProp({
  position,
  isLightTheme,
}: {
  position: [number, number, number];
  isLightTheme: boolean;
}) {
  const ceramic = isLightTheme ? '#f8fafc' : '#e2e8f0';
  return (
    <group position={position}>
      {/* Mug body */}
      <mesh position={[0, 0.048, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.036, 0.096, 14]} />
        <meshStandardMaterial color={ceramic} roughness={0.32} metalness={0.05} />
      </mesh>
      {/* Dark coffee fill */}
      <mesh position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.034, 12]} />
        <meshStandardMaterial color="#2c1810" roughness={0.25} />
      </mesh>
      {/* Handle */}
      <mesh position={[0.042, 0.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.022, 0.006, 8, 14, Math.PI]} />
        <meshStandardMaterial color={ceramic} roughness={0.32} metalness={0.05} />
      </mesh>
    </group>
  );
}

function UnderDeskCableTray({
  position,
  width,
  heightToFloor = 0.64,
  isLightTheme,
}: {
  position: [number, number, number];
  width: number;
  heightToFloor?: number;
  isLightTheme: boolean;
}) {
  const trayColor = isLightTheme ? '#334155' : '#0f172a';
  return (
    <group position={position}>
      {/* Horizontal anodized cable trough */}
      <mesh castShadow>
        <boxGeometry args={[width, 0.065, 0.11]} />
        <meshStandardMaterial color={trayColor} metalness={0.82} roughness={0.34} />
      </mesh>
      {/* Vertical articulated cable spine down to floor pad */}
      <mesh position={[width * 0.32, -heightToFloor * 0.5, 0.02]}>
        <cylinderGeometry args={[0.022, 0.028, heightToFloor, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.35} />
      </mesh>
    </group>
  );
}

/** Articulated ergonomic office chair grounded on the cubicle floor pad */
function ArticulatedOfficeChair({
  position,
  isLightTheme,
  accentColor,
}: {
  position: [number, number, number];
  isLightTheme: boolean;
  accentColor: string;
}) {
  const baseMetal = isLightTheme ? '#475569' : '#334155';
  const fabric = isLightTheme ? '#334155' : '#182234';
  return (
    <group position={position}>
      {/* 5-star caster base */}
      {[0, 1, 2, 3, 4].map((i) => {
        const ang = (i * Math.PI * 2) / 5;
        return (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0, 0.055, 0.14]} rotation={[0.12, 0, 0]}>
              <boxGeometry args={[0.036, 0.024, 0.28]} />
              <meshStandardMaterial color={baseMetal} metalness={0.88} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0.028, 0.26]}>
              <cylinderGeometry args={[0.024, 0.024, 0.022, 10]} />
              <meshStandardMaterial color="#0f172a" roughness={0.7} />
            </mesh>
          </group>
        );
      })}
      {/* Pneumatic cylinder */}
      <mesh position={[0, 0.23, 0]}>
        <cylinderGeometry args={[0.03, 0.036, 0.34, 10]} />
        <meshStandardMaterial color={baseMetal} metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Contoured rounded seat cushion */}
      <RoundedBox position={[0, 0.41, 0.02]} args={[0.48, 0.072, 0.46]} radius={0.028} smoothness={3} castShadow>
        <meshStandardMaterial color={fabric} roughness={0.78} metalness={0.04} />
      </RoundedBox>
      {/* Twin armrests */}
      {[-0.26, 0.26].map((ax, idx) => (
        <group key={idx} position={[ax, 0.52, 0]}>
          <mesh position={[0, -0.05, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.14, 10]} />
            <meshStandardMaterial color={baseMetal} metalness={0.86} roughness={0.26} />
          </mesh>
          <RoundedBox position={[0, 0.03, 0.02]} args={[0.06, 0.028, 0.25]} radius={0.01} smoothness={2} castShadow>
            <meshStandardMaterial color="#0f172a" roughness={0.62} />
          </RoundedBox>
        </group>
      ))}
      {/* Contoured backrest spine + mesh frame + headrest */}
      <RoundedBox position={[0, 0.68, -0.22]} rotation={[-0.08, 0, 0]} args={[0.44, 0.54, 0.064]} radius={0.026} smoothness={3} castShadow>
        <meshStandardMaterial color={fabric} roughness={0.76} metalness={0.04} />
      </RoundedBox>
      <RoundedBox position={[0, 0.99, -0.24]} rotation={[0.08, 0, 0]} args={[0.27, 0.125, 0.052]} radius={0.022} smoothness={3} castShadow>
        <meshStandardMaterial color={fabric} roughness={0.72} metalness={0.04} />
      </RoundedBox>
      {/* Subtle lumbar accent stripe */}
      <mesh position={[0, 0.64, -0.252]}>
        <boxGeometry args={[0.28, 0.025, 0.01]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.35} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Alpha-tested multi-species indoor plant in a ribbed matte ceramic planter */
function CubicleCornerPlanter({
  position,
  isLightTheme,
  scale = 1,
  species = 'monstera',
}: {
  position: [number, number, number];
  isLightTheme: boolean;
  scale?: number;
  species?: 'monstera' | 'fiddle' | 'snake';
}) {
  const leafTextures = useMemo(() => getBotanicalLeafTextures(), []);
  const leafTex = leafTextures[species];
  const potColor = isLightTheme ? '#ebe8e2' : '#2c3645';
  const rimColor = isLightTheme ? '#d6d2c9' : '#3b485c';
  const cardCount = species === 'snake' ? 8 : 10;

  return (
    <group position={position} scale={scale}>
      {/* Ribbed ceramic planter body */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.145, 0.4, 16]} />
        <meshStandardMaterial color={potColor} roughness={0.58} metalness={0.06} />
      </mesh>
      {[0.12, 0.21, 0.3, 0.38].map((ry) => (
        <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.155 + ry * 0.12, 0.008, 6, 20]} />
          <meshStandardMaterial color={rimColor} roughness={0.52} metalness={0.08} />
        </mesh>
      ))}
      {/* Dark soil bed */}
      <mesh position={[0, 0.395, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.185, 14]} />
        <meshStandardMaterial color="#2f2218" roughness={0.96} />
      </mesh>
      {/* Alpha-tested double-sided botanical leaf cards */}
      {Array.from({ length: cardCount }).map((_, i) => {
        const yaw = (i / cardCount) * Math.PI * 2 + (i % 2) * 0.22;
        const tier = i % 3;
        const tilt = species === 'snake' ? 0.08 + tier * 0.05 : 0.28 + tier * 0.26;
        const cardH = species === 'snake' ? 0.44 + (tier === 0 ? 0.14 : 0) : 0.36 + (tier === 1 ? 0.08 : 0);
        const cardW = species === 'snake' ? 0.18 : species === 'monstera' ? 0.34 : 0.28;
        const rad = species === 'snake' ? 0.045 + (i % 3) * 0.032 : 0.03 + tier * 0.024;
        return (
          <group
            key={i}
            position={[Math.sin(yaw) * rad, 0.39, Math.cos(yaw) * rad]}
            rotation={[0, yaw, 0]}
          >
            <mesh position={[0, cardH * 0.46, Math.sin(tilt) * cardH * 0.24]} rotation={[tilt, 0, 0]} castShadow>
              <planeGeometry args={[cardW, cardH]} />
              <meshStandardMaterial
                map={leafTex}
                alphaTest={0.45}
                side={THREE.DoubleSide}
                roughness={0.55}
                metalness={0.04}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Spacious L-Shaped Executive Command Desk + Dual Monitors for OVERSEER */
function ExecutiveCommandDesk({
  isLightTheme,
  visualState,
}: {
  isLightTheme: boolean;
  visualState: AgentVisualState;
}) {
  const isActive = visualState === 'streaming';
  const isApproval = visualState === 'approval';
  const isError = visualState === 'error';
  const deskTop = isLightTheme ? '#ccb596' : '#242e3f';
  const frame = isLightTheme ? '#475569' : '#182130';
  const screenColor = isApproval
    ? '#f59e0b'
    : isError
      ? '#ef4444'
      : isActive
        ? '#22d3ee'
        : isLightTheme
          ? '#334155'
          : '#1e293b';
  const secondScreenColor = isApproval
    ? '#fbbf24'
    : isError
      ? '#f87171'
      : isActive
        ? '#38bdf8'
        : isLightTheme
          ? '#334155'
          : '#1e293b';
  const screenIntensity = isActive ? 1.4 : isApproval ? 1.35 : isError ? 1.2 : 0.1;

  return (
    <group position={[0, 0, -0.05]}>
      {/* Main rounded front command desk slab */}
      <RoundedBox position={[-0.12, 0.76, 0.15]} args={[2.38, 0.08, 0.86]} radius={0.032} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial color={deskTop} roughness={0.4} metalness={isLightTheme ? 0.06 : 0.28} />
      </RoundedBox>
      {/* Subtle curved command front trim bar */}
      <mesh position={[-0.12, 0.76, 0.585]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.012, 2.05, 4, 10]} />
        <meshStandardMaterial color={isActive ? '#22d3ee' : isApproval ? '#f59e0b' : isError ? '#ef4444' : '#475569'} emissive={isActive ? '#22d3ee' : isApproval ? '#f59e0b' : isError ? '#ef4444' : '#1e293b'} emissiveIntensity={isActive || isApproval || isError ? 0.85 : 0.12} toneMapped={false} />
      </mesh>
      {/* Right L-return wing */}
      <RoundedBox position={[0.92, 0.76, -0.52]} args={[0.78, 0.08, 1.26]} radius={0.032} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial color={deskTop} roughness={0.4} metalness={isLightTheme ? 0.06 : 0.28} />
      </RoundedBox>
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
      {/* Dual Curved Ultrawide Executive Monitors with live CanvasTextures */}
      {[
        [-0.56, 1.09, 0.28, -0.18],
        [0.18, 1.09, 0.28, 0.18],
      ].map(([mx, my, mz, ry], idx) => (
        <group key={idx} position={[mx, my, mz]} rotation={[0, ry + Math.PI, 0]}>
          <CurvedMonitorAssembly
            width={0.76}
            height={0.36}
            screenColor={idx === 0 ? screenColor : secondScreenColor}
            baseIntensity={screenIntensity}
            isActive={isActive}
            isApproval={isApproval}
            screenVariant={idx === 0 ? 'telemetry' : 'charts'}
            phaseOffset={idx * 1.4}
          />
        </group>
      ))}
      {/* Grounded keyboard, mouse, desk task lamp, coffee mug, and cable tray */}
      <KeyboardAndMouseProps position={[-0.18, 0.802, -0.06]} isLightTheme={isLightTheme} accentColor={screenColor} />
      {/* Grounded desk task lamp, coffee mug, and under-desk cable tray */}
      <DeskTaskLamp position={[-1.02, 0.798, 0.26]} isLightTheme={isLightTheme} isActive={isActive || isApproval || isError} />
      <CoffeeMugProp position={[-0.86, 0.798, -0.08]} isLightTheme={isLightTheme} />
      <UnderDeskCableTray position={[-0.18, 0.64, 0.42]} width={1.45} heightToFloor={0.62} isLightTheme={isLightTheme} />
      {/* Articulated executive office chair at Overseer seat */}
      <ArticulatedOfficeChair position={[-0.18, 0.028, -0.73]} isLightTheme={isLightTheme} accentColor={screenColor} />
      {/* Side console tablet on L-return */}
      <group position={[0.92, 0.85, -0.58]} rotation={[-0.45, -Math.PI / 2, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.48, 0.3, 0.025]} />
          <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0, 0.015]}>
          <planeGeometry args={[0.42, 0.24]} />
          <meshStandardMaterial color={isActive ? '#10b981' : isError ? '#ef4444' : isApproval ? '#f59e0b' : '#334155'} emissive={isActive ? '#10b981' : isError ? '#ef4444' : isApproval ? '#f59e0b' : '#1e293b'} emissiveIntensity={isActive ? 1.15 : isApproval || isError ? 0.9 : 0.08} toneMapped={false} />
        </mesh>
      </group>
      {/* Neat book / binder stack on L-return wing */}
      <group position={[0.92, 0.802, -0.96]}>
        <RoundedBox position={[0, 0.018, 0]} args={[0.24, 0.034, 0.18]} radius={0.006} smoothness={2} castShadow>
          <meshStandardMaterial color="#1e3a5f" roughness={0.64} />
        </RoundedBox>
        <RoundedBox position={[0.01, 0.048, 0.008]} rotation={[0, 0.16, 0]} args={[0.21, 0.028, 0.16]} radius={0.005} smoothness={2} castShadow>
          <meshStandardMaterial color="#d97706" roughness={0.62} />
        </RoundedBox>
      </group>
    </group>
  );
}

/** Sleek Specialist Workstation Desk inside each Department Cubicle */
function SpecialistDesk({
  isLightTheme,
  visualState,
}: {
  isLightTheme: boolean;
  visualState: AgentVisualState;
}) {
  const isActive = visualState === 'streaming';
  const isApproval = visualState === 'approval';
  const isError = visualState === 'error';
  const deskTop = isLightTheme ? '#d2be9e' : '#242f42';
  const frame = isLightTheme ? '#475569' : '#1b2434';
  const screenColor = isApproval
    ? '#f59e0b'
    : isError
      ? '#ef4444'
      : isActive
        ? '#22d3ee'
        : isLightTheme
          ? '#334155'
          : '#1e293b';
  const secondScreenColor = isApproval
    ? '#fbbf24'
    : isError
      ? '#f87171'
      : isActive
        ? '#38bdf8'
        : isLightTheme
          ? '#334155'
          : '#1e293b';
  const screenIntensity = isActive ? 1.4 : isApproval ? 1.35 : isError ? 1.2 : 0.1;

  return (
    <group position={[0, 0, 0.16]}>
      <RoundedBox position={[0, 0.76, 0]} args={[1.78, 0.072, 0.8]} radius={0.03} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial color={deskTop} roughness={0.42} metalness={isLightTheme ? 0.06 : 0.28} />
      </RoundedBox>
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
      {/* Dual curved monitors facing specialist seated at z = -0.56 */}
      {[-0.36, 0.36].map((mx, idx) => (
        <group key={idx} position={[mx, 1.07, 0.18]} rotation={[0, (idx === 0 ? -0.15 : 0.15) + Math.PI, 0]}>
          <CurvedMonitorAssembly
            width={0.62}
            height={0.32}
            screenColor={idx === 0 ? screenColor : secondScreenColor}
            baseIntensity={screenIntensity}
            isActive={isActive}
            isApproval={isApproval}
            screenVariant={idx === 0 ? 'code' : 'telemetry'}
            phaseOffset={idx * 1.1}
          />
        </group>
      ))}
      <mesh position={[0, 0.798, -0.12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.74, 0.26]} />
        <meshStandardMaterial color="#111827" roughness={0.85} />
      </mesh>
      <KeyboardAndMouseProps position={[0, 0.798, -0.12]} isLightTheme={isLightTheme} accentColor={screenColor} />
      {/* Grounded desk task lamp, coffee mug, and under-desk cable tray */}
      <DeskTaskLamp position={[-0.72, 0.793, 0.16]} isLightTheme={isLightTheme} isActive={isActive || isApproval || isError} />
      <CoffeeMugProp position={[0.64, 0.793, -0.14]} isLightTheme={isLightTheme} />
      <UnderDeskCableTray position={[0, 0.63, 0.27]} width={1.2} heightToFloor={0.6} isLightTheme={isLightTheme} />
      {/* Articulated office chair at specialist seat */}
      <ArticulatedOfficeChair position={[0, 0.028, -0.74]} isLightTheme={isLightTheme} accentColor={screenColor} />
    </group>
  );
}

/** Acoustic wood-slat accent panel mounted cleanly along bay rear wall */
function AcousticSlatAccentPanel({
  width,
  height,
  position,
}: {
  width: number;
  height: number;
  position: [number, number, number];
}) {
  const slatTex = useMemo(() => getWoodSlatTexture(), []);
  return (
    <mesh position={position} receiveShadow>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={slatTex} roughness={0.72} metalness={0.06} />
    </mesh>
  );
}

/** Cleanly inlaid CEREBERUS emblem on the Central Executive Cubicle floor with beveled metal rim */
function ExecutiveFloorCrest({ isLightTheme }: { isLightTheme: boolean }) {
  const brandTex = useMemo(() => getBrandMarkTexture(), []);
  return (
    <group position={[0, 0.032, 1.38]}>
      {/* Beveled architectural rim frame */}
      <RoundedBox position={[0, -0.002, 0]} args={[1.64, 0.012, 1.64]} radius={0.04} smoothness={2}>
        <meshStandardMaterial color={isLightTheme ? '#94a3b8' : '#334155'} metalness={0.86} roughness={0.28} />
      </RoundedBox>
      {/* Subtle architectural dark-glass inlay frame */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.52, 1.52]} />
        <meshStandardMaterial
          color={isLightTheme ? '#1e293b' : '#08101c'}
          metalness={0.6}
          roughness={0.32}
          transparent
          opacity={isLightTheme ? 0.24 : 0.72}
        />
      </mesh>
      {/* Crisp inlaid CEREBERUS hound crest */}
      <mesh position={[0, 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.32, 1.32]} />
        <meshBasicMaterial map={brandTex} transparent opacity={0.96} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function AgentPod({
  agent,
  position,
  selected,
  isLightTheme = false,
  loungeSeatIndex = 0,
  showAgentBadges = true,
  transit,
  transitTargetPos,
  onSelect,
}: AgentPodProps) {
  const store = useCommandStore();
  const edgeMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const isExecutive = agent.agentId === 'agent';

  const hasMeaningfulTransit = isMeaningfulCorridorTransit(agent.agentId, transit, position, transitTargetPos);
  const effectiveTransit = hasMeaningfulTransit ? transit : undefined;
  const effectiveTransitTargetPos = hasMeaningfulTransit ? transitTargetPos : undefined;

  // Cardinal bay orientation aligned with the orthogonal walkway grid
  const cubicleYaw = useMemo(() => getBayYaw(isExecutive, position), [isExecutive, position[0], position[2]]);

  // Rotate local seat offset [lx, lz] into world-aligned group space so CrewAvatar seat alignment stays exact
  const localSeat = isExecutive ? [-0.18, -0.78] : [0, -0.58];
  const worldSeatOffset = useMemo<[number, number]>(() => {
    const cos = Math.cos(cubicleYaw);
    const sin = Math.sin(cubicleYaw);
    return [
      localSeat[0] * cos + localSeat[1] * sin,
      -localSeat[0] * sin + localSeat[1] * cos,
    ];
  }, [cubicleYaw, localSeat[0], localSeat[1]]);

  // Animate dynamic workstation border & edge trim strictly from live agent state
  useFrame((state) => {
    const mat = edgeMatRef.current;
    if (!mat) return;
    const t = state.clock.elapsedTime;
    if (agent.visualState === 'streaming') {
      const mix = 0.5 + 0.5 * Math.sin(t * 2.4 + position[0] * 0.4);
      _workColor.copy(COLOR_CYAN).lerp(COLOR_EMERALD, mix * 0.35);
      mat.color.copy(_workColor);
      mat.emissive.copy(_workColor);
      mat.emissiveIntensity = 1.15 + Math.sin(t * 3.0 + position[0] * 0.3) * 0.2;
    } else if (agent.visualState === 'approval') {
      mat.color.copy(COLOR_AMBER);
      mat.emissive.copy(COLOR_AMBER);
      mat.emissiveIntensity = 1.05 + Math.sin(t * 4.5) * 0.4;
    } else if (agent.visualState === 'error') {
      mat.color.copy(COLOR_CRIMSON);
      mat.emissive.copy(COLOR_CRIMSON);
      mat.emissiveIntensity = 1.0 + Math.sin(t * 2.6) * 0.18;
    } else {
      const baseCol = selected ? COLOR_IDLE_EXEC : COLOR_IDLE_SPEC;
      mat.color.copy(baseCol);
      mat.emissive.copy(baseCol);
      mat.emissiveIntensity = selected ? 0.3 : 0.05;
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
              visualState={agent.visualState}
            />
            <ExecutiveFloorCrest isLightTheme={isLightTheme} />
            <AcousticSlatAccentPanel width={2.8} height={1.15} position={[0, 1.12, -2.11]} />
            <CubicleCornerPlanter position={[-2.02, 0.028, -1.82]} isLightTheme={isLightTheme} scale={1.15} species="monstera" />
            <CubicleCornerPlanter position={[2.02, 0.028, -1.82]} isLightTheme={isLightTheme} scale={1.05} species="fiddle" />
            <CubicleOverheadLamp isExecutive isLightTheme={isLightTheme} visualState={agent.visualState} />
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
              visualState={agent.visualState}
            />
            <AcousticSlatAccentPanel width={1.9} height={0.95} position={[0, 1.02, -1.44]} />
            <CubicleCornerPlanter position={[-1.34, 0.028, -1.18]} isLightTheme={isLightTheme} scale={0.92} />
            <CubicleOverheadLamp isExecutive={false} isLightTheme={isLightTheme} visualState={agent.visualState} />
          </>
        )}
      </group>

      {/* Stylized articulated 3D crew avatar driven strictly by live state along the walkway grid */}
      <CrewAvatar
        agentId={agent.agentId}
        avatarId={agent.avatarId}
        avatarColor={agent.avatarColor}
        homePos={position}
        isExecutive={isExecutive}
        loungeSeatIndex={loungeSeatIndex}
        visualState={agent.visualState}
        lastCompletedAt={agent.lastCompletedAt}
        transit={effectiveTransit}
        targetPos={effectiveTransitTargetPos}
        transitTargetIsOutbox={effectiveTransit?.targetNodeId === 'outbox:handoff'}
        seatOffset={worldSeatOffset}
        seatRotationY={cubicleYaw}
        label={agent.label}
        role={agent.role}
        showBadge={showAgentBadges}
        isHandoff={Boolean(effectiveTransit)}
        onSelect={onSelect}
      />

      {/* Physical 3D dossier handoff + doorway transfer ring during meaningful corridor dispatches */}
      {effectiveTransit && effectiveTransitTargetPos && (
        <DossierHandoffRunner
          isExecutive={isExecutive}
          homePos={position}
          targetPos={effectiveTransitTargetPos}
          transit={effectiveTransit}
        />
      )}

      {/* Crisp High-Contrast Floating Workstation Nameplate (toggleable via HUD) */}
      {(showAgentBadges || selected) && (
      <Html position={[0, isExecutive ? 2.92 : 2.66, 0]} center distanceFactor={15} zIndexRange={[8, 0]}>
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
      )}
    </group>
  );
}
