import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export const ADMIN_EMAIL = 'gameghor45@gmail.com';

export type WinMode = 'tight' | 'balanced' | 'generous' | 'custom';

export interface GameControlSettings {
  gameId: string;
  enabled: boolean;
  mode: WinMode;
  winRatePercent: number;
  rtpTargetPercent: number;
  bigWinRatePercent: number;
  scatterRatePercent: number;
  maxMultiplier: number;
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export interface ApiKeyRecord {
  keyHash: string;
  keyPrefix: string;
  label: string;
  allowedDomains: string[];
  allowedGames: string[];
  active: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PublicKeyCheck {
  active: boolean;
  label: string;
  allowedDomains: string[];
  allowedGames: string[];
}

export const WIN_PRESETS: Record<Exclude<WinMode, 'custom'>, Omit<GameControlSettings, 'gameId' | 'enabled' | 'updatedBy' | 'updatedAt'>> = {
  tight: {
    mode: 'tight',
    winRatePercent: 22,
    rtpTargetPercent: 72,
    bigWinRatePercent: 5,
    scatterRatePercent: 1.5,
    maxMultiplier: 12,
  },
  balanced: {
    mode: 'balanced',
    winRatePercent: 38,
    rtpTargetPercent: 92,
    bigWinRatePercent: 14,
    scatterRatePercent: 3.5,
    maxMultiplier: 50,
  },
  generous: {
    mode: 'generous',
    winRatePercent: 62,
    rtpTargetPercent: 105,
    bigWinRatePercent: 30,
    scatterRatePercent: 8,
    maxMultiplier: 99,
  },
};

export function defaultGameSettings(gameId: string): GameControlSettings {
  return {
    gameId,
    enabled: true,
    ...WIN_PRESETS.balanced,
  };
}

/** Ensures a verified bootstrap admin doc exists in /admins/{uid}. */
export async function ensureAdminRecord(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const isOwner = user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const ref = doc(db, 'admins', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return true;
    if (isOwner && user.email) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email,
        role: 'admin',
        createdAt: serverTimestamp(),
      });
      return true;
    }
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
  }
}

