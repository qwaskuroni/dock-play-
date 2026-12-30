import { Heart, Play } from 'lucide-react';
import type { GameItem } from '../data/games';
import { GameThumbnail } from './GameThumbnail';

interface GameCardProps {
  game: GameItem;
  isFavorite: boolean;
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
}

export function GameCard({
  game,
  isFavorite,
  onPlay,
  onToggleFavorite,
}: GameCardProps) {
  return (
    <article
      className="group relative flex flex-col rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-cyan-500/60 dark:hover:border-cyan-400/50 hover:shadow-[0_12px_28px_-12px_rgba(6,182,212,0.35)]"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onPlay(game)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlay(game);
          }
        }}
        aria-label={`Play ${game.title}`}
        className="relative aspect-video w-full overflow-hidden bg-slate-950 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-cyan-400"
      >
        <GameThumbnail
          game={game}
          className="transition-transform duration-300 group-hover:scale-105"
        />

        {/* Subtle play hover scrim */}
        <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 transition-colors duration-200 flex items-center justify-center">
          <span className="w-11 h-11 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100 transition-all duration-200 shadow-lg">
            <Play className="w-5 h-5 fill-slate-950 ml-0.5" aria-hidden="true" />
          </span>
        </div>

        {/* Optional corner badge */}
        {game.badge && (
          <span
            className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wide ${
              game.badge === 'HOT'
                ? 'bg-violet-600/95 text-white'
                : 'bg-cyan-500/95 text-slate-950'
            }`}
          >
            {game.badge}
          </span>
        )}
      </div>

      {/* Card footer */}
      <div className="flex items-center justify-between gap-2 p-3">
        <button
          type="button"
          onClick={() => onPlay(game)}
          className="text-left min-w-0 flex-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 rounded-md"
        >
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors">
            {game.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {game.category}
          </p>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(game.id);
          }}
          aria-label={isFavorite ? `Remove ${game.title} from favorites` : `Save ${game.title} to favorites`}
          aria-pressed={isFavorite}
          className={`w-10 h-10 -mr-1.5 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
            isFavorite
              ? 'text-rose-500 hover:bg-rose-500/10'
              : 'text-slate-400 hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Heart
            className={`w-[18px] h-[18px] ${isFavorite ? 'fill-rose-500' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>
    </article>
  );
}
