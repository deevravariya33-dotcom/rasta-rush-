import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { RastaRushEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE_MENU',
  score: 0,
  level: 1,
  coins: 0,
  bestScore: 0,
  bestLevel: 1,
  isNewBest: false,
  speedRatio: 0,
  levelProgress: 0,
  pitsCleared: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RastaRushEngine | null>(null);
  const gameOverAtRef = useRef<number>(0);
  const jumpPressedRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new RastaRushEngine(canvas, (snapshot) => {
      setHud((prev) => {
        if (snapshot.phase === 'GAME_OVER' && prev.phase !== 'GAME_OVER') {
          gameOverAtRef.current = performance.now();
        }
        return snapshot;
      });
    });

    engineRef.current = engine;
    setMuted(engine.isMuted());
    engine.startLoop();

    const handleResize = () => engine.resize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
    window.addEventListener('resize', handleResize);

    const handleVisibilityChange = () => {
      if (document.hidden && engine.getPhase() === 'PLAYING') {
        engine.togglePause();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      const isJumpKey = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';

      if (isJumpKey) {
        e.preventDefault();
        if (e.repeat) return;

        const phase = engine.getPhase();
        if (phase === 'TITLE_MENU') {
          engine.startGame();
        } else if (phase === 'PLAYING') {
          jumpPressedRef.current = true;
          engine.pressJump();
        } else if (phase === 'GAME_OVER') {
          if (performance.now() - gameOverAtRef.current > 350) {
            engine.startGame();
          }
        }
        return;
      }

      if (e.code === 'Enter') {
        const phase = engine.getPhase();
        if (phase === 'TITLE_MENU' || (phase === 'GAME_OVER' && performance.now() - gameOverAtRef.current > 250)) {
          e.preventDefault();
          engine.startGame();
        } else if (phase === 'PAUSED') {
          e.preventDefault();
          engine.togglePause();
        }
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        const phase = engine.getPhase();
        if (phase === 'PLAYING' || phase === 'PAUSED') {
          e.preventDefault();
          engine.togglePause();
        }
        return;
      }

      if (e.code === 'KeyM') {
        setMuted(engine.toggleMute());
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        jumpPressedRef.current = false;
        engineRef.current?.releaseJump();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const handleStartOrRestart = () => {
    engineRef.current?.startGame();
  };

  const handlePauseToggle = () => {
    engineRef.current?.togglePause();
  };

  const handleMuteToggle = () => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  };

  const handleJumpPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    e.preventDefault();
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.getPhase() === 'PLAYING') {
      jumpPressedRef.current = true;
      engine.pressJump();
    }
  };

  const handleJumpPointerUp = () => {
    if (jumpPressedRef.current) {
      jumpPressedRef.current = false;
      engineRef.current?.releaseJump();
    }
  };

  const isPlaying = hud.phase === 'PLAYING';
  const isPaused = hud.phase === 'PAUSED';
  const isMenu = hud.phase === 'TITLE_MENU';
  const isGameOver = hud.phase === 'GAME_OVER';

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#0e1726] text-slate-100 safe-area-pad">
      {/* Compact single-row header */}
      <header className="w-full max-w-[960px] mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
          रास्ता रश
        </h1>

        <div className="flex items-center gap-4 sm:gap-6">
          {/* Unboxed clean HUD telemetry */}
          {(isPlaying || isPaused || isGameOver) && (
            <div className="flex items-center gap-2.5 sm:gap-4 text-sm sm:text-base tabular-nums whitespace-nowrap">
              <span className="text-slate-300">
                लेवल <strong className="font-display text-white font-bold">{hud.level}</strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300">
                स्कोर <strong className="font-display text-white font-bold">{hud.score}</strong>
              </span>
              <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
              <span className="hidden sm:inline text-slate-300">
                सिक्के <strong className="font-display text-[#ffca3a] font-bold">{hud.coins}</strong>
              </span>
            </div>
          )}

          {isMenu && hud.bestScore > 0 && (
            <div className="hidden sm:flex items-center gap-2 text-sm text-slate-300 tabular-nums whitespace-nowrap">
              <span>सर्वश्रेष्ठ</span>
              <strong className="font-display text-[#ffca3a] font-bold">{hud.bestScore}</strong>
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {(isPlaying || isPaused) && (
              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label={isPaused ? 'खेल जारी रखें' : 'खेल रोकें'}
                title={isPaused ? 'जारी रखें (P)' : 'रोकें (P)'}
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffca3a]"
              >
                {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
              </button>
            )}
            <button
              type="button"
              onClick={handleMuteToggle}
              aria-label={muted ? 'आवाज़ चालू करें' : 'आवाज़ बंद करें'}
              title={muted ? 'आवाज़ चालू करें (M)' : 'आवाज़ बंद करें (M)'}
              className="h-10 w-10 inline-flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffca3a]"
            >
              {muted ? <VolumeX className="w-5 h-5 text-slate-400" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main game stage */}
      <main className="flex-1 w-full max-w-[960px] mx-auto px-4 sm:px-6 flex flex-col justify-center gap-5 pb-6">
        <div className="relative w-full aspect-[21/10] rounded-2xl overflow-hidden border border-white/15 shadow-2xl shadow-black/45 bg-[#4ec5f1]">
          <canvas
            ref={canvasRef}
            onPointerDown={handleJumpPointerDown}
            onPointerUp={handleJumpPointerUp}
            onPointerCancel={handleJumpPointerUp}
            onPointerLeave={handleJumpPointerUp}
            className="block w-full h-full touch-none cursor-pointer"
          />

          {/* Subtle level progress bar pinned at bottom edge during play */}
          {(isPlaying || isPaused) && (
            <div
              className="absolute bottom-0 left-0 right-0 h-1 bg-slate-950/35 pointer-events-none"
              aria-hidden="true"
            >
              <div
                className="h-full bg-[#ffca3a] transition-[width] duration-150 ease-linear"
                style={{ width: `${Math.round(hud.levelProgress * 100)}%` }}
              />
            </div>
          )}

          {/* Title Menu Overlay */}
          {isMenu && (
            <div className="absolute inset-0 bg-gradient-to-t from-[#091224]/75 via-[#091224]/35 to-transparent flex flex-col items-center justify-center text-center px-6 py-4">
              <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.45)] tracking-tight leading-tight">
                रास्ता रश
              </h2>
              <p className="mt-1.5 text-sm sm:text-lg text-white/95 font-medium drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] max-w-md">
                गड्ढों के ऊपर कूदो। हर लेवल के साथ रफ़्तार बढ़ेगी!
              </p>

              {hud.bestScore > 0 && (
                <p className="mt-2 text-xs sm:text-sm text-[#ffe38a] font-semibold tabular-nums drop-shadow">
                  सर्वश्रेष्ठ स्कोर: {hud.bestScore} · लेवल {hud.bestLevel}
                </p>
              )}

              <button
                type="button"
                onClick={handleStartOrRestart}
                className="btn-tactile mt-5 inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-[#ffca3a] hover:bg-[#ffd45c] text-[#1a1d28] font-display text-xl font-extrabold shadow-[0_4px_0_#c9910c] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>खेल शुरू करो</span>
              </button>
            </div>
          )}

          {/* Pause Overlay */}
          {isPaused && (
            <div className="absolute inset-0 bg-[#0b1324]/72 backdrop-blur-[2px] flex flex-col items-center justify-center text-center px-6">
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
                खेल रुका है
              </h2>
              <p className="mt-1 text-sm text-slate-200 tabular-nums">
                लेवल {hud.level} · स्कोर {hud.score}
              </p>
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handlePauseToggle}
                  className="btn-tactile inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#ffca3a] hover:bg-[#ffd45c] text-[#1a1d28] font-display text-lg font-extrabold shadow-[0_3px_0_#c9910c] cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>जारी रखो</span>
                </button>
                <button
                  type="button"
                  onClick={handleStartOrRestart}
                  className="btn-tactile inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-display text-lg font-bold border border-white/15 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>फिर से खेलो</span>
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {isGameOver && (
            <div className="absolute inset-0 bg-[#091121]/80 backdrop-blur-[2px] flex flex-col items-center justify-center text-center px-6 py-4">
              {hud.isNewBest && (
                <p className="text-xs sm:text-sm font-bold text-[#ffca3a] tracking-wide mb-1">
                  नया सर्वश्रेष्ठ रिकॉर्ड!
                </p>
              )}
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white leading-tight">
                गेम ओवर!
              </h2>

              <div className="mt-3 sm:mt-4 flex items-center justify-center gap-6 sm:gap-10 tabular-nums">
                <div className="flex flex-col">
                  <span className="text-xs text-slate-300">स्कोर</span>
                  <span className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    {hud.score}
                  </span>
                </div>
                <div className="h-8 w-px bg-white/20" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="text-xs text-slate-300">लेवल</span>
                  <span className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    {hud.level}
                  </span>
                </div>
                <div className="h-8 w-px bg-white/20" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="text-xs text-slate-300">सिक्के</span>
                  <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#ffca3a]">
                    {hud.coins}
                  </span>
                </div>
              </div>

              {!hud.isNewBest && hud.bestScore > 0 && (
                <p className="mt-2 text-xs sm:text-sm text-slate-300 tabular-nums">
                  सर्वश्रेष्ठ स्कोर: {hud.bestScore}
                </p>
              )}

              <button
                type="button"
                onClick={handleStartOrRestart}
                className="btn-tactile mt-4 sm:mt-5 inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#ffca3a] hover:bg-[#ffd45c] text-[#1a1d28] font-display text-lg sm:text-xl font-extrabold shadow-[0_4px_0_#c9910c] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <RotateCcw className="w-5 h-5" />
                <span>फिर से खेलो</span>
              </button>
            </div>
          )}
        </div>

        {/* Tactile primary action controls */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-full flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={!isPlaying}
              onPointerDown={handleJumpPointerDown}
              onPointerUp={handleJumpPointerUp}
              onPointerCancel={handleJumpPointerUp}
              onPointerLeave={handleJumpPointerUp}
              className="btn-tactile flex-1 sm:flex-initial sm:min-w-[210px] min-h-[54px] inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-[#ffca3a] hover:bg-[#ffd45c] disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed text-[#1a1d28] font-display text-xl font-extrabold shadow-[0_4px_0_#c9910c] cursor-pointer whitespace-nowrap touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ArrowUp className="w-5 h-5 stroke-[2.8]" />
              <span>कूदो!</span>
            </button>

            <button
              type="button"
              onClick={handleStartOrRestart}
              className="btn-tactile min-h-[54px] inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-white/10 font-display text-lg font-bold cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffca3a]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>फिर से खेलो</span>
            </button>
          </div>

          <p className="text-xs sm:text-sm text-slate-400 text-center">
            स्क्रीन पर टैप करो या स्पेस / ↑ दबाओ
            <span className="hidden sm:inline"> · P से खेल रोको · M से आवाज़ बंद करो</span>
            <span> · </span>
            <a
              href="/rasta-rush-source.zip"
              download="rasta-rush-source.zip"
              className="underline decoration-slate-500 underline-offset-2 hover:text-[#ffca3a] hover:decoration-[#ffca3a] transition-colors"
            >
              सोर्स कोड (ZIP)
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
