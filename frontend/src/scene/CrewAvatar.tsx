import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AgentTransit, AgentVisualState } from '../types/cerberus';
import { resolveAvatarArchetype, type AvatarArchetype } from './avatarCatalog';
import {
  buildWalkwayPath,
  getLoungeNavPoints,
  getOutboxNavPoints,
  getWorkstationNavPoints,
  type Point2D,
} from './navigation';

interface CrewAvatarProps {
  agentId: string;
  avatarId?: string;
  avatarColor?: string;
  homePos: [number, number, number];
  isExecutive?: boolean;
  loungeSeatIndex?: number;
  visualState: AgentVisualState;
  lastCompletedAt?: number;
  transit?: AgentTransit;
  targetPos?: [number, number, number];
  transitTargetIsOutbox?: boolean;
  seatOffset?: [number, number];
  seatRotationY?: number;
}

function HairMesh({ style, color }: { style: AvatarArchetype['hairStyle']; color: string }) {
  switch (style) {
    case 'swept':
      return (
        <group>
          <mesh position={[0, 0.11, -0.01]} castShadow>
            <boxGeometry args={[0.24, 0.08, 0.24]} />
            <meshStandardMaterial color={color} roughness={0.62} />
          </mesh>
          <mesh position={[0.04, 0.145, 0.06]} rotation={[0.18, 0, -0.15]} castShadow>
            <boxGeometry args={[0.16, 0.05, 0.14]} />
            <meshStandardMaterial color={color} roughness={0.62} />
          </mesh>
        </group>
      );
    case 'bob':
      return (
        <group>
          <mesh position={[0, 0.1, -0.02]} castShadow>
            <boxGeometry args={[0.26, 0.09, 0.25]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
          <mesh position={[-0.125, -0.01, -0.02]} castShadow>
            <boxGeometry args={[0.05, 0.22, 0.19]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
          <mesh position={[0.125, -0.01, -0.02]} castShadow>
            <boxGeometry args={[0.05, 0.22, 0.19]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
          <mesh position={[0, -0.01, -0.12]} castShadow>
            <boxGeometry args={[0.24, 0.22, 0.05]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
        </group>
      );
    case 'ponytail':
      return (
        <group>
          <mesh position={[0, 0.105, -0.01]} castShadow>
            <boxGeometry args={[0.24, 0.08, 0.24]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.03, -0.16]} rotation={[0.45, 0, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.03, 0.2, 8]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        </group>
      );
    case 'quiff':
      return (
        <group>
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[0.22, 0.07, 0.22]} />
            <meshStandardMaterial color={color} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.165, 0.05]} rotation={[-0.28, 0, 0]} castShadow>
            <boxGeometry args={[0.15, 0.08, 0.13]} />
            <meshStandardMaterial color={color} roughness={0.65} />
          </mesh>
        </group>
      );
    case 'crown':
      return (
        <group>
          <mesh position={[0, 0.105, -0.01]} castShadow>
            <cylinderGeometry args={[0.135, 0.13, 0.08, 12]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.165, -0.03]} castShadow>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        </group>
      );
    case 'undercut':
      return (
        <mesh position={[0, 0.125, 0.01]} castShadow>
          <boxGeometry args={[0.18, 0.085, 0.24]} />
          <meshStandardMaterial color={color} roughness={0.62} />
        </mesh>
      );
    case 'slick':
      return (
        <group>
          <mesh position={[0, 0.105, -0.02]} castShadow>
            <boxGeometry args={[0.23, 0.065, 0.24]} />
            <meshStandardMaterial color={color} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.04, -0.12]} castShadow>
            <boxGeometry args={[0.22, 0.11, 0.04]} />
            <meshStandardMaterial color={color} roughness={0.42} />
          </mesh>
        </group>
      );
    case 'crop':
      return (
        <mesh position={[0, 0.105, -0.005]} castShadow>
          <boxGeometry args={[0.225, 0.055, 0.225]} />
          <meshStandardMaterial color={color} roughness={0.72} />
        </mesh>
      );
    case 'parted':
    default:
      return (
        <group>
          <mesh position={[-0.03, 0.11, -0.01]} castShadow>
            <boxGeometry args={[0.17, 0.075, 0.23]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0.08, 0.102, -0.01]} castShadow>
            <boxGeometry args={[0.09, 0.065, 0.22]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        </group>
      );
  }
}

