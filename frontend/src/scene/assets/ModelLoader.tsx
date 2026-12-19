import React, { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AgentVisualState } from '../../types/cerberus';
import type { AvatarArchetype } from '../avatarCatalog';
import { BUNDLED_MODELS } from './manifest';

class GlbErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function OptionalGlbModelInner({
  url,
  position,
  rotation,
  scale,
}: {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}) {
  const gltf = useGLTF(url);
  const cloned = useMemo(() => {
    const obj = cloneSkinned(gltf.scene);
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return obj;
  }, [gltf.scene]);

  return <primitive object={cloned} position={position} rotation={rotation} scale={scale} />;
}

export function OptionalGlbModel({
  assetKey,
  fallback,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: {
  assetKey: string;
  fallback: React.ReactNode;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}) {
  const entry = BUNDLED_MODELS[assetKey];
  if (!entry) return <>{fallback}</>;

  return (
    <GlbErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <OptionalGlbModelInner url={entry.url} position={position} rotation={rotation} scale={scale} />
      </Suspense>
    </GlbErrorBoundary>
  );
}

interface MixamoBones {
  hips?: THREE.Object3D;
  spine?: THREE.Object3D;
  spine2?: THREE.Object3D;
  head?: THREE.Object3D;
  leftUpLeg?: THREE.Object3D;
  rightUpLeg?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftForeArm?: THREE.Object3D;
  rightForeArm?: THREE.Object3D;
}

function findClip(clips: THREE.AnimationClip[], candidates: string[]): THREE.AnimationClip | undefined {
  for (const name of candidates) {
    const low = name.toLowerCase();
    const found = clips.find((c) => c.name.toLowerCase() === low || c.name.toLowerCase().includes(low));
    if (found) return found;
  }
  return undefined;
}

function AnimatedGlbAvatarInner({
  url,
  archetype,
  accent,
  visualState,
  seated,
  isWalking,
}: {
  url: string;
  archetype: AvatarArchetype;
  accent: string;
  visualState: AgentVisualState;
  seated: boolean;
  isWalking: boolean;
}) {
  const gltf = useGLTF(url);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const activeKeyRef = useRef<string>('');
  const bonesRef = useRef<MixamoBones>({});
  const baseHipsYRef = useRef<number>(0);

  const cloned = useMemo(() => {
    const root = cloneSkinned(gltf.scene);
    const suitColor = new THREE.Color(archetype.outfitColor);
    const accentColor = new THREE.Color(accent);

    const bones: MixamoBones = {};
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const cloneMat = (m: THREE.Material) => {
            const c = m.clone() as THREE.MeshStandardMaterial;
            if ('color' in c) {
              const nm = `${mesh.name} ${c.name}`.toLowerCase();
              if (nm.includes('joint') || nm.includes('accent') || nm.includes('trim')) {
                c.color.copy(accentColor);
                c.emissive.copy(accentColor);
                c.emissiveIntensity = 0.25;
                c.roughness = 0.34;
                c.metalness = 0.55;
              } else {
                c.color.copy(suitColor);
                c.roughness = 0.58;
                c.metalness = 0.14;
              }
            }
            return c;
          };
          mesh.material = Array.isArray(mesh.material)
            ? mesh.material.map(cloneMat)
            : cloneMat(mesh.material);
        }
      }

      const bn = obj.name.toLowerCase();
      if (bn.endsWith('hips')) bones.hips = obj;
      else if (bn.endsWith('spine2')) bones.spine2 = obj;
      else if (bn.endsWith('spine') && !bones.spine) bones.spine = obj;
      else if (bn.endsWith('head') && !bn.includes('top')) bones.head = obj;
      else if (bn.endsWith('leftupleg')) bones.leftUpLeg = obj;
      else if (bn.endsWith('rightupleg')) bones.rightUpLeg = obj;
      else if (bn.endsWith('leftleg')) bones.leftLeg = obj;
      else if (bn.endsWith('rightleg')) bones.rightLeg = obj;
      else if (bn.endsWith('leftforearm')) bones.leftForeArm = obj;
      else if (bn.endsWith('rightforearm')) bones.rightForeArm = obj;
      else if (bn.endsWith('leftarm')) bones.leftArm = obj;
      else if (bn.endsWith('rightarm')) bones.rightArm = obj;
    });

    bonesRef.current = bones;
    baseHipsYRef.current = bones.hips?.position.y ?? 100;
    return root;
  }, [gltf.scene, archetype.outfitColor, accent]);

  // Setup AnimationMixer and smooth crossFade actions
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;
    const actions: Record<string, THREE.AnimationAction> = {};

    const walkClip = findClip(gltf.animations, ['walk']);
    const idleClip = findClip(gltf.animations, ['idle']);
    const sitIdleClip = findClip(gltf.animations, ['sit_idle', 'sit']);
    const sitTypingClip = findClip(gltf.animations, ['sit_typing', 'typing']);
    const agreeClip = findClip(gltf.animations, ['agree']);

    if (walkClip) actions.walk = mixer.clipAction(walkClip);
    if (idleClip) actions.idle = mixer.clipAction(idleClip);
    if (sitIdleClip) actions.sit_idle = mixer.clipAction(sitIdleClip);
    if (sitTypingClip) actions.sit_typing = mixer.clipAction(sitTypingClip);
    if (agreeClip) actions.agree = mixer.clipAction(agreeClip);

    actionsRef.current = actions;
    const initial = actions.idle || Object.values(actions)[0];
    if (initial) {
      initial.play();
      activeKeyRef.current = actions.idle ? 'idle' : '';
    }

    return () => {
      mixer.stopAllAction();
      mixerRef.current = null;
      actionsRef.current = {};
    };
  }, [cloned, gltf.animations]);

  // Cross-fade animation clips smoothly when agent state changes
  const desiredClipKey = isWalking
    ? 'walk'
    : seated && visualState === 'streaming' && actionsRef.current.sit_typing
      ? 'sit_typing'
      : seated && actionsRef.current.sit_idle
        ? 'sit_idle'
        : visualState === 'approval' && actionsRef.current.agree
          ? 'agree'
          : 'idle';

  useEffect(() => {
    const actions = actionsRef.current;
    const nextAction = actions[desiredClipKey] || actions.idle;
    if (!nextAction || activeKeyRef.current === desiredClipKey) return;
    const prevAction = actions[activeKeyRef.current];
    nextAction.reset().play();
    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, 0.25, false);
    }
    activeKeyRef.current = desiredClipKey;
  }, [desiredClipKey]);

  const hasDedicatedSitClip = Boolean(actionsRef.current.sit_idle || actionsRef.current.sit_typing);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (mixerRef.current) {
      mixerRef.current.update(dt);
    }

    // Apply clean procedural Mixamo bone overrides when seated without a dedicated Sit_* clip
    const b = bonesRef.current;
    if (seated && !isWalking && !hasDedicatedSitClip) {
      const t = state.clock.elapsedTime;
      if (b.hips) {
        b.hips.position.y = baseHipsYRef.current * 0.56;
      }
      if (b.leftUpLeg) b.leftUpLeg.rotation.x = -1.42;
      if (b.rightUpLeg) b.rightUpLeg.rotation.x = -1.42;
      if (b.leftLeg) b.leftLeg.rotation.x = 1.48;
      if (b.rightLeg) b.rightLeg.rotation.x = 1.48;

      if (visualState === 'streaming') {
        if (b.spine) b.spine.rotation.x = 0.16;
        if (b.leftArm) {
          b.leftArm.rotation.x = -0.82 + Math.sin(t * 10.5) * 0.06;
          b.leftArm.rotation.z = -0.18;
        }
        if (b.rightArm) {
          b.rightArm.rotation.x = -0.82 + Math.cos(t * 11.4) * 0.06;
          b.rightArm.rotation.z = 0.18;
        }
        if (b.leftForeArm) b.leftForeArm.rotation.x = -0.78 + Math.sin(t * 12) * 0.08;
        if (b.rightForeArm) b.rightForeArm.rotation.x = -0.78 + Math.cos(t * 12.6) * 0.08;
        if (b.head) {
          b.head.rotation.x = 0.1 + Math.sin(t * 2.8) * 0.04;
          b.head.rotation.y = Math.sin(t * 1.4) * 0.18;
        }
      } else if (visualState === 'approval') {
        if (b.spine) b.spine.rotation.x = -0.04;
        if (b.rightArm) {
          b.rightArm.rotation.x = -2.2 + Math.sin(t * 4.5) * 0.08;
          b.rightArm.rotation.z = 0.15;
        }
        if (b.head) {
          b.head.rotation.y = Math.sin(t * 3.5) * 0.2;
        }
      } else {
        // Relaxed seated posture in Idle Lounge
        if (b.spine) b.spine.rotation.x = -0.06 + Math.sin(t * 1.8) * 0.018;
        if (b.leftArm) {
          b.leftArm.rotation.x = -0.36;
          b.leftArm.rotation.z = -0.18;
        }
        if (b.rightArm) {
          b.rightArm.rotation.x = -0.36;
          b.rightArm.rotation.z = 0.18;
        }
        if (b.leftForeArm) b.leftForeArm.rotation.x = -0.58;
        if (b.rightForeArm) b.rightForeArm.rotation.x = -0.58;
        if (b.head) {
          b.head.rotation.x = Math.sin(t * 1.0) * 0.03;
          b.head.rotation.y = Math.sin(t * 0.72) * 0.14;
        }
      }
    }
  });

  return <primitive object={cloned} scale={0.72} position={[0, seated && !isWalking ? 0.08 : 0, 0]} />;
}

export function AnimatedGlbAvatar({
  archetype,
  accent,
  visualState,
  seated,
  isWalking,
  fallback,
}: {
  archetype: AvatarArchetype;
  accent: string;
  visualState: AgentVisualState;
  seated: boolean;
  isWalking: boolean;
  fallback: React.ReactNode;
}) {
  const entry = BUNDLED_MODELS.agent_humanoid;
  if (!entry) return <>{fallback}</>;

  return (
    <GlbErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <AnimatedGlbAvatarInner
          url={entry.url}
          archetype={archetype}
          accent={accent}
          visualState={visualState}
          seated={seated}
          isWalking={isWalking}
        />
      </Suspense>
    </GlbErrorBoundary>
  );
}
