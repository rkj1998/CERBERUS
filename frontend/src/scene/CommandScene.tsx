import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, Bloom, N8AO, Vignette } from '@react-three/postprocessing';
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
import { CameraRig, type CameraFocusTarget } from './CameraRig';
import { AtmosphericEffects } from './AtmosphericEffects';
import { getBayYaw, getLoungeNavPoints } from './navigation';
import { getProceduralSurfaces, getSkyHorizonTexture } from './textures';
import { ENVIRONMENT_THEMES, type EnvironmentThemeConfig } from './themes';
import { WORKSPACE_PRESETS } from './workspacePresets';

function SkyHorizonDome({ isLight }: { isLight: boolean }) {
  const skyTex = useMemo(() => getSkyHorizonTexture(isLight), [isLight]);
  return (
    <mesh>
      <sphereGeometry args={[68, 32, 20]} />
      <meshBasicMaterial map={skyTex} side={THREE.BackSide} fog={false} depthWrite={false} />
    </mesh>
  );
}

function ArchitecturalFloor({ theme }: { theme: EnvironmentThemeConfig }) {
  const surfaces = useMemo(() => getProceduralSurfaces(), []);
  const useOak =
    theme.id === ('nordic-oak' as string) ||
    theme.id === 'warm-executive' ||
    theme.id === 'daylight-studio';
  const normalScale = useMemo(() => new THREE.Vector2(useOak ? 0.35 : 0.3, useOak ? 0.35 : 0.3), [useOak]);

  return (
    <group>
      {/* Crisp PBR tiled/oak architectural floor (subtle clearcoat sheen on oak planks) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} receiveShadow>
        <planeGeometry args={[26.2, 26.2]} />
        {useOak ? (
          <meshPhysicalMaterial
            map={surfaces.oakFloorColorMap}
            normalMap={surfaces.oakFloorNormalMap}
            normalScale={normalScale}
            roughnessMap={surfaces.oakFloorRoughnessMap}
            color="#f7f2ea"
            metalness={theme.floorMetalness}
            roughness={0.52}
            clearcoat={0.28}
            clearcoatRoughness={0.36}
          />
        ) : (
          <meshStandardMaterial
            map={surfaces.floorColorMap}
            normalMap={surfaces.floorNormalMap}
            normalScale={normalScale}
            roughnessMap={surfaces.floorRoughnessMap}
            color={theme.floorTint}
            metalness={theme.floorMetalness}
            roughness={theme.floorRoughness}
          />
        )}
      </mesh>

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
  const focusTarget = useMemo<CameraFocusTarget>(() => {
    const idx = Math.max(
      0,
      agentList.findIndex((a) => a.agentId === store.selectedAgentId)
    );
    const selectedAgent = agentList[idx];
    const isExec = (selectedAgent?.agentId ?? store.selectedAgentId) === 'agent';
    if (selectedAgent && selectedAgent.visualState === 'idle') {
      const lounge = getLoungeNavPoints(idx);
      return {
        position: [lounge.seat[0], 0, lounge.seat[1]],
        forwardYaw: lounge.seatYaw,
        isLounge: true,
        isExecutive: isExec,
      };
    }
    return {
      position: selectedPos,
      forwardYaw: getBayYaw(isExec, selectedPos),
      isLounge: false,
      isExecutive: isExec,
    };
  }, [agentList, selectedPos, store.selectedAgentId]);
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
        shadows="soft"
        dpr={[1, 2]}
        camera={{ position: [-14, 17, 22], fov: 42, near: 0.1, far: 160 }}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: theme.exposure,
        }}
      >
        <color attach="background" args={[theme.background]} />
        <fog attach="fog" args={[theme.fogColor, theme.fogNear, theme.fogFar]} />
        <SkyHorizonDome isLight={theme.isLight} />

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
          position={[-14, 17, -14]}
          intensity={theme.keyIntensity}
          color={theme.keyColor}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-17}
          shadow-camera-right={17}
          shadow-camera-top={17}
          shadow-camera-bottom={-17}
          shadow-bias={-0.0003}
          shadow-radius={3}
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
              showAgentBadges={store.showAgentBadges}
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

        <AtmosphericEffects cameraPreset={store.cameraPreset} theme={theme} />

        <CameraRig
          preset={store.cameraPreset}
          selectedAgentPos={selectedPos}
          focusTarget={focusTarget}
        />

        <EffectComposer multisampling={0}>
          <N8AO
            halfRes
            aoRadius={0.7}
            distanceFalloff={1.0}
            intensity={theme.isLight ? 1.55 : 2.1}
            quality="performance"
            color={theme.isLight ? '#1e293b' : '#020617'}
          />
          <Bloom
            mipmapBlur
            luminanceThreshold={1.05}
            luminanceSmoothing={0.22}
            intensity={theme.isLight ? 0.22 : 0.35}
            radius={0.48}
          />
          <Vignette eskil={false} offset={0.24} darkness={theme.vignetteDarkness} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