function HeadgearMesh({
  kind,
  accent,
  active,
}: {
  kind: AvatarArchetype['headgear'];
  accent: string;
  active: boolean;
}) {
  const glow = active ? 1.8 : 0.75;
  switch (kind) {
    case 'visor':
      return (
        <mesh position={[0, 0.02, 0.118]}>
          <boxGeometry args={[0.2, 0.052, 0.022]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow} toneMapped={false} />
        </mesh>
      );
    case 'cyber_visor':
      return (
        <group position={[0, 0.02, 0.01]}>
          <mesh position={[0, 0, 0.11]}>
            <boxGeometry args={[0.235, 0.068, 0.03]} />
            <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.128]}>
            <planeGeometry args={[0.19, 0.034]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow + 0.4} toneMapped={false} />
          </mesh>
        </group>
      );
    case 'glasses':
      return (
        <group position={[0, 0.02, 0.116]}>
          <mesh position={[-0.052, 0, 0]}>
            <boxGeometry args={[0.07, 0.044, 0.016]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0.052, 0, 0]}>
            <boxGeometry args={[0.07, 0.044, 0.016]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.005, 0]}>
            <boxGeometry args={[0.04, 0.012, 0.014]} />
            <meshStandardMaterial color={accent} metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'headset':
      return (
        <group>
          <mesh position={[0, 0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.135, 0.014, 8, 20, Math.PI]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[-0.128, 0.01, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.032, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0.128, 0.01, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.032, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0.08, -0.045, 0.105]} rotation={[0, -0.45, 0]}>
            <boxGeometry args={[0.1, 0.014, 0.014]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow} toneMapped={false} />
          </mesh>
        </group>
      );
    case 'goggles':
      return (
        <group position={[0, 0.095, 0.11]}>
          <mesh position={[-0.055, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.03, 12]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow * 0.8} toneMapped={false} />
          </mesh>
          <mesh position={[0.055, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.03, 12]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow * 0.8} toneMapped={false} />
          </mesh>
        </group>
      );
    case 'monocle':
      return (
        <mesh position={[0.052, 0.02, 0.118]}>
          <ringGeometry args={[0.024, 0.034, 18]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow + 0.3} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      );
    case 'none':
    default:
      return null;
  }
}

