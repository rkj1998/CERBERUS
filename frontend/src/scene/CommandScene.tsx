import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { commandActions, useCommandStore } from '../store/commandStore';
import {
  OUTBOX_DELIVERY_POS,
  getAgentPositions,
  getPeripheralPositions,
} from './layout';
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

      {/* Clean architectural studio tile grid (zero glowing concentric sci-fi rings) */}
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
        <Environment resolution={256} frames={1} environmentIntensity={theme.isLight ? 0.85 : 0.72}>
          <Lightformer
            form="rect"
            intensity={theme.isLight ? 2.6 : 2.1}
            color={theme.isLight ? '#ffffff' : '#e2f1ff'}
            scale={[22, 5, 1]}
            position={[0, 12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={theme.isLight ? 1.5 : 1.9}
            color={theme.rimLeftColor}
            scale={[16, 2.6, 1]}
            position={[-14, 6, -4]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={theme.isLight ? 1.3 : 1.6}
            color={theme.rimRightColor}
            scale={[16, 2.6, 1]}
            position={[14, 6, -4]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          <Lightformer
            form="ring"
            intensity={theme.isLight ? 1.15 : 1.35}
            color={theme.isLight ? '#f8fafc' : '#cbd5e1'}
            scale={14}
            position={[0, 7, -15]}
          />
          <Lightformer
            form="rect"
            intensity={theme.isLight ? 0.8 : 0.95}
            color={theme.isLight ? '#fef3c7' : '#38bdf8'}
            scale={[18, 2.0, 1]}
            position={[0, 3.5, 16]}
            rotation={[0, Math.PI, 0]}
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

        {agentList.map((agent, idx) => {
          const transit = store.transits.find((t) => t.agentId === agent.agentId);
          const transitTargetPos = transit
            ? transit.targetNodeId === 'outbox:handoff'
              ? OUTBOX_DELIVERY_POS
              : agentPositions[transit.targetNodeId]
            : undefined;
          return (
            <AgentPod
              key={agent.agentId}
              agent={agent}
              position={agentPositions[agent.agentId] || [0, 0, 0]}
              selected={store.selectedAgentId === agent.agentId}
              isLightTheme={theme.isLight}
              loungeSeatIndex={idx}
              transit={transit}
              transitTargetPos={transitTargetPos}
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
