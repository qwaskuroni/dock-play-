import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import type { GameItem } from '../data/games';
import { GameThumbnail } from './GameThumbnail';

interface HeroBannerProps {
  games: GameItem[];
  onPlay: (game: GameItem) => void;
}

export function HeroBanner({ games, onPlay }: HeroBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (games.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % games.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [games.length]);

  if (games.length === 0) return null;

  const current = games[activeIndex % games.length];
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + games.length) % games.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % games.length);

  return (
    <section aria-label="Featured games" className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/70 dark:border-slate-800/80 shadow-lg shadow-slate-950/15 dark:shadow-slate-950/50">
      <div className="relative aspect-[16/10] sm:aspect-[21/9] lg:aspect-[24/9] min-h-[260px] max-h-[460px] w-full">
        {games.map((game, idx) => (
          <div
            key={game.id}
            aria-hidden={idx !== activeIndex}
            className={`absolute inset-0 transition-opacity duration-500 ${
              idx === activeIndex ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
            }`}
          >
            <GameThumbnail game={game} priority={idx === 0} />
          </div>
        ))}

        {/* Contrast scrim for crisp WCAG AA legibility */}
        <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#090f1d] via-[#090f1d]/55 to-[#090f1d]/15 sm:bg-gradient-to-r sm:from-[#090f1d]/95 sm:via-[#090f1d]/65 sm:to-transparent" />

        {/* Content */}
        <div className="absolute inset-0 z-30 flex flex-col justify-end sm:justify-center p-6 sm:p-10 lg:p-12 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-300 mb-2">
            <span>Featured</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-slate-200">{current.category}</span>
            {current.badge && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-violet-300 font-semibold">{current.badge}</span>
              </>
            )}
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
            {current.title}
          </h1>

          <p className="mt-2.5 text-sm sm:text-base text-slate-200/90 max-w-lg line-clamp-2 leading-relaxed">
            {current.description}
          </p>

          <div className="mt-5 flex items-center gap-4">
            <button
              type="button"
              onClick={() => onPlay(current)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-xl bg-cyan-500 hover:bg-cyan-400 active:scale-[0.98] text-slate-950 font-semibold text-sm transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" />
              <span>Play Now</span>
            </button>

            {games.length > 1 && (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous featured game"
                  className="w-10 h-10 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next featured game"
                  className="w-10 h-10 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Slide progress indicators */}
        {games.length > 1 && (
          <div className="absolute bottom-4 right-5 z-30 flex items-center gap-1.5" role="tablist" aria-label="Featured slides">
            {games.map((game, idx) => (
              <button
                key={game.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`Show ${game.title}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                  idx === activeIndex
                    ? 'w-7 bg-cyan-400'
                    : 'w-2 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
