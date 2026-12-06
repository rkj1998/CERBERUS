import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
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
import { CameraRig } from './CameraRig';

function ObsidianFloor() {
  return (
    <group>
      {/* Matte obsidian base deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[28, 72]} />
        <meshStandardMaterial color="#070a10" metalness={0.78} roughness={0.42} />
      </mesh>

      {/* Architectural titanium concentric rings */}
      {[2.2, AGENT_RING_RADIUS, PERIPHERAL_RING_RADIUS, 13.5].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <ringGeometry args={[r - 0.03, r + 0.03, 96]} />
          <meshStandardMaterial color="#1f2937" metalness={0.9} roughness={0.25} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Subtle architectural grid */}
      <gridHelper args={[44, 44, '#1e293b', '#0f172a']} position={[0, 0.004, 0]} />
    </group>
  );
}

export function CommandScene() {
  const store = useCommandStore();

  const agentList = useMemo(
    () => Object.values(store.agents).sort((a, b) => (a.agentId === 'agent' ? -1 : b.agentId === 'agent' ? 1 : a.agentId.localeCompare(b.agentId))),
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
        camera={{ position: [0, 10.5, 14.5], fov: 42, near: 0.1, far: 120 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      >
        <color attach="background" args={['#07090d']} />
        <fog attach="fog" args={['#07090d', 18, 42]} />

        {/* Obsidian-and-titanium architectural lighting */}
        <ambientLight intensity={0.35} color="#94a3b8" />
        <directionalLight
          position={[8, 16, 10]}
          intensity={1.35}
          color="#e2e8f0"
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <pointLight position={[-10, 6, -8]} intensity={0.65} color="#38bdf8" distance={28} />
        <pointLight position={[10, 5, -6]} intensity={0.45} color="#818cf8" distance={24} />

        <ObsidianFloor />

        <CentralCore
          healthOk={store.healthOk}
          hasApprovals={store.approvals.length > 0}
          hasActiveRuns={hasActiveRuns}
          budget={store.budget}
          permissions={store.permissions}
          onSelectOverview={() => commandActions.setCameraPreset('overview')}
        />

        {agentList.map((agent) => (
          <AgentPod
            key={agent.agentId}
            agent={agent}
            position={agentPositions[agent.agentId] || [0, 0, 0]}
            selected={store.selectedAgentId === agent.agentId}
            onSelect={() => commandActions.selectAgent(agent.agentId, true)}
          />
        ))}

        <DataConduits
          agentPositions={agentPositions}
          peripheralPositions={peripheralPositions}
          tools={store.tools}
          pulses={store.pulses}
        />

        <CameraRig preset={store.cameraPreset} selectedAgentPos={selectedPos} />

        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.95}
            intensity={0.55}
            radius={0.55}
          />
          <Vignette eskil={false} offset={0.22} darkness={0.62} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
