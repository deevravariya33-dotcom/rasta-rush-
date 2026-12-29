import type { SkyPalette } from './types';

export const SKY_PALETTES: SkyPalette[] = [
  {
    // Level 1: Fresh Morning Sky
    name: 'सुबह',
    skyTop: '#4ec5f1',
    skyMid: '#9be4ff',
    skyBottom: '#e7f9ff',
    sunColor: '#fff5b8',
    sunGlow: 'rgba(255, 236, 130, 0.35)',
    sunY: 0.26,
    cloudColor: '#ffffff',
    cloudShadow: 'rgba(130, 196, 224, 0.35)',
    hillFar: '#8fd1a9',
    hillMid: '#68be84',
    hillNear: '#4aad6b',
    grassTop: '#31b35b',
    grassBright: '#5cd47f',
    grassShadow: '#218b43',
    soilTop: '#8c5a37',
    soilDeep: '#5b361f',
    pitDark: '#0f172a',
    pitEdge: '#1e293b',
    starOpacity: 0,
    hudText: '#0f2742',
    hudMuted: '#325a7a',
  },
  {
    // Level 2: Bright Sunlit Meadow
    name: 'दोपहर',
    skyTop: '#2ea8e6',
    skyMid: '#80dcff',
    skyBottom: '#def7ff',
    sunColor: '#fff199',
    sunGlow: 'rgba(255, 230, 120, 0.36)',
    sunY: 0.2,
    cloudColor: '#ffffff',
    cloudShadow: 'rgba(116, 184, 214, 0.35)',
    hillFar: '#7ec8a0',
    hillMid: '#58b377',
    hillNear: '#3d9d5f',
    grassTop: '#2ca954',
    grassBright: '#55ce7a',
    grassShadow: '#1e803e',
    soilTop: '#8a5835',
    soilDeep: '#56331c',
    pitDark: '#0e1627',
    pitEdge: '#1f2b42',
    starOpacity: 0,
    hudText: '#0c243d',
    hudMuted: '#2a5275',
  },
  {
    // Level 3: Golden Afternoon
    name: 'सुनहरी धूप',
    skyTop: '#4e8cd4',
    skyMid: '#f2b880',
    skyBottom: '#ffecc2',
    sunColor: '#ffe07d',
    sunGlow: 'rgba(255, 198, 92, 0.42)',
    sunY: 0.44,
    cloudColor: '#fff5e6',
    cloudShadow: 'rgba(219, 149, 101, 0.32)',
    hillFar: '#a8a98a',
    hillMid: '#7fa86f',
    hillNear: '#549154',
    grassTop: '#3a9e4e',
    grassBright: '#72c96c',
    grassShadow: '#257536',
    soilTop: '#854e2c',
    soilDeep: '#522c17',
    pitDark: '#13162a',
    pitEdge: '#272940',
    starOpacity: 0.08,
    hudText: '#1a2740',
    hudMuted: '#475569',
  },
  {
    // Level 4: Mango Sunset
    name: 'शाम',
    skyTop: '#4b4b8f',
    skyMid: '#d96b68',
    skyBottom: '#ffbe7b',
    sunColor: '#ffd166',
    sunGlow: 'rgba(255, 138, 86, 0.45)',
    sunY: 0.66,
    cloudColor: '#ffe0cc',
    cloudShadow: 'rgba(155, 76, 102, 0.36)',
    hillFar: '#7d6386',
    hillMid: '#596170',
    hillNear: '#3c6e59',
    grassTop: '#2e8d52',
    grassBright: '#58b36d',
    grassShadow: '#1d663a',
    soilTop: '#6e3f27',
    soilDeep: '#422316',
    pitDark: '#0b1020',
    pitEdge: '#1e2438',
    starOpacity: 0.38,
    hudText: '#f8fafc',
    hudMuted: '#e2e8f0',
  },
  {
    // Level 5: Deep Twilight Dusk
    name: 'गोधूलि',
    skyTop: '#1d2654',
    skyMid: '#434b8a',
    skyBottom: '#a66b8d',
    sunColor: '#f8d9a0',
    sunGlow: 'rgba(232, 178, 130, 0.25)',
    sunY: 0.78,
    cloudColor: '#c29db8',
    cloudShadow: 'rgba(46, 40, 84, 0.45)',
    hillFar: '#393d6b',
    hillMid: '#2d455e',
    hillNear: '#265950',
    grassTop: '#247f4d',
    grassBright: '#47ad6e',
    grassShadow: '#185c36',
    soilTop: '#5b3729',
    soilDeep: '#331e18',
    pitDark: '#060a14',
    pitEdge: '#171f33',
    starOpacity: 0.78,
    hudText: '#f8fafc',
    hudMuted: '#cbd5e1',
  },
  {
    // Level 6+: Starry Moonlit Night
    name: 'रात',
    skyTop: '#0d152c',
    skyMid: '#18284e',
    skyBottom: '#2d4570',
    sunColor: '#f5f2d6',
    sunGlow: 'rgba(218, 232, 255, 0.25)',
    sunY: 0.26,
    cloudColor: '#50648a',
    cloudShadow: 'rgba(13, 21, 44, 0.5)',
    hillFar: '#1e2e4f',
    hillMid: '#1b3a4b',
    hillNear: '#194a43',
    grassTop: '#1f784a',
    grassBright: '#3ca367',
    grassShadow: '#135232',
    soilTop: '#4a2e22',
    soilDeep: '#291712',
    pitDark: '#04070e',
    pitEdge: '#121b2c',
    starOpacity: 1,
    hudText: '#f8fafc',
    hudMuted: '#cbd5e1',
  },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    clamp(r).toString(16).padStart(2, '0') +
    clamp(g).toString(16).padStart(2, '0') +
    clamp(b).toString(16).padStart(2, '0')
  );
}