export function StylizedFigure({
  archetype,
  accent,
  visualState,
  seated = false,
  isWalking = false,
  lastCompletedAt = 0,
  previewRotate = false,
}: {
  archetype: AvatarArchetype;
  accent: string;
  visualState: AgentVisualState;
  seated?: boolean;
  isWalking?: boolean;
  lastCompletedAt?: number;
  previewRotate?: boolean;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const stateAccent =
    visualState === 'approval'
      ? '#f59e0b'
      : visualState === 'error'
        ? '#ef4444'
        : accent;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const recentlyCompleted = lastCompletedAt > 0 && performance.now() - lastCompletedAt < 3200;

    if (previewRotate && rootRef.current) {
      rootRef.current.rotation.y += delta * 0.65;
    }

    // Breathing + posture lean on torso
    if (torsoRef.current) {
      const breath = Math.sin(t * 2.2) * 0.012;
      torsoRef.current.position.y = (seated ? 0.52 : 0.62) + breath;
      if (visualState === 'streaming') {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, 0.14, Math.min(1, delta * 6));
      } else if (visualState === 'approval') {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, -0.05, Math.min(1, delta * 6));
      } else {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, 0.02, Math.min(1, delta * 5));
      }
    }

    // Head look / nod animations
    if (headRef.current) {
      if (recentlyCompleted) {
        headRef.current.rotation.x = Math.sin(t * 9) * 0.16;
        headRef.current.rotation.y = Math.sin(t * 2.2) * 0.14;
      } else if (visualState === 'streaming') {
        headRef.current.rotation.x = 0.08 + Math.sin(t * 3.6) * 0.04;
        headRef.current.rotation.y = Math.sin(t * 1.9) * 0.18;
      } else if (visualState === 'approval') {
        headRef.current.rotation.x = -0.06;
        headRef.current.rotation.y = Math.sin(t * 4.2) * 0.24;
      } else {
        headRef.current.rotation.x = Math.sin(t * 1.1) * 0.03;
        headRef.current.rotation.y = Math.sin(t * 0.85) * 0.16;
      }
    }

    // Articulated arms: walking swing, seated typing, alert raised hand, or relaxed idle
    if (leftArmRef.current && rightArmRef.current) {
      if (isWalking) {
        const swing = Math.sin(t * 9.5) * 0.36;
        leftArmRef.current.rotation.x = -swing;
        rightArmRef.current.rotation.x = swing;
        leftArmRef.current.rotation.z = 0.08;
        rightArmRef.current.rotation.z = -0.08;
      } else if (visualState === 'streaming') {
        leftArmRef.current.rotation.x = -1.05 + Math.sin(t * 11.5) * 0.12;
        rightArmRef.current.rotation.x = -1.05 + Math.cos(t * 12.2) * 0.12;
        leftArmRef.current.rotation.z = 0.14;
        rightArmRef.current.rotation.z = -0.14;
      } else if (visualState === 'approval') {
        leftArmRef.current.rotation.x = -0.25;
        rightArmRef.current.rotation.x = -2.15 + Math.sin(t * 5.2) * 0.1;
        leftArmRef.current.rotation.z = 0.1;
        rightArmRef.current.rotation.z = -0.22;
      } else if (seated) {
        leftArmRef.current.rotation.x = -0.78 + Math.sin(t * 1.6) * 0.03;
        rightArmRef.current.rotation.x = -0.78 + Math.cos(t * 1.6) * 0.03;
        leftArmRef.current.rotation.z = 0.1;
        rightArmRef.current.rotation.z = -0.1;
      } else {
        leftArmRef.current.rotation.x = Math.sin(t * 1.6) * 0.06;
        rightArmRef.current.rotation.x = -Math.sin(t * 1.6) * 0.06;
        leftArmRef.current.rotation.z = 0.08;
        rightArmRef.current.rotation.z = -0.08;
      }
    }

    // Walking stride vs seated vs standing legs
    if (leftLegRef.current && rightLegRef.current) {
      if (isWalking) {
        const stride = Math.sin(t * 9.5) * 0.48;
        leftLegRef.current.rotation.x = stride;
        rightLegRef.current.rotation.x = -stride;
      } else {
        const legPitch = seated ? -1.35 : 0;
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, legPitch, Math.min(1, delta * 8));
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, legPitch, Math.min(1, delta * 8));
      }
    }
  });

  const jacketExtraHeight = archetype.outfitStyle === 'trench' || archetype.outfitStyle === 'coat' ? 0.14 : 0;

  return (
    <group ref={rootRef}>
      {/* Legs */}
      <group ref={leftLegRef} position={[-0.085, seated ? 0.44 : 0.42, seated ? 0.04 : 0]}>
        <mesh position={[0, -0.19, 0]} castShadow>
          <boxGeometry args={[0.11, 0.38, 0.12]} />
          <meshStandardMaterial color={archetype.pantsColor} roughness={0.65} />
        </mesh>
        <mesh position={[0, -0.39, 0.02]} castShadow>
          <boxGeometry args={[0.115, 0.06, 0.16]} />
          <meshStandardMaterial color="#0b0f17" roughness={0.5} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.085, seated ? 0.44 : 0.42, seated ? 0.04 : 0]}>
        <mesh position={[0, -0.19, 0]} castShadow>
          <boxGeometry args={[0.11, 0.38, 0.12]} />
          <meshStandardMaterial color={archetype.pantsColor} roughness={0.65} />
        </mesh>
        <mesh position={[0, -0.39, 0.02]} castShadow>
          <boxGeometry args={[0.115, 0.06, 0.16]} />
          <meshStandardMaterial color="#0b0f17" roughness={0.5} />
        </mesh>
      </group>

      {/* Torso + Outfit + Arms + Head */}
      <group ref={torsoRef} position={[0, seated ? 0.52 : 0.62, 0]}>
        {/* Core torso jacket/suit */}
        <mesh position={[0, 0.14 - jacketExtraHeight * 0.35, 0]} castShadow>
          <boxGeometry args={[0.32, 0.4 + jacketExtraHeight, 0.18]} />
          <meshStandardMaterial color={archetype.outfitColor} roughness={0.52} metalness={0.14} />
        </mesh>

        {/* Inner shirt/lapel accent panel */}
        <mesh position={[0, 0.19, 0.093]}>
          <planeGeometry args={[0.1, 0.24]} />
          <meshStandardMaterial color={archetype.outfitStyle === 'turtleneck' ? archetype.outfitColor : '#e2e8f0'} roughness={0.5} />
        </mesh>

        {/* Accent collar / tie / telemetry strip */}
        <mesh position={[0, 0.27, 0.096]}>
          <planeGeometry args={[0.16, 0.036]} />
          <meshStandardMaterial
            color={stateAccent}
            emissive={stateAccent}
            emissiveIntensity={visualState === 'idle' ? 0.45 : 1.45}
            toneMapped={false}
          />
        </mesh>

        {/* Chest badge / shoulder rank pin */}
        {archetype.prop === 'badge' && (
          <mesh position={[0.095, 0.22, 0.096]}>
            <boxGeometry args={[0.045, 0.03, 0.012]} />
            <meshStandardMaterial color={stateAccent} emissive={stateAccent} emissiveIntensity={1.2} toneMapped={false} />
          </mesh>
        )}

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.21, 0.29, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <boxGeometry args={[0.095, 0.32, 0.1]} />
            <meshStandardMaterial color={archetype.outfitColor} roughness={0.54} />
          </mesh>
          <mesh position={[0, -0.31, 0]}>
            <boxGeometry args={[0.08, 0.075, 0.08]} />
            <meshStandardMaterial color={archetype.skinColor} roughness={0.62} />
          </mesh>
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.21, 0.29, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <boxGeometry args={[0.095, 0.32, 0.1]} />
            <meshStandardMaterial color={archetype.outfitColor} roughness={0.54} />
          </mesh>
          <mesh position={[0, -0.31, 0]}>
            <boxGeometry args={[0.08, 0.075, 0.08]} />
            <meshStandardMaterial color={archetype.skinColor} roughness={0.62} />
          </mesh>
          {archetype.prop === 'tablet' && (
            <mesh position={[0, -0.31, 0.08]} rotation={[0.4, 0, 0]}>
              <boxGeometry args={[0.14, 0.018, 0.18]} />
              <meshStandardMaterial color="#1e293b" emissive={stateAccent} emissiveIntensity={0.4} />
            </mesh>
          )}
        </group>

        {/* Neck */}
        <mesh position={[0, 0.37, 0]}>
          <cylinderGeometry args={[0.055, 0.06, 0.08, 10]} />
          <meshStandardMaterial color={archetype.skinColor} roughness={0.6} />
        </mesh>

        {/* Head + Stylized Hair + Headgear */}
        <group ref={headRef} position={[0, 0.51, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.22, 0.23, 0.21]} />
            <meshStandardMaterial color={archetype.skinColor} roughness={0.56} />
          </mesh>
          {/* Expressive stylized eyes */}
          <mesh position={[-0.048, 0.015, 0.107]}>
            <planeGeometry args={[0.024, 0.024]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} />
          </mesh>
          <mesh position={[0.048, 0.015, 0.107]}>
            <planeGeometry args={[0.024, 0.024]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} />
          </mesh>
          <HairMesh style={archetype.hairStyle} color={archetype.hairColor} />
          <HeadgearMesh kind={archetype.headgear} accent={stateAccent} active={visualState !== 'idle'} />
        </group>
      </group>
    </group>
  );
}

