/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Gamepad2,
  Grid2x2,
  Heart,
  Home,
  Menu,
  MessageCircle,
  Search,
  X,
} from 'lucide-react';
import {
  FILTER_CATEGORIES,
  GAMES,
  type FilterCategory,
  type GameItem,
} from './data/games';
import { SITE_CONFIG } from './config/site';
import { HeroBanner } from './components/HeroBanner';
import { GameCard } from './components/GameCard';
import { GamePlayerModal } from './components/GamePlayerModal';
import { PortalDrawer } from './components/PortalDrawer';
import { ContactSection } from './components/ContactSection';
import { PlayDockLoader } from './components/PlayDockLoader';
import { AdminPanel } from './components/AdminPanel';
import { EmbedGameView } from './components/EmbedGameView';
import type { GameControlSettings } from './lib/playdockConfig';

type ActiveTab = FilterCategory | 'Favorites';

const FAVORITES_KEY = 'pd_favorites';
const THEME_KEY = 'pd_theme';

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('Slot');
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>(loadFavorites);
  const [selectedGame, setSelectedGame] = useState<GameItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('admin') === '1';
    } catch {
      return false;
    }
  });
  const [liveSettingsMap, setLiveSettingsMap] = useState<Record<string, GameControlSettings>>({});
  const [showLoader, setShowLoader] = useState(true);

  const embedParams = useMemo(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('embed') === '1') {
        const rawMode = (qs.get('mode') ?? 'demo').toLowerCase();
        const rawDemo = qs.get('demo') ?? '';
        const mode: 'real' | 'demo' = rawDemo === '1' || rawMode !== 'real' ? 'demo' : 'real';
        const parsedBal = Number(qs.get('balance'));
        return {
          mode,
          demo: rawDemo,
          gameId: qs.get('game') ?? '',
          apiKey: qs.get('key') ?? '',
          playerId: qs.get('playerId') || qs.get('player') || '',
          initialBalance: Number.isFinite(parsedBal) && parsedBal >= 0 ? parsedBal : null,
          currency: (qs.get('currency') || 'BDT').toUpperCase(),
          sessionToken: qs.get('sessionToken') ?? '',
          callbackUrl: qs.get('callbackUrl') ?? '',
        };
      }
    } catch {
      // ignore
    }
    return null;
  }, []);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  const categoriesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  const featuredGames = useMemo(
    () => GAMES.filter((game) => game.isFeatured),
    []
  );

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GAMES.filter((game) => {
      if (activeTab === 'Favorites' && !favorites.includes(game.id)) {
        return false;
      }
      if (activeTab !== 'Favorites' && game.category !== activeTab) {
        return false;
      }
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q) ||
        game.description.toLowerCase().includes(q)
      );
    });
  }, [activeTab, favorites, searchQuery]);

  const toggleFavorite = (gameId: string) => {
    setFavorites((prev) =>
      prev.includes(gameId)
        ? prev.filter((id) => id !== gameId)
        : [...prev, gameId]
    );
  };

  const resetHome = () => {
    setActiveTab('Slot');
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToContact = () => {
    document.getElementById('contact')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const scrollToCategories = () => {
    setActiveTab('Slot');
    categoriesRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const sectionHeading =
    activeTab === 'Favorites' ? 'Favorites' : `${activeTab} Games`;

  const showHero = featuredGames.length > 0 && activeTab !== 'Favorites' && !searchQuery.trim();

  if (embedParams) {
    return (
      <EmbedGameView
        mode={embedParams.mode}
        gameId={embedParams.gameId}
        apiKey={embedParams.apiKey}
        playerId={embedParams.playerId}
        initialBalance={embedParams.initialBalance}
        currency={embedParams.currency}
        sessionToken={embedParams.sessionToken}
        callbackUrl={embedParams.callbackUrl}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0f172a] dark:text-slate-100 pb-20 md:pb-0">
      {/* Top Header */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-white/85 dark:bg-[#0f172a]/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={resetHome}
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 rounded-md"
          >
            {SITE_CONFIG.brandFirst}
            <span className="text-cyan-500 dark:text-cyan-400">
              {SITE_CONFIG.brandSecond}
            </span>
          </button>

          {/* Zone 2: Live search bar */}
          <div className="hidden sm:flex items-center flex-1 max-w-md relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Slot games..."
              aria-label="Search games"
              className="w-full h-10 pl-10 pr-9 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 dark:focus:border-cyan-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="w-7 h-7 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 flex items-center justify-center absolute right-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Zone 3: Contact link + Menu button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={scrollToContact}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Contact</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-12 flex flex-col gap-7 sm:gap-9">
        {/* Featured Hero Carousel (auto-renders once featured games are added) */}
        {showHero && (
          <HeroBanner games={featuredGames} onPlay={setSelectedGame} />
        )}

        {/* Mobile Search Bar */}
        <div className="sm:hidden relative flex items-center">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Slot games..."
            aria-label="Search games"
            className="w-full h-11 pl-10 pr-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="w-9 h-9 rounded-lg text-slate-400 flex items-center justify-center absolute right-1 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Category Filter Bar (Single Category: Slot + Favorites view) */}
        <div
          ref={categoriesRef}
          className="scroll-mt-20 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="tablist"
          aria-label="Game categories"
        >
          {FILTER_CATEGORIES.map((category) => {
            const active = activeTab === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(category)}
                className={`px-5 py-2 min-h-[42px] rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  active
                    ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm shadow-cyan-500/25'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-cyan-400/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {category}
              </button>
            );
          })}

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'Favorites'}
            onClick={() => setActiveTab('Favorites')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              activeTab === 'Favorites'
                ? 'bg-rose-500 text-white font-semibold'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-rose-400/60 hover:text-rose-500 dark:hover:text-rose-300'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${activeTab === 'Favorites' ? 'fill-white' : ''}`}
              aria-hidden="true"
            />
            <span className="tabular-nums">Favorites ({favorites.length})</span>
          </button>
        </div>

        {/* Game Grid Section */}
        <section aria-label={sectionHeading}>
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {sectionHeading}
            </h1>
            <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {filteredGames.length} {filteredGames.length === 1 ? 'game' : 'games'}
            </span>
          </div>

          {filteredGames.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5 sm:gap-4">
              {filteredGames.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  isFavorite={favorites.includes(game.id)}
                  onPlay={setSelectedGame}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700/90 bg-white/70 dark:bg-slate-900/60 py-14 sm:py-16 px-6 text-center flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                {activeTab === 'Favorites' ? (
                  <Heart className="w-6 h-6" aria-hidden="true" />
                ) : (
                  <Gamepad2 className="w-6 h-6" aria-hidden="true" />
                )}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
                {activeTab === 'Favorites'
                  ? 'No favorites saved yet'
                  : searchQuery.trim()
                    ? 'No matching Slot games found'
                    : 'No Slot games added yet'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
                {activeTab === 'Favorites'
                  ? 'Tap the heart icon on any game once titles are published to save them here.'
                  : searchQuery.trim()
                    ? `No games matched "${searchQuery.trim()}". Clear the search to view the Slot section.`
                    : 'Your Slot catalog is clean and ready. Add real HTML5 games in src/data/games.ts whenever you are ready.'}
              </p>

              <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                {searchQuery.trim() ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="px-5 py-2.5 min-h-[44px] rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Clear Search
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowLoader(true)}
                      className="px-5 py-2.5 min-h-[44px] rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 border border-slate-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Preview Loader
                    </button>
                    <button
                      type="button"
                      onClick={scrollToContact}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Contact Us</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Direct Contact Section with WhatsApp */}
        <ContactSection />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 py-6 px-4 sm:px-6">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {SITE_CONFIG.brandFirst}
            {SITE_CONFIG.brandSecond} · Slot Games Portal
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={scrollToContact}
              className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="hover:text-violet-500 dark:hover:text-violet-300 transition-colors cursor-pointer"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors cursor-pointer"
            >
              Export Catalog
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/92 dark:bg-[#0f172a]/92 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          <button
            type="button"
            onClick={resetHome}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
              activeTab === 'Slot'
                ? 'text-cyan-600 dark:text-cyan-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={scrollToCategories}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            <Grid2x2 className="w-5 h-5" aria-hidden="true" />
            <span>Slot</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('Favorites');
              categoriesRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              });
            }}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
              activeTab === 'Favorites'
                ? 'text-rose-500 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Heart
              className={`w-5 h-5 ${activeTab === 'Favorites' ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span>Favorites</span>
          </button>

          <button
            type="button"
            onClick={scrollToContact}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 cursor-pointer"
          >
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
            <span>Contact</span>
          </button>
        </div>
      </nav>

      {/* Responsive Game Player Modal */}
      {selectedGame && (
        <GamePlayerModal
          game={selectedGame}
          allGames={GAMES}
          favorites={favorites}
          liveSettings={liveSettingsMap[selectedGame.id] ?? null}
          onClose={() => setSelectedGame(null)}
          onSelectGame={setSelectedGame}
          onToggleFavorite={toggleFavorite}
        />
      )}

      {/* Menu / Theme / Export Drawer */}
      <PortalDrawer
        open={drawerOpen}
        isDark={isDark}
        favoriteCount={favorites.length}
        onClose={() => setDrawerOpen(false)}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onSelectCategory={(cat) => {
          setActiveTab(cat);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenContact={scrollToContact}
        onPreviewLoader={() => setShowLoader(true)}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      {/* Protected Admin Panel */}
      <AdminPanel
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        onSettingsUpdated={(gameId, settings) =>
          setLiveSettingsMap((prev) => ({ ...prev, [gameId]: settings }))
        }
      />

      {/* Branded PG / Jili / BNG style splash loader */}
      <PlayDockLoader
        visible={showLoader}
        durationMs={2100}
        onComplete={() => setShowLoader(false)}
      />
    </div>
  );
}