export function lerpColor(a: string, b: string, t: number): string {
  if (a.startsWith('rgba') || b.startsWith('rgba')) {
    return t < 0.5 ? a : b;
  }
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

export function blendPalettes(a: SkyPalette, b: SkyPalette, t: number): SkyPalette {
  const k = Math.max(0, Math.min(1, t));
  if (k <= 0.001) return a;
  if (k >= 0.999) return b;
  return {
    name: k < 0.5 ? a.name : b.name,
    skyTop: lerpColor(a.skyTop, b.skyTop, k),
    skyMid: lerpColor(a.skyMid, b.skyMid, k),
    skyBottom: lerpColor(a.skyBottom, b.skyBottom, k),
    sunColor: lerpColor(a.sunColor, b.sunColor, k),
    sunGlow: k < 0.5 ? a.sunGlow : b.sunGlow,
    sunY: a.sunY + (b.sunY - a.sunY) * k,
    cloudColor: lerpColor(a.cloudColor, b.cloudColor, k),
    cloudShadow: k < 0.5 ? a.cloudShadow : b.cloudShadow,
    hillFar: lerpColor(a.hillFar, b.hillFar, k),
    hillMid: lerpColor(a.hillMid, b.hillMid, k),
    hillNear: lerpColor(a.hillNear, b.hillNear, k),
    grassTop: lerpColor(a.grassTop, b.grassTop, k),
    grassBright: lerpColor(a.grassBright, b.grassBright, k),
    grassShadow: lerpColor(a.grassShadow, b.grassShadow, k),
    soilTop: lerpColor(a.soilTop, b.soilTop, k),
    soilDeep: lerpColor(a.soilDeep, b.soilDeep, k),
    pitDark: lerpColor(a.pitDark, b.pitDark, k),
    pitEdge: lerpColor(a.pitEdge, b.pitEdge, k),
    starOpacity: a.starOpacity + (b.starOpacity - a.starOpacity) * k,
    hudText: k < 0.5 ? a.hudText : b.hudText,
    hudMuted: k < 0.5 ? a.hudMuted : b.hudMuted,
  };
}

export function getPaletteForLevel(level: number): SkyPalette {
  const idx = (level - 1) % SKY_PALETTES.length;
  return SKY_PALETTES[idx];
}
