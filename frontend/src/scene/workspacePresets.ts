import type { FurnitureItem, WorkspacePresetId } from '../types/cerberus';

export interface WorkspacePresetMeta {
  id: WorkspacePresetId;
  label: string;
  description: string;
  items: FurnitureItem[];
}

export const WORKSPACE_PRESETS: Record<WorkspacePresetId, WorkspacePresetMeta> = {
  'executive-suite': {
    id: 'executive-suite',
    label: 'Executive Command Suite',
    description: 'Central strategy table, dual-monitor exec desks, glass dividers, server racks & indoor planters.',
    items: [
      { id: 'exec-table-1', kind: 'strategy_table', x: 8, z: -8, rotation: 0, label: 'Strategy Table' },
      { id: 'exec-desk-1', kind: 'desk', x: -8, z: -6, rotation: 1, label: 'Exec Desk W1' },
      { id: 'exec-desk-2', kind: 'desk', x: 8, z: 6, rotation: 3, label: 'Exec Desk E1' },
      { id: 'exec-div-1', kind: 'divider', x: -5, z: -10, rotation: 1, label: 'Glass Divider' },
      { id: 'exec-div-2', kind: 'divider', x: 5, z: -10, rotation: 1, label: 'Glass Divider' },
      { id: 'exec-rack-1', kind: 'server_rack', x: -11, z: -11, rotation: 0, label: 'Vault Rack 01' },
      { id: 'exec-rack-2', kind: 'server_rack', x: -9, z: -11, rotation: 0, label: 'Vault Rack 02' },
      { id: 'exec-plant-1', kind: 'planter', x: -11, z: 9, rotation: 0, label: 'Ficus Planter' },
      { id: 'exec-plant-2', kind: 'planter', x: 11, z: -11, rotation: 0, label: 'Olive Planter' },
      { id: 'exec-plant-3', kind: 'planter', x: 11, z: 9, rotation: 0, label: 'Palm Planter' },
    ],
  },
  'high-density-ops': {
    id: 'high-density-ops',
    label: 'High-Density Ops Pod',
    description: 'Tactical trading-floor cluster with 6 dual-monitor workstations, twin server banks & holo table.',
    items: [
      { id: 'ops-desk-1', kind: 'desk', x: -9, z: -6, rotation: 1, label: 'Ops Station 01' },
      { id: 'ops-desk-2', kind: 'desk', x: -9, z: -2, rotation: 1, label: 'Ops Station 02' },
      { id: 'ops-desk-3', kind: 'desk', x: -9, z: 2, rotation: 1, label: 'Ops Station 03' },
      { id: 'ops-desk-4', kind: 'desk', x: 9, z: -6, rotation: 3, label: 'Ops Station 04' },
      { id: 'ops-desk-5', kind: 'desk', x: 9, z: -2, rotation: 3, label: 'Ops Station 05' },
      { id: 'ops-desk-6', kind: 'desk', x: 9, z: 2, rotation: 3, label: 'Ops Station 06' },
      { id: 'ops-rack-1', kind: 'server_rack', x: -11, z: -11, rotation: 0, label: 'Rack A1' },
      { id: 'ops-rack-2', kind: 'server_rack', x: -9, z: -11, rotation: 0, label: 'Rack A2' },
      { id: 'ops-rack-3', kind: 'server_rack', x: -7, z: -11, rotation: 0, label: 'Rack A3' },
      { id: 'ops-rack-4', kind: 'server_rack', x: 7, z: -11, rotation: 0, label: 'Rack B1' },
      { id: 'ops-rack-5', kind: 'server_rack', x: 9, z: -11, rotation: 0, label: 'Rack B2' },
      { id: 'ops-holo-1', kind: 'holo_table', x: 0, z: -10, rotation: 0, label: 'Tactical Holo' },
      { id: 'ops-div-1', kind: 'divider', x: -6, z: 8, rotation: 0, label: 'Acoustic Baffle' },
      { id: 'ops-div-2', kind: 'divider', x: 6, z: 8, rotation: 0, label: 'Acoustic Baffle' },
    ],
  },
  'minimalist-zen': {
    id: 'minimalist-zen',
    label: 'Minimalist Zen Studio',
    description: 'Open architectural gallery with clean focal workstations, serene greenery & wide sightlines.',
    items: [
      { id: 'zen-table-1', kind: 'strategy_table', x: 0, z: -9, rotation: 0, label: 'Atelier Table' },
      { id: 'zen-desk-1', kind: 'desk', x: -10, z: 0, rotation: 1, label: 'Studio Desk W' },
      { id: 'zen-desk-2', kind: 'desk', x: 10, z: 0, rotation: 3, label: 'Studio Desk E' },
      { id: 'zen-plant-1', kind: 'planter', x: -11, z: -11, rotation: 0, label: 'Zen Planter NW' },
      { id: 'zen-plant-2', kind: 'planter', x: 11, z: -11, rotation: 0, label: 'Zen Planter NE' },
      { id: 'zen-plant-3', kind: 'planter', x: -11, z: 10, rotation: 0, label: 'Zen Planter SW' },
      { id: 'zen-plant-4', kind: 'planter', x: 11, z: 10, rotation: 0, label: 'Zen Planter SE' },
    ],
  },
};

export const WORKSPACE_PRESET_LIST: WorkspacePresetMeta[] = [
  WORKSPACE_PRESETS['executive-suite'],
  WORKSPACE_PRESETS['high-density-ops'],
  WORKSPACE_PRESETS['minimalist-zen'],
];
