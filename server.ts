import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface FirebaseConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseConfig | null {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as Partial<FirebaseConfig>;
    if (typeof raw.projectId === 'string' && typeof raw.firestoreDatabaseId === 'string') {
      return { projectId: raw.projectId, firestoreDatabaseId: raw.firestoreDatabaseId };
    }
  } catch {
    // Ignore parse failures cleanly
  }
  return null;
}

const FB_CONFIG = loadFirebaseConfig();

function isPrivateIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true;
    }
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

async function assertSafeCallbackUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid callbackUrl format.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('callbackUrl must use https://.');
  }
  if (parsed.protocol === 'http:' && process.env.ALLOW_HTTP_WALLET_CALLBACK !== 'true') {
    throw new Error('callbackUrl must use https://.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('callbackUrl must not include credentials.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Disallowed callbackUrl host.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Disallowed callbackUrl IP address.');
    return parsed;
  }

  let resolved: { address: string }[];
  try {
    resolved = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('Unable to resolve callbackUrl host.');
  }
  if (!resolved.length || resolved.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('callbackUrl resolves to a disallowed private address.');
  }

  return parsed;
}

interface VerifiedKey {
  active: boolean;
  allowedDomains: string[];
  allowedGames: string[];
}

function readFirestoreStringArray(field: unknown): string[] {
  const arr = (field as { arrayValue?: { values?: { stringValue?: string }[] } } | undefined)?.arrayValue?.values;
  if (!Array.isArray(arr)) return [];
  return arr
    .map((v) => v?.stringValue)
    .filter((s): s is string => typeof s === 'string');
}

async function verifyOperatorApiKey(rawKey: string): Promise<VerifiedKey | null> {
  if (!FB_CONFIG) return null;
  if (!rawKey.startsWith('pk_live_') || rawKey.length < 24 || rawKey.length > 160) {
    return null;
  }
  const hash = crypto.createHash('sha256').update(rawKey).digest('hex');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FB_CONFIG.projectId
  )}/databases/${encodeURIComponent(FB_CONFIG.firestoreDatabaseId)}/documents/publicKeyChecks/${hash}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const doc = (await res.json()) as {
      fields?: {
        active?: { booleanValue?: boolean };
        allowedDomains?: unknown;
        allowedGames?: unknown;
      };
    };
    if (!doc.fields) return null;
    return {
      active: doc.fields.active?.booleanValue === true,
      allowedDomains: readFirestoreStringArray(doc.fields.allowedDomains),
      allowedGames: readFirestoreStringArray(doc.fields.allowedGames),
    };
  } catch {
    return null;
  }
}

function isDomainAllowed(hostname: string, allowlist: string[]): boolean {
  if (!allowlist.length) return true;
  const host = hostname.toLowerCase();
  return allowlist.some((pattern) => {
    const p = pattern.trim().toLowerCase();
    if (!p || p === '*') return true;
    if (p.startsWith('*.')) return host.endsWith(p.slice(1));
    return host === p || host.endsWith(`.${p}`);
  });
}

