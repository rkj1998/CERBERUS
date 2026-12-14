import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { CameraPreset } from '../types/cerberus';

interface CameraRigProps {
  preset: CameraPreset;
  selectedAgentPos: [number, number, number];
}

export function CameraRig({ preset, selectedAgentPos }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(2.8, 10.2, 14.8));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.5, 0));
  const transitioning = useRef(true);
  const initialFlyIn = useRef(true);

  // Initial cinematic camera fly-in on mount, settling into Overview; skipped on any user input
  useEffect(() => {
    camera.position.set(-14, 17, 22);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, -1, 0);
      controlsRef.current.update();
    }
    desiredPos.current.set(2.8, 10.2, 14.8);
    desiredTarget.current.set(0, 0.5, 0);
    transitioning.current = true;
    initialFlyIn.current = true;
  }, [camera]);

  useEffect(() => {
    if (initialFlyIn.current && preset === 'overview') {
      return;
    }
    initialFlyIn.current = false;
    if (preset === 'overview') {
      desiredPos.current.set(2.8, 10.2, 14.8);
      desiredTarget.current.set(0, 0.5, 0);
    } else if (preset === 'topdown') {
      desiredPos.current.set(0, 21.5, 0.01);
      desiredTarget.current.set(0, 0, 0);
    } else if (preset === 'focus') {
      const [x, y, z] = selectedAgentPos;
      const dir = new THREE.Vector3(x, 0, z);
      if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      dir.normalize();
      desiredPos.current.set(x + dir.x * 4.5, y + 3.5, z + dir.z * 4.5);
      desiredTarget.current.set(x, y + 0.95, z);
    }
    transitioning.current = true;
  }, [preset, selectedAgentPos[0], selectedAgentPos[1], selectedAgentPos[2]]);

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
      maxDistance={34}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        transitioning.current = false;
        initialFlyIn.current = false;
      }}
    />
  );
}
