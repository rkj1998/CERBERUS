import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { AgentTransit, AgentVisualState } from '../types/cerberus';
import { resolveAvatarArchetype, type AvatarArchetype } from './avatarCatalog';
import { AnimatedGlbAvatar } from './assets/ModelLoader';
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
  label?: string;
  role?: string;
  showBadge?: boolean;
  isHandoff?: boolean;
  onSelect?: () => void;
}

function HairMesh({ style, color }: { style: AvatarArchetype['hairStyle']; color: string }) {
  switch (style) {
    case 'swept':
      return (
        <group>
          <mesh position={[0, 0.045, -0.015]} scale={[1.04, 0.85, 1.05]} castShadow>
            <sphereGeometry args={[0.122, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color={color} roughness={0.62} />
          </mesh>
          <mesh position={[0.025, 0.115, 0.045]} rotation={[0.45, 0.2, -0.35]} castShadow>
            <capsuleGeometry args={[0.036, 0.09, 6, 10]} />
            <meshStandardMaterial color={color} roughness={0.62} />
          </mesh>
        </group>
      );
    case 'bob':
      return (
        <group>
          <mesh position={[0, 0.035, -0.02]} scale={[1.06, 0.94, 1.08]} castShadow>
            <sphereGeometry args={[0.125, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.64]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
          <mesh position={[-0.1, -0.02, -0.02]} rotation={[0.08, 0, 0.12]} castShadow>
            <capsuleGeometry args={[0.042, 0.12, 6, 10]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
          <mesh position={[0.1, -0.02, -0.02]} rotation={[0.08, 0, -0.12]} castShadow>
            <capsuleGeometry args={[0.042, 0.12, 6, 10]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
          <mesh position={[0, -0.025, -0.09]} scale={[1.15, 0.9, 0.65]} castShadow>
            <sphereGeometry args={[0.11, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
        </group>
      );
    case 'ponytail':
      return (
        <group>
          <mesh position={[0, 0.045, -0.015]} scale={[1.02, 0.86, 1.04]} castShadow>
            <sphereGeometry args={[0.122, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.03, -0.14]} rotation={[0.55, 0, 0]} castShadow>
            <capsuleGeometry args={[0.034, 0.13, 6, 10]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        </group>
      );
    case 'quiff':
      return (
        <group>
          <mesh position={[0, 0.045, -0.01]} scale={[0.98, 0.84, 1.02]} castShadow>
            <sphereGeometry args={[0.118, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshStandardMaterial color={color} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.125, 0.055]} rotation={[-0.38, 0, 0]} scale={[1.1, 0.85, 0.95]} castShadow>
            <sphereGeometry args={[0.062, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.65} />
          </mesh>
        </group>
      );
    case 'crown':
      return (
        <group>
          <mesh position={[0, 0.042, -0.015]} scale={[1.04, 0.88, 1.04]} castShadow>
            <sphereGeometry args={[0.124, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.145, -0.038]} castShadow>
            <sphereGeometry args={[0.066, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        </group>
      );
    case 'undercut':
      return (
        <mesh position={[0, 0.085, 0.008]} rotation={[0.14, 0, 0]} scale={[0.92, 0.62, 1.12]} castShadow>
          <sphereGeometry args={[0.115, 14, 10]} />
          <meshStandardMaterial color={color} roughness={0.62} />
        </mesh>
      );
    case 'slick':
      return (
        <group>
          <mesh position={[0, 0.048, -0.018]} scale={[1.02, 0.86, 1.08]} castShadow>
            <sphereGeometry args={[0.121, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
            <meshStandardMaterial color={color} roughness={0.44} />
          </mesh>
          <mesh position={[0, 0.0, -0.095]} rotation={[0.2, 0, 0]} scale={[1.05, 0.8, 0.55]} castShadow>
            <sphereGeometry args={[0.098, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.44} />
          </mesh>
        </group>
      );
    case 'crop':
      return (
        <mesh position={[0, 0.042, -0.01]} scale={[1.01, 0.84, 1.02]} castShadow>
          <sphereGeometry args={[0.119, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color={color} roughness={0.72} />
        </mesh>
      );
    case 'parted':
    default:
      return (
        <group>
          <mesh position={[-0.018, 0.052, -0.012]} rotation={[0, 0, 0.14]} scale={[0.94, 0.8, 1.06]} castShadow>
            <sphereGeometry args={[0.118, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0.036, 0.048, -0.01]} rotation={[0, 0, -0.18]} scale={[0.78, 0.72, 1.0]} castShadow>
            <sphereGeometry args={[0.112, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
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
  const glow = active ? 1.85 : 0.75;
  switch (kind) {
    case 'visor':
      return (
        <mesh position={[0, 0.016, 0.098]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.022, 0.13, 6, 12]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow} toneMapped={false} />
        </mesh>
      );
    case 'cyber_visor':
      return (
        <group position={[0, 0.016, 0.096]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.03, 0.15, 6, 12]} />
            <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.024]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.014, 0.13, 4, 10]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow + 0.35} toneMapped={false} />
          </mesh>
        </group>
      );
    case 'glasses':
      return (
        <group position={[0, 0.015, 0.11]}>
          <mesh position={[-0.044, 0, 0]}>
            <torusGeometry args={[0.028, 0.0055, 8, 16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0.044, 0, 0]}>
            <torusGeometry args={[0.028, 0.0055, 8, 16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.005, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.004, 0.004, 0.036, 8]} />
            <meshStandardMaterial color={accent} metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'headset':
      return (
        <group>
          <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.128, 0.011, 8, 22, Math.PI]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.24} />
          </mesh>
          {[-0.12, 0.12].map((hx) => (
            <mesh key={hx} position={[hx, 0.005, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.034, 0.034, 0.028, 14]} />
              <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.24} />
            </mesh>
          ))}
          <mesh position={[0.068, -0.042, 0.095]} rotation={[0, -0.45, Math.PI / 2]}>
            <capsuleGeometry args={[0.006, 0.085, 4, 8]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow} toneMapped={false} />
          </mesh>
        </group>
      );
    case 'goggles':
      return (
        <group position={[0, 0.068, 0.095]}>
          {[-0.046, 0.046].map((gx) => (
            <mesh key={gx} position={[gx, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.028, 14]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow * 0.8} toneMapped={false} />
            </mesh>
          ))}
        </group>
      );
    case 'monocle':
      return (
        <mesh position={[0.044, 0.015, 0.112]}>
          <torusGeometry args={[0.026, 0.005, 8, 18]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={glow + 0.3} toneMapped={false} />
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

    // Breathing + posture lean + subtle walking twist on torso
    if (torsoRef.current) {
      const breath = Math.sin(t * 2.1) * 0.01;
      torsoRef.current.position.y = (seated ? 0.51 : 0.62) + breath;
      if (isWalking) {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, 0.05, Math.min(1, delta * 7));
        torsoRef.current.rotation.y = Math.sin(t * 9.5) * 0.06;
      } else if (visualState === 'streaming') {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, 0.14, Math.min(1, delta * 6));
        torsoRef.current.rotation.y = THREE.MathUtils.lerp(torsoRef.current.rotation.y, 0, Math.min(1, delta * 6));
      } else if (visualState === 'approval') {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, -0.04, Math.min(1, delta * 6));
        torsoRef.current.rotation.y = THREE.MathUtils.lerp(torsoRef.current.rotation.y, 0, Math.min(1, delta * 6));
      } else {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, seated ? -0.04 : 0.02, Math.min(1, delta * 5));
        torsoRef.current.rotation.y = THREE.MathUtils.lerp(torsoRef.current.rotation.y, 0, Math.min(1, delta * 5));
      }
    }

    // Head look / nod / monitor scan animations
    if (headRef.current) {
      if (recentlyCompleted) {
        headRef.current.rotation.x = Math.sin(t * 9) * 0.14;
        headRef.current.rotation.y = Math.sin(t * 2.2) * 0.14;
      } else if (visualState === 'streaming') {
        headRef.current.rotation.x = 0.09 + Math.sin(t * 3.1) * 0.035;
        headRef.current.rotation.y = Math.sin(t * 1.45) * 0.22;
      } else if (visualState === 'approval') {
        headRef.current.rotation.x = -0.05;
        headRef.current.rotation.y = Math.sin(t * 3.8) * 0.22;
      } else {
        headRef.current.rotation.x = Math.sin(t * 1.05) * 0.03;
        headRef.current.rotation.y = Math.sin(t * 0.72) * 0.16;
      }
    }

    // Articulated arms: walking swing, seated typing, alert raised hand, or relaxed idle
    if (leftArmRef.current && rightArmRef.current) {
      if (isWalking) {
        const swing = Math.sin(t * 9.5) * 0.42;
        leftArmRef.current.rotation.x = -swing;
        rightArmRef.current.rotation.x = swing;
        leftArmRef.current.rotation.z = 0.08;
        rightArmRef.current.rotation.z = -0.08;
      } else if (visualState === 'streaming') {
        leftArmRef.current.rotation.x = -1.04 + Math.sin(t * 11.2) * 0.1;
        rightArmRef.current.rotation.x = -1.04 + Math.cos(t * 12.1) * 0.1;
        leftArmRef.current.rotation.z = 0.14;
        rightArmRef.current.rotation.z = -0.14;
      } else if (visualState === 'approval') {
        leftArmRef.current.rotation.x = -0.22;
        rightArmRef.current.rotation.x = -2.18 + Math.sin(t * 5.2) * 0.09;
        leftArmRef.current.rotation.z = 0.1;
        rightArmRef.current.rotation.z = -0.2;
      } else if (seated) {
        leftArmRef.current.rotation.x = -0.68 + Math.sin(t * 1.5) * 0.025;
        rightArmRef.current.rotation.x = -0.68 + Math.cos(t * 1.5) * 0.025;
        leftArmRef.current.rotation.z = 0.1;
        rightArmRef.current.rotation.z = -0.1;
      } else {
        leftArmRef.current.rotation.x = Math.sin(t * 1.6) * 0.05;
        rightArmRef.current.rotation.x = -Math.sin(t * 1.6) * 0.05;
        leftArmRef.current.rotation.z = 0.09;
        rightArmRef.current.rotation.z = -0.09;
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

  const isLongCoat = archetype.outfitStyle === 'trench' || archetype.outfitStyle === 'coat';

  return (
    <group ref={rootRef}>
      {/* Smooth Sculpted Capsule Legs & Rounded Shoes */}
      {[-0.082, 0.082].map((lx, idx) => (
        <group
          key={lx}
          ref={idx === 0 ? leftLegRef : rightLegRef}
          position={[lx, seated ? 0.44 : 0.43, seated ? 0.04 : 0]}
        >
          {/* Upper thigh */}
          <mesh position={[0, -0.1, 0]} castShadow>
            <capsuleGeometry args={[0.056, 0.12, 6, 12]} />
            <meshStandardMaterial color={archetype.pantsColor} roughness={0.72} metalness={0.04} />
          </mesh>
          {/* Knee cap */}
          <mesh position={[0, -0.2, 0.008]} castShadow>
            <sphereGeometry args={[0.05, 10, 10]} />
            <meshStandardMaterial color={archetype.pantsColor} roughness={0.72} metalness={0.04} />
          </mesh>
          {/* Lower shin */}
          <mesh position={[0, -0.295, 0]} castShadow>
            <capsuleGeometry args={[0.048, 0.11, 6, 12]} />
            <meshStandardMaterial color={archetype.pantsColor} roughness={0.72} metalness={0.04} />
          </mesh>
          {/* Rounded shoe */}
          <mesh position={[0, -0.39, 0.032]} rotation={[Math.PI / 2, 0, 0]} scale={[1.0, 1.0, 0.72]} castShadow>
            <capsuleGeometry args={[0.048, 0.072, 6, 10]} />
            <meshStandardMaterial color="#111827" roughness={0.44} metalness={0.18} />
          </mesh>
        </group>
      ))}

      {/* Tapered Torso, Rounded Shoulders, Arms & Sculpted Head */}
      <group ref={torsoRef} position={[0, seated ? 0.51 : 0.62, 0]}>
        {/* Rounded hip / pelvis base */}
        <mesh position={[0, -0.02, 0]} scale={[1.15, 0.62, 0.76]} castShadow>
          <sphereGeometry args={[0.122, 14, 10]} />
          <meshStandardMaterial color={archetype.pantsColor} roughness={0.72} metalness={0.04} />
        </mesh>

        {/* Tapered sculpted suit/jacket torso */}
        <mesh position={[0, 0.16, 0]} scale={[1.04, 1.0, 0.68]} castShadow>
          <cylinderGeometry args={[0.165, 0.132, 0.36, 16]} />
          <meshStandardMaterial color={archetype.outfitColor} roughness={0.68} metalness={0.08} />
        </mesh>

        {/* Rounded shoulder yoke cap */}
        <mesh position={[0, 0.315, 0]} scale={[1.22, 0.48, 0.68]} castShadow>
          <sphereGeometry args={[0.138, 16, 10]} />
          <meshStandardMaterial color={archetype.outfitColor} roughness={0.68} metalness={0.08} />
        </mesh>

        {/* Optional flared trench / coat hem */}
        {isLongCoat && (
          <mesh position={[0, -0.06, 0]} scale={[1.04, 1.0, 0.7]} castShadow>
            <cylinderGeometry args={[0.138, 0.168, 0.16, 14]} />
            <meshStandardMaterial color={archetype.outfitColor} roughness={0.7} metalness={0.08} />
          </mesh>
        )}

        {/* Tailored inner shirt/V-panel */}
        <mesh position={[0, 0.22, 0.088]} scale={[0.72, 1.1, 0.28]}>
          <capsuleGeometry args={[0.056, 0.09, 6, 10]} />
          <meshStandardMaterial color={archetype.outfitStyle === 'turtleneck' ? archetype.outfitColor : '#e2e8f0'} roughness={0.62} />
        </mesh>

        {/* Subtle glowing role collar accent */}
        <mesh position={[0, 0.31, 0.072]} rotation={[0.42, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.011, 0.11, 4, 10]} />
          <meshStandardMaterial
            color={stateAccent}
            emissive={stateAccent}
            emissiveIntensity={visualState === 'idle' ? 0.42 : 1.4}
            toneMapped={false}
          />
        </mesh>

        {/* Subtle role chest badge */}
        {archetype.prop === 'badge' && (
          <mesh position={[0.085, 0.23, 0.096]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.01, 10]} />
            <meshStandardMaterial color={stateAccent} emissive={stateAccent} emissiveIntensity={1.2} toneMapped={false} />
          </mesh>
        )}

        {/* Left & Right Articulated Capsule Arms with Rounded Joints */}
        {[-0.195, 0.195].map((ax, idx) => (
          <group
            key={ax}
            ref={idx === 0 ? leftArmRef : rightArmRef}
            position={[ax, 0.295, 0]}
          >
            {/* Rounded shoulder cap */}
            <mesh castShadow>
              <sphereGeometry args={[0.056, 12, 10]} />
              <meshStandardMaterial color={archetype.outfitColor} roughness={0.68} metalness={0.08} />
            </mesh>
            {/* Upper arm */}
            <mesh position={[0, -0.09, 0]} castShadow>
              <capsuleGeometry args={[0.044, 0.095, 6, 10]} />
              <meshStandardMaterial color={archetype.outfitColor} roughness={0.68} metalness={0.08} />
            </mesh>
            {/* Elbow joint */}
            <mesh position={[0, -0.175, 0.004]} castShadow>
              <sphereGeometry args={[0.039, 10, 8]} />
              <meshStandardMaterial color={archetype.outfitColor} roughness={0.68} metalness={0.08} />
            </mesh>
            {/* Forearm */}
            <mesh position={[0, -0.245, 0.012]} rotation={[0.14, 0, 0]} castShadow>
              <capsuleGeometry args={[0.038, 0.08, 6, 10]} />
              <meshStandardMaterial color={archetype.outfitColor} roughness={0.68} metalness={0.08} />
            </mesh>
            {/* Rounded hand */}
            <mesh position={[0, -0.32, 0.022]}>
              <sphereGeometry args={[0.036, 10, 10]} />
              <meshStandardMaterial color={archetype.skinColor} roughness={0.58} />
            </mesh>
            {/* Optional tablet prop in right hand */}
            {idx === 1 && archetype.prop === 'tablet' && (
              <mesh position={[0, -0.31, 0.09]} rotation={[0.42, 0, 0]}>
                <boxGeometry args={[0.13, 0.014, 0.17]} />
                <meshStandardMaterial color="#1e293b" emissive={stateAccent} emissiveIntensity={0.45} />
              </mesh>
            )}
          </group>
        ))}

        {/* Smooth cylindrical neck */}
        <mesh position={[0, 0.375, 0]}>
          <cylinderGeometry args={[0.046, 0.054, 0.085, 12]} />
          <meshStandardMaterial color={archetype.skinColor} roughness={0.56} />
        </mesh>

        {/* Sculpted Head + Hair + Role Headgear */}
        <group ref={headRef} position={[0, 0.505, 0]}>
          <mesh scale={[0.94, 1.06, 0.98]} castShadow>
            <sphereGeometry args={[0.122, 16, 14]} />
            <meshStandardMaterial color={archetype.skinColor} roughness={0.54} />
          </mesh>
          {/* Glossy subtle stylized eyes */}
          <mesh position={[-0.042, 0.012, 0.106]}>
            <sphereGeometry args={[0.013, 10, 8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.1} />
          </mesh>
          <mesh position={[0.042, 0.012, 0.106]}>
            <sphereGeometry args={[0.013, 10, 8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.1} />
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
  label,
  role,
  showBadge = true,
  isHandoff = false,
  onSelect,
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

  const badgeInfo = isHandoff
    ? { text: 'Handoff', dot: 'bg-emerald-400 animate-pulse', textClass: 'text-emerald-200', border: 'border-emerald-400/55' }
    : visualState === 'streaming'
      ? { text: 'Streaming', dot: 'bg-cyan-400 animate-pulse', textClass: 'text-cyan-200', border: 'border-cyan-400/55' }
      : visualState === 'approval'
        ? { text: 'Approval', dot: 'bg-amber-400 animate-pulse', textClass: 'text-amber-200', border: 'border-amber-400/55' }
        : visualState === 'error'
          ? { text: 'Error', dot: 'bg-rose-400', textClass: 'text-rose-200', border: 'border-rose-400/55' }
          : null;
  const shortRole = (role ? role.split(/\s+/)[0] : label || agentId).toUpperCase();

  return (
    <group
      ref={groupRef}
      position={[initialLocalX, 0.02, initialLocalZ]}
      onClick={(e) => {
        if (!onSelect) return;
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        if (!onSelect) return;
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (!onSelect) return;
        document.body.style.cursor = 'auto';
      }}
    >
      <AnimatedGlbAvatar
        archetype={archetype}
        accent={accent}
        visualState={visualState}
        seated={!isWalking}
        isWalking={isWalking}
        fallback={
          <StylizedFigure
            archetype={archetype}
            accent={accent}
            visualState={visualState}
            seated={!isWalking}
            isWalking={isWalking}
            lastCompletedAt={lastCompletedAt}
          />
        }
      />
      {showBadge && badgeInfo && (
        <Html position={[0, 1.48, 0]} center distanceFactor={14} zIndexRange={[8, 0]}>
          <div
            className={`pointer-events-none inline-flex select-none items-center gap-1.5 whitespace-nowrap rounded-full border ${badgeInfo.border} bg-[#070d18]/82 px-2 py-0.5 font-mono text-[8.5px] font-semibold shadow-lg backdrop-blur-md`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${badgeInfo.dot}`} />
            <span className="text-slate-100">{shortRole}</span>
            <span className="text-slate-500">·</span>
            <span className={badgeInfo.textClass}>{badgeInfo.text}</span>
          </div>
        </Html>
      )}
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