const WALK_SPEED = 4.4;

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export function CrewAvatar({
  agentId,
  avatarId,
  avatarColor,
  homePos,
  isExecutive = false,
  loungeSeatIndex = 0,
  visualState,
  lastCompletedAt,
  transit,
  targetPos,
  transitTargetIsOutbox = false,
}: CrewAvatarProps) {
  const groupRef = useRef<THREE.Group>(null);
  const archetype = useMemo(() => resolveAvatarArchetype(avatarId, agentId), [avatarId, agentId]);
  const accent = avatarColor || archetype.defaultAccent;

  const workstationNav = useMemo(
    () => getWorkstationNavPoints(isExecutive, homePos),
    [isExecutive, homePos[0], homePos[2]]
  );
  const loungeNav = useMemo(() => getLoungeNavPoints(loungeSeatIndex), [loungeSeatIndex]);

  const targetMode: 'lounge' | 'workstation' = visualState === 'idle' ? 'lounge' : 'workstation';
  const activeNav = targetMode === 'lounge' ? loungeNav : workstationNav;

  // Persistent world-space position & waypoint queue
  const initializedRef = useRef(false);
  const currentWorldPosRef = useRef<Point2D>([activeNav.seat[0], activeNav.seat[1]]);
  const currentYawRef = useRef<number>(activeNav.seatYaw);
  const prevModeRef = useRef<'lounge' | 'workstation'>(targetMode);
  const waypointsRef = useRef<Point2D[]>([]);
  const walkingRef = useRef(false);
  const [isWalking, setIsWalking] = useState(false);

  // One-time snap to initial seat on mount so avatars never pop in across the floor
  if (!initializedRef.current) {
    initializedRef.current = true;
    currentWorldPosRef.current = [activeNav.seat[0], activeNav.seat[1]];
    currentYawRef.current = activeNav.seatYaw;
  }

  // Recompute orthogonal walkway path whenever live state switches between lounge and workstation
  useEffect(() => {
    if (prevModeRef.current === targetMode) return;
    const fromNav = prevModeRef.current === 'lounge' ? loungeNav : workstationNav;
    const toNav = targetMode === 'lounge' ? loungeNav : workstationNav;
    prevModeRef.current = targetMode;

    const path = buildWalkwayPath(fromNav, toNav, 'seat-to-seat', currentWorldPosRef.current);
    // Drop the starting point if we are already standing right on it
    if (path.length > 1) {
      const d0 = Math.hypot(
        path[0][0] - currentWorldPosRef.current[0],
        path[0][1] - currentWorldPosRef.current[1]
      );
      if (d0 < 0.15) path.shift();
    }
    waypointsRef.current = path;
  }, [targetMode, loungeNav, workstationNav]);

  // Precompute handoff walkway path only during an active dossier/outbox transit
  const handoffPath = useMemo(() => {
    if (!transit || !targetPos) return null;
    const fromNav = targetMode === 'lounge' ? loungeNav : workstationNav;
    const toNav = transitTargetIsOutbox
      ? getOutboxNavPoints()
      : getWorkstationNavPoints(false, targetPos);
    const outPath = buildWalkwayPath(fromNav, toNav, 'seat-to-doorway');
    return {
      outPath,
      backPath: [...outPath].reverse(),
      targetDoorwayYaw: Math.atan2(
        toNav.seat[0] - toNav.doorway[0],
        toNav.seat[1] - toNav.doorway[1]
      ),
    };
  }, [
    transit?.id,
    targetPos?.[0],
    targetPos?.[2],
    transitTargetIsOutbox,
    targetMode,
    loungeNav,
    workstationNav,
  ]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    let nowWalking = false;

    if (transit && handoffPath) {
      // Handoff transit: Phase 1 walk to target doorway, Phase 2 pause, Phase 3 return to state seat
      const elapsed = performance.now() - transit.createdAt;
      const p = Math.min(1, Math.max(0, elapsed / transit.durationMs));
      const { outPath, backPath, targetDoorwayYaw } = handoffPath;

      const sampleAt = (pts: Point2D[], u: number) => {
        if (pts.length <= 1) return { x: pts[0]?.[0] ?? activeNav.seat[0], z: pts[0]?.[1] ?? activeNav.seat[1], yaw: currentYawRef.current };
        let total = 0;
        const segs: number[] = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
          segs.push(l);
          total += l;
        }
        let d = Math.max(0, Math.min(1, u)) * total;
        for (let i = 0; i < segs.length; i++) {
          if (d <= segs[i] || i === segs.length - 1) {
            const f = segs[i] > 1e-5 ? d / segs[i] : 0;
            const p0 = pts[i];
            const p1 = pts[i + 1];
            return {
              x: p0[0] + (p1[0] - p0[0]) * f,
              z: p0[1] + (p1[1] - p0[1]) * f,
              yaw: Math.atan2(p1[0] - p0[0], p1[1] - p0[1]),
            };
          }
          d -= segs[i];
        }
        return { x: pts[pts.length - 1][0], z: pts[pts.length - 1][1], yaw: targetDoorwayYaw };
      };

      if (p < 0.45) {
        const s = sampleAt(outPath, p / 0.45);
        currentWorldPosRef.current = [s.x, s.z];
        currentYawRef.current = lerpAngle(currentYawRef.current, s.yaw, Math.min(1, dt * 12));
        nowWalking = true;
      } else if (p < 0.62) {
        const last = outPath[outPath.length - 1] || activeNav.seat;
        currentWorldPosRef.current = [last[0], last[1]];
        currentYawRef.current = lerpAngle(currentYawRef.current, targetDoorwayYaw, Math.min(1, dt * 10));
        nowWalking = false;
      } else {
        const s = sampleAt(backPath, (p - 0.62) / 0.38);
        currentWorldPosRef.current = [s.x, s.z];
        currentYawRef.current = lerpAngle(currentYawRef.current, s.yaw, Math.min(1, dt * 12));
        nowWalking = p < 0.99;
      }
    } else if (waypointsRef.current.length > 0) {
      // Follow queued orthogonal walkway waypoints at constant speed
      let remaining = WALK_SPEED * dt;
      while (remaining > 0 && waypointsRef.current.length > 0) {
        const nextPt = waypointsRef.current[0];
        const dx = nextPt[0] - currentWorldPosRef.current[0];
        const dz = nextPt[1] - currentWorldPosRef.current[1];
        const dist = Math.hypot(dx, dz);
        if (dist <= remaining || dist < 0.04) {
          currentWorldPosRef.current = [nextPt[0], nextPt[1]];
          remaining -= dist;
          waypointsRef.current.shift();
        } else {
          const nx = currentWorldPosRef.current[0] + (dx / dist) * remaining;
          const nz = currentWorldPosRef.current[1] + (dz / dist) * remaining;
          currentWorldPosRef.current = [nx, nz];
          const moveYaw = Math.atan2(dx, dz);
          currentYawRef.current = lerpAngle(currentYawRef.current, moveYaw, Math.min(1, dt * 12));
          remaining = 0;
        }
      }
      nowWalking = waypointsRef.current.length > 0;
    } else {
      // Seated strictly at state-assigned seat (lounge sofa/chair or workstation desk)
      currentWorldPosRef.current = [
        THREE.MathUtils.lerp(currentWorldPosRef.current[0], activeNav.seat[0], Math.min(1, dt * 10)),
        THREE.MathUtils.lerp(currentWorldPosRef.current[1], activeNav.seat[1], Math.min(1, dt * 10)),
      ];
      currentYawRef.current = lerpAngle(currentYawRef.current, activeNav.seatYaw, Math.min(1, dt * 10));
      nowWalking = false;
    }

    if (walkingRef.current !== nowWalking) {
      walkingRef.current = nowWalking;
      setIsWalking(nowWalking);
    }

    const bob = nowWalking ? Math.abs(Math.sin(t * 9.5)) * 0.032 : 0;
    groupRef.current.position.set(
      currentWorldPosRef.current[0] - homePos[0],
      0.02 + bob,
      currentWorldPosRef.current[1] - homePos[2]
    );
    groupRef.current.rotation.y = currentYawRef.current;
  });

  const initialLocalX = activeNav.seat[0] - homePos[0];
  const initialLocalZ = activeNav.seat[1] - homePos[2];

  return (
    <group ref={groupRef} position={[initialLocalX, 0.02, initialLocalZ]}>
      <StylizedFigure
        archetype={archetype}
        accent={accent}
        visualState={visualState}
        seated={!isWalking}
        isWalking={isWalking}
        lastCompletedAt={lastCompletedAt}
      />
    </group>
  );
}

