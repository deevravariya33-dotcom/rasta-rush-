export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  level: number;
  coins: number;
  bestScore: number;
  bestLevel: number;
  isNewBest: boolean;
  speedRatio: number; // 0..1 visual speed progression
  levelProgress: number; // 0..1 progress to next level
  pitsCleared: number;
}

export interface Player {
  x: number;
  y: number; // feet baseline y
  vy: number;
  width: number;
  height: number;
  onGround: boolean;
  coyoteTimer: number; // frames remaining after leaving ground
  jumpBufferTimer: number; // frames remaining for queued jump
  runCycle: number;
  squashX: number;
  squashY: number;
  blinkTimer: number;
  fallingIntoPit: boolean;
  scarfWave: number;
  fallRotation: number;
}

export interface Pit {
  x: number;
  width: number;
  cleared: boolean;
}

export interface Coin {
  x: number;
  y: number;
  baseY: number;
  radius: number;
  phase: number;
  collected: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'dust' | 'spark' | 'leaf' | 'ring';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  opacity: number;
}

export interface SceneryProp {
  x: number;
  kind: 'tree' | 'bush' | 'flower' | 'milestone' | 'tuft';
  scale: number;
  tint: number;
  label?: string;
}

export interface SkyPalette {
  name: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunColor: string;
  sunGlow: string;
  sunY: number; // 0..1 relative to ground
  cloudColor: string;
  cloudShadow: string;
  hillFar: string;
  hillMid: string;
  hillNear: string;
  grassTop: string;
  grassBright: string;
  grassShadow: string;
  soilTop: string;
  soilDeep: string;
  pitDark: string;
  pitEdge: string;
  starOpacity: number;
  hudText: string;
  hudMuted: string;
}

export interface PersistentRecords {
  bestScore: number;
  bestLevel: number;
  muted: boolean;
}
