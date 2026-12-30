import { useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import type { GameItem } from '../data/games';

interface GameThumbnailProps {
  game: GameItem;
  priority?: boolean;
  className?: string;
}

export function GameThumbnail({
  game,
  priority = false,
  className = '',
}: GameThumbnailProps) {
  const [failed, setFailed] = useState(false);

  if (!game.thumbnail || failed) {
    return (
      <div
        className={`relative w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 flex flex-col items-center justify-center gap-2 text-slate-400 ${className}`}
      >
        <Gamepad2 className="w-8 h-8 text-cyan-400/80" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-300 px-3 text-center truncate max-w-full">
          {game.title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={game.thumbnail}
      alt={`${game.title} — ${game.category} game cover`}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