export function AvatarPreviewCanvas({
  avatarId,
  avatarColor,
}: {
  avatarId: string;
  avatarColor: string;
}) {
  const archetype = useMemo(() => resolveAvatarArchetype(avatarId), [avatarId]);
  const accent = avatarColor || archetype.defaultAccent;

  return (
    <div className="relative h-44 w-full overflow-hidden rounded-xl border border-slate-700/80 bg-gradient-to-b from-slate-900/90 to-slate-950">
      <Canvas
        camera={{ position: [0, 1.15, 2.2], fov: 36 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[3, 5, 4]} intensity={1.4} color="#f8fafc" />
        <directionalLight position={[-3, 2, -2]} intensity={0.85} color={accent} />
        <group position={[0, -0.62, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <ringGeometry args={[0.42, 0.54, 32]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.9} side={THREE.DoubleSide} />
          </mesh>
          <StylizedFigure
            archetype={archetype}
            accent={accent}
            visualState="idle"
            seated={false}
            previewRotate
          />
        </group>
      </Canvas>
      <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between font-mono text-[9px] text-slate-300">
        <span className="rounded bg-slate-950/80 px-1.5 py-0.5 font-semibold text-cyan-200">
          {archetype.label}
        </span>
        <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-slate-400">
          {archetype.title}
        </span>
      </div>
    </div>
  );
}
