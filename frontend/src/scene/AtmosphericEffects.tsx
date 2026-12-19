import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CameraPreset } from '../types/cerberus';
import type { EnvironmentThemeConfig } from './themes';

function SunbeamDustMotes({ isLight }: { isLight: boolean }) {
  const pointsRef = useRef<THREE.Points>(null);
  const count = 140;

  const { positions, seeds } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const s = new Float32Array(count);
    let rng = 54321;
    const rand = () => {
      rng = (rng * 16807) % 2147483647;
      return (rng - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -11.5 + rand() * 21.5;
      pos[i * 3 + 1] = 0.8 + rand() * 2.4;
      pos[i * 3 + 2] = -11.5 + rand() * 15.5;
      s[i] = rand() * Math.PI * 2;
    }
    return { positions: pos, seeds: s };
  }, []);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [positions]);

  useFrame((state, delta) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const phase = seeds[i];
      arr[idx] += Math.sin(t * 0.35 + phase) * 0.04 * dt;
      arr[idx + 1] += (0.04 + Math.cos(t * 0.28 + phase) * 0.015) * dt;
      arr[idx + 2] += Math.cos(t * 0.32 + phase) * 0.03 * dt;
      if (arr[idx + 1] > 3.25) arr[idx + 1] = 0.8;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color={isLight ? '#fef9c3' : '#bae6fd'}
        size={0.055}
        transparent
        opacity={isLight ? 0.32 : 0.22}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function EspressoSteam() {
  const pointsRef = useRef<THREE.Points>(null);
  const count = 18;
  // Idle Lounge espresso machine world position: center (-7.4, 9.0) + local (2.37, 1.12, 1.85)
  const baseX = -5.03;
  const baseY = 1.12;
  const baseZ = 10.85;

  const { positions, ages } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const a = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const frac = i / count;
      a[i] = frac;
      pos[i * 3] = baseX + Math.sin(frac * 6.28) * 0.04;
      pos[i * 3 + 1] = baseY + frac * 0.72;
      pos[i * 3 + 2] = baseZ + Math.cos(frac * 6.28) * 0.04;
    }
    return { positions: pos, ages: a };
  }, []);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [positions]);

  useFrame((state, delta) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      ages[i] = (ages[i] + dt * 0.38) % 1;
      const u = ages[i];
      const idx = i * 3;
      arr[idx] = baseX + Math.sin(t * 2.1 + i * 0.7) * 0.055 * u;
      arr[idx + 1] = baseY + u * 0.75;
      arr[idx + 2] = baseZ + Math.cos(t * 1.9 + i * 0.9) * 0.045 * u;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color="#f8fafc"
        size={0.075}
        transparent
        opacity={0.22}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function TwilightSkylineTwinkle() {
  const matRef = useRef<THREE.PointsMaterial>(null);
  const count = 40;

  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3);
    let rng = 99123;
    const rand = () => {
      rng = (rng * 16807) % 2147483647;
      return (rng - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      // Distribute softly behind North and West mullioned windows along horizon radius 48
      const angle = Math.PI * 0.65 + rand() * Math.PI * 0.85;
      const r = 48;
      pos[i * 3] = Math.cos(angle) * r;
      pos[i * 3 + 1] = 1.4 + rand() * 7.8;
      pos[i * 3 + 2] = Math.sin(angle) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((state) => {
    if (matRef.current) {
      matRef.current.opacity = 0.35 + Math.sin(state.clock.elapsedTime * 1.8) * 0.16;
    }
  });

  return (
    <points geometry={geometry}>
      <pointsMaterial
        ref={matRef}
        color="#fde68a"
        size={0.38}
        transparent
        opacity={0.42}
        depthWrite={false}
        fog={false}
        sizeAttenuation
      />
    </points>
  );
}

function CeilingLightTrusses({
  cameraPreset,
  isLight,
}: {
  cameraPreset: CameraPreset;
  isLight: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const opacityRef = useRef(1);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isLight ? '#64748b' : '#1e293b',
        metalness: 0.88,
        roughness: 0.28,
        transparent: true,
        opacity: 1,
      }),
    [isLight]
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const target = cameraPreset === 'topdown' ? 0 : 1;
    opacityRef.current = THREE.MathUtils.lerp(opacityRef.current, target, Math.min(1, dt * 8));
    mat.opacity = opacityRef.current;
    if (groupRef.current) {
      groupRef.current.visible = opacityRef.current > 0.02;
    }
  });

  const y = 3.25;
  const cableCoords: Array<[number, number]> = [
    [-8.6, -8.6],
    [8.6, -8.6],
    [-8.8, -1.6],
    [8.8, -1.6],
    [0, 0],
  ];

  return (
    <group ref={groupRef}>
      {/* Longitudinal ceiling truss rails above North & side bay wings */}
      <mesh position={[0, y, -8.6]} material={mat}>
        <boxGeometry args={[21.5, 0.08, 0.1]} />
      </mesh>
      <mesh position={[0, y, -1.6]} material={mat}>
        <boxGeometry args={[21.5, 0.08, 0.1]} />
      </mesh>
      <mesh position={[-8.8, y, -5.1]} material={mat}>
        <boxGeometry args={[0.1, 0.08, 8.2]} />
      </mesh>
      <mesh position={[8.8, y, -5.1]} material={mat}>
        <boxGeometry args={[0.1, 0.08, 8.2]} />
      </mesh>
      {/* Cross beams framing Central Hub */}
      <mesh position={[0, y, 0]} material={mat}>
        <boxGeometry args={[5.4, 0.07, 0.09]} />
      </mesh>
      <mesh position={[0, y, 0]} material={mat}>
        <boxGeometry args={[0.09, 0.07, 5.0]} />
      </mesh>
      {/* Slender vertical pendant drop cables */}
      {cableCoords.map(([cx, cz]) => (
        <mesh key={`${cx},${cz}`} position={[cx, y - 0.34, cz]} material={mat}>
          <cylinderGeometry args={[0.012, 0.012, 0.68, 6]} />
        </mesh>
      ))}
    </group>
  );
}

export function AtmosphericEffects({
  cameraPreset,
  theme,
}: {
  cameraPreset: CameraPreset;
  theme: EnvironmentThemeConfig;
}) {
  return (
    <group>
      <SunbeamDustMotes isLight={theme.isLight} />
      <EspressoSteam />
      {!theme.isLight && <TwilightSkylineTwinkle />}
      <CeilingLightTrusses cameraPreset={cameraPreset} isLight={theme.isLight} />
    </group>
  );
}
