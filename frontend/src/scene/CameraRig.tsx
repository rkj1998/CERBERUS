import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { CameraPreset } from '../types/cerberus';

export interface CameraFocusTarget {
  position: [number, number, number];
  forwardYaw: number;
  isLounge: boolean;
  isExecutive: boolean;
}

interface CameraRigProps {
  preset: CameraPreset;
  selectedAgentPos: [number, number, number];
  focusTarget?: CameraFocusTarget;
}

export function CameraRig({ preset, selectedAgentPos, focusTarget }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(1.8, 16.5, 22.8));
  const desiredTarget = useRef(new THREE.Vector3(1.8, 0.2, 0.2));
  const transitioning = useRef(true);
  const initialFlyIn = useRef(true);

  const fx = focusTarget ? focusTarget.position[0] : selectedAgentPos[0];
  const fy = focusTarget ? focusTarget.position[1] : selectedAgentPos[1];
  const fz = focusTarget ? focusTarget.position[2] : selectedAgentPos[2];
  const fYaw = focusTarget ? focusTarget.forwardYaw : 0;
  const fIsLounge = Boolean(focusTarget?.isLounge);
  const fIsExec = Boolean(focusTarget?.isExecutive);

  // Initial cinematic camera fly-in on mount, settling into Overview; skipped on any user input
  useEffect(() => {
    camera.position.set(-14, 21, 28);
    if (controlsRef.current) {
      controlsRef.current.target.set(1.8, -0.5, 0);
      controlsRef.current.update();
    }
    desiredPos.current.set(1.8, 16.5, 22.8);
    desiredTarget.current.set(1.8, 0.2, 0.2);
    transitioning.current = true;
    initialFlyIn.current = true;
  }, [camera]);

  useEffect(() => {
    if (initialFlyIn.current && preset === 'overview') {
      return;
    }
    initialFlyIn.current = false;
    if (preset === 'overview') {
      desiredPos.current.set(1.8, 16.5, 22.8);
      desiredTarget.current.set(1.8, 0.2, 0.2);
    } else if (preset === 'topdown') {
      desiredPos.current.set(1.8, 33.5, 0.01);
      desiredTarget.current.set(1.8, 0, 0);
    } else if (preset === 'focus') {
      const sin = Math.sin(fYaw);
      const cos = Math.cos(fYaw);
      const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
        fx + lx * cos + lz * sin,
        fy + ly,
        fz - lx * sin + lz * cos,
      ];

      if (fIsLounge) {
        const [cx, cy, cz] = toWorld(1.15, 2.25, 2.55);
        desiredPos.current.set(cx, cy, cz);
        desiredTarget.current.set(fx, fy + 0.85, fz);
      } else if (fIsExec) {
        const [cx, cy, cz] = toWorld(2.55, 2.65, 1.55);
        const [tx, ty, tz] = toWorld(0, 0.92, -0.1);
        desiredPos.current.set(cx, cy, cz);
        desiredTarget.current.set(tx, ty, tz);
      } else {
        const [cx, cy, cz] = toWorld(2.05, 2.4, 1.6);
        desiredPos.current.set(cx, cy, cz);
        desiredTarget.current.set(fx, fy + 0.92, fz);
      }
    }
    transitioning.current = true;
  }, [preset, fx, fy, fz, fYaw, fIsLounge, fIsExec]);

  useFrame((_, delta) => {
    if (!transitioning.current || !controlsRef.current) return;
    const dt = Math.min(delta, 0.05);
    const rate = initialFlyIn.current ? 2.2 : 5.4;
    const alpha = 1 - Math.exp(-dt * rate);
    camera.position.lerp(desiredPos.current, alpha);
    controlsRef.current.target.lerp(desiredTarget.current, alpha);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(desiredPos.current) < 0.04 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.04
    ) {
      camera.position.copy(desiredPos.current);
      controlsRef.current.target.copy(desiredTarget.current);
      controlsRef.current.update();
      transitioning.current = false;
      initialFlyIn.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.055}
      rotateSpeed={0.82}
      zoomSpeed={0.9}
      minDistance={3.5}
      maxDistance={46}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        transitioning.current = false;
        initialFlyIn.current = false;
      }}
    />
  );
}
