import type { FurnitureItem, WorkspacePresetId } from '../types/cerberus';
import type { ExtendedThemeId } from './themes';

export interface FloorZoneDef {
  id: string;
  label: string;
  subtitle: string;
  center: [number, number];
  size: [number, number];
  headerPos: [number, number];
  accent: string;
}

export interface WorkspacePresetMeta {
  id: WorkspacePresetId;
  label: string;
  description: string;
  featured?: boolean;
  recommendedTheme?: ExtendedThemeId;
  zones: FloorZoneDef[];
  items: FurnitureItem[];
}

export const DEPARTMENT_ZONES: FloorZoneDef[] = [
  {
    id: 'command-hub',
    label: 'EXECUTIVE COMMAND HUB',
    subtitle: 'Overseer Suite',
    center: [0, 0],
    size: [5.4, 5.0],
    headerPos: [0, -2.8],
    accent: '#38bdf8',
  },
  {
    id: 'idle-lounge',
    label: 'IDLE LOUNGE',
    subtitle: 'Standby Crew Room',
    center: [-7.4, 9.0],
    size: [7.8, 5.2],
    headerPos: [-7.4, 6.05],
    accent: '#f59e0b',
  },
  {
    id: 'outbox-vault',
    label: 'OUTBOX DELIVERY',
    subtitle: 'Final Deliverables',
    center: [7.8, 9.0],
    size: [6.6, 5.2],
    headerPos: [7.8, 6.05],
    accent: '#10b981',
  },
];

export const WORKSPACE_PRESETS: Record<WorkspacePresetId, WorkspacePresetMeta> = {
  'department-cubicles': {
    id: 'department-cubicles',
    label: 'Department Cubicles',
    description: 'Glass-partitioned modular cubicles with doorway openings, zone headers & dedicated department bays.',
    featured: true,
    recommendedTheme: 'blueprint-studio',
    zones: DEPARTMENT_ZONES,
    items: [
      // NORTH COMMAND WALL — Live KPI Wallboard + Compute Racks along perimeter
      { id: 'cub-kpi-main', kind: 'kpi_wallboard', x: 0, z: -12, rotation: 0, label: 'LIVE OPS KPI BOARD' },
      { id: 'cub-ne-rack-1', kind: 'server_rack', x: 11.8, z: -10.5, rotation: 3, label: 'Compute Rack 01' },
      { id: 'cub-ne-rack-2', kind: 'server_rack', x: 11.8, z: -8.5, rotation: 3, label: 'Compute Rack 02' },
      // OUTBOX DELIVERY terminal inside SE Outbox zone
      { id: 'cub-se-term', kind: 'outbox_terminal', x: 9.6, z: 9.8, rotation: 2, label: 'Outbox Vault Terminal' },
      // Perimeter greenery in clear outer corners
      { id: 'cub-nw-plant', kind: 'planter', x: -12, z: -12, rotation: 0, label: 'NW Planter' },
      { id: 'cub-ne-plant', kind: 'planter', x: 12, z: -12, rotation: 0, label: 'NE Planter' },
      { id: 'cub-se-plant', kind: 'planter', x: 12, z: 11.5, rotation: 0, label: 'SE Planter' },
    ],
  },
  'executive-suite': {
    id: 'executive-suite',
    label: 'Executive Command Suite',
    description: 'Central strategy suite with glass-walled executive rooms, dual-monitor desks, server vault & planters.',
    recommendedTheme: 'obsidian-gold',
    zones: DEPARTMENT_ZONES,
    items: [
      { id: 'exec-kpi-1', kind: 'kpi_wallboard', x: 0, z: -12, rotation: 0, label: 'LIVE OPS KPI BOARD' },
      { id: 'exec-rack-1', kind: 'server_rack', x: 11.8, z: -10.5, rotation: 3, label: 'Vault Rack 01' },
      { id: 'exec-rack-2', kind: 'server_rack', x: 11.8, z: -8.5, rotation: 3, label: 'Vault Rack 02' },
      { id: 'exec-podium-1', kind: 'approval_podium', x: -11.5, z: -10.5, rotation: 0, label: 'Governance Podium' },
      { id: 'exec-term-1', kind: 'outbox_terminal', x: 9.6, z: 9.8, rotation: 2, label: 'Outbox Vault Terminal' },
      { id: 'exec-plant-1', kind: 'planter', x: -12, z: -12, rotation: 0, label: 'Ficus Planter' },
      { id: 'exec-plant-2', kind: 'planter', x: 12, z: -12, rotation: 0, label: 'Olive Planter' },
      { id: 'exec-plant-3', kind: 'planter', x: 12, z: 11.5, rotation: 0, label: 'Palm Planter' },
    ],
  },
  'high-density-ops': {
    id: 'high-density-ops',
    label: 'High-Density Ops Pod',
    description: 'Tactical trading-floor cluster with twin perimeter server banks & clear corridor sightlines.',
    recommendedTheme: 'cyber-foundry',
    zones: DEPARTMENT_ZONES,
    items: [
      { id: 'ops-rack-1', kind: 'server_rack', x: -11.8, z: -10.5, rotation: 1, label: 'Rack A1' },
      { id: 'ops-rack-2', kind: 'server_rack', x: -11.8, z: -8.5, rotation: 1, label: 'Rack A2' },
      { id: 'ops-rack-3', kind: 'server_rack', x: 11.8, z: -10.5, rotation: 3, label: 'Rack B1' },
      { id: 'ops-rack-4', kind: 'server_rack', x: 11.8, z: -8.5, rotation: 3, label: 'Rack B2' },
      { id: 'ops-kpi-1', kind: 'kpi_wallboard', x: 0, z: -12, rotation: 0, label: 'LIVE OPS KPI BOARD' },
      { id: 'ops-term-1', kind: 'outbox_terminal', x: 9.6, z: 9.8, rotation: 2, label: 'Outbox Vault Terminal' },
    ],
  },
  'minimalist-zen': {
    id: 'minimalist-zen',
    label: 'Minimalist Zen Studio',
    description: 'Open architectural gallery with clear sightlines & serene perimeter greenery.',
    recommendedTheme: 'nordic-oak',
    zones: DEPARTMENT_ZONES,
    items: [
      { id: 'zen-kpi-1', kind: 'kpi_wallboard', x: 0, z: -12, rotation: 0, label: 'LIVE OPS KPI BOARD' },
      { id: 'zen-term-1', kind: 'outbox_terminal', x: 9.6, z: 9.8, rotation: 2, label: 'Outbox Vault Terminal' },
      { id: 'zen-plant-1', kind: 'planter', x: -12, z: -12, rotation: 0, label: 'Zen Planter NW' },
      { id: 'zen-plant-2', kind: 'planter', x: 12, z: -12, rotation: 0, label: 'Zen Planter NE' },
      { id: 'zen-plant-3', kind: 'planter', x: 12, z: 11.5, rotation: 0, label: 'Zen Planter SE' },
    ],
  },
};

export const WORKSPACE_PRESET_LIST: WorkspacePresetMeta[] = [
  WORKSPACE_PRESETS['department-cubicles'],
  WORKSPACE_PRESETS['executive-suite'],
  WORKSPACE_PRESETS['high-density-ops'],
  WORKSPACE_PRESETS['minimalist-zen'],
];
