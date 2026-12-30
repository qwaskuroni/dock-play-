import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_BODY_BYTES = 32 * 1024;
const VALID_ACTIONS = new Set(['balance', 'bet', 'win', 'refund']);

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(statusCode, payload, extraHeaders = {}) {
  return {
    statusCode,
    headers: { ...BASE_HEADERS, ...extraHeaders },
    body: JSON.stringify(payload),
  };
}

function loadFirebaseConfig() {
  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const envDbId = process.env.FIREBASE_DATABASE_ID?.trim();
  if (envProjectId && envDbId) {
    return { projectId: envProjectId, firestoreDatabaseId: envDbId };
  }

  const candidates = [];
  try {
    candidates.push(path.resolve(process.cwd(), 'firebase-applet-config.json'));
  } catch {
    // Ignore cwd errors
  }
  try {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    candidates.push(path.resolve(dir, '../../firebase-applet-config.json'));
    candidates.push(path.resolve(dir, '../firebase-applet-config.json'));
    candidates.push(path.resolve(dir, 'firebase-applet-config.json'));
  } catch {
    // Ignore meta.url resolution errors
  }

  for (const cfgPath of candidates) {
    try {
      if (!fs.existsSync(cfgPath)) continue;
      const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      if (typeof raw?.projectId === 'string' && typeof raw?.firestoreDatabaseId === 'string') {
        return { projectId: raw.projectId, firestoreDatabaseId: raw.firestoreDatabaseId };
      }
    } catch {
      // Continue to next candidate
    }
  }
  return null;
}

function getHeader(headers, targetName) {
  if (!headers || typeof headers !== 'object') return '';
  const needle = targetName.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === needle && typeof v === 'string') {
      return v.trim();
    }
  }
  return '';
}

function isPrivateIp(ip) {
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
    if (
      lower.startsWith('fe8') ||
      lower.startsWith('fe9') ||
      lower.startsWith('fea') ||
      lower.startsWith('feb')
    ) {
      return true;
    }
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

async function assertSafeCallbackUrl(rawUrl) {
  let parsed;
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

  let resolved;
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

function readFirestoreStringArray(field) {
  const arr = field?.arrayValue?.values;
  if (!Array.isArray(arr)) return [];
  return arr.map((v) => v?.stringValue).filter((s) => typeof s === 'string');
}

async function verifyOperatorApiKey(rawKey, fbConfig) {
  if (!fbConfig) return null;
  if (!rawKey.startsWith('pk_live_') || rawKey.length < 24 || rawKey.length > 160) {
    return null;
  }

  const hash = crypto.createHash('sha256').update(rawKey).digest('hex');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    fbConfig.projectId
  )}/databases/${encodeURIComponent(fbConfig.firestoreDatabaseId)}/documents/publicKeyChecks/${hash}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const doc = await res.json();
    if (!doc?.fields) return null;
    return {
      active: doc.fields.active?.booleanValue === true,
      allowedDomains: readFirestoreStringArray(doc.fields.allowedDomains),
      allowedGames: readFirestoreStringArray(doc.fields.allowedGames),
    };
  } catch {
    return null;
  }
}

function isDomainAllowed(hostname, allowlist) {
  if (!allowlist.length) return true;
  const host = hostname.toLowerCase();
  return allowlist.some((pattern) => {
    const p = pattern.trim().toLowerCase();
    if (!p || p === '*') return true;
    if (p.startsWith('*.')) return host.endsWith(p.slice(1));
    return host === p || host.endsWith(`.${p}`);
  });
}

function isValidTrxId(val) {
  return typeof val === 'string' && /^[a-zA-Z0-9_.:-]{4,128}$/.test(val);
}

function roundMoney(n) {
  return Math.round(n * 100) / 100;
}

