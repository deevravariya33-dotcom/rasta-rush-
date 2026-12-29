import { GameAudio } from './audio';
import { loadRecords, saveRecords } from './storage';
import { blendPalettes, getPaletteForLevel } from './themes';
import type {
  Cloud,
  Coin,
  FloatingText,
  GamePhase,
  HudSnapshot,
  Particle,
  Pit,
  Player,
  SceneryProp,
  SkyPalette,
} from './types';

export const WORLD_W = 840;
export const WORLD_H = 400;
const GROUND_Y = 304;

const GRAVITY = 0.72;
const JUMP_VELOCITY = -13.4;
const COYOTE_FRAMES = 6;
const JUMP_BUFFER_FRAMES = 7;
const BASE_SPEED = 4.6;
const MAX_SPEED = 11.8;
const LEVEL_SCORE_STEP = 700; // Matches original 700-point level pacing
const COIN_RAW_BONUS = 50; // +5 displayed score

interface Star {
  x: number;
  y: number;
  r: number;
  twinklePhase: number;
}

export class RastaRushEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: GameAudio;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private hudSyncTimer = 0;

  private phase: GamePhase = 'TITLE_MENU';
  private rawScore = 0;
  private level = 1;
  private coinsCollected = 0;
  private pitsCleared = 0;
  private bestScore = 0;
  private bestLevel = 1;
  private isNewBest = false;

  private speed = BASE_SPEED;
  private scrollDistance = 0;
  private spawnTimer = 0;
  private nextPropTimer = 0;
  private deathTimer = 0;
  private shakeTime = 0;
  private shakeMag = 0;
  private jumpHeld = false;

  private currentPalette: SkyPalette = getPaletteForLevel(1);
  private targetPalette: SkyPalette = getPaletteForLevel(1);
  private paletteBlend = 1;

  private player: Player;
  private pits: Pit[] = [];
  private coins: Coin[] = [];
  private particles: Particle[] = [];
  private floats: FloatingText[] = [];
  private clouds: Cloud[] = [];
  private props: SceneryProp[] = [];
  private stars: Star[] = [];

  private nextMilestoneMeters = 100;
  private lastCanvasWidth = 0;
  private lastCanvasHeight = 0;
  private dpr = 1;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context is not available.');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    const records = loadRecords();
    this.bestScore = records.bestScore;
    this.bestLevel = records.bestLevel;
    this.audio = new GameAudio(records.muted);

    this.player = this.createPlayer();
    this.initBackdrop();
    this.resize();
    this.emitHud();
  }

  private createPlayer(): Player {
    return {
      x: 132,
      y: GROUND_Y,
      vy: 0,
      width: 34,
      height: 44,
      onGround: true,
      coyoteTimer: COYOTE_FRAMES,
      jumpBufferTimer: 0,
      runCycle: 0,
      squashX: 1,
      squashY: 1,
      blinkTimer: 160,
      fallingIntoPit: false,
      scarfWave: 0,
      fallRotation: 0,
    };
  }

  private initBackdrop(): void {
    this.clouds = [
      { x: 90, y: 66, scale: 0.95, speed: 0.32, opacity: 0.9 },
      { x: 310, y: 48, scale: 1.2, speed: 0.24, opacity: 0.85 },
      { x: 560, y: 78, scale: 0.85, speed: 0.38, opacity: 0.9 },
      { x: 760, y: 52, scale: 1.05, speed: 0.28, opacity: 0.82 },
    ];

    this.stars = Array.from({ length: 46 }, (_, i) => ({
      x: ((i * 179 + 41) % WORLD_W),
      y: ((i * 67 + 19) % (GROUND_Y - 120)) + 14,
      r: (i % 3 === 0 ? 1.8 : 1.15),
      twinklePhase: i * 0.9,
    }));

    this.props = [];
    for (let x = 30; x < WORLD_W + 180; x += 68 + Math.random() * 52) {
      this.props.push(this.createRandomProp(x));
    }
  }

  private createRandomProp(x: number): SceneryProp {
    const roll = Math.random();
    if (roll < 0.28) {
      return { x, kind: 'tree', scale: 0.85 + Math.random() * 0.4, tint: Math.random() };
    }
    if (roll < 0.52) {
      return { x, kind: 'bush', scale: 0.75 + Math.random() * 0.45, tint: Math.random() };
    }
    if (roll < 0.78) {
      return { x, kind: 'flower', scale: 0.85 + Math.random() * 0.35, tint: Math.random() };
    }
    return { x, kind: 'tuft', scale: 0.85 + Math.random() * 0.45, tint: Math.random() };
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = 0;
    const tick = (time: number) => {
      const rawDt = this.lastTime === 0 ? 1 : (time - this.lastTime) / 16.6667;
      this.lastTime = time;
      const dt = Math.min(Math.max(rawDt, 0.1), 2.1);

      this.update(dt);
      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (width === this.lastCanvasWidth && height === this.lastCanvasHeight && dpr === this.dpr) {
      return;
    }

    this.lastCanvasWidth = width;
    this.lastCanvasHeight = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    saveRecords({
      bestScore: this.bestScore,
      bestLevel: this.bestLevel,
      muted: next,
    });
    return next;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startGame(): void {
    this.audio.unlock();
    this.phase = 'PLAYING';
    this.rawScore = 0;
    this.level = 1;
    this.coinsCollected = 0;
    this.pitsCleared = 0;
    this.isNewBest = false;
    this.speed = BASE_SPEED;
    this.scrollDistance = 0;
    this.nextMilestoneMeters = 100;
    this.spawnTimer = 58; // Friendly quick pause before the first pit
    this.deathTimer = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.jumpHeld = false;

    this.currentPalette = getPaletteForLevel(1);
    this.targetPalette = getPaletteForLevel(1);
    this.paletteBlend = 1;

    this.player = this.createPlayer();
    this.pits = [];
    this.coins = [];
    this.particles = [];
    this.floats = [];
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING' && !this.player.fallingIntoPit) {
      this.phase = 'PAUSED';
      this.jumpHeld = false;
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTime = 0;
      this.emitHud();
    }
  }

  public pressJump(): void {
    this.audio.unlock();
    if (this.phase !== 'PLAYING' || this.player.fallingIntoPit) return;
    this.jumpHeld = true;
    this.player.jumpBufferTimer = JUMP_BUFFER_FRAMES;
    this.tryExecuteJump();
  }

  public releaseJump(): void {
    this.jumpHeld = false;
    if (this.phase === 'PLAYING' && !this.player.fallingIntoPit && this.player.vy < -5.2) {
      this.player.vy *= 0.64;
    }
  }

  private tryExecuteJump(): void {
    const p = this.player;
    if (p.fallingIntoPit) return;
    if (p.onGround || p.coyoteTimer > 0) {
      p.vy = JUMP_VELOCITY;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      // Joyful vertical stretch on takeoff
      p.squashX = 0.78;
      p.squashY = 1.28;
      this.audio.playJump();
      this.spawnDustBurst(p.x + p.width * 0.5, p.y, 7, 1.4);
    }
  }

  private getDisplayedScore(): number {
    return Math.floor(this.rawScore / 10);
  }

  private emitHud(): void {
    const score = this.getDisplayedScore();
    const speedRatio = Math.min(1, Math.max(0, (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)));
    const levelProgress = (this.rawScore % LEVEL_SCORE_STEP) / LEVEL_SCORE_STEP;

    this.onHudUpdate({
      phase: this.phase,
      score,
      level: this.level,
      coins: this.coinsCollected,
      bestScore: this.bestScore,
      bestLevel: this.bestLevel,
      isNewBest: this.isNewBest,
      speedRatio,
      levelProgress,
      pitsCleared: this.pitsCleared,
    });
  }

  private updatePalette(dt: number): void {
    if (this.paletteBlend < 1) {
      this.paletteBlend = Math.min(1, this.paletteBlend + dt * 0.015);
    }
  }

  private getActivePalette(): SkyPalette {
    if (this.paletteBlend >= 1) return this.targetPalette;
    return blendPalettes(this.currentPalette, this.targetPalette, this.paletteBlend);
  }

  private update(dt: number): void {
    this.elapsed += dt;
    this.updatePalette(dt);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (this.phase === 'PAUSED') {
      return;
    }

    if (this.phase === 'TITLE_MENU') {
      const demoSpeed = 3.2;
      this.scrollDistance += demoSpeed * dt;
      this.updateScenery(demoSpeed, dt);
      this.player.runCycle += demoSpeed * 0.068 * dt;
      this.player.scarfWave += dt * 0.24;
      this.updateBlink(dt);
      this.updateParticles(dt);
      if (Math.random() < 0.16 * dt) {
        this.spawnStepDust(this.player.x + 8, GROUND_Y);
      }
      return;
    }

    if (this.phase === 'GAME_OVER') {
      this.updateParticles(dt);
      this.updateFloats(dt);
      this.updateCloudsOnly(dt);
      return;
    }

    // PLAYING phase
    if (this.player.fallingIntoPit) {
      this.deathTimer += dt;
      this.player.vy += GRAVITY * 0.9 * dt;
      this.player.y += this.player.vy * dt;
      this.player.fallRotation += 0.11 * dt;
      this.updateParticles(dt);
      this.updateFloats(dt);
      this.updateCloudsOnly(dt);

      if (this.deathTimer >= 26) {
        this.finalizeGameOver();
      }
      return;
    }

    // Advance score & level
    this.rawScore += dt;
    const nextLevel = 1 + Math.floor(this.rawScore / LEVEL_SCORE_STEP);
    if (nextLevel > this.level) {
      this.level = nextLevel;
      this.currentPalette = this.getActivePalette();
      this.targetPalette = getPaletteForLevel(this.level);
      this.paletteBlend = 0;
      this.audio.playLevelUp();
      this.floats.push({
        x: WORLD_W * 0.5,
        y: 120,
        vy: -0.75,
        text: `लेवल ${this.level}!`,
        life: 0,
        maxLife: 78,
        color: '#ffca3a',
        size: 34,
      });
      this.spawnSparkBurst(WORLD_W * 0.5, 118, 12, '#ffca3a');
      this.emitHud();
    }

    this.speed = Math.min(BASE_SPEED + (this.level - 1) * 0.65, MAX_SPEED);
    this.scrollDistance += this.speed * dt;

    // Distance milestone posts
    const currentMeters = Math.floor(this.scrollDistance / 22);
    if (currentMeters >= this.nextMilestoneMeters) {
      this.props.push({
        x: WORLD_W + 40,
        kind: 'milestone',
        scale: 1,
        tint: 0,
        label: `${this.nextMilestoneMeters}m`,
      });
      this.nextMilestoneMeters += 100;
    }

    this.updateScenery(this.speed, dt);
    this.updatePlayer(dt);
    this.updateSpawning(dt);
    this.updatePits(dt);
    this.updateCoins(dt);
    this.updateParticles(dt);
    this.updateFloats(dt);

    // Sync React HUD smoothly (~15 times/sec)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 4) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateBlink(dt: number): void {
    this.player.blinkTimer -= dt;
    if (this.player.blinkTimer <= -8) {
      this.player.blinkTimer = 150 + Math.random() * 140;
    }
  }

  private updateCloudsOnly(dt: number): void {
    for (const c of this.clouds) {
      c.x -= c.speed * 0.5 * dt;
      if (c.x < -140) {
        c.x = WORLD_W + 120;
        c.y = 38 + Math.random() * 68;
      }
    }
  }

  private updateScenery(speed: number, dt: number): void {
    for (const c of this.clouds) {
      c.x -= (c.speed + speed * 0.04) * dt;
      if (c.x < -140) {
        c.x = WORLD_W + 110 + Math.random() * 80;
        c.y = 38 + Math.random() * 66;
        c.scale = 0.78 + Math.random() * 0.45;
      }
    }

    for (const prop of this.props) {
      prop.x -= speed * dt;
    }
    this.props = this.props.filter((p) => p.x > -110);

    this.nextPropTimer -= speed * dt;
    if (this.nextPropTimer <= 0) {
      this.props.push(this.createRandomProp(WORLD_W + 70 + Math.random() * 40));
      this.nextPropTimer = 64 + Math.random() * 76;
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    this.updateBlink(dt);

    // Relax squash & stretch smoothly back to 1
    const recover = Math.min(1, 0.2 * dt);
    p.squashX += (1 - p.squashX) * recover;
    p.squashY += (1 - p.squashY) * recover;

    if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    const wasOnGround = p.onGround;
    const isOverPit = this.isPlayerOverPit();

    if (p.onGround) {
      p.coyoteTimer = COYOTE_FRAMES;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    // Apply slightly softer gravity near the apex when jump is held for floatier control
    const apexBoost = this.jumpHeld && Math.abs(p.vy) < 3.5 ? 0.86 : 1;
    p.vy += GRAVITY * apexBoost * dt;
    p.y += p.vy * dt;

    // Ground landing vs stepping into pit
    if (p.y >= GROUND_Y) {
      if (isOverPit) {
        // Keep runner flush during brief coyote-time grace window before falling
        if (p.coyoteTimer > 0) {
          p.y = GROUND_Y;
          p.vy = 0;
          p.onGround = false;
          if (p.jumpBufferTimer > 0) {
            this.tryExecuteJump();
          }
        } else {
          // Trigger pit fall!
          p.fallingIntoPit = true;
          p.onGround = false;
          p.vy = Math.max(p.vy, 3.2);
          this.shakeTime = 14;
          this.shakeMag = 6;
          this.audio.playGameOver();
          this.spawnDustBurst(p.x + p.width * 0.5, GROUND_Y, 10, 2.1);
          return;
        }
      } else {
        p.y = GROUND_Y;
        if (!wasOnGround && p.vy > 2.8) {
          // Crisp squash on landing
          const intensity = Math.min(1, p.vy / 15);
          p.squashX = 1 + 0.28 * intensity;
          p.squashY = 1 - 0.22 * intensity;
          this.audio.playLand();
          this.spawnDustBurst(p.x + p.width * 0.5, GROUND_Y, 6, 1.3);
        }
        p.vy = 0;
        p.onGround = true;

        if (p.jumpBufferTimer > 0) {
          this.tryExecuteJump();
        }
      }
    } else {
      p.onGround = false;
    }

    // Animation cycles
    if (p.onGround) {
      p.runCycle += this.speed * 0.068 * dt;
      if (Math.random() < 0.22 * dt) {
        this.spawnStepDust(p.x + 6, GROUND_Y);
      }
    } else {
      p.runCycle += 0.08 * dt;
    }
    p.scarfWave += (0.2 + this.speed * 0.02) * dt;
  }

  private isPlayerOverPit(): boolean {
    const footLeft = this.player.x + 7;
    const footRight = this.player.x + this.player.width - 7;
    for (const pit of this.pits) {
      // Require substantial overlap into the pit before treating as fallen (forgiving edge tolerance)
      const pitInnerLeft = pit.x + 4;
      const pitInnerRight = pit.x + pit.width - 4;
      if (footRight > pitInnerLeft && footLeft < pitInnerRight) {
        return true;
      }
    }
    return false;
  }

  private updateSpawning(dt: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;

    // Physics-guaranteed fair pit sizing
    const airtimeFrames = Math.abs((2 * JUMP_VELOCITY) / GRAVITY); // ~37 frames
    const maxJumpDistance = this.speed * airtimeFrames;

    const minWidth = Math.min(48 + this.level * 2.5, 68);
    const maxSafeWidth = Math.min(maxJumpDistance * 0.52, 128);
    const width = minWidth + Math.random() * Math.max(10, maxSafeWidth - minWidth);

    const pitX = WORLD_W + 42;
    this.pits.push({ x: pitX, width, cleared: false });

    // Spawn enticing coin arc over most pits (classic visual jump guide!)
    if (Math.random() < 0.78) {
      const count = width > 78 ? 3 : 2;
      const arcSpan = Math.max(width + 38, count * 34);
      const startX = pitX + width * 0.5 - arcSpan * 0.5;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const cx = startX + arcSpan * t;
        const arcLift = Math.sin(t * Math.PI) * 52;
        const cy = GROUND_Y - 56 - arcLift;
        this.coins.push({
          x: cx,
          y: cy,
          baseY: cy,
          radius: 10.5,
          phase: i * 0.55 + Math.random() * 0.4,
          collected: false,
        });
      }
    } else if (Math.random() < 0.55) {
      // Occasional safe low coin line right after the pit
      const startX = pitX + width + 90;
      for (let i = 0; i < 3; i++) {
        const cy = GROUND_Y - 30;
        this.coins.push({
          x: startX + i * 32,
          y: cy,
          baseY: cy,
          radius: 10.5,
          phase: i * 0.45,
          collected: false,
        });
      }
    }

    // Fair gap to next pit (always enough landing + reaction distance)
    const minReactionFrames = Math.max(28, 62 - this.level * 2.4);
    const minGapFrames = Math.ceil((width + 95) / this.speed) + minReactionFrames;
    this.spawnTimer = minGapFrames + Math.random() * Math.max(18, 42 - this.level * 1.4);
  }

  private updatePits(dt: number): void {
    const playerBack = this.player.x;
    for (const pit of this.pits) {
      pit.x -= this.speed * dt;
      if (!pit.cleared && pit.x + pit.width < playerBack) {
        pit.cleared = true;
        this.pitsCleared += 1;
      }
    }
    this.pits = this.pits.filter((pit) => pit.x + pit.width > -40);
  }

  private updateCoins(dt: number): void {
    const p = this.player;
    const pcx = p.x + p.width * 0.5;
    const pcy = p.y - p.height * 0.5;

    for (const coin of this.coins) {
      coin.x -= this.speed * dt;
      coin.phase += 0.1 * dt;
      coin.y = coin.baseY + Math.sin(coin.phase) * 4;

      if (!coin.collected) {
        const dx = coin.x - pcx;
        const dy = coin.y - pcy;
        const collectDist = coin.radius + 24;
        if (dx * dx + dy * dy <= collectDist * collectDist) {
          coin.collected = true;
          this.coinsCollected += 1;
          this.rawScore += COIN_RAW_BONUS;
          this.audio.playCoin();
          this.spawnSparkBurst(coin.x, coin.y, 7, '#ffda47');
          this.floats.push({
            x: coin.x,
            y: coin.y - 10,
            vy: -1.4,
            text: '+5',
            life: 0,
            maxLife: 34,
            color: '#ffdf5e',
            size: 18,
          });
          this.emitHud();
        }
      }
    }

    this.coins = this.coins.filter((c) => !c.collected && c.x > -30);
  }

  private spawnStepDust(x: number, y: number): void {
    this.particles.push({
      x,
      y: y - 2,
      vx: -this.speed * 0.25 - Math.random() * 0.8,
      vy: -0.4 - Math.random() * 0.8,
      size: 3 + Math.random() * 3,
      life: 0,
      maxLife: 18 + Math.random() * 10,
      color: 'rgba(255, 250, 232, 0.72)',
      kind: 'dust',
    });
  }

  private spawnDustBurst(x: number, y: number, count: number, spread: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.PI + (Math.random() - 0.5) * Math.PI * 0.85;
      const spd = (0.6 + Math.random() * 1.8) * spread;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - 2,
        vx: Math.cos(angle) * spd - this.speed * 0.12,
        vy: -Math.abs(Math.sin(angle) * spd) - 0.4,
        size: 3.5 + Math.random() * 3.5,
        life: 0,
        maxLife: 20 + Math.random() * 14,
        color: 'rgba(255, 252, 240, 0.82)',
        kind: 'dust',
      });
    }
  }

  private spawnSparkBurst(x: number, y: number, count: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 8,
      life: 0,
      maxLife: 16,
      color,
      kind: 'ring',
    });
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 1.6 + Math.random() * 2.8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 2.5 + Math.random() * 2.2,
        life: 0,
        maxLife: 18 + Math.random() * 12,
        color,
        kind: 'spark',
      });
    }
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'dust') {
        pt.size += 0.12 * dt;
      } else if (pt.kind === 'spark') {
        pt.vx *= 0.94;
        pt.vy *= 0.94;
      } else if (pt.kind === 'ring') {
        pt.size += 2.2 * dt;
      }
    }
    this.particles = this.particles.filter((pt) => pt.life < pt.maxLife);
  }

  private updateFloats(dt: number): void {
    for (const f of this.floats) {
      f.life += dt;
      f.y += f.vy * dt;
      f.vy *= 0.97;
    }
    this.floats = this.floats.filter((f) => f.life < f.maxLife);
  }

  private finalizeGameOver(): void {
    this.phase = 'GAME_OVER';
    const finalScore = this.getDisplayedScore();
    let updatedBest = false;

    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      this.isNewBest = true;
      updatedBest = true;
    }
    if (this.level > this.bestLevel) {
      this.bestLevel = this.level;
      updatedBest = true;
    }
    if (updatedBest) {
      saveRecords({
        bestScore: this.bestScore,
        bestLevel: this.bestLevel,
        muted: this.audio.isMuted(),
      });
    }
    this.emitHud();
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    const palette = this.getActivePalette();

    const cw = this.canvas.width;
    const ch = this.canvas.height;
    if (cw === 0 || ch === 0) return;

    ctx.save();
    // Scale logical WORLD_W x WORLD_H seamlessly to physical canvas pixels
    const scaleX = cw / WORLD_W;
    const scaleY = ch / WORLD_H;
    ctx.scale(scaleX, scaleY);

    // Subtle camera shake on pit fall
    if (this.shakeTime > 0) {
      const mag = this.shakeMag * (this.shakeTime / 14);
      ctx.translate(
        (Math.random() - 0.5) * mag * 2,
        (Math.random() - 0.5) * mag * 2
      );
    }

    this.drawSky(ctx, palette);
    this.drawStars(ctx, palette);
    this.drawSunOrMoon(ctx, palette);
    this.drawClouds(ctx, palette);
    this.drawHills(ctx, palette);
    this.drawSceneryProps(ctx, palette);
    this.drawGround(ctx, palette);
    this.drawPits(ctx, palette);
    this.drawSpeedLines(ctx, palette);
    this.drawCoins(ctx);
    this.drawPlayerShadow(ctx);
    this.drawPlayer(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();
  }

  private drawSky(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, p.skyTop);
    grad.addColorStop(0.55, p.skyMid);
    grad.addColorStop(1, p.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(-10, -10, WORLD_W + 20, WORLD_H + 20);
  }

  private drawStars(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    if (p.starOpacity <= 0.02) return;
    for (const s of this.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(this.elapsed * 0.05 + s.twinklePhase);
      ctx.fillStyle = `rgba(255, 252, 232, ${(p.starOpacity * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSunOrMoon(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    const sx = WORLD_W * 0.78;
    const sy = p.sunY * (GROUND_Y - 40) + 20;

    // Soft outer halo
    const glow = ctx.createRadialGradient(sx, sy, 14, sx, sy, 92);
    glow.addColorStop(0, p.sunGlow);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 92, 0, Math.PI * 2);
    ctx.fill();

    // Disc
    ctx.fillStyle = p.sunColor;
    ctx.beginPath();
    ctx.arc(sx, sy, 28, 0, Math.PI * 2);
    ctx.fill();

    // Gentle crescent carve during night palette
    if (p.starOpacity > 0.85) {
      ctx.fillStyle = p.skyTop;
      ctx.beginPath();
      ctx.arc(sx + 10, sy - 6, 23, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawClouds(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    for (const c of this.clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.globalAlpha = c.opacity;

      // Soft tinted underside
      ctx.fillStyle = p.cloudShadow;
      ctx.beginPath();
      ctx.roundRect(-42, 4, 84, 18, 9);
      ctx.fill();

      // Fluffy cloud puffs
      ctx.fillStyle = p.cloudColor;
      ctx.beginPath();
      ctx.arc(-22, 2, 18, 0, Math.PI * 2);
      ctx.arc(0, -10, 24, 0, Math.PI * 2);
      ctx.arc(24, 2, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-24, 2, 48, 16);

      ctx.restore();
    }
  }

  private drawHills(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    // Layer 1: Far rolling hills
    this.drawHillBand(ctx, this.scrollDistance * 0.14, 224, 42, 220, p.hillFar);
    // Layer 2: Mid hills
    this.drawHillBand(ctx, this.scrollDistance * 0.3, 250, 32, 165, p.hillMid);
    // Layer 3: Near gentle slopes
    this.drawHillBand(ctx, this.scrollDistance * 0.52, 276, 19, 130, p.hillNear);
  }

  private drawHillBand(
    ctx: CanvasRenderingContext2D,
    offset: number,
    baseY: number,
    amp: number,
    wavelength: number,
    color: string
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-10, GROUND_Y + 4);
    for (let x = -10; x <= WORLD_W + 20; x += 24) {
      const worldX = x + offset;
      const y =
        baseY -
        Math.sin(worldX / wavelength) * amp -
        Math.sin(worldX / (wavelength * 0.48) + 1.3) * (amp * 0.35);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WORLD_W + 20, GROUND_Y + 4);
    ctx.closePath();
    ctx.fill();
  }

  private drawSceneryProps(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    for (const prop of this.props) {
      if (this.isNearPit(prop.x)) continue;

      ctx.save();
      ctx.translate(prop.x, GROUND_Y);
      ctx.scale(prop.scale, prop.scale);

      if (prop.kind === 'tree') {
        // Trunk
        ctx.fillStyle = '#6c4327';
        ctx.beginPath();
        ctx.roundRect(-6, -42, 12, 44, 4);
        ctx.fill();
        // Lush canopy (banyan/mango silhouette)
        ctx.fillStyle = p.grassShadow;
        ctx.beginPath();
        ctx.arc(0, -54, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.grassTop;
        ctx.beginPath();
        ctx.arc(-14, -46, 16, 0, Math.PI * 2);
        ctx.arc(14, -46, 15, 0, Math.PI * 2);
        ctx.arc(-2, -62, 19, 0, Math.PI * 2);
        ctx.fill();
        // Sunlit top rim
        ctx.fillStyle = p.grassBright;
        ctx.beginPath();
        ctx.arc(-7, -68, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'bush') {
        ctx.fillStyle = p.grassShadow;
        ctx.beginPath();
        ctx.arc(-11, -7, 11, 0, Math.PI * 2);
        ctx.arc(11, -6, 10, 0, Math.PI * 2);
        ctx.arc(0, -11, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.grassBright;
        ctx.beginPath();
        ctx.arc(-4, -17, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'flower') {
        ctx.strokeStyle = p.grassShadow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -13);
        ctx.stroke();
        // Marigold / daisy blooms
        ctx.fillStyle = prop.tint > 0.5 ? '#ffca3a' : '#ff9f1c';
        ctx.beginPath();
        ctx.arc(0, -14, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff8db';
        ctx.beginPath();
        ctx.arc(0, -14, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'tuft') {
        ctx.fillStyle = p.grassBright;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(-3, -10);
        ctx.lineTo(0, -2);
        ctx.lineTo(3, -12);
        ctx.lineTo(6, 0);
        ctx.closePath();
        ctx.fill();
      } else if (prop.kind === 'milestone' && prop.label) {
        // Charming wooden distance post
        ctx.fillStyle = '#5f3b22';
        ctx.fillRect(-3, -44, 6, 46);
        ctx.fillStyle = '#f5e6c8';
        ctx.strokeStyle = '#754b2c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-24, -52, 48, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3b2414';
        ctx.font = '700 12px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(prop.label, 0, -40);
      }

      ctx.restore();
    }
  }

  private isNearPit(x: number): boolean {
    for (const pit of this.pits) {
      if (x > pit.x - 18 && x < pit.x + pit.width + 18) return true;
    }
    return false;
  }

  private drawGround(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    // Deep warm soil body
    const soilGrad = ctx.createLinearGradient(0, GROUND_Y + 18, 0, WORLD_H);
    soilGrad.addColorStop(0, p.soilTop);
    soilGrad.addColorStop(1, p.soilDeep);
    ctx.fillStyle = soilGrad;
    ctx.fillRect(-10, GROUND_Y + 16, WORLD_W + 20, WORLD_H - GROUND_Y);

    // Subtle diagonal soil pebbles/strata scrolling with world
    const tile = 68;
    const shift = this.scrollDistance % tile;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let x = -shift - tile; x < WORLD_W + tile; x += tile) {
      ctx.beginPath();
      ctx.roundRect(x + 12, GROUND_Y + 34, 18, 6, 3);
      ctx.roundRect(x + 42, GROUND_Y + 56, 12, 5, 2.5);
      ctx.roundRect(x + 22, GROUND_Y + 74, 22, 6, 3);
      ctx.fill();
    }

    // Main grass top band
    ctx.fillStyle = p.grassTop;
    ctx.fillRect(-10, GROUND_Y, WORLD_W + 20, 20);

    // Crisp sunlit lip highlight so ground baseline is razor-clear
    ctx.fillStyle = p.grassBright;
    ctx.fillRect(-10, GROUND_Y, WORLD_W + 20, 6);

    // Scalloped hanging grass edge shadow
    ctx.fillStyle = p.grassShadow;
    const scallop = 34;
    const gShift = this.scrollDistance % scallop;
    for (let x = -gShift - scallop; x < WORLD_W + scallop; x += scallop) {
      ctx.beginPath();
      ctx.arc(x + scallop * 0.5, GROUND_Y + 20, scallop * 0.5, 0, Math.PI);
      ctx.fill();
    }
  }

  private drawPits(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    for (const pit of this.pits) {
      // Pit abyss gradient
      const abyssGrad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
      abyssGrad.addColorStop(0, p.pitEdge);
      abyssGrad.addColorStop(0.28, p.pitDark);
      abyssGrad.addColorStop(1, '#02040a');
      ctx.fillStyle = abyssGrad;
      ctx.fillRect(pit.x, GROUND_Y - 1, pit.width, WORLD_H - GROUND_Y + 12);

      // Subtle inner bevel edges for unmistakable figure-ground contrast
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(pit.x - 2, GROUND_Y, 2, 22);
      ctx.fillRect(pit.x + pit.width, GROUND_Y, 2, 22);

      // Crisp dark rounded cliff lip corners
      ctx.fillStyle = p.grassShadow;
      ctx.beginPath();
      ctx.roundRect(pit.x - 5, GROUND_Y, 6, 18, [0, 3, 3, 0]);
      ctx.roundRect(pit.x + pit.width - 1, GROUND_Y, 6, 18, [3, 0, 0, 3]);
      ctx.fill();

      // Subtle inner shadow bands inside the hole
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.fillRect(pit.x + 6, GROUND_Y + 18, pit.width - 12, 3);
      ctx.fillRect(pit.x + 10, GROUND_Y + 38, pit.width - 20, 3);
    }
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    if (this.phase !== 'PLAYING' || this.level < 3) return;
    const intensity = Math.min(0.26, (this.level - 2) * 0.05);
    ctx.strokeStyle =
      p.starOpacity > 0.4
        ? `rgba(255, 255, 255, ${intensity})`
        : `rgba(15, 39, 66, ${intensity * 0.55})`;
    ctx.lineWidth = 2;

    for (let i = 0; i < 6; i++) {
      const y = 46 + i * 44;
      const offset = (this.scrollDistance * (1.8 + (i % 3) * 0.35) + i * 190) % (WORLD_W + 220);
      const x = WORLD_W + 80 - offset;
      const len = 34 + (i % 3) * 22;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }

  private drawCoins(ctx: CanvasRenderingContext2D): void {
    for (const coin of this.coins) {
      if (coin.collected) continue;
      ctx.save();
      ctx.translate(coin.x, coin.y);
      // Spin width modulation
      const spinX = 0.72 + 0.28 * Math.abs(Math.cos(coin.phase * 1.1));
      ctx.scale(spinX, 1);

      // Soft warm glow
      ctx.fillStyle = 'rgba(255, 206, 56, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, coin.radius + 4, 0, Math.PI * 2);
      ctx.fill();

      // Outer gold rim
      ctx.fillStyle = '#e08e00';
      ctx.beginPath();
      ctx.arc(0, 0, coin.radius, 0, Math.PI * 2);
      ctx.fill();

      // Inner bright gold face
      ctx.fillStyle = '#ffda47';
      ctx.beginPath();
      ctx.arc(0, 0, coin.radius - 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Star glint in center
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(-2.5, -2.5, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  private drawPlayerShadow(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    if (p.fallingIntoPit) return;

    // Don't draw shadow over empty pit space
    const centerX = p.x + p.width * 0.5;
    for (const pit of this.pits) {
      if (centerX > pit.x + 2 && centerX < pit.x + pit.width - 2) return;
    }

    const heightAboveGround = Math.max(0, GROUND_Y - p.y);
    const scale = Math.max(0.35, 1 - heightAboveGround / 165);
    const alpha = Math.max(0.08, 0.26 * scale);

    ctx.fillStyle = `rgba(10, 20, 36, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(centerX, GROUND_Y + 2, 16 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    const isAirborne = !p.onGround;
    const stride = isAirborne ? 0.85 : Math.sin(p.runCycle);
    const bob = isAirborne ? 0 : Math.abs(Math.sin(p.runCycle)) * -3.5;

    ctx.save();
    ctx.translate(p.x + p.width * 0.5, p.y + bob);
    if (p.fallingIntoPit) {
      ctx.translate(0, -p.height * 0.4);
      ctx.rotate(p.fallRotation);
      ctx.translate(0, p.height * 0.4);
    }
    ctx.scale(p.squashX, p.squashY);

    // Subtle forward tilt while running / jumping
    const tilt = p.fallingIntoPit
      ? 0
      : isAirborne
        ? Math.max(-0.18, Math.min(0.22, p.vy * 0.015))
        : 0.07;
    ctx.rotate(tilt);

    // Fluttering scarf tail behind character
    const wave1 = Math.sin(p.scarfWave) * 5;
    const wave2 = Math.cos(p.scarfWave * 1.15) * 6;
    ctx.fillStyle = '#ffca3a';
    ctx.beginPath();
    ctx.moveTo(-11, -30);
    ctx.quadraticCurveTo(-24, -30 + wave1, -35, -24 + wave2);
    ctx.lineTo(-32, -18 + wave2);
    ctx.quadraticCurveTo(-20, -24 + wave1, -11, -24);
    ctx.closePath();
    ctx.fill();

    // Back leg
    ctx.save();
    ctx.translate(-2, -11);
    ctx.rotate(-stride * 0.65);
    ctx.fillStyle = '#1b263b';
    ctx.beginPath();
    ctx.roundRect(-4, 0, 8, 12, 3);
    ctx.fill();
    // Shoe
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-4, 9, 11, 5, 2.5);
    ctx.fill();
    ctx.restore();

    // Front leg
    ctx.save();
    ctx.translate(4, -11);
    ctx.rotate(stride * 0.65);
    ctx.fillStyle = '#24344d';
    ctx.beginPath();
    ctx.roundRect(-4, 0, 8, 12, 3);
    ctx.fill();
    // Shoe
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-4, 9, 11, 5, 2.5);
    ctx.fill();
    ctx.restore();

    // Iconic coral-red torso/head honoring original रास्ता रश cube character!
    ctx.fillStyle = '#ff4d6d';
    ctx.strokeStyle = '#991b3a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-16, -42, 32, 32, 9);
    ctx.fill();
    ctx.stroke();

    // Crisp sunlit highlight across forehead
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.beginPath();
    ctx.roundRect(-12, -39, 24, 7, 3.5);
    ctx.fill();

    // Athletic yellow headband
    ctx.fillStyle = '#ffca3a';
    ctx.fillRect(-16, -34, 32, 6);

    // Expressive eyes
    const isBlinking = p.blinkTimer < 0 && !p.fallingIntoPit;
    if (isBlinking) {
      ctx.strokeStyle = '#10152b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.lineTo(10, -22);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(3, -27, 9, 9, 3);
      ctx.fill();
      ctx.fillStyle = '#10152b';
      ctx.beginPath();
      ctx.arc(p.fallingIntoPit ? 7 : 9, p.fallingIntoPit ? -21 : -22.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Little smile / surprised O when falling
    if (p.fallingIntoPit) {
      ctx.fillStyle = '#6b1228';
      ctx.beginPath();
      ctx.arc(6, -14, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#6b1228';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(5, -16, 4.2, 0.15, Math.PI * 0.72);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const pt of this.particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.5 * alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const f of this.floats) {
      const t = f.life / f.maxLife;
      const alpha = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
      const scale = t < 0.15 ? 0.75 + (t / 0.15) * 0.35 : 1;

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${f.size}px "Baloo 2", "Noto Sans Devanagari", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }
}
