import * as THREE from 'three';
import { PERIPHERAL_NODES } from '../store/commandStore';

export const AGENT_RING_RADIUS = 4.6;
export const PERIPHERAL_RING_RADIUS = 9.2;

export function getAgentPositions(agentIds: string[]): Record<string, [number, number, number]> {
  const map: Record<string, [number, number, number]> = {};
  const count = Math.max(1, agentIds.length);
  agentIds.forEach((id, idx) => {
    // Start at +PI/4 (front-right) so a single OVERSEER pod never sits directly behind CERBERUS CORE in Overview
    const angle = (idx / count) * Math.PI * 2 + Math.PI / 4;
    map[id] = [
      Math.cos(angle) * AGENT_RING_RADIUS,
      0,
      Math.sin(angle) * AGENT_RING_RADIUS,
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
