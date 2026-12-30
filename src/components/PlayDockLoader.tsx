import { useEffect, useState } from 'react';
import { SITE_CONFIG } from '../config/site';

interface PlayDockLoaderProps {
  /** Whether the loader is currently active */
  visible: boolean;
  /** Optional game title shown below the PlayDock brand when launching a game */
  gameTitle?: string;
  /** If true, renders inside a relative container (e.g. iframe player); otherwise fullscreen */
  contained?: boolean;
  /** Optional target progress (0-100). If omitted, auto-animates smoothly to completion. */
  progress?: number;
  /** Optional minimum duration in ms before calling onComplete */
  durationMs?: number;
  /** Triggered once the loading bar hits 100% and fade-out completes */
  onComplete?: () => void;
}

const SPARKS = [
  { top: '20%', left: '16%', size: 5, delay: '0s', color: 'bg-cyan-300' },
  { top: '28%', left: '80%', size: 4, delay: '0.6s', color: 'bg-amber-300' },
  { top: '68%', left: '22%', size: 4, delay: '1.1s', color: 'bg-violet-300' },
  { top: '62%', left: '78%', size: 6, delay: '0.3s', color: 'bg-cyan-400' },
  { top: '38%', left: '12%', size: 3, delay: '1.5s', color: 'bg-amber-200' },
  { top: '76%', left: '66%', size: 4, delay: '0.9s', color: 'bg-violet-400' },
];

export function PlayDockLoader({
  visible,
  gameTitle,
  contained = false,
  progress: controlledProgress,
  durationMs = 1900,
  onComplete,
}: PlayDockLoaderProps) {
  const [internalProgress, setInternalProgress] = useState(0);
  const [mounted, setMounted] = useState(visible);
  const [fading, setFading] = useState(false);

  const displayProgress =
    controlledProgress !== undefined
      ? Math.min(100, Math.max(0, Math.round(controlledProgress)))
      : internalProgress;

  useEffect(() => {
    if (!visible) {
      setFading(true);
      const t = window.setTimeout(() => setMounted(false), 380);
      return () => window.clearTimeout(t);
    }

    setMounted(true);
    setFading(false);

    if (controlledProgress !== undefined) return;

    setInternalProgress(0);
    const start = performance.now();
    let rafId = 0;
    let finishTimer = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / durationMs);
      // Smooth ease-out curve similar to PG / Jili / BNG asset preloaders
      const eased = 1 - Math.pow(1 - ratio, 2.4);
      const nextValue = Math.round(eased * 100);
      setInternalProgress(nextValue);

      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        finishTimer = window.setTimeout(() => {
          setFading(true);
          window.setTimeout(() => {
            onComplete?.();
          }, 340);
        }, 180);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(finishTimer);
    };
  }, [visible, controlledProgress, durationMs, onComplete]);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading ${gameTitle ?? `${SITE_CONFIG.brandFirst}${SITE_CONFIG.brandSecond}`}`}
      className={`${
        contained ? 'absolute inset-0 z-30' : 'fixed inset-0 z-[80]'
      } flex flex-col items-center justify-center overflow-hidden bg-[#060b16] transition-all duration-350 ${
        fading ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Rich studio radial glow backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(6,182,212,0.16) 0%, rgba(139,92,246,0.1) 34%, rgba(6,11,22,0) 72%)',
        }}
      />

      {/* Subtle ambient breathing halo */}
      <div className="pd-aura-breathe absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-gradient-to-tr from-cyan-500/20 via-violet-500/20 to-amber-400/15 blur-3xl pointer-events-none" />

      {/* Subtle metallic spark particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {SPARKS.map((s, idx) => (
          <span
            key={idx}
            className={`pd-float-glint absolute rounded-full ${s.color}`}
            style={{
              top: s.top,
              left: s.left,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>

      {/* Main centered emblem + brand + progress bar */}
      <div className="relative z-10 flex flex-col items-center px-6 w-full max-w-sm">
        {/* Rotating concentric emblem inspired by PG / Jili / BNG splash logos */}
        <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
          {/* Outer segmented metallic ring */}
          <svg
            viewBox="0 0 120 120"
            className="pd-spin-slow absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="pdRingOuter" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="url(#pdRingOuter)"
              strokeWidth="2.5"
              strokeDasharray="62 22 18 22 62 22"
              strokeLinecap="round"
            />
          </svg>

          {/* Inner counter-rotating arc */}
          <svg
            viewBox="0 0 100 100"
            className="pd-spin-fast absolute inset-2.5 w-[calc(100%-20px)] h-[calc(100%-20px)]"
            aria-hidden="true"
          >
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="rgba(34,211,238,0.55)"
              strokeWidth="2"
              strokeDasharray="34 40"
              strokeLinecap="round"
            />
          </svg>

          {/* Center hexagonal glossy badge */}
          <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-gradient-to-br from-slate-800 via-[#0f172a] to-slate-950 border border-amber-300/45 shadow-[0_0_32px_rgba(6,182,212,0.28)] flex items-center justify-center overflow-hidden">
            {/* Gloss shimmer sweep */}
            <span className="pd-shimmer-sweep absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

            {/* Stylized Play emblem */}
            <svg viewBox="0 0 36 36" className="w-8 h-8 sm:w-9 sm:h-9 relative z-10" aria-hidden="true">
              <defs>
                <linearGradient id="pdIconGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="45%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#a78bfa" />
                </linearGradient>
              </defs>
              <path
                d="M11 7.5L28 18L11 28.5V7.5Z"
                fill="url(#pdIconGrad)"
              />
            </svg>
          </div>
        </div>

        {/* Brand wordmark with metallic sheen */}
        <div className="relative mt-5 overflow-hidden">
          <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {SITE_CONFIG.brandFirst}
            <span className="bg-gradient-to-r from-cyan-300 via-amber-200 to-violet-400 bg-clip-text text-transparent">
              {SITE_CONFIG.brandSecond}
            </span>
          </div>
          <span className="pd-shimmer-sweep absolute inset-y-0 w-14 bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
        </div>

        {gameTitle && (
          <p className="mt-1.5 text-sm font-medium text-slate-300 truncate max-w-full">
            {gameTitle}
          </p>
        )}

        {/* PG/Jili/BNG style glossy progress track */}
        <div className="mt-6 w-full max-w-[260px]">
          <div className="relative h-2.5 w-full rounded-full bg-slate-800/90 border border-slate-700/80 overflow-hidden shadow-inner">
            <div
              className="relative h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-amber-400 transition-[width] duration-150 ease-out overflow-hidden"
              style={{ width: `${displayProgress}%` }}
            >
              <span className="pd-shimmer-sweep absolute inset-y-0 w-12 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs font-semibold tabular-nums">
            <span className="text-slate-400">
              {displayProgress >= 100 ? 'Ready' : 'Loading...'}
            </span>
            <span className="text-cyan-300">{displayProgress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
