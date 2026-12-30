/**
 * PlayDock — Scalable Game Catalog
 *
 * Keep this array clean and add your real Slot HTML5 games whenever ready.
 * Example entry:
 *
 * {
 *   id: 'my-slot-game',
 *   title: 'My Slot Game',
 *   category: 'Slot',
 *   thumbnail: '/images/my-slot-game.jpg',
 *   gameUrl: '/games/my-slot-game/index.html',
 *   isFeatured: true,
 *   badge: 'NEW',
 *   isPopular: true,
 *   description: 'Short description shown in the game player.',
 *   controls: 'Tap spin or press Space'
 * }
 */

export type GameCategory = 'Slot';

export type GameBadge = 'NEW' | 'HOT' | null;

export interface GameItem {
  /** Unique slug used for favorites persistence and URL identification */
  id: string;
  /** Display title shown on cards, hero slides, and the player bar */
  title: string;
  /** Primary genre used for category filtering and related games */
  category: GameCategory;
  /** Path to a 16:9 thumbnail image (local asset or remote HTTPS URL) */
  thumbnail: string;
  /** Local HTML5 entry point (e.g. /games/my-game.html) or external HTTPS embed URL */
  gameUrl: string;
  /** Show this title in the featured Hero Banner slider */
  isFeatured: boolean;
  /** Optional short badge label ("NEW" or "HOT") */
  badge: GameBadge;
  /** Marks title for Popular highlighting */
  isPopular: boolean;
  /** Concise summary shown on the hero banner and inside the game player */
  description: string;
  /** Quick keyboard/touch hint displayed beneath the player controls */
  controls: string;
}

export const FILTER_CATEGORIES = ['Slot'] as const;

export type FilterCategory = (typeof FILTER_CATEGORIES)[number];

/** Live Slot game catalog — append new games right here. */
export const GAMES: GameItem[] = [
  {
    id: 'super-ace',
    title: 'Super Ace',
    category: 'Slot',
    thumbnail: '/src/assets/images/super_ace_cover_1798595840574.jpg',
    gameUrl: '/games/super-ace.html',
    isFeatured: true,
    badge: 'HOT',
    isPopular: true,
    description:
      '3D cascading card slot starting with ৳1,000 balance, realistic card-flip physics, Golden Card to Joker Wild flips, Big/Mega/Ultra Win celebrations, and 10 Free Spins.',
    controls: 'Tap SPIN or press Space · AUTO loops continuously · TURBO runs at 2× speed',
  },
  {
    id: 'outlaw-bounty',
    title: 'Outlaw Bounty',
    category: 'Slot',
    thumbnail: '/src/assets/images/outlaw_bounty_cover_1798597293625.jpg',
    gameUrl: '/games/outlaw-bounty.html',
    isFeatured: true,
    badge: 'NEW',
    isPopular: true,
    description:
      'Original PlayDock 3,600-ways hexagonal (3-4-5-5-4-3) Western slot with Gold-Framed Wild flips on Reels 3 & 4, doubling multipliers up to ×1,024, Free Spins starting at ×8, and Feature Buy.',
    controls: 'Tap SPIN or press Space · AUTO loops continuously · TURBO runs at 2× speed',
  },
  {
    id: 'temple-cascade',
    title: 'Temple Cascade',
    category: 'Slot',
    thumbnail: '/src/assets/images/az_cover_1798598841918.jpg',
    gameUrl: '/games/temple-cascade.html',
    isFeatured: true,
    badge: 'NEW',
    isPopular: true,
    description:
      'PlayDock 3,600-ways Aztec waterfall cascading slot with twin serpent fountains, glowing cyan multiplier orb slam & comet animations (up to 99X, non-resetting in Free Spins), Gold-Framed Wild flips, stone-carved A/K/Q/J/10, and Buy Feature.',
    controls: 'Tap SPIN or press Space · AUTO loops continuously · TURBO runs at 2× speed',
  },
];

/**
 * Generates a standalone `games.js` file string suitable for drop-in use
 * on plain static/shared hosting setups.
 */
export function buildSharedHostingGamesScript(): string {
  return `// PlayDock — Drop-in game catalog for shared hosting\nwindow.GAMES = ${JSON.stringify(GAMES, null, 2)};\n`;
}
