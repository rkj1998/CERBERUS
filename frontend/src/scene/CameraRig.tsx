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
  const desiredPos = useRef(new THREE.Vector3(0, 10.5, 14.5));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.4, 0));
  const transitioning = useRef(true);

  useEffect(() => {
    if (preset === 'overview') {
      desiredPos.current.set(0, 10.5, 14.5);
      desiredTarget.current.set(0, 0.4, 0);
    } else if (preset === 'topdown') {
      desiredPos.current.set(0, 21.5, 0.01);
      desiredTarget.current.set(0, 0, 0);
    } else if (preset === 'focus') {
      const [x, y, z] = selectedAgentPos;
      const dir = new THREE.Vector3(x, 0, z);
      if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      dir.normalize();
      desiredPos.current.set(x + dir.x * 4.4, y + 3.4, z + dir.z * 4.4);
      desiredTarget.current.set(x, y + 0.85, z);
    }
    transitioning.current = true;
  }, [preset, selectedAgentPos[0], selectedAgentPos[1], selectedAgentPos[2]]);

  useFrame((_, delta) => {
    if (!transitioning.current || !controlsRef.current) return;
    const alpha = 1 - Math.exp(-delta * 4.5);
    camera.position.lerp(desiredPos.current, alpha);
    controlsRef.current.target.lerp(desiredTarget.current, alpha);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(desiredPos.current) < 0.05 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.05
    ) {
      transitioning.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      minDistance={3.5}
      maxDistance={32}
      maxPolarAngle={Math.PI / 2 - 0.06}
      onStart={() => {
        transitioning.current = false;
      }}
    />
  );
}
