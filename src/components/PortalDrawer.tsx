import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Heart,
  MessageCircle,
  Moon,
  Play,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import {
  FILTER_CATEGORIES,
  type FilterCategory,
  buildSharedHostingGamesScript,
} from '../data/games';

interface PortalDrawerProps {
  open: boolean;
  isDark: boolean;
  favoriteCount: number;
  onClose: () => void;
  onToggleTheme: () => void;
  onSelectCategory: (cat: FilterCategory | 'Favorites') => void;
  onOpenContact: () => void;
  onPreviewLoader: () => void;
  onOpenAdmin: () => void;
}

export function PortalDrawer({
  open,
  isDark,
  favoriteCount,
  onClose,
  onToggleTheme,
  onSelectCategory,
  onOpenContact,
  onPreviewLoader,
  onOpenAdmin,
}: PortalDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleDownloadGamesJs = () => {
    const blob = new Blob([buildSharedHostingGamesScript()], {
      type: 'application/javascript;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'games.js';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySnippet = async () => {
    const sample = `{
  id: 'my-slot-game',
  title: 'My Slot Game',
  category: 'Slot',
  thumbnail: '/images/my-slot-game.jpg',
  gameUrl: '/games/my-slot-game/index.html',
  isFeatured: true,
  badge: 'NEW',
  isPopular: true,
  description: 'Short description shown in the player.',
  controls: 'Tap spin or press Space'
}`;
    try {
      await navigator.clipboard.writeText(sample);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Portal menu">
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <aside className="relative w-full max-w-sm h-full bg-white dark:bg-[#0f172a] border-l border-slate-200 dark:border-slate-800 shadow-2xl p-6 flex flex-col gap-6 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Menu
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-10 h-10 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Appearance */}
        <div className="flex items-center justify-between py-3 border-y border-slate-200 dark:border-slate-800">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Appearance
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-violet-500" aria-hidden="true" />
                <span>Dark Mode</span>
              </>
            )}
          </button>
        </div>

        {/* Navigation */}
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Browse
          </h3>
          {FILTER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                onSelectCategory(cat);
                onClose();
              }}
              className="px-3.5 py-2.5 min-h-[42px] rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-cyan-500/15 hover:text-cyan-600 dark:hover:text-cyan-300 text-left text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              {cat}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onSelectCategory('Favorites');
              onClose();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-left text-sm font-medium text-rose-600 dark:text-rose-300 transition-colors cursor-pointer"
          >
            <Heart className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
            <span className="truncate tabular-nums">Favorites ({favoriteCount})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenContact();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-left text-sm font-medium text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Contact &amp; WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onPreviewLoader();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-left text-sm font-medium text-cyan-700 dark:text-cyan-300 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
            <span>Preview Loader</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdmin();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-lg bg-violet-500/10 hover:bg-violet-500/20 text-left text-sm font-medium text-violet-700 dark:text-violet-300 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Admin Login &amp; API</span>
          </button>
        </div>

        {/* Add Games Helper */}
        <div className="mt-auto pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Add Slot Games
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Append new entries to <code className="text-cyan-600 dark:text-cyan-300">src/data/games.ts</code> or export a drop-in <code className="text-cyan-600 dark:text-cyan-300">games.js</code> file for static hosting.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySnippet}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy Entry</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadGamesJs}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-lg bg-cyan-500 hover:bg-cyan-400 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export games.js</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