export function isAuthorizedAdminEmail(email: string | null | undefined, emailVerified?: boolean): boolean {
  return Boolean(emailVerified && email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

/** Fetch live win-control settings for a specific game (safe non-PII single-doc read). */
export async function fetchGameSettings(gameId: string): Promise<GameControlSettings> {
  const cleanId = gameId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return defaultGameSettings('default');
  try {
    const snap = await getDoc(doc(db, 'gameSettings', cleanId));
    if (snap.exists()) {
      const data = snap.data() as GameControlSettings;
      return sanitizeSettings({ ...data, gameId: cleanId });
    }
    return defaultGameSettings(cleanId);
  } catch {
    return defaultGameSettings(cleanId);
  }
}

/** Admin list read of all saved game settings. */
export async function listAllGameSettings(): Promise<Record<string, GameControlSettings>> {
  const path = 'gameSettings';
  try {
    const q = query(collection(db, path), limit(25));
    const snap = await getDocs(q);
    const map: Record<string, GameControlSettings> = {};
    snap.forEach((d) => {
      map[d.id] = sanitizeSettings({ ...(d.data() as GameControlSettings), gameId: d.id });
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function clamp(n: number, min: number, max: number): number {
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}

export function sanitizeSettings(s: GameControlSettings): GameControlSettings {
  return {
    gameId: s.gameId.slice(0, 64),
    enabled: Boolean(s.enabled),
    mode: ['tight', 'balanced', 'generous', 'custom'].includes(s.mode) ? s.mode : 'custom',
    winRatePercent: Math.round(clamp(Number(s.winRatePercent), 5, 95)),
    rtpTargetPercent: Math.round(clamp(Number(s.rtpTargetPercent), 50, 110)),
    bigWinRatePercent: Math.round(clamp(Number(s.bigWinRatePercent), 0, 50)),
    scatterRatePercent: Math.round(clamp(Number(s.scatterRatePercent), 0, 25) * 10) / 10,
    maxMultiplier: Math.round(clamp(Number(s.maxMultiplier), 2, 100)),
  };
}

/** Save game win-control settings (Admin only). */
export async function saveGameSettings(input: GameControlSettings): Promise<GameControlSettings> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin login required.');
  const clean = sanitizeSettings(input);
  const path = `gameSettings/${clean.gameId}`;
  try {
    await setDoc(doc(db, 'gameSettings', clean.gameId), {
      gameId: clean.gameId,
      enabled: clean.enabled,
      mode: clean.mode,
      winRatePercent: clean.winRatePercent,
      rtpTargetPercent: clean.rtpTargetPercent,
      bigWinRatePercent: clean.bigWinRatePercent,
      scatterRatePercent: clean.scatterRatePercent,
      maxMultiplier: clean.maxMultiplier,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ==================== OPERATOR API KEYS (SHA-256 HASHED) ==================== */

export async function sha256Hex(raw: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateRawApiKey(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `pk_live_${hex}`;
}

export function maskApiKey(raw: string): string {
  if (raw.length < 16) return 'pk_live_••••';
  return `${raw.slice(0, 12)}••••${raw.slice(-4)}`;
}

export async function createOperatorApiKey(params: {
  label: string;
  allowedDomains: string[];
  allowedGames: string[];
}): Promise<{ rawKey: string; record: ApiKeyRecord }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Admin login required.');

  const label = params.label.trim().slice(0, 80);
  if (!label) throw new Error('Operator name is required.');

  const allowedDomains = params.allowedDomains
    .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter((d) => d.length > 0 && d.length <= 120)
    .slice(0, 10);

  const allowedGames = params.allowedGames
    .map((g) => g.trim())
    .filter((g) => /^[a-zA-Z0-9_-]+$/.test(g) && g.length <= 64)
    .slice(0, 20);
  if (allowedGames.length === 0) throw new Error('Select at least one game.');

  const rawKey = generateRawApiKey();
  const keyHash = await sha256Hex(rawKey);
  const keyPrefix = maskApiKey(rawKey);

  const batch = writeBatch(db);
  batch.set(doc(db, 'apiKeys', keyHash), {
    keyHash,
    keyPrefix,
    label,
    allowedDomains,
    allowedGames,
    active: true,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'publicKeyChecks', keyHash), {
    active: true,
    label,
    allowedDomains,
    allowedGames,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `apiKeys/${keyHash}`);
  }

  return {
    rawKey,
    record: {
      keyHash,
      keyPrefix,
      label,
      allowedDomains,
      allowedGames,
      active: true,
      createdBy: uid,
    },
  };
}

export async function listOperatorApiKeys(): Promise<ApiKeyRecord[]> {
  const path = 'apiKeys';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    const items: ApiKeyRecord[] = [];
    snap.forEach((d) => items.push(d.data() as ApiKeyRecord));
    return items.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleOperatorApiKey(record: ApiKeyRecord, nextActive: boolean): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'apiKeys', record.keyHash), {
    label: record.label,
    allowedDomains: record.allowedDomains,
    allowedGames: record.allowedGames,
    active: nextActive,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'publicKeyChecks', record.keyHash), {
    active: nextActive,
    label: record.label,
    allowedDomains: record.allowedDomains,
    allowedGames: record.allowedGames,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `apiKeys/${record.keyHash}`);
  }
}

export async function deleteOperatorApiKey(keyHash: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'apiKeys', keyHash));
  batch.delete(doc(db, 'publicKeyChecks', keyHash));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `apiKeys/${keyHash}`);
  }
}

/** Verify an external casino's API key via its SHA-256 hash without exposing key listings. */
export async function verifyEmbedApiKey(
  rawKey: string,
  gameId: string
): Promise<{ valid: boolean; reason?: string; operator?: string }> {
  const trimmed = rawKey.trim();
  if (!trimmed.startsWith('pk_live_') || trimmed.length < 24) {
    return { valid: false, reason: 'Invalid API key format.' };
  }
  const hash = await sha256Hex(trimmed);
  try {
    const snap = await getDoc(doc(db, 'publicKeyChecks', hash));
    if (!snap.exists()) return { valid: false, reason: 'API key not found.' };
    const data = snap.data() as PublicKeyCheck;
    if (!data.active) return { valid: false, reason: 'This API key has been revoked by Admin.' };
    if (!data.allowedGames.includes(gameId)) {
      return { valid: false, reason: `Game "${gameId}" is not enabled for this API key.` };
    }
    if (data.allowedDomains.length > 0 && document.referrer) {
      try {
        const refHost = new URL(document.referrer).hostname.toLowerCase();
        const allowed = data.allowedDomains.some((pattern) => {
          if (pattern === '*') return true;
          if (pattern.startsWith('*.')) return refHost.endsWith(pattern.slice(1));
          return refHost === pattern || refHost.endsWith(`.${pattern}`);
        });
        if (!allowed) {
          return { valid: false, reason: `Domain "${refHost}" is not allowlisted for this API key.` };
        }
      } catch {
        // Ignore unparseable referrer
      }
    }
    return { valid: true, operator: data.label };
  } catch {
    return { valid: false, reason: 'Could not verify API key. Please check connection.' };
  }
}
