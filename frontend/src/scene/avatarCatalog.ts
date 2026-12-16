export interface AvatarArchetype {
  id: string;
  label: string;
  title: string;
  skinColor: string;
  hairColor: string;
  outfitColor: string;
  pantsColor: string;
  hairStyle: 'swept' | 'parted' | 'undercut' | 'crop' | 'bob' | 'quiff' | 'slick' | 'ponytail' | 'crown';
  headgear: 'visor' | 'glasses' | 'headset' | 'goggles' | 'cyber_visor' | 'monocle' | 'none';
  outfitStyle: 'blazer' | 'vest' | 'turtleneck' | 'tactical' | 'trench' | 'coat';
  prop: 'tablet' | 'stylus' | 'badge' | 'comm' | 'none';
  defaultAccent: string;
}

export const AVATAR_SWATCHES: Array<{ id: string; label: string; hex: string }> = [
  { id: 'cyan', label: 'Cyan Pulse', hex: '#38bdf8' },
  { id: 'amber', label: 'Exec Amber', hex: '#f59e0b' },
  { id: 'emerald', label: 'Emerald Ops', hex: '#10b981' },
  { id: 'violet', label: 'Violet Synth', hex: '#8b5cf6' },
  { id: 'crimson', label: 'Crimson Guard', hex: '#f43f5e' },
  { id: 'silver', label: 'Titanium', hex: '#cbd5e1' },
  { id: 'cobalt', label: 'Cobalt Core', hex: '#3b82f6' },
  { id: 'copper', label: 'Copper Studio', hex: '#ea580c' },
];

export const AVATAR_ARCHETYPES: AvatarArchetype[] = [
  {
    id: 'commander',
    label: 'Commander',
    title: 'Blazer · Tech Visor',
    skinColor: '#e0b899',
    hairColor: '#1f2937',
    outfitColor: '#1e293b',
    pantsColor: '#0f172a',
    hairStyle: 'swept',
    headgear: 'visor',
    outfitStyle: 'blazer',
    prop: 'badge',
    defaultAccent: '#38bdf8',
  },
  {
    id: 'auditor',
    label: 'Auditor',
    title: 'Vest · Glasses',
    skinColor: '#d4a37f',
    hairColor: '#3b281d',
    outfitColor: '#27303f',
    pantsColor: '#111827',
    hairStyle: 'parted',
    headgear: 'glasses',
    outfitStyle: 'vest',
    prop: 'tablet',
    defaultAccent: '#f59e0b',
  },
  {
    id: 'architect',
    label: 'Architect',
    title: 'Turtleneck · Frames',
    skinColor: '#f0cbb0',
    hairColor: '#111827',
    outfitColor: '#1f2430',
    pantsColor: '#131720',
    hairStyle: 'undercut',
    headgear: 'glasses',
    outfitStyle: 'turtleneck',
    prop: 'stylus',
    defaultAccent: '#cbd5e1',
  },
  {
    id: 'analyst',
    label: 'Analyst',
    title: 'Shirt · Headset',
    skinColor: '#c68d65',
    hairColor: '#18181b',
    outfitColor: '#334155',
    pantsColor: '#1e293b',
    hairStyle: 'parted',
    headgear: 'headset',
    outfitStyle: 'vest',
    prop: 'tablet',
    defaultAccent: '#3b82f6',
  },
  {
    id: 'operator',
    label: 'Operator',
    title: 'Tactical · Comms',
    skinColor: '#8d5b3e',
    hairColor: '#171717',
    outfitColor: '#29323c',
    pantsColor: '#14191f',
    hairStyle: 'crop',
    headgear: 'headset',
    outfitStyle: 'tactical',
    prop: 'comm',
    defaultAccent: '#10b981',
  },
  {
    id: 'sentinel',
    label: 'Sentinel',
    title: 'Armored · Cyber Visor',
    skinColor: '#dca988',
    hairColor: '#334155',
    outfitColor: '#181e2c',
    pantsColor: '#0c101a',
    hairStyle: 'slick',
    headgear: 'cyber_visor',
    outfitStyle: 'trench',
    prop: 'badge',
    defaultAccent: '#f43f5e',
  },
  {
    id: 'diplomat',
    label: 'Diplomat',
    title: 'Blazer · Bob Cut',
    skinColor: '#e8c1a3',
    hairColor: '#5c3422',
    outfitColor: '#2c3547',
    pantsColor: '#171d29',
    hairStyle: 'bob',
    headgear: 'none',
    outfitStyle: 'blazer',
    prop: 'badge',
    defaultAccent: '#8b5cf6',
  },
  {
    id: 'engineer',
    label: 'Engineer',
    title: 'Utility · Goggles',
    skinColor: '#b97e58',
    hairColor: '#261b14',
    outfitColor: '#313a45',
    pantsColor: '#1b2028',
    hairStyle: 'quiff',
    headgear: 'goggles',
    outfitStyle: 'tactical',
    prop: 'stylus',
    defaultAccent: '#ea580c',
  },
  {
    id: 'strategist',
    label: 'Strategist',
    title: 'Trench · Smart Lens',
    skinColor: '#ecc5aa',
    hairColor: '#475569',
    outfitColor: '#222836',
    pantsColor: '#111520',
    hairStyle: 'slick',
    headgear: 'monocle',
    outfitStyle: 'trench',
    prop: 'badge',
    defaultAccent: '#38bdf8',
  },
  {
    id: 'scout',
    label: 'Scout',
    title: 'Field Jacket · Ponytail',
    skinColor: '#d19b77',
    hairColor: '#271a12',
    outfitColor: '#253835',
    pantsColor: '#141f1d',
    hairStyle: 'ponytail',
    headgear: 'visor',
    outfitStyle: 'tactical',
    prop: 'comm',
    defaultAccent: '#10b981',
  },
  {
    id: 'director',
    label: 'Director',
    title: 'Executive Suit · Silver',
    skinColor: '#9c6747',
    hairColor: '#cbd5e1',
    outfitColor: '#1d2433',
    pantsColor: '#0e131d',
    hairStyle: 'swept',
    headgear: 'glasses',
    outfitStyle: 'blazer',
    prop: 'badge',
    defaultAccent: '#f59e0b',
  },
  {
    id: 'specialist',
    label: 'Specialist',
    title: 'Ops Coat · AR Frames',
    skinColor: '#f2d0b6',
    hairColor: '#31231b',
    outfitColor: '#374151',
    pantsColor: '#1f2937',
    hairStyle: 'crown',
    headgear: 'cyber_visor',
    outfitStyle: 'coat',
    prop: 'tablet',
    defaultAccent: '#8b5cf6',
  },
];

export function resolveAvatarArchetype(avatarId?: string, agentId?: string): AvatarArchetype {
  if (avatarId) {
    const found = AVATAR_ARCHETYPES.find((a) => a.id === avatarId);
    if (found) return found;
  }
  const key = String(agentId || 'agent').toLowerCase();
  if (key === 'agent' || key.includes('overseer') || key.includes('gemini')) return AVATAR_ARCHETYPES[0];
  if (key.includes('audit') || key.includes('ap') || key.includes('ledger')) return AVATAR_ARCHETYPES[1];
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return AVATAR_ARCHETYPES[hash % AVATAR_ARCHETYPES.length];
}
