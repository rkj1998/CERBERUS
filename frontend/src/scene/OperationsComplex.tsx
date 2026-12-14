import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getProceduralSurfaces } from './textures';

function ServerRack({ position, rotation = [0, 0, 0] }: { position: [number, number, number]; rotation?: [number, number, number] }) {
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    if (ledRef.current) {
      ledRef.current.emissiveIntensity = 1.1 + Math.sin(state.clock.elapsedTime * 2.4 + position[0] * 3) * 0.45;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      {/* Main obsidian server cabinet */}
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 2.1, 0.78]} />
        <meshStandardMaterial color="#0b1018" metalness={0.86} roughness={0.3} />
      </mesh>
      {/* Brushed titanium top & base rails */}
      <mesh position={[0, 2.13, 0]}>
        <boxGeometry args={[0.96, 0.08, 0.82]} />
        <meshStandardMaterial color="#334155" metalness={0.94} roughness={0.2} />
      </mesh>
      {/* Recessed blade face */}
      <mesh position={[0, 1.05, 0.395]}>
        <planeGeometry args={[0.78, 1.85]} />
        <meshStandardMaterial color="#111827" metalness={0.75} roughness={0.4} />
      </mesh>
      {/* Telemetry LED strip (cyan + warm amber accent) */}
      <mesh position={[-0.28, 1.1, 0.402]}>
        <planeGeometry args={[0.04, 1.6]} />
        <meshStandardMaterial
          ref={ledRef}
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={1.3}
          toneMapped={false}
        />
      </mesh>
      {[0.45, 0.85, 1.25, 1.65].map((y, idx) => (
        <mesh key={idx} position={[0.08, y, 0.402]}>
          <planeGeometry args={[0.48, 0.035]} />
          <meshStandardMaterial
            color={idx === 1 ? '#f59e0b' : '#38bdf8'}
            emissive={idx === 1 ? '#f59e0b' : '#0ea5e9'}
            emissiveIntensity={idx === 1 ? 1.5 : 0.85}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function HoloMapTable({ position }: { position: [number, number, number] }) {
  const holoRingRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (holoRingRef.current) holoRingRef.current.rotation.z += delta * 0.35;
  });

  return (
    <group position={position}>
      {/* Pedestal base */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.72, 1.1]} />
        <meshStandardMaterial color="#111827" metalness={0.88} roughness={0.28} />
      </mesh>
      {/* Titanium rim */}
      <mesh position={[0, 0.76, 0]} castShadow>
        <boxGeometry args={[2.1, 0.1, 1.45]} />
        <meshStandardMaterial color="#334155" metalness={0.94} roughness={0.2} />
      </mesh>
      {/* Glowing tactical map display */}
      <mesh position={[0, 0.815, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.82, 1.18]} />
        <meshStandardMaterial
          color="#0c4a6e"
          emissive="#38bdf8"
          emissiveIntensity={0.85}
          toneMapped={false}
        />
      </mesh>
      {/* Floating holographic ring projection */}
      <mesh ref={holoRingRef} position={[0, 1.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.44, 32]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={1.6}
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {/* Warm amber side tactical monitor */}
      <group position={[0.92, 1.05, -0.58]} rotation={[0, -0.4, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.62, 0.38, 0.04]} />
          <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.025]}>
          <planeGeometry args={[0.56, 0.31]} />
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#f59e0b"
            emissiveIntensity={1.25}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

function GlassPartition({
  position,
  rotation = [0, 0, 0],
  width = 4.2,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Bottom curb */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <boxGeometry args={[width, 0.24, 0.14]} />
        <meshStandardMaterial color="#1e293b" metalness={0.92} roughness={0.24} />
      </mesh>
      {/* Translucent glass wall */}
      <mesh position={[0, 1.02, 0]}>
        <boxGeometry args={[width - 0.16, 1.56, 0.04]} />
        <meshPhysicalMaterial
          color="#0f2136"
          metalness={0.08}
          roughness={0.08}
          transmission={0.74}
          thickness={0.18}
          ior={1.45}
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </mesh>
      {/* Top titanium rail & end mullions */}
      <mesh position={[0, 1.82, 0]}>
        <boxGeometry args={[width, 0.06, 0.09]} />
        <meshStandardMaterial color="#475569" metalness={0.95} roughness={0.18} />
      </mesh>
      <mesh position={[-width / 2 + 0.05, 1.0, 0]}>
        <boxGeometry args={[0.09, 1.72, 0.11]} />
        <meshStandardMaterial color="#334155" metalness={0.94} roughness={0.2} />
      </mesh>
      <mesh position={[width / 2 - 0.05, 1.0, 0]}>
        <boxGeometry args={[0.09, 1.72, 0.11]} />
        <meshStandardMaterial color="#334155" metalness={0.94} roughness={0.2} />
      </mesh>
    </group>
  );
}

export function OperationsComplex({
  agentPositions,
  peripheralPositions,
}: {
  agentPositions: Record<string, [number, number, number]>;
  peripheralPositions: Record<string, [number, number, number]>;
}) {
  const surfaces = useMemo(() => getProceduralSurfaces(), []);
  // Compute illuminated floor walkway strips connecting Core -> Agents and Core -> Peripherals
  const walkways = useMemo(() => {
    const out: Array<{ key: string; mid: [number, number, number]; length: number; angle: number; color: string }> = [];
    const addPath = (key: string, from: [number, number, number], to: [number, number, number], color: string) => {
      const dx = to[0] - from[0];
      const dz = to[2] - from[2];
      const length = Math.hypot(dx, dz);
      if (length < 0.5) return;
      out.push({
        key,
        mid: [(from[0] + to[0]) / 2, 0.014, (from[2] + to[2]) / 2],
        length,
        angle: -Math.atan2(dz, dx),
        color,
      });
    };
    Object.entries(agentPositions).forEach(([id, pos]) => addPath(`walk_a_${id}`, [0, 0, 0], pos, '#38bdf8'));
    Object.entries(peripheralPositions).forEach(([id, pos]) => addPath(`walk_p_${id}`, [0, 0, 0], pos, '#1e3a5f'));
    return out;
  }, [agentPositions, peripheralPositions]);

  return (
    <group>
      {/* Heavy Isometric Architectural Base Slab (XCOM cutaway command deck) */}
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <boxGeometry args={[26.4, 0.68, 26.4]} />
        <meshStandardMaterial
          color="#0a101b"
          metalness={0.86}
          roughness={0.78}
          roughnessMap={surfaces.brushedRoughnessMap}
          bumpMap={surfaces.brushedBumpMap}
          bumpScale={0.012}
        />
      </mesh>
      {/* Brushed titanium slab bevel edge */}
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[26.6, 0.06, 26.6]} />
        <meshStandardMaterial
          color="#2c3c54"
          metalness={0.94}
          roughness={0.55}
          roughnessMap={surfaces.brushedRoughnessMap}
        />
      </mesh>

      {/* Cutaway North & West Perimeter Architectural Bulkheads */}
      <group position={[0, 0, -13.0]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[26.2, 2.7, 0.45]} />
          <meshStandardMaterial
            color="#101827"
            metalness={0.88}
            roughness={0.72}
            roughnessMap={surfaces.brushedRoughnessMap}
            bumpMap={surfaces.brushedBumpMap}
            bumpScale={0.015}
          />
        </mesh>
        {/* Cool cyan structural cove light strip */}
        <mesh position={[0, 2.52, 0.24]}>
          <planeGeometry args={[25.2, 0.07]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.65} toneMapped={false} />
        </mesh>
        {/* Warm amber lower baseboard accent */}
        <mesh position={[0, 0.22, 0.24]}>
          <planeGeometry args={[25.2, 0.05]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.35} toneMapped={false} />
        </mesh>
        {/* Titanium bulkhead pilasters for architectural depth */}
        {[-9.6, -4.8, 0, 4.8, 9.6].map((x) => (
          <mesh key={x} position={[x, 1.35, 0.24]} castShadow>
            <boxGeometry args={[0.24, 2.66, 0.14]} />
            <meshStandardMaterial color="#273549" metalness={0.93} roughness={0.35} roughnessMap={surfaces.brushedRoughnessMap} />
          </mesh>
        ))}
      </group>

      <group position={[-13.0, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[26.2, 2.7, 0.45]} />
          <meshStandardMaterial
            color="#101827"
            metalness={0.88}
            roughness={0.72}
            roughnessMap={surfaces.brushedRoughnessMap}
            bumpMap={surfaces.brushedBumpMap}
            bumpScale={0.015}
          />
        </mesh>
        <mesh position={[0, 2.52, 0.24]}>
          <planeGeometry args={[25.2, 0.07]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.65} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.22, 0.24]}>
          <planeGeometry args={[25.2, 0.05]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.35} toneMapped={false} />
        </mesh>
        {[-9.6, -4.8, 0, 4.8, 9.6].map((x) => (
          <mesh key={x} position={[x, 1.35, 0.24]} castShadow>
            <boxGeometry args={[0.24, 2.66, 0.14]} />
            <meshStandardMaterial color="#273549" metalness={0.93} roughness={0.35} roughnessMap={surfaces.brushedRoughnessMap} />
          </mesh>
        ))}
      </group>

      {/* North-West Data Vault: Server Racks with Blinking Telemetry LEDs */}
      <ServerRack position={[-10.4, 0, -11.6]} />
      <ServerRack position={[-9.1, 0, -11.6]} />
      <ServerRack position={[-7.8, 0, -11.6]} />
      <ServerRack position={[-11.6, 0, -9.2]} rotation={[0, Math.PI / 2, 0]} />
      <ServerRack position={[-11.6, 0, -7.9]} rotation={[0, Math.PI / 2, 0]} />

      {/* East Operations Bay: Holographic Tactical Map Table */}
      <HoloMapTable position={[9.6, 0, -9.4]} />

      {/* Architectural Glass Bay Partition Walls */}
      <GlassPartition position={[-5.4, 0, -10.2]} rotation={[0, Math.PI / 2, 0]} width={4.6} />
      <GlassPartition position={[6.0, 0, -10.2]} rotation={[0, Math.PI / 2, 0]} width={4.6} />
      <GlassPartition position={[-10.2, 0, -5.2]} width={4.6} />

      {/* Illuminated Floor Walkways */}
      {walkways.map((w) => (
        <group key={w.key} position={w.mid} rotation={[0, w.angle, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w.length, 0.56]} />
            <meshStandardMaterial color="#101826" metalness={0.88} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.004, 0.26]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w.length, 0.032]} />
            <meshStandardMaterial color={w.color} emissive={w.color} emissiveIntensity={0.85} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.004, -0.26]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w.length, 0.032]} />
            <meshStandardMaterial color={w.color} emissive={w.color} emissiveIntensity={0.85} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
