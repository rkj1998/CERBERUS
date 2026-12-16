import { useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { commandActions, useCommandStore } from '../store/commandStore';
import { CUBICLE_BAY_SLOTS } from './layout';

export function PlacementSlots({ isLightTheme = false }: { isLightTheme?: boolean }) {
  const store = useCommandStore();
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);

  const occupiedSlots = new Set<number>();
  for (const agent of Object.values(store.agents)) {
    if (typeof agent.baySlot === 'number') occupiedSlots.add(agent.baySlot);
  }

  return (
    <group>
      {CUBICLE_BAY_SLOTS.filter((slot) => slot.slotId <= 4).map((slot) => {
        // Hide open-workstation nameplate once an agent is stationed in this cubicle
        if (occupiedSlots.has(slot.slotId)) return null;
        const isHovered = hoveredSlot === slot.slotId;

        return (
          <group
            key={slot.slotId}
            position={slot.position}
            onClick={(e) => {
              e.stopPropagation();
              commandActions.openCrewForBaySlot(slot.slotId);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredSlot(slot.slotId);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredSlot((cur) => (cur === slot.slotId ? null : cur));
              document.body.style.cursor = 'auto';
            }}
          >
            {/* Subtle floor bay ring marking the open cubicle station */}
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.72, 0.86, 6]} />
              <meshStandardMaterial
                color={isHovered ? '#38bdf8' : '#64748b'}
                emissive={isHovered ? '#38bdf8' : '#334155'}
                emissiveIntensity={isHovered ? 1.6 : 0.45}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.7, 6]} />
              <meshStandardMaterial
                color={isHovered ? '#38bdf8' : '#475569'}
                transparent
                opacity={isHovered ? 0.18 : 0.08}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>

            {/* Click-to-Assign Floating Open Workstation Nameplate */}
            <Html position={[0, 1.38, 0]} center distanceFactor={17} zIndexRange={[7, 0]}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  commandActions.openCrewForBaySlot(slot.slotId);
                }}
                className={`group select-none whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-left font-mono shadow-lg backdrop-blur-md transition ${
                  isHovered
                    ? 'border-cyan-400/85 bg-[#091526]/95 text-cyan-100 ring-1 ring-cyan-400/35'
                    : isLightTheme
                      ? 'border-slate-400/80 bg-white/90 text-slate-800 hover:border-cyan-500'
                      : 'border-slate-700/80 bg-[#090e18]/86 text-slate-200 hover:border-cyan-400/70'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[9.5px] font-bold tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>OPEN WORKSTATION</span>
                </div>
                <div
                  className={`mt-0.5 text-[8.5px] ${
                    isHovered
                      ? 'text-cyan-300'
                      : isLightTheme
                        ? 'text-slate-600'
                        : 'text-slate-400'
                  }`}
                >
                  {slot.label} · Click to Station Agent
                </div>
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