function isValidTrxId(val: unknown): val is string {
  return typeof val === 'string' && /^[a-zA-Z0-9_.:-]{4,128}$/.test(val);
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

const VALID_ACTIONS = new Set(['balance', 'bet', 'win', 'refund']);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  // Server-to-server Seamless Wallet Callback Proxy
  app.post('/api/embed/wallet', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
        return;
      }

      const headerKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
      const bodyKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
      const apiKey = headerKey || bodyKey;

      const gameCode = typeof body.gameCode === 'string' ? body.gameCode.trim() : '';
      const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
      const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';
      const action = typeof body.action === 'string' ? body.action.trim() : '';
      const callbackUrl = typeof body.callbackUrl === 'string' ? body.callbackUrl.trim() : '';
      const currency = typeof body.currency === 'string' && body.currency.trim()
        ? body.currency.trim().toUpperCase().slice(0, 12)
        : 'BDT';

      if (!apiKey) {
        res.status(401).json({ ok: false, error: 'Missing operator API key.' });
        return;
      }
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(gameCode)) {
        res.status(400).json({ ok: false, error: 'Invalid gameCode.' });
        return;
      }
      if (!playerId || playerId.length > 128) {
        res.status(400).json({ ok: false, error: 'Invalid playerId.' });
        return;
      }
      if (!sessionToken || sessionToken.length > 256) {
        res.status(400).json({ ok: false, error: 'Invalid sessionToken.' });
        return;
      }
      if (!VALID_ACTIONS.has(action)) {
        res.status(400).json({ ok: false, error: 'Invalid wallet action.' });
        return;
      }

      // 1) Verify API key server-side against Firestore publicKeyChecks/{sha256(key)}
      const keyMeta = await verifyOperatorApiKey(apiKey);
      if (!keyMeta) {
        res.status(401).json({ ok: false, error: 'Invalid or unknown API key.' });
        return;
      }
      if (!keyMeta.active) {
        res.status(403).json({ ok: false, error: 'API key has been revoked.' });
        return;
      }
      if (!keyMeta.allowedGames.includes(gameCode)) {
        res.status(403).json({ ok: false, error: 'Game not permitted for this API key.' });
        return;
      }

      // 2) Validate callbackUrl against SSRF & operator domain allowlist
      let targetUrl: URL;
      try {
        targetUrl = await assertSafeCallbackUrl(callbackUrl);
      } catch (err) {
        res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid callbackUrl.',
        });
        return;
      }

      if (!isDomainAllowed(targetUrl.hostname, keyMeta.allowedDomains)) {
        res.status(403).json({ ok: false, error: 'callbackUrl domain is not allowlisted for this API key.' });
        return;
      }

      // 3) Build exact operator callback payload
      const outboundPayload: Record<string, unknown> = {
        playerId,
        sessionToken,
        gameCode,
        action,
      };

      if (action === 'bet' || action === 'refund') {
        const amt = Number(body.amount);
        if (!Number.isFinite(amt) || amt <= 0 || amt > 1_000_000) {
          res.status(400).json({ ok: false, error: 'Invalid amount for wallet action.' });
          return;
        }
        if (!isValidTrxId(body.trxId)) {
          res.status(400).json({ ok: false, error: 'Invalid trxId.' });
          return;
        }
        outboundPayload.amount = roundMoney(amt);
        outboundPayload.trxId = body.trxId;
      } else if (action === 'win') {
        const amt = Number(body.amount);
        if (!Number.isFinite(amt) || amt < 0 || amt > 10_000_000) {
          res.status(400).json({ ok: false, error: 'Invalid win amount.' });
          return;
        }
        if (!isValidTrxId(body.trxId)) {
          res.status(400).json({ ok: false, error: 'Invalid trxId.' });
          return;
        }
        outboundPayload.amount = roundMoney(amt);
        outboundPayload.trxId = body.trxId;
      }

      // 4) Forward server-to-server request to operator webhook
      let opRes: globalThis.Response;
      try {
        opRes = await fetch(targetUrl.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-Key': apiKey,
          },
          body: JSON.stringify(outboundPayload),
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
      } catch {
        res.status(502).json({ ok: false, error: 'Operator wallet callback unreachable.' });
        return;
      }

      let opData: Record<string, unknown> = {};
      try {
        const text = await opRes.text();
        opData = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        res.status(502).json({ ok: false, error: 'Invalid JSON returned by operator callback.' });
        return;
      }

      const ok = opRes.ok && opData.ok === true;
      const safeBalance =
        typeof opData.balance === 'number' && Number.isFinite(opData.balance)
          ? roundMoney(opData.balance)
          : undefined;

      if (!ok) {
        const status = opRes.status >= 400 && opRes.status < 500 ? opRes.status : 400;
        res.status(status).json({
          ok: false,
          error: typeof opData.error === 'string' ? opData.error.slice(0, 200) : 'Wallet callback rejected.',
          balance: safeBalance,
          currency: typeof opData.currency === 'string' ? opData.currency.slice(0, 12) : currency,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        playerId: typeof opData.playerId === 'string' ? opData.playerId : playerId,
        balance: safeBalance ?? 0,
        currency: typeof opData.currency === 'string' ? opData.currency.slice(0, 12) : currency,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Internal wallet proxy error.' });
    }
  });

  // Mount Vite middlewares in dev, serve dist/ in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlayDock server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
