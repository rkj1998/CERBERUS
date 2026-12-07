import { useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { PlacedCapabilityModule } from '../types/cerberus';

export const FLOOR_SLOTS: Array<{ slotId: number; position: [number, number, number]; label: string }> = [
  { slotId: 1, position: [-7.2, 0, 7.2], label: 'BAY SLOT 01' },
  { slotId: 2, position: [7.2, 0, 7.2], label: 'BAY SLOT 02' },
  { slotId: 3, position: [-10.5, 0, 1.5], label: 'BAY SLOT 03' },
  { slotId: 4, position: [10.5, 0, 1.5], label: 'BAY SLOT 04' },
];

function PlacedModuleMesh({ mod, position }: { mod: PlacedCapabilityModule; position: [number, number, number] }) {
  const accent =
    mod.kind === 'erp_gateway'
      ? '#f59e0b'
      : mod.kind === 'outbox_terminal'
        ? '#34d399'
        : '#38bdf8';

  return (
    <group position={position}>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.28, 1.6]} />
        <meshStandardMaterial color="#0f1522" metalness={0.88} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.78, 0]} castShadow>
        <boxGeometry args={[1.05, 1.0, 0.9]} />
        <meshStandardMaterial color="#1f2937" metalness={0.92} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.9, 0.46]}>
        <planeGeometry args={[0.78, 0.36]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      <Html position={[0, 1.65, 0]} center distanceFactor={16} zIndexRange={[8, 0]}>
        <div className="pointer-events-none select-none whitespace-nowrap rounded border border-slate-700/80 bg-[#080c14]/85 px-2 py-0.5 font-mono text-[9px] text-slate-200">
          {mod.label}
        </div>
      </Html>
    </group>
  );
}

export function PlacementSlots() {
  const store = useCommandStore();
  const [activeSlot, setActiveSlot] = useState<number | null>(null);

  return (
    <group>
      {FLOOR_SLOTS.map((slot) => {
        const placed = store.placedModules.find((m) => m.slotId === slot.slotId);
        if (placed) {
          return <PlacedModuleMesh key={slot.slotId} mod={placed} position={slot.position} />;
        }
        if (!store.placementMode) return null;

        const isSelected = activeSlot === slot.slotId;
        return (
          <group
            key={slot.slotId}
            position={slot.position}
            onClick={(e) => {
              e.stopPropagation();
              setActiveSlot(isSelected ? null : slot.slotId);
            }}
          >
            <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.78, 0.95, 6]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#f59e0b"
                emissiveIntensity={1.6}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.76, 6]} />
              <meshStandardMaterial color="#f59e0b" transparent opacity={0.14} side={THREE.DoubleSide} />
            </mesh>

            <Html position={[0, 0.65, 0]} center distanceFactor={15} zIndexRange={[20, 0]}>
              {isSelected ? (
                <div className="w-44 rounded-xl border border-amber-400/60 bg-[#0b1019]/95 p-2 font-mono text-[10px] text-slate-200 shadow-xl backdrop-blur-md">
                  <div className="mb-1.5 font-semibold text-amber-300">{slot.label}</div>
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSlot(null);
                        commandActions.togglePlacementMode();
                        commandActions.setCrewModalOpen(true);
                      }}
                      className="w-full rounded bg-cyan-500/20 px-2 py-1 text-left text-cyan-100 hover:bg-cyan-500/35"
                    >
                      + Deploy Specialist Bay
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        commandActions.placeCapabilityModule(slot.slotId, 'erp_gateway', 'ERP GATEWAY');
                        setActiveSlot(null);
                      }}
                      className="w-full rounded bg-amber-500/20 px-2 py-1 text-left text-amber-100 hover:bg-amber-500/35"
                    >
                      + ERP Gateway Node
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        commandActions.placeCapabilityModule(slot.slotId, 'server_rack', 'COMPUTE RACK');
                        setActiveSlot(null);
                      }}
                      className="w-full rounded bg-slate-800 px-2 py-1 text-left text-slate-200 hover:bg-slate-700"
                    >
                      + Server Rack Module
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        commandActions.placeCapabilityModule(slot.slotId, 'outbox_terminal', 'OUTBOX TERMINAL');
                        setActiveSlot(null);
                      }}
                      className="w-full rounded bg-emerald-500/20 px-2 py-1 text-left text-emerald-100 hover:bg-emerald-500/35"
                    >
                      + Outbox Terminal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pointer-events-none select-none whitespace-nowrap rounded border border-amber-400/60 bg-[#0b1019]/90 px-2 py-0.5 font-mono text-[9px] text-amber-200">
                  + {slot.label}
                </div>
              )}
            </Html>
          </group>
        );
      })}
    </group>
  );
}
