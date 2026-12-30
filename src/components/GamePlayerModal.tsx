import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
} from 'lucide-react';
import type { GameItem } from '../data/games';
import { fetchGameSettings, type GameControlSettings } from '../lib/playdockConfig';
import { GameCard } from './GameCard';
import { PlayDockLoader } from './PlayDockLoader';

interface GamePlayerModalProps {
  game: GameItem;
  allGames: GameItem[];
  favorites: string[];
  onClose: () => void;
  onSelectGame: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
  liveSettings?: GameControlSettings | null;
}

export function GamePlayerModal({
  game,
  allGames,
  favorites,
  onClose,
  onSelectGame,
  onToggleFavorite,
  liveSettings,
}: GamePlayerModalProps) {
  const [reloadSeed, setReloadSeed] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [animDone, setAnimDone] = useState(false);
  const [gameConfig, setGameConfig] = useState<GameControlSettings | null>(liveSettings ?? null);
  const playerBoxRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isFavorite = favorites.includes(game.id);
  const isGameLoading = !(iframeLoaded && animDone);

  const relatedGames = useMemo(() => {
    const others = allGames.filter((g) => g.id !== game.id);
    const sameCategory = others.filter((g) => g.category === game.category);
    const rest = others.filter((g) => g.category !== game.category);
    return [...sameCategory, ...rest].slice(0, 4);
  }, [allGames, game.id, game.category]);

  useEffect(() => {
    setReloadSeed(0);
    setIframeLoaded(false);
    setAnimDone(false);
    let cancelled = false;
    fetchGameSettings(game.id).then((cfg) => {
      if (!cancelled) setGameConfig(cfg);
    });
    return () => {
      cancelled = true;
    };
  }, [game.id]);

  useEffect(() => {
    if (liveSettings && liveSettings.gameId === game.id) {
      setGameConfig(liveSettings);
    }
  }, [liveSettings, game.id]);

  useEffect(() => {
    if (!iframeLoaded || !gameConfig || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { type: 'PLAYDOCK_CONFIG', settings: gameConfig },
      window.location.origin
    );
  }, [iframeLoaded, gameConfig]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [onClose]);

  const toggleFullscreen = async () => {
    const el = playerBoxRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside some embedded preview frames
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-game-title"
      className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md overflow-y-auto"
    >
      <div className="min-h-full w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-5">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl text-sm font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Games</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close player"
            className="w-11 h-11 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Player container */}
        <div className="rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl shadow-black/60">
          <div
            ref={playerBoxRef}
            className="relative w-full h-[78dvh] min-h-[520px] max-h-[820px] sm:h-auto sm:min-h-0 sm:aspect-video sm:max-h-[78vh] bg-[#080d1a]"
          >
            <iframe
              ref={iframeRef}
              key={`${game.id}-${reloadSeed}`}
              src={game.gameUrl}
              title={game.title}
              allow="fullscreen; autoplay; gamepad"
              sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
              onLoad={() => setIframeLoaded(true)}
              className="w-full h-full border-0"
            />
            <PlayDockLoader
              key={`loader-${game.id}-${reloadSeed}`}
              contained
              visible={isGameLoading}
              gameTitle={game.title}
              durationMs={1600}
              onComplete={() => setAnimDone(true)}
            />
          </div>

          {/* Control bar below frame */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-slate-800 bg-slate-900/95">
            <div className="min-w-0">
              <h2
                id="player-game-title"
                className="font-display text-lg font-bold text-white truncate"
              >
                {game.title}
              </h2>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {game.category}
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{game.controls}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFavorite(game.id)}
                aria-pressed={isFavorite}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  isFavorite
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`}
                  aria-hidden="true"
                />
                <span>{isFavorite ? 'Saved' : 'Favorite'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIframeLoaded(false);
                  setAnimDone(false);
                  setReloadSeed((s) => s + 1);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCw className="w-4 h-4" aria-hidden="true" />
                <span>Reload</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
              </button>
            </div>
          </div>

          <div className="px-4 sm:px-5 py-3 bg-slate-950/60 border-t border-slate-800/70">
            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
              {game.description}
            </p>
          </div>
        </div>

        {/* Related Games strip */}
        {relatedGames.length > 0 && (
          <section aria-label="Related games" className="pt-2 pb-6">
            <h3 className="font-display text-lg font-semibold text-white mb-3.5">
              Related Games
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              {relatedGames.map((rel) => (
                <GameCard
                  key={rel.id}
                  game={rel}
                  isFavorite={favorites.includes(rel.id)}
                  onPlay={onSelectGame}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
