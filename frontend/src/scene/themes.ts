import type { EnvironmentThemeId } from '../types/cerberus';

export interface EnvironmentThemeConfig {
  id: EnvironmentThemeId;
  label: string;
  shortLabel: string;
  swatch: string;
  isLight: boolean;
  background: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  exposure: number;
  ambientIntensity: number;
  ambientColor: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  rimLeftColor: string;
  rimLeftIntensity: number;
  rimRightColor: string;
  rimRightIntensity: number;
  floorTint: string;
  floorMetalness: number;
  floorRoughness: number;
  slabColor: string;
  bevelColor: string;
  wallColor: string;
  pilasterColor: string;
  accentPrimary: string;
  accentSecondary: string;
  ringColor: string;
  gridPrimary: string;
  gridSecondary: string;
  bloomThreshold: number;
  bloomIntensity: number;
  vignetteDarkness: number;
  contactShadowOpacity: number;
}

export const ENVIRONMENT_THEMES: Record<EnvironmentThemeId, EnvironmentThemeConfig> = {
  'daylight-studio': {
    id: 'daylight-studio',
    label: 'Daylight Studio',
    shortLabel: 'Daylight',
    swatch: '#e2e8f0',
    isLight: true,
    background: '#d8e1ec',
    fogColor: '#d8e1ec',
    fogNear: 28,
    fogFar: 62,
    exposure: 1.0,
    ambientIntensity: 0.65,
    ambientColor: '#ffffff',
    hemiSky: '#ffffff',
    hemiGround: '#b8c4d4',
    hemiIntensity: 1.15,
    keyColor: '#fffbf2',
    keyIntensity: 1.85,
    rimLeftColor: '#93c5fd',
    rimLeftIntensity: 0.65,
    rimRightColor: '#fde68a',
    rimRightIntensity: 0.45,
    floorTint: '#e2e8f0',
    floorMetalness: 0.14,
    floorRoughness: 0.72,
    slabColor: '#cbd5e1',
    bevelColor: '#94a3b8',
    wallColor: '#e8eef5',
    pilasterColor: '#94a3b8',
    accentPrimary: '#0284c7',
    accentSecondary: '#d97706',
    ringColor: '#94a3b8',
    gridPrimary: '#94a3b8',
    gridSecondary: '#cbd5e1',
    bloomThreshold: 1.35,
    bloomIntensity: 0.22,
    vignetteDarkness: 0.16,
    contactShadowOpacity: 0.38,
  },
  'midnight-slate': {
    id: 'midnight-slate',
    label: 'Midnight Slate',
    shortLabel: 'Midnight',
    swatch: '#38bdf8',
    isLight: false,
    background: '#0e1523',
    fogColor: '#0e1523',
    fogNear: 24,
    fogFar: 54,
    exposure: 1.14,
    ambientIntensity: 0.42,
    ambientColor: '#cbd5e1',
    hemiSky: '#94a3b8',
    hemiGround: '#1e293b',
    hemiIntensity: 0.55,
    keyColor: '#f8fafc',
    keyIntensity: 1.65,
    rimLeftColor: '#38bdf8',
    rimLeftIntensity: 0.95,
    rimRightColor: '#f59e0b',
    rimRightIntensity: 0.62,
    floorTint: '#1f2b3d',
    floorMetalness: 0.58,
    floorRoughness: 0.56,
    slabColor: '#141d2c',
    bevelColor: '#3b4c66',
    wallColor: '#192436',
    pilasterColor: '#334155',
    accentPrimary: '#38bdf8',
    accentSecondary: '#f59e0b',
    ringColor: '#334155',
    gridPrimary: '#263449',
    gridSecondary: '#162031',
    bloomThreshold: 1.12,
    bloomIntensity: 0.42,
    vignetteDarkness: 0.42,
    contactShadowOpacity: 0.52,
  },
  'warm-executive': {
    id: 'warm-executive',
    label: 'Warm Executive',
    shortLabel: 'Executive',
    swatch: '#d97706',
    isLight: false,
    background: '#1c1814',
    fogColor: '#1c1814',
    fogNear: 24,
    fogFar: 54,
    exposure: 1.12,
    ambientIntensity: 0.48,
    ambientColor: '#fef3c7',
    hemiSky: '#fde68a',
    hemiGround: '#3b2f24',
    hemiIntensity: 0.62,
    keyColor: '#fffbeb',
    keyIntensity: 1.75,
    rimLeftColor: '#f59e0b',
    rimLeftIntensity: 0.85,
    rimRightColor: '#cbd5e1',
    rimRightIntensity: 0.55,
    floorTint: '#4a3b2e',
    floorMetalness: 0.25,
    floorRoughness: 0.64,
    slabColor: '#2c231c',
    bevelColor: '#785a3d',
    wallColor: '#332920',
    pilasterColor: '#5c4735',
    accentPrimary: '#f59e0b',
    accentSecondary: '#38bdf8',
    ringColor: '#6b533b',
    gridPrimary: '#524030',
    gridSecondary: '#2d231b',
    bloomThreshold: 1.18,
    bloomIntensity: 0.36,
    vignetteDarkness: 0.38,
    contactShadowOpacity: 0.48,
  },
  'emerald-terminal': {
    id: 'emerald-terminal',
    label: 'Emerald Terminal',
    shortLabel: 'Emerald',
    swatch: '#10b981',
    isLight: false,
    background: '#091613',
    fogColor: '#091613',
    fogNear: 24,
    fogFar: 54,
    exposure: 1.12,
    ambientIntensity: 0.4,
    ambientColor: '#a7f3d0',
    hemiSky: '#6ee7b7',
    hemiGround: '#0f251e',
    hemiIntensity: 0.52,
    keyColor: '#ecfdf5',
    keyIntensity: 1.6,
    rimLeftColor: '#10b981',
    rimLeftIntensity: 1.0,
    rimRightColor: '#38bdf8',
    rimRightIntensity: 0.58,
    floorTint: '#142c24',
    floorMetalness: 0.52,
    floorRoughness: 0.54,
    slabColor: '#0e201a',
    bevelColor: '#245243',
    wallColor: '#122820',
    pilasterColor: '#1f4538',
    accentPrimary: '#10b981',
    accentSecondary: '#34d399',
    ringColor: '#1f4b3c',
    gridPrimary: '#1d4537',
    gridSecondary: '#0f261e',
    bloomThreshold: 1.12,
    bloomIntensity: 0.44,
    vignetteDarkness: 0.42,
    contactShadowOpacity: 0.52,
  },
};

export const THEME_LIST: EnvironmentThemeConfig[] = [
  ENVIRONMENT_THEMES['daylight-studio'],
  ENVIRONMENT_THEMES['midnight-slate'],
  ENVIRONMENT_THEMES['warm-executive'],
  ENVIRONMENT_THEMES['emerald-terminal'],
];
