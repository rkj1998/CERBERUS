import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { commandActions, useCommandStore } from '../store/commandStore';
import {
  AGENT_RING_RADIUS,
  PERIPHERAL_RING_RADIUS,
  getAgentPositions,
  getPeripheralPositions,
} from './layout';
import { CentralCore } from './CentralCore';
import { AgentPod } from './AgentPod';
import { DataConduits } from './DataConduits';
import { OperationsComplex } from './OperationsComplex';
import { PlacementSlots } from './PlacementSlots';
import { CameraRig } from './CameraRig';
import { getProceduralSurfaces } from './textures';

function ObsidianFloor() {
  const surfaces = useMemo(() => getProceduralSurfaces(), []);
  const radialSpokes = useMemo(() => {
    const angles: number[] = [];
    for (let i = 0; i < 12; i++) angles.push((i / 12) * Math.PI * 2);
    return angles;
  }, []);

  return (
    <group>
      {/* Brushed obsidian deck with procedural architectural tile & roughness map */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
        <circleGeometry args={[30, 96]} />
        <meshStandardMaterial
          map={surfaces.floorColorMap}
          roughnessMap={surfaces.floorRoughnessMap}
          color="#cbd5e1"
          metalness={0.84}
          roughness={0.92}
        />
      </mesh>

      {/* Subtle etched titanium concentric circuit rings */}
      {[2.35, AGENT_RING_RADIUS - 0.9, AGENT_RING_RADIUS, AGENT_RING_RADIUS + 0.9, PERIPHERAL_RING_RADIUS, 13.4].map(
        (r, i) => (
          <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
            <ringGeometry args={[r - (i % 2 === 0 ? 0.032 : 0.016), r + (i % 2 === 0 ? 0.032 : 0.016), 96]} />
            <meshStandardMaterial
              color={i === 2 || i === 4 ? '#334155' : '#1e293b'}
              metalness={0.92}
              roughness={0.22}
              side={THREE.DoubleSide}
            />
          </mesh>
        )
      )}

      {/* Radial floor circuit spokes & compass ticks */}
      {radialSpokes.map((angle, idx) => (
        <group key={idx} rotation={[0, angle, 0]}>
          <mesh position={[6.8, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[8.8, 0.022]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.28} />
          </mesh>
          <mesh position={[13.85, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.55, 0.05]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0ea5e9"
              emissiveIntensity={0.45}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Subtle architectural micro-grid */}
      <gridHelper args={[44, 44, '#1e293b', '#0d1422']} position={[0, 0.003, 0]} />
    </group>
  );
}

export function CommandScene() {
  const store = useCommandStore();

  const agentList = useMemo(
    () =>
      Object.values(store.agents).sort((a, b) =>
        a.agentId === 'agent' ? -1 : b.agentId === 'agent' ? 1 : a.agentId.localeCompare(b.agentId)
      ),
    [store.agents]
  );

  const agentPositions = useMemo(
    () => getAgentPositions(agentList.map((a) => a.agentId)),
    [agentList]
  );

  const peripheralPositions = useMemo(() => getPeripheralPositions(), []);
  const selectedPos = agentPositions[store.selectedAgentId] || [0, 0, 0];
  const hasActiveRuns = agentList.some((a) => a.visualState === 'streaming');

  return (
    <div className="fixed inset-0 h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [-14, 17, 22], fov: 42, near: 0.1, far: 140 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
      >
        <color attach="background" args={['#06090f']} />
        <fog attach="fog" args={['#06090f', 20, 48]} />

        {/* Procedural studio environment for crisp specular titanium & glass reflections */}
        <Environment resolution={256} frames={1}>
          {/* Overhead cool-white architectural light strip */}
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#e2f1ff"
            scale={[18, 2.5, 1]}
            position={[0, 12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          {/* Left cyan-titanium rim strip */}
          <Lightformer
            form="rect"
            intensity={1.8}
            color="#38bdf8"
            scale={[14, 2, 1]}
            position={[-14, 6, -4]}
            rotation={[0, Math.PI / 2, 0]}
          />
          {/* Right silver-indigo rim strip */}
          <Lightformer
            form="rect"
            intensity={1.5}
            color="#a5b4fc"
            scale={[14, 2, 1]}
            position={[14, 6, -4]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          {/* Warm amber workstation bounce strip */}
          <Lightformer
            form="rect"
            intensity={1.25}
            color="#f59e0b"
            scale={[10, 1.5, 1]}
            position={[0, 4.5, 14]}
            rotation={[0, Math.PI, 0]}
          />
          {/* Back horizon accent bar */}
          <Lightformer
            form="ring"
            intensity={1.1}
            color="#cbd5e1"
            scale={10}
            position={[0, 7, -15]}
          />
        </Environment>

        {/* Studio key + dual-tone cyan/amber architectural rim lighting */}
        <ambientLight intensity={0.26} color="#94a3b8" />
        <directionalLight
          position={[9, 18, 11]}
          intensity={1.55}
          color="#f1f5f9"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-13, 9, -11]} intensity={0.95} color="#38bdf8" />
        <directionalLight position={[12, 6, 10]} intensity={0.68} color="#f59e0b" />
        <pointLight position={[0, 5.5, 0]} intensity={0.72} color="#bae6fd" distance={16} />

        <ObsidianFloor />
        <OperationsComplex agentPositions={agentPositions} peripheralPositions={peripheralPositions} />
        <PlacementSlots />

        <ContactShadows
          position={[0, 0.012, 0]}
          opacity={0.62}
          scale={30}
          blur={2.1}
          far={6}
          resolution={512}
          color="#02040a"
        />

        <CentralCore
          healthOk={store.healthOk}
          hasApprovals={store.approvals.length > 0}
          hasActiveRuns={hasActiveRuns}
          budget={store.budget}
          permissions={store.permissions}
          onSelectOverview={() => commandActions.setCameraPreset('overview')}
        />

        {agentList.map((agent) => {
          const transit = store.transits.find((t) => t.agentId === agent.agentId);
          return (
            <AgentPod
              key={agent.agentId}
              agent={agent}
              position={agentPositions[agent.agentId] || [0, 0, 0]}
              selected={store.selectedAgentId === agent.agentId}
              transit={transit}
              transitTargetPos={transit ? peripheralPositions[transit.targetNodeId] : undefined}
              onSelect={() => commandActions.selectAgent(agent.agentId, true)}
            />
          );
        })}

        <DataConduits
          agentPositions={agentPositions}
          peripheralPositions={peripheralPositions}
          tools={store.tools}
          pulses={store.pulses}
        />

        <CameraRig preset={store.cameraPreset} selectedAgentPos={selectedPos} />

        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={1.08} luminanceSmoothing={0.22} intensity={0.48} radius={0.52} />
          <Vignette eskil={false} offset={0.24} darkness={0.52} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
