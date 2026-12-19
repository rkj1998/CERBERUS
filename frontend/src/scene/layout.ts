import * as THREE from 'three';
import { PERIPHERAL_NODES } from '../store/commandStore';
import type { AgentNode } from '../types/cerberus';
export { OUTBOX_DELIVERY_POS } from './navigation';

export const AGENT_RING_RADIUS = 4.2;
export const PERIPHERAL_RING_RADIUS = 9.2;

export interface CubicleBaySlot {
  slotId: number;
  zoneId: string;
  label: string;
  suggestedRole: string;
  suggestedAvatarId: string;
  position: [number, number, number];
}

export const CUBICLE_BAY_SLOTS: CubicleBaySlot[] = [
  {
    slotId: 1,
    zoneId: 'audit-cubicle',
    label: 'AUDIT BAY',
    suggestedRole: 'AP Reconciliation Specialist',
    suggestedAvatarId: 'auditor',
    position: [-8.6, 0, -8.6],
  },
  {
    slotId: 2,
    zoneId: 'engineering-bay',
    label: 'ENGINEERING BAY',
    suggestedRole: 'Systems & SQL Engineer',
    suggestedAvatarId: 'engineer',
    position: [8.6, 0, -8.6],
  },
  {
    slotId: 3,
    zoneId: 'research-bay',
    label: 'RESEARCH BAY',
    suggestedRole: 'Contract & Compliance Auditor',
    suggestedAvatarId: 'analyst',
    position: [-8.8, 0, -1.6],
  },
  {
    slotId: 4,
    zoneId: 'operations-bay',
    label: 'OPERATIONS BAY',
    suggestedRole: 'Inventory & Supply Chain Guard',
    suggestedAvatarId: 'operator',
    position: [8.8, 0, -1.6],
  },
  {
    slotId: 5,
    zoneId: 'north-west-bay',
    label: 'TREASURY BAY',
    suggestedRole: 'Vendor Comms & Outreach',
    suggestedAvatarId: 'diplomat',
    position: [-4.2, 0, -8.6],
  },
  {
    slotId: 6,
    zoneId: 'north-east-bay',
    label: 'ANALYTICS BAY',
    suggestedRole: 'Treasury & GL Analyst',
    suggestedAvatarId: 'strategist',
    position: [4.2, 0, -8.6],
  },
  {
    slotId: 7,
    zoneId: 'west-south-bay',
    label: 'SECURITY BAY',
    suggestedRole: 'Security & KYC Sentinel',
    suggestedAvatarId: 'sentinel',
    position: [-8.8, 0, 2.6],
  },
  {
    slotId: 8,
    zoneId: 'east-south-bay',
    label: 'LOGISTICS BAY',
    suggestedRole: 'Logistics & Fulfillment Ops',
    suggestedAvatarId: 'scout',
    position: [8.8, 0, 2.6],
  },
];

export function getAgentPositions(
  agents: Array<Pick<AgentNode, 'agentId' | 'baySlot'>>
): Record<string, [number, number, number]> {
  const map: Record<string, [number, number, number]> = {};
  const usedSlots = new Set<number>();
  const unassignedSpecialists: Array<Pick<AgentNode, 'agentId' | 'baySlot'>> = [];

  for (const a of agents) {
    // Primary OVERSEER always commands the spacious Central Executive Cubicle at [0, 0, 0]
    if (a.agentId === 'agent') {
      map[a.agentId] = [0, 0, 0];
      continue;
    }
    if (typeof a.baySlot === 'number') {
      const bay = CUBICLE_BAY_SLOTS.find((s) => s.slotId === a.baySlot);
      if (bay && !usedSlots.has(bay.slotId)) {
        usedSlots.add(bay.slotId);
        map[a.agentId] = bay.position;
        continue;
      }
    }
    unassignedSpecialists.push(a);
  }

  // Assign remaining specialists cleanly into free cubicle bays first so nobody collides with center
  const freeBays = CUBICLE_BAY_SLOTS.filter((s) => !usedSlots.has(s.slotId));
  const overflow: Array<Pick<AgentNode, 'agentId' | 'baySlot'>> = [];
  unassignedSpecialists.forEach((a, idx) => {
    if (idx < freeBays.length) {
      map[a.agentId] = freeBays[idx].position;
      usedSlots.add(freeBays[idx].slotId);
    } else {
      overflow.push(a);
    }
  });

  // Any overflow beyond 8 specialist bays tiles cleanly along an outer architectural ring
  const overflowCount = Math.max(1, overflow.length);
  overflow.forEach((a, idx) => {
    const angle = (idx / overflowCount) * Math.PI * 2 + Math.PI / 6;
    map[a.agentId] = [
      Math.cos(angle) * 6.8,
      0,
      Math.sin(angle) * 6.8,
    ];
  });

  return map;
}

export function getPeripheralPositions(): Record<string, [number, number, number]> {
  const map: Record<string, [number, number, number]> = {};
  const count = PERIPHERAL_NODES.length;
  PERIPHERAL_NODES.forEach((node, idx) => {
    const angle = (idx / count) * Math.PI * 2 + Math.PI / 6;
    map[node.id] = [
      Math.cos(angle) * PERIPHERAL_RING_RADIUS,
      0,
      Math.sin(angle) * PERIPHERAL_RING_RADIUS,
    ];
  });
  return map;
}

export function buildConduitCurve(
  from: [number, number, number],
  to: [number, number, number],
  archHeight = 1.15
): THREE.CatmullRomCurve3 {
  const p0 = new THREE.Vector3(from[0], from[1] + 0.45, from[2]);
  const p3 = new THREE.Vector3(to[0], to[1] + 0.45, to[2]);
  const mid1 = new THREE.Vector3().lerpVectors(p0, p3, 0.33);
  const mid2 = new THREE.Vector3().lerpVectors(p0, p3, 0.67);
  mid1.y += archHeight;
  mid2.y += archHeight * 0.85;
  return new THREE.CatmullRomCurve3([p0, mid1, mid2, p3]);
}
