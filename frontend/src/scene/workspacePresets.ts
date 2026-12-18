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
    size: [6.4, 6.0],
    headerPos: [0, -3.4],
    accent: '#38bdf8',
  },
  {
    id: 'audit-cubicle',
    label: 'AUDIT CUBICLE',
    subtitle: 'AP & Compliance',
    center: [-9.2, -9.2],
    size: [6.2, 6.2],
    headerPos: [-7.1, -6.15],
    accent: '#f59e0b',
  },
  {
    id: 'engineering-bay',
    label: 'ENGINEERING BAY',
    subtitle: 'Dev & SQL Ops',
    center: [9.2, -9.2],
    size: [6.2, 6.2],
    headerPos: [7.1, -6.15],
    accent: '#0ea5e9',
  },
  {
    id: 'research-bay',
    label: 'RESEARCH BAY',
    subtitle: 'Intel & Contracts',
    center: [-9.2, 9.2],
    size: [6.2, 6.2],
    headerPos: [-7.1, 6.15],
    accent: '#8b5cf6',
  },
  {
    id: 'outbox-vault',
    label: 'OUTBOX VAULT',
    subtitle: 'Staged Deliverables',
    center: [9.2, 9.2],
    size: [6.2, 6.2],
    headerPos: [7.1, 6.15],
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
      // AUDIT CUBICLE (NW) — glass partitions + doorway facing center + inward-facing desk
      { id: 'cub-nw-wall-e', kind: 'divider', x: -6, z: -10, rotation: 1, label: 'Audit Glass Wall E' },
      { id: 'cub-nw-wall-s', kind: 'divider', x: -10, z: -6, rotation: 0, label: 'Audit Glass Wall S' },
      { id: 'cub-nw-desk', kind: 'desk', x: -10, z: -11, rotation: 0, label: 'Audit Workstation' },
      { id: 'cub-nw-plant', kind: 'planter', x: -12, z: -7, rotation: 0, label: 'Audit Planter' },

      // ENGINEERING BAY (NE) — glass partitions + doorway facing center + inward-facing desk + racks
      { id: 'cub-ne-wall-w', kind: 'divider', x: 6, z: -10, rotation: 1, label: 'Eng Glass Wall W' },
      { id: 'cub-ne-wall-s', kind: 'divider', x: 10, z: -6, rotation: 0, label: 'Eng Glass Wall S' },
      { id: 'cub-ne-desk', kind: 'desk', x: 9, z: -11, rotation: 0, label: 'Engineering Desk' },
      { id: 'cub-ne-rack-1', kind: 'server_rack', x: 12, z: -11, rotation: 3, label: 'Compute Rack 01' },
      { id: 'cub-ne-rack-2', kind: 'server_rack', x: 12, z: -9, rotation: 3, label: 'Compute Rack 02' },

      // RESEARCH BAY (SW) — glass partitions + doorway facing center + inward-facing desk + planter
      { id: 'cub-sw-wall-e', kind: 'divider', x: -6, z: 10, rotation: 1, label: 'Research Glass Wall E' },
      { id: 'cub-sw-wall-n', kind: 'divider', x: -10, z: 6, rotation: 0, label: 'Research Glass Wall N' },
      { id: 'cub-sw-desk', kind: 'desk', x: -10, z: 11, rotation: 2, label: 'Research Desk' },
      { id: 'cub-sw-plant', kind: 'planter', x: -12, z: 8, rotation: 0, label: 'Research Planter' },

      // OUTBOX VAULT (SE) — glass partitions + doorway facing center + outbox terminal + desk + planter
      { id: 'cub-se-wall-w', kind: 'divider', x: 6, z: 10, rotation: 1, label: 'Outbox Glass Wall W' },
      { id: 'cub-se-wall-n', kind: 'divider', x: 10, z: 6, rotation: 0, label: 'Outbox Glass Wall N' },
      { id: 'cub-se-term', kind: 'outbox_terminal', x: 11, z: 11, rotation: 2, label: 'Outbox Vault Terminal' },
      { id: 'cub-se-desk', kind: 'desk', x: 9, z: 11, rotation: 2, label: 'Outbox Review Desk' },
      { id: 'cub-se-plant', kind: 'planter', x: 12, z: 8, rotation: 0, label: 'Vault Planter' },

      // NORTH COMMAND WALL — Live KPI Wallboard + Floor Accent Channels
      { id: 'cub-kpi-main', kind: 'kpi_wallboard', x: 0, z: -12, rotation: 0, label: 'LIVE OPS KPI BOARD' },
      { id: 'cub-accent-w', kind: 'floor_accent', x: -5, z: 0, rotation: 0, label: 'West Floor Channel' },
      { id: 'cub-accent-e', kind: 'floor_accent', x: 5, z: 0, rotation: 0, label: 'East Floor Channel' },
    ],
  },
  'executive-suite': {
    id: 'executive-suite',
    label: 'Executive Command Suite',
    description: 'Central strategy suite with glass-walled executive rooms, dual-monitor desks, server vault & planters.',
    recommendedTheme: 'obsidian-gold',
    zones: [
      DEPARTMENT_ZONES[0],
      {
        id: 'exec-briefing',
        label: 'STRATEGY SUITE',
        subtitle: 'Executive Briefing',
        center: [9.2, -9.2],
        size: [6.2, 6.2],
        headerPos: [7.1, -6.15],
        accent: '#f59e0b',
      },
    ],
    items: [
      { id: 'exec-table-1', kind: 'conference_table', x: 9, z: -9, rotation: 0, label: 'Executive Boardroom Table' },
      { id: 'exec-kpi-1', kind: 'kpi_wallboard', x: 0, z: -12, rotation: 0, label: 'LIVE OPS KPI BOARD' },
      { id: 'exec-podium-1', kind: 'approval_podium', x: -4, z: -10, rotation: 0, label: 'Governance Podium' },
      { id: 'exec-div-1', kind: 'divider', x: -6, z: -10, rotation: 1, label: 'West Glass Partition' },
      { id: 'exec-div-2', kind: 'divider', x: 6, z: -10, rotation: 1, label: 'East Glass Partition' },
      { id: 'exec-desk-1', kind: 'desk', x: -9, z: -8, rotation: 1, label: 'Exec Desk W1' },
      { id: 'exec-desk-2', kind: 'desk', x: 9, z: 9, rotation: 2, label: 'Exec Desk SE1' },
      { id: 'exec-rack-1', kind: 'server_rack', x: -11, z: -11, rotation: 0, label: 'Vault Rack 01' },
      { id: 'exec-rack-2', kind: 'server_rack', x: -9, z: -11, rotation: 0, label: 'Vault Rack 02' },
      { id: 'exec-plant-1', kind: 'planter', x: -11, z: 9, rotation: 0, label: 'Ficus Planter' },
      { id: 'exec-plant-2', kind: 'planter', x: 12, z: -11, rotation: 0, label: 'Olive Planter' },
      { id: 'exec-plant-3', kind: 'planter', x: 12, z: 9, rotation: 0, label: 'Palm Planter' },
      { id: 'exec-accent-w', kind: 'floor_accent', x: -5, z: 0, rotation: 0, label: 'West Floor Channel' },
      { id: 'exec-accent-e', kind: 'floor_accent', x: 5, z: 0, rotation: 0, label: 'East Floor Channel' },
    ],
  },
  'high-density-ops': {
    id: 'high-density-ops',
    label: 'High-Density Ops Pod',
    description: 'Tactical trading-floor cluster with 6 inward-facing workstations, twin server banks & holo table.',
    recommendedTheme: 'cyber-foundry',
    zones: [
      DEPARTMENT_ZONES[0],
      {
        id: 'ops-west',
        label: 'WEST OPS POD',
        subtitle: 'Live Analysts',
        center: [-10, 0],
        size: [4.2, 11.4],
        headerPos: [-7.7, 0],
        accent: '#38bdf8',
      },
      {
        id: 'ops-east',
        label: 'EAST OPS POD',
        subtitle: 'Automation Crew',
        center: [10, 0],
        size: [4.2, 11.4],
        headerPos: [7.7, 0],
        accent: '#10b981',
      },
    ],
    items: [
      { id: 'ops-desk-1', kind: 'desk', x: -10, z: -4, rotation: 1, label: 'Ops Station 01' },
      { id: 'ops-desk-2', kind: 'desk', x: -10, z: 0, rotation: 1, label: 'Ops Station 02' },
      { id: 'ops-desk-3', kind: 'desk', x: -10, z: 4, rotation: 1, label: 'Ops Station 03' },
      { id: 'ops-desk-4', kind: 'desk', x: 10, z: -4, rotation: 3, label: 'Ops Station 04' },
      { id: 'ops-desk-5', kind: 'desk', x: 10, z: 0, rotation: 3, label: 'Ops Station 05' },
      { id: 'ops-desk-6', kind: 'desk', x: 10, z: 4, rotation: 3, label: 'Ops Station 06' },
      { id: 'ops-rack-1', kind: 'server_rack', x: -11, z: -11, rotation: 0, label: 'Rack A1' },
      { id: 'ops-rack-2', kind: 'server_rack', x: -9, z: -11, rotation: 0, label: 'Rack A2' },
      { id: 'ops-rack-3', kind: 'server_rack', x: -7, z: -11, rotation: 0, label: 'Rack A3' },
      { id: 'ops-rack-4', kind: 'server_rack', x: 7, z: -11, rotation: 0, label: 'Rack B1' },
      { id: 'ops-rack-5', kind: 'server_rack', x: 9, z: -11, rotation: 0, label: 'Rack B2' },
      { id: 'ops-holo-1', kind: 'holo_table', x: 0, z: -11, rotation: 0, label: 'Tactical Holo' },
      { id: 'ops-div-1', kind: 'divider', x: -7, z: 9, rotation: 0, label: 'Acoustic Baffle' },
      { id: 'ops-div-2', kind: 'divider', x: 7, z: 9, rotation: 0, label: 'Acoustic Baffle' },
      { id: 'ops-accent-w', kind: 'floor_accent', x: -5, z: 0, rotation: 0, label: 'West Floor Channel' },
      { id: 'ops-accent-e', kind: 'floor_accent', x: 5, z: 0, rotation: 0, label: 'East Floor Channel' },
    ],
  },
  'minimalist-zen': {
    id: 'minimalist-zen',
    label: 'Minimalist Zen Studio',
    description: 'Open architectural gallery with inward-facing focal desks, serene greenery & wide sightlines.',
    recommendedTheme: 'nordic-oak',
    zones: [DEPARTMENT_ZONES[0]],
    items: [
      { id: 'zen-table-1', kind: 'strategy_table', x: 0, z: -11, rotation: 0, label: 'Atelier Table' },
      { id: 'zen-desk-1', kind: 'desk', x: -11, z: 0, rotation: 1, label: 'Studio Desk W' },
      { id: 'zen-desk-2', kind: 'desk', x: 11, z: 0, rotation: 3, label: 'Studio Desk E' },
      { id: 'zen-plant-1', kind: 'planter', x: -11, z: -11, rotation: 0, label: 'Zen Planter NW' },
      { id: 'zen-plant-2', kind: 'planter', x: 11, z: -11, rotation: 0, label: 'Zen Planter NE' },
      { id: 'zen-plant-3', kind: 'planter', x: -11, z: 10, rotation: 0, label: 'Zen Planter SW' },
      { id: 'zen-plant-4', kind: 'planter', x: 11, z: 10, rotation: 0, label: 'Zen Planter SE' },
    ],
  },
};

export const WORKSPACE_PRESET_LIST: WorkspacePresetMeta[] = [
  WORKSPACE_PRESETS['department-cubicles'],
  WORKSPACE_PRESETS['executive-suite'],
  WORKSPACE_PRESETS['high-density-ops'],
  WORKSPACE_PRESETS['minimalist-zen'],
];