export async function handler(event) {
  if (event?.httpMethod !== 'POST') {
    return jsonResponse(
      405,
      { ok: false, error: 'Method not allowed.' },
      { Allow: 'POST' }
    );
  }

  try {
    const rawBodyStr = event.body
      ? event.isBase64Encoded
        ? Buffer.from(event.body, 'base64').toString('utf-8')
        : String(event.body)
      : '';

    if (Buffer.byteLength(rawBodyStr, 'utf-8') > MAX_BODY_BYTES) {
      return jsonResponse(413, { ok: false, error: 'Request payload too large.' });
    }

    let body;
    try {
      body = rawBodyStr ? JSON.parse(rawBodyStr) : null;
    } catch {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON request body.' });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON request body.' });
    }

    const headerKey = getHeader(event.headers, 'x-api-key');
    const bodyKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const apiKey = headerKey || bodyKey;

    const gameCode = typeof body.gameCode === 'string' ? body.gameCode.trim() : '';
    const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
    const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const callbackUrl = typeof body.callbackUrl === 'string' ? body.callbackUrl.trim() : '';
    const currency =
      typeof body.currency === 'string' && body.currency.trim()
        ? body.currency.trim().toUpperCase().slice(0, 12)
        : 'BDT';

    if (!apiKey) {
      return jsonResponse(401, { ok: false, error: 'Missing operator API key.' });
    }
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(gameCode)) {
      return jsonResponse(400, { ok: false, error: 'Invalid gameCode.' });
    }
    if (!playerId || playerId.length > 128) {
      return jsonResponse(400, { ok: false, error: 'Invalid playerId.' });
    }
    if (!sessionToken || sessionToken.length > 256) {
      return jsonResponse(400, { ok: false, error: 'Invalid sessionToken.' });
    }
    if (!VALID_ACTIONS.has(action)) {
      return jsonResponse(400, { ok: false, error: 'Invalid wallet action.' });
    }

    const fbConfig = loadFirebaseConfig();
    if (!fbConfig) {
      return jsonResponse(500, { ok: false, error: 'Server configuration unavailable.' });
    }

    // 1) Verify API key server-side against Firestore publicKeyChecks/{sha256(key)}
    const keyMeta = await verifyOperatorApiKey(apiKey, fbConfig);
    if (!keyMeta) {
      return jsonResponse(401, { ok: false, error: 'Invalid or unknown API key.' });
    }
    if (!keyMeta.active) {
      return jsonResponse(403, { ok: false, error: 'API key has been revoked.' });
    }
    if (!keyMeta.allowedGames.includes(gameCode)) {
      return jsonResponse(403, { ok: false, error: 'Game not permitted for this API key.' });
    }

    // 2) Validate callbackUrl against SSRF & operator domain allowlist
    let targetUrl;
    try {
      targetUrl = await assertSafeCallbackUrl(callbackUrl);
    } catch (err) {
      return jsonResponse(400, {
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid callbackUrl.',
      });
    }

    if (!isDomainAllowed(targetUrl.hostname, keyMeta.allowedDomains)) {
      return jsonResponse(403, {
        ok: false,
        error: 'callbackUrl domain is not allowlisted for this API key.',
      });
    }

    // 3) Build exact operator callback payload
    const outboundPayload = {
      playerId,
      sessionToken,
      gameCode,
      action,
    };

    if (action === 'bet' || action === 'refund') {
      const amt = Number(body.amount);
      if (!Number.isFinite(amt) || amt <= 0 || amt > 1_000_000) {
        return jsonResponse(400, { ok: false, error: 'Invalid amount for wallet action.' });
      }
      if (!isValidTrxId(body.trxId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid trxId.' });
      }
      outboundPayload.amount = roundMoney(amt);
      outboundPayload.trxId = body.trxId;
    } else if (action === 'win') {
      const amt = Number(body.amount);
      if (!Number.isFinite(amt) || amt < 0 || amt > 10_000_000) {
        return jsonResponse(400, { ok: false, error: 'Invalid win amount.' });
      }
      if (!isValidTrxId(body.trxId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid trxId.' });
      }
      outboundPayload.amount = roundMoney(amt);
      outboundPayload.trxId = body.trxId;
    }

    // 4) Forward server-to-server request to operator webhook
    let opRes;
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
      return jsonResponse(502, { ok: false, error: 'Operator wallet callback unreachable.' });
    }

    let opData = {};
    try {
      const text = await opRes.text();
      opData = text ? JSON.parse(text) : {};
    } catch {
      return jsonResponse(502, { ok: false, error: 'Invalid JSON returned by operator callback.' });
    }

    const ok = opRes.ok && opData?.ok === true;
    const safeBalance =
      typeof opData?.balance === 'number' && Number.isFinite(opData.balance)
        ? roundMoney(opData.balance)
        : undefined;

    if (!ok) {
      const status = opRes.status >= 400 && opRes.status < 500 ? opRes.status : 400;
      return jsonResponse(status, {
        ok: false,
        error:
          typeof opData?.error === 'string'
            ? opData.error.slice(0, 200)
            : 'Wallet callback rejected.',
        balance: safeBalance,
        currency: typeof opData?.currency === 'string' ? opData.currency.slice(0, 12) : currency,
      });
    }

    return jsonResponse(200, {
      ok: true,
      playerId: typeof opData?.playerId === 'string' ? opData.playerId : playerId,
      balance: safeBalance ?? 0,
      currency: typeof opData?.currency === 'string' ? opData.currency.slice(0, 12) : currency,
    });
  } catch {
    return jsonResponse(500, { ok: false, error: 'Internal wallet proxy error.' });
  }
}
