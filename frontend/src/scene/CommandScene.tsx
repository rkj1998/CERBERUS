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
import { ENVIRONMENT_THEMES, type EnvironmentThemeConfig } from './themes';
import { WORKSPACE_PRESETS } from './workspacePresets';

function ArchitecturalFloor({ theme }: { theme: EnvironmentThemeConfig }) {
  const surfaces = useMemo(() => getProceduralSurfaces(), []);

  return (
    <group>
      {/* Clean tiled architectural studio floor (zero spiderweb lines) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} receiveShadow>
        <planeGeometry args={[26.2, 26.2]} />
        <meshStandardMaterial
          map={theme.isLight ? undefined : surfaces.floorColorMap}
          roughnessMap={surfaces.floorRoughnessMap}
          color={theme.floorTint}
          metalness={theme.floorMetalness}
          roughness={theme.floorRoughness}
        />
      </mesh>

      {/* Subtle architectural concentric ring markers around Core and Agent Ring */}
      {[2.35, AGENT_RING_RADIUS, PERIPHERAL_RING_RADIUS].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
          <ringGeometry args={[r - 0.022, r + 0.022, 96]} />
          <meshStandardMaterial
            color={theme.ringColor}
            metalness={theme.isLight ? 0.35 : 0.85}
            roughness={0.35}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Subtle architectural tile grid */}
      <gridHelper args={[26, 26, theme.gridPrimary, theme.gridSecondary]} position={[0, 0.003, 0]} />
    </group>
  );
}

export function CommandScene() {
  const store = useCommandStore();
  const theme = ENVIRONMENT_THEMES[store.environmentTheme] || ENVIRONMENT_THEMES['midnight-slate'];

  const agentList = useMemo(
    () =>
      Object.values(store.agents).sort((a, b) =>
        a.agentId === 'agent' ? -1 : b.agentId === 'agent' ? 1 : a.agentId.localeCompare(b.agentId)
      ),
    [store.agents]
  );

  const agentPositions = useMemo(
    () => getAgentPositions(agentList),
    [agentList]
  );

  const presetZones = WORKSPACE_PRESETS[store.workspacePreset]?.zones || [];

  const peripheralPositions = useMemo(() => getPeripheralPositions(), []);
  const selectedPos = agentPositions[store.selectedAgentId] || [0, 0, 0];
  const activeCrewCount = agentList.filter((a) => a.visualState === 'streaming').length;
  const hasActiveRuns = activeCrewCount > 0;
  const kpiMetrics = useMemo(
    () => ({
      activeCrew: activeCrewCount,
      totalCrew: agentList.length,
      spentTodayUsd: store.budget.spentTodayUsd,
      pendingApprovals: store.approvals.length,
      healthOk: store.healthOk,
    }),
    [activeCrewCount, agentList.length, store.budget.spentTodayUsd, store.approvals.length, store.healthOk]
  );

  return (
    <div className="fixed inset-0 h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [-14, 17, 22], fov: 42, near: 0.1, far: 140 }}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: theme.exposure,
        }}
      >
        <color attach="background" args={[theme.background]} />
        <fog attach="fog" args={[theme.fogColor, theme.fogNear, theme.fogFar]} />

        {/* Studio HDRI-free procedural Lightformer environment */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={theme.isLight ? 2.8 : 2.2}
            color={theme.isLight ? '#ffffff' : '#e2f1ff'}
            scale={[20, 4, 1]}
            position={[0, 12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={theme.isLight ? 1.4 : 1.8}
            color={theme.rimLeftColor}
            scale={[14, 2.2, 1]}
            position={[-14, 6, -4]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={theme.isLight ? 1.2 : 1.5}
            color={theme.rimRightColor}
            scale={[14, 2.2, 1]}
            position={[14, 6, -4]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          <Lightformer
            form="ring"
            intensity={1.1}
            color={theme.isLight ? '#f8fafc' : '#cbd5e1'}
            scale={10}
            position={[0, 7, -15]}
          />
        </Environment>

        {/* Studio hemisphere sky/ground + directional sun + dual-tone rim lighting */}
        <ambientLight intensity={theme.ambientIntensity} color={theme.ambientColor} />
        <hemisphereLight args={[theme.hemiSky, theme.hemiGround, theme.hemiIntensity]} />
        <directionalLight
          position={[10, 19, 12]}
          intensity={theme.keyIntensity}
          color={theme.keyColor}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={18}
          shadow-camera-bottom={-18}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-13, 9, -11]} intensity={theme.rimLeftIntensity} color={theme.rimLeftColor} />
        <directionalLight position={[12, 6, 10]} intensity={theme.rimRightIntensity} color={theme.rimRightColor} />
        <pointLight position={[0, 5.5, 0]} intensity={theme.isLight ? 0.35 : 0.72} color={theme.accentPrimary} distance={16} />

        <ArchitecturalFloor theme={theme} />
        <OperationsComplex
          theme={theme}
          zones={presetZones}
          items={store.furnitureItems}
          kpiMetrics={kpiMetrics}
          buildMode={store.placementMode}
          buildToolMode={store.buildToolMode}
          buildSelectedKind={store.buildSelectedKind}
          buildRotation={store.buildRotation}
          onPlaceAt={(x, z) => commandActions.placeFurnitureAt(x, z)}
          onRemoveItem={(id) => commandActions.removeFurnitureItem(id)}
        />

        <PlacementSlots isLightTheme={theme.isLight} />

        <ContactShadows
          position={[0, 0.012, 0]}
          opacity={theme.contactShadowOpacity}
          scale={30}
          blur={2.1}
          far={6}
          resolution={512}
          color={theme.isLight ? '#334155' : '#02040a'}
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
              isLightTheme={theme.isLight}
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
          isLightTheme={theme.isLight}
        />

        <CameraRig preset={store.cameraPreset} selectedAgentPos={selectedPos} />

        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={theme.bloomThreshold}
            luminanceSmoothing={0.22}
            intensity={theme.bloomIntensity}
            radius={0.5}
          />
          <Vignette eskil={false} offset={0.24} darkness={theme.vignetteDarkness} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
