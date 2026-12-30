import { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { GAMES } from '../data/games';
import {
  fetchGameSettings,
  verifyEmbedApiKey,
  type GameControlSettings,
} from '../lib/playdockConfig';
import { PlayDockLoader } from './PlayDockLoader';

export interface EmbedGameViewProps {
  mode: 'real' | 'demo';
  gameId: string;
  apiKey: string;
  playerId: string;
  initialBalance: number | null;
  currency: string;
  sessionToken: string;
  callbackUrl: string;
}

interface WalletResponse {
  ok: boolean;
  playerId?: string;
  balance?: number;
  currency?: string;
  error?: string;
}

export function EmbedGameView({
  mode,
  gameId,
  apiKey,
  playerId,
  initialBalance,
  currency,
  sessionToken,
  callbackUrl,
}: EmbedGameViewProps) {
  const [status, setStatus] = useState<'verifying' | 'ready' | 'error'>('verifying');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [settings, setSettings] = useState<GameControlSettings | null>(null);
  const [verifiedBalance, setVerifiedBalance] = useState<number | null>(initialBalance);
  const [verifiedCurrency, setVerifiedCurrency] = useState<string>(currency || 'BDT');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [animDone, setAnimDone] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const game = GAMES.find((g) => g.id === gameId);
  const isRealMode = mode === 'real';

  const callWalletProxy = useCallback(
    async (payload: {
      action: 'balance' | 'bet' | 'win' | 'refund';
      amount?: number;
      trxId?: string;
    }): Promise<WalletResponse> => {
      try {
        const res = await fetch('/api/embed/wallet', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-Key': apiKey,
          },
          body: JSON.stringify({
            gameCode: gameId,
            playerId,
            sessionToken,
            callbackUrl,
            currency: verifiedCurrency,
            action: payload.action,
            amount: payload.amount,
            trxId: payload.trxId,
          }),
        });
        const data = (await res.json()) as WalletResponse;
        if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
          setVerifiedBalance(data.balance);
        }
        if (typeof data.currency === 'string' && data.currency.trim()) {
          setVerifiedCurrency(data.currency.trim().toUpperCase());
        }
        return data;
      } catch {
        return { ok: false, error: 'Wallet service unreachable.' };
      }
    },
    [apiKey, gameId, playerId, sessionToken, callbackUrl, verifiedCurrency]
  );

  // Verify API key, real-mode params, live balance, and Admin game settings
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!game) {
        setErrorMsg(`Unknown game ID: "${gameId}".`);
        setStatus('error');
        return;
      }
      if (!apiKey) {
        setErrorMsg('Missing API key parameter (?key=pk_live_...).');
        setStatus('error');
        return;
      }
      const check = await verifyEmbedApiKey(apiKey, game.id);
      if (cancelled) return;
      if (!check.valid) {
        setErrorMsg(check.reason ?? 'Unauthorized API key.');
        setStatus('error');
        return;
      }

      if (isRealMode) {
        if (!playerId || !sessionToken || !callbackUrl) {
          setErrorMsg(
            'Real mode requires playerId, sessionToken, and callbackUrl query parameters.'
          );
          setStatus('error');
          return;
        }
        const balRes = await callWalletProxy({ action: 'balance' });
        if (cancelled) return;
        if (!balRes.ok || typeof balRes.balance !== 'number') {
          setErrorMsg(balRes.error ?? 'Failed to verify live real balance from operator.');
          setStatus('error');
          return;
        }
        setVerifiedBalance(balRes.balance);
        if (balRes.currency) setVerifiedCurrency(balRes.currency);
      }

      const cfg = await fetchGameSettings(game.id);
      if (cancelled) return;
      setSettings(cfg);
      setStatus('ready');
    })();
    return () => {
      cancelled = true;
    };
  }, [game, gameId, apiKey, isRealMode, playerId, sessionToken, callbackUrl, callWalletProxy]);

  const sendInitAndConfig = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    if (settings) {
      win.postMessage({ type: 'PLAYDOCK_CONFIG', settings }, window.location.origin);
    }
    win.postMessage(
      {
        type: 'PLAYDOCK_WALLET_INIT',
        mode: isRealMode ? 'real' : 'demo',
        playerId: isRealMode ? playerId : undefined,
        currency: verifiedCurrency,
        balance: isRealMode ? verifiedBalance ?? 0 : undefined,
      },
      window.location.origin
    );
  }, [settings, isRealMode, playerId, verifiedCurrency, verifiedBalance]);

  useEffect(() => {
    if (iframeLoaded && status === 'ready') sendInitAndConfig();
  }, [iframeLoaded, status, sendInitAndConfig]);

  // Listen for same-origin wallet requests from the embedded game iframe (real mode ONLY)
  useEffect(() => {
    if (!isRealMode || status !== 'ready') return;
    const onMessage = async (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const msg = ev.data as {
        type?: string;
        reqId?: string;
        action?: 'balance' | 'bet' | 'win' | 'refund';
        amount?: number;
        trxId?: string;
      } | null;
      if (!msg || msg.type !== 'PLAYDOCK_WALLET_REQ' || !msg.reqId || !msg.action) return;

      const reply = await callWalletProxy({
        action: msg.action,
        amount: msg.amount,
        trxId: msg.trxId,
      });

      iframeRef.current?.contentWindow?.postMessage(
        {
          type: 'PLAYDOCK_WALLET_RES',
          reqId: msg.reqId,
          ok: reply.ok === true,
          balance: reply.balance,
          currency: reply.currency ?? verifiedCurrency,
          error: reply.error,
        },
        window.location.origin
      );
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isRealMode, status, callWalletProxy, verifiedCurrency]);

  if (status === 'error') {
    return (
      <div className="fixed inset-0 bg-[#070d1c] text-slate-100 flex flex-col items-center justify-center p-6 text-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400">
          <ShieldAlert className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="font-display text-xl font-bold text-white">Embed Access Denied</h1>
        <p className="text-sm text-slate-400 max-w-md">{errorMsg}</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-[#080d1a] overflow-hidden">
      {status === 'ready' && game && (
        <iframe
          ref={iframeRef}
          src={`${game.gameUrl}?embedMode=${isRealMode ? 'real' : 'demo'}&currency=${encodeURIComponent(
            verifiedCurrency
          )}`}
          title={game.title}
          allow="fullscreen; autoplay; gamepad"
          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
          onLoad={() => {
            setIframeLoaded(true);
            sendInitAndConfig();
          }}
          className="w-full h-full border-0"
        />
      )}

      {/* Small FREE PLAY badge strictly in demo mode */}
      {status === 'ready' && !isRealMode && (
        <div className="pointer-events-none fixed top-2 left-2 z-40 px-2.5 py-1 rounded-full bg-amber-400/90 text-slate-950 text-[10px] font-extrabold tracking-wider uppercase shadow-md">
          FREE PLAY
        </div>
      )}

      <PlayDockLoader
        contained
        visible={status === 'verifying' || !(iframeLoaded && animDone)}
        gameTitle={game?.title ?? 'PlayDock'}
        durationMs={1400}
        onComplete={() => setAnimDone(true)}
      />
    </div>
  );
}
