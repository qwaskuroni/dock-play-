import { useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { GAMES } from '../data/games';
import {
  fetchGameSettings,
  verifyEmbedApiKey,
  type GameControlSettings,
} from '../lib/playdockConfig';
import { PlayDockLoader } from './PlayDockLoader';

interface EmbedGameViewProps {
  gameId: string;
  apiKey: string;
}

export function EmbedGameView({ gameId, apiKey }: EmbedGameViewProps) {
  const [status, setStatus] = useState<'verifying' | 'ready' | 'error'>('verifying');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [settings, setSettings] = useState<GameControlSettings | null>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [animDone, setAnimDone] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const game = GAMES.find((g) => g.id === gameId);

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
      const cfg = await fetchGameSettings(game.id);
      if (cancelled) return;
      setSettings(cfg);
      setStatus('ready');
    })();
    return () => {
      cancelled = true;
    };
  }, [game, gameId, apiKey]);

  const sendConfig = () => {
    if (!iframeRef.current?.contentWindow || !settings) return;
    iframeRef.current.contentWindow.postMessage(
      { type: 'PLAYDOCK_CONFIG', settings },
      window.location.origin
    );
  };

  useEffect(() => {
    if (iframeLoaded && settings) sendConfig();
  }, [iframeLoaded, settings]);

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
          src={game.gameUrl}
          title={game.title}
          allow="fullscreen; autoplay; gamepad"
          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
          onLoad={() => {
            setIframeLoaded(true);
            sendConfig();
          }}
          className="w-full h-full border-0"
        />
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
