import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BookOpen,
  Check,
  Copy,
  KeyRound,
  LogOut,
  Plus,
  Power,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { GAMES } from '../data/games';
import { auth, googleProvider } from '../lib/firebase';
import {
  ADMIN_EMAIL,
  WIN_PRESETS,
  createOperatorApiKey,
  defaultGameSettings,
  deleteOperatorApiKey,
  ensureAdminRecord,
  isAuthorizedAdminEmail,
  listAllGameSettings,
  listOperatorApiKeys,
  saveGameSettings,
  toggleOperatorApiKey,
  type ApiKeyRecord,
  type GameControlSettings,
  type WinMode,
} from '../lib/playdockConfig';

interface AdminPanelProps {
  open: boolean;
  onClose: () => void;
  onSettingsUpdated?: (gameId: string, settings: GameControlSettings) => void;
}

type AdminTab = 'controls' | 'apikeys' | 'guide';

export function AdminPanel({ open, onClose, onSettingsUpdated }: AdminPanelProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('controls');
  const [selectedGameId, setSelectedGameId] = useState<string>(GAMES[0]?.id ?? 'temple-cascade');
  const [settingsMap, setSettingsMap] = useState<Record<string, GameControlSettings>>({});
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // API Keys state
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [keyLabel, setKeyLabel] = useState('');
  const [keyDomains, setKeyDomains] = useState('*');
  const [keyGames, setKeyGames] = useState<string[]>(() => GAMES.map((g) => g.id));
  const [creatingKey, setCreatingKey] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<{ rawKey: string; label: string; gameId: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin = useMemo(() => (typeof window !== 'undefined' ? window.location.origin : ''), []);
  const isPrivatePreview = useMemo(
    () => /ais-dev-|ais-pre-|localhost|127\.0\.0\.1/.test(origin),
    [origin]
  );
  const [publicBaseUrl, setPublicBaseUrl] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('pd_public_embed_url');
      if (saved) return saved;
    } catch {
      // ignore
    }
    return isPrivatePreview ? '' : origin;
  });

  const resolvedEmbedOrigin = (publicBaseUrl.trim() || origin).replace(/\/+$/, '');

  const handlePublicUrlChange = (val: string) => {
    setPublicBaseUrl(val);
    try {
      localStorage.setItem('pd_public_embed_url', val.trim());
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (nextUser && isAuthorizedAdminEmail(nextUser.email, nextUser.emailVerified)) {
        try {
          const verified = await ensureAdminRecord();
          setIsAdmin(verified);
        } catch (err) {
          setIsAdmin(false);
          setAuthError(err instanceof Error ? err.message : 'Admin verification failed.');
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open || !isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const [loadedSettings, loadedKeys] = await Promise.all([
          listAllGameSettings(),
          listOperatorApiKeys(),
        ]);
        if (cancelled) return;
        const merged: Record<string, GameControlSettings> = {};
        for (const g of GAMES) {
          merged[g.id] = loadedSettings[g.id] ?? defaultGameSettings(g.id);
        }
        setSettingsMap(merged);
        setApiKeys(loadedKeys);
      } catch (err) {
        if (!cancelled) {
          setStatusMsg(err instanceof Error ? err.message : 'ডাটা লোড করা যায়নি।');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, isAdmin]);

  if (!open) return null;

  const currentSettings: GameControlSettings =
    settingsMap[selectedGameId] ?? defaultGameSettings(selectedGameId);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((prev) => (prev === msg ? null : prev)), 2800);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      flashStatus('কপি করা যায়নি, ম্যানুয়ালি সিলেক্ট করুন।');
    }
  };

  const handleLogin = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!isAuthorizedAdminEmail(cred.user.email, cred.user.emailVerified)) {
        setAuthError(`এই অ্যাকাউন্টটি এডমিন নয়। শুধু ${ADMIN_EMAIL} দিয়ে লগইন করুন।`);
        await signOut(auth);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'লগইন সম্পন্ন হয়নি।');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setIsAdmin(false);
  };

  const updateCurrent = (patch: Partial<GameControlSettings>) => {
    setSettingsMap((prev) => ({
      ...prev,
      [selectedGameId]: {
        ...(prev[selectedGameId] ?? defaultGameSettings(selectedGameId)),
        ...patch,
      },
    }));
  };

  const applyPreset = (mode: Exclude<WinMode, 'custom'>) => {
    updateCurrent({ ...WIN_PRESETS[mode], mode });
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const saved = await saveGameSettings(currentSettings);
      setSettingsMap((prev) => ({ ...prev, [saved.gameId]: saved }));
      onSettingsUpdated?.(saved.gameId, saved);
      flashStatus('সেটিংস সেভ হয়েছে — গেমে লাইভ আপডেট হবে!');
    } catch (err) {
      flashStatus(err instanceof Error ? err.message : 'সেভ করতে সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateKey = async () => {
    setCreatingKey(true);
    try {
      const domains = keyDomains
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      const { rawKey, record } = await createOperatorApiKey({
        label: keyLabel,
        allowedDomains: domains,
        allowedGames: keyGames,
      });
      setApiKeys((prev) => [record, ...prev]);
      setNewlyCreatedKey({
        rawKey,
        label: record.label,
        gameId: record.allowedGames[0] ?? 'temple-cascade',
      });
      setKeyLabel('');
      flashStatus('নতুন API Key তৈরি হয়েছে — নিচের বক্স থেকে কপি করে রাখুন!');
    } catch (err) {
      flashStatus(err instanceof Error ? err.message : 'API Key তৈরি করা যায়নি।');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleToggleKey = async (rec: ApiKeyRecord) => {
    try {
      await toggleOperatorApiKey(rec, !rec.active);
      setApiKeys((prev) =>
        prev.map((k) => (k.keyHash === rec.keyHash ? { ...k, active: !rec.active } : k))
      );
      flashStatus(!rec.active ? 'API Key চালু করা হয়েছে।' : 'API Key বন্ধ (Revoke) করা হয়েছে।');
    } catch (err) {
      flashStatus(err instanceof Error ? err.message : 'স্ট্যাটাস আপডেট হয়নি।');
    }
  };

  const handleDeleteKey = async (rec: ApiKeyRecord) => {
    try {
      await deleteOperatorApiKey(rec.keyHash);
      setApiKeys((prev) => prev.filter((k) => k.keyHash !== rec.keyHash));
      flashStatus('API Key মুছে ফেলা হয়েছে।');
    } catch (err) {
      flashStatus(err instanceof Error ? err.message : 'মুছে ফেলা যায়নি।');
    }
  };

  const toggleAllowedGame = (gameId: string) => {
    setKeyGames((prev) =>
      prev.includes(gameId) ? prev.filter((id) => id !== gameId) : [...prev, gameId]
    );
  };

  const sampleEmbedCode = newlyCreatedKey
    ? `<iframe\n  src="${resolvedEmbedOrigin}/?embed=1&game=${newlyCreatedKey.gameId}&key=${newlyCreatedKey.rawKey}"\n  width="100%"\n  height="720"\n  style="border:0;border-radius:12px;background:#080d1a"\n  allow="fullscreen; autoplay"\n  loading="lazy"\n></iframe>`
    : `<iframe\n  src="${resolvedEmbedOrigin}/?embed=1&game=temple-cascade&key=YOUR_API_KEY"\n  width="100%"\n  height="720"\n  style="border:0;border-radius:12px;background:#080d1a"\n  allow="fullscreen; autoplay"\n  loading="lazy"\n></iframe>`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="PlayDock Admin Panel"
    >
      <div className="relative w-full max-w-4xl max-h-[94dvh] rounded-2xl bg-[#0b1222] border border-cyan-500/30 shadow-2xl shadow-black/70 flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-800 bg-slate-900/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">
                PlayDock Admin Panel
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {isAdmin && user ? `Signed in: ${user.email}` : 'Protected administrator console'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Auth Gate */}
        {!authReady ? (
          <div className="p-10 text-center text-sm text-slate-400">Checking session…</div>
        ) : !isAdmin ? (
          <div className="p-6 sm:p-10 flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <ShieldCheck className="w-8 h-8" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-bold text-white">এডমিন লগইন</h3>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              গেমের উইন কন্ট্রোল ও ক্যাসিনো API Key পরিচালনা করতে আপনার ভেরিফায়েড Google অ্যাকাউন্ট (<span className="text-cyan-300 font-semibold">{ADMIN_EMAIL}</span>) দিয়ে সাইন-ইন করুন।
            </p>
            {authError && (
              <div className="w-full max-w-md rounded-xl bg-rose-500/10 border border-rose-500/40 px-4 py-3 text-xs text-rose-200">
                {authError}
              </div>
            )}
            <button
              type="button"
              disabled={authBusy}
              onClick={handleLogin}
              className="px-6 py-3 min-h-[46px] rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              {authBusy ? 'Signing in…' : 'Sign in with Google'}
            </button>
            {user && !isAdmin && (
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs text-slate-400 underline hover:text-white cursor-pointer"
              >
                Sign out from {user.email}
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 px-4 sm:px-6 pt-3 border-b border-slate-800 bg-slate-900/40 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setTab('controls')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'controls'
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                <span>উইন কন্ট্রোল</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('apikeys')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'apikeys'
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                <span>API Keys ({apiKeys.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('guide')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'guide'
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>কন্ট্রোল গাইড ও API</span>
              </button>
            </div>

            {statusMsg && (
              <div className="mx-4 sm:mx-6 mt-3 rounded-xl bg-cyan-500/15 border border-cyan-400/40 px-4 py-2.5 text-xs font-semibold text-cyan-100">
                {statusMsg}
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {/* TAB 1: WIN CONTROL */}
              {tab === 'controls' && (
                <div className="flex flex-col gap-5">
                  {/* Game Picker */}
                  <div className="flex flex-wrap items-center gap-2">
                    {GAMES.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setSelectedGameId(g.id)}
                        className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                          selectedGameId === g.id
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400/50'
                        }`}
                      >
                        {g.title}
                      </button>
                    ))}
                  </div>

                  {/* Active Toggle & Presets */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-white">গেম স্ট্যাটাস</p>
                        <p className="text-xs text-slate-400">
                          {currentSettings.enabled ? 'চালু (প্লেয়াররা খেলতে পারবে)' : 'বন্ধ (মেইনটেন্যান্স মোড)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateCurrent({ enabled: !currentSettings.enabled })}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                          currentSettings.enabled
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{currentSettings.enabled ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>

                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-4">
                      <p className="text-xs font-semibold text-slate-400 mb-2">দ্রুত প্রিসেট (One-tap Mode)</p>
                      <div className="grid grid-cols-3 gap-2">
                        {(['tight', 'balanced', 'generous'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => applyPreset(m)}
                            className={`px-2 py-2 rounded-lg text-xs font-bold border capitalize cursor-pointer ${
                              currentSettings.mode === m
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-amber-400/50'
                            }`}
                          >
                            {m === 'tight' ? 'Tight' : m === 'balanced' ? 'Balanced' : 'Generous'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <SliderCard
                      label="Win Rate (উইনের হার)"
                      hint="প্রতি ১০০ স্পিনে আনুমানিক কতবার জয় আসবে"
                      value={currentSettings.winRatePercent}
                      min={5}
                      max={95}
                      step={1}
                      unit="%"
                      onChange={(v) => updateCurrent({ winRatePercent: v, mode: 'custom' })}
                    />
                    <SliderCard
                      label="RTP / Payout Scale (পেআউট স্কেল)"
                      hint="জয়ের টাকার পরিমাণ বাড়াতে বা কমাতে"
                      value={currentSettings.rtpTargetPercent}
                      min={50}
                      max={110}
                      step={1}
                      unit="%"
                      onChange={(v) => updateCurrent({ rtpTargetPercent: v, mode: 'custom' })}
                    />
                    <SliderCard
                      label="Big Win Boost (বড় উইনের সুযোগ)"
                      hint="বড় সিম্বল ও ক্যাসকেড জয়ের হার বাড়ায়"
                      value={currentSettings.bigWinRatePercent}
                      min={0}
                      max={50}
                      step={1}
                      unit="%"
                      onChange={(v) => updateCurrent({ bigWinRatePercent: v, mode: 'custom' })}
                    />
                    <SliderCard
                      label="Scatter / Free Spins Rate"
                      hint="ফ্রি স্পিন ট্রিগার হওয়ার সম্ভাবনা"
                      value={currentSettings.scatterRatePercent}
                      min={0}
                      max={25}
                      step={0.5}
                      unit="%"
                      onChange={(v) => updateCurrent({ scatterRatePercent: v, mode: 'custom' })}
                    />
                    <SliderCard
                      label="Max Multiplier Cap (সর্বোচ্চ গুন)"
                      hint="এই গেমে সর্বোচ্চ কত X পর্যন্ত গুন উঠবে"
                      value={currentSettings.maxMultiplier}
                      min={2}
                      max={100}
                      step={1}
                      unit="X"
                      onChange={(v) => updateCurrent({ maxMultiplier: v, mode: 'custom' })}
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveSettings}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-bold text-sm cursor-pointer"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      <span>{saving ? 'Saving…' : 'সেটিংস সেভ করুন'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: API KEYS */}
              {tab === 'apikeys' && (
                <div className="flex flex-col gap-5">
                  {isPrivatePreview && (
                    <div className="rounded-xl bg-amber-500/12 border border-amber-400/50 p-4 text-xs leading-relaxed text-amber-100">
                      <b className="text-amber-300 block mb-1">
                        গুরুত্বপূর্ণ সতর্কতা — Private Preview লিংক (`ais-dev-...`) অন্য সাইটে চলবে না!
                      </b>
                      আপনি এখন AI Studio-এর প্রাইভেট Preview লিংকে আছেন, তাই এই লিংক অন্য ক্যাসিনো সাইটে বসালে Google <b>403 Access Denied</b> দেখাবে। অন্য সাইটে গেম চালাতে আগে <b>Publish</b> করে পাবলিক URL নিন, তারপর নিচের ঘরে সেটি বসান।
                    </div>
                  )}

                  {/* Public Embed Base URL */}
                  <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-4 flex flex-col gap-2">
                    <label className="text-xs font-semibold text-cyan-300">
                      Published Public App URL (অন্য ক্যাসিনো সাইটের iframe লিংকের জন্য)
                    </label>
                    <input
                      type="url"
                      value={publicBaseUrl}
                      onChange={(e) => handlePublicUrlChange(e.target.value)}
                      placeholder="https://your-published-app.run.app"
                      className="h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                    />
                    <p className="text-[11px] text-slate-400">
                      বর্তমান Embed বেস URL: <code className="text-amber-300">{resolvedEmbedOrigin}</code>
                    </p>
                  </div>

                  {/* New Key Form */}
                  <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-4 sm:p-5 flex flex-col gap-4">
                    <h3 className="font-display text-base font-bold text-white">
                      নতুন Casino / Operator API Key তৈরি করুন
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                        <span>ক্যাসিনো / অপারেটরের নাম</span>
                        <input
                          type="text"
                          value={keyLabel}
                          onChange={(e) => setKeyLabel(e.target.value)}
                          placeholder="যেমন: RoyalBet Casino"
                          maxLength={80}
                          className="h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                        <span>অনুমোদিত ডোমেইন (কমা দিয়ে, সব হলে *)</span>
                        <input
                          type="text"
                          value={keyDomains}
                          onChange={(e) => setKeyDomains(e.target.value)}
                          placeholder="mycasino.com, *.partner.bet"
                          className="h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                        />
                      </label>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-xs text-slate-300">যে গেমগুলো প্লে করা যাবে:</span>
                      <div className="flex flex-wrap gap-2">
                        {GAMES.map((g) => {
                          const checked = keyGames.includes(g.id);
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => toggleAllowedGame(g.id)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                checked
                                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                  : 'bg-slate-950 border-slate-700 text-slate-400'
                              }`}
                            >
                              {checked ? '✓ ' : ''}{g.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <button
                        type="button"
                        disabled={creatingKey || !keyLabel.trim() || keyGames.length === 0}
                        onClick={handleCreateKey}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-sm font-bold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>{creatingKey ? 'Generating…' : 'Generate API Key'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Show Newly Generated Key ONCE */}
                  {newlyCreatedKey && (
                    <div className="rounded-xl bg-amber-500/10 border-2 border-amber-400/70 p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-amber-300">
                            নতুন API Key তৈরি হয়েছে — {newlyCreatedKey.label}
                          </p>
                          <p className="text-xs text-amber-100/80 mt-0.5">
                            নিরাপত্তার জন্য এই সম্পূর্ণ কী-টি শুধু একবারই দেখানো হবে। এখনই কপি করে সংরক্ষণ করুন।
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setNewlyCreatedKey(null)}
                          className="text-amber-200 hover:text-white cursor-pointer"
                          aria-label="Dismiss key"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-amber-400/40 text-xs text-emerald-300 break-all">
                          {newlyCreatedKey.rawKey}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy('newkey', newlyCreatedKey.rawKey)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
                        >
                          {copiedId === 'newkey' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          <span>{copiedId === 'newkey' ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-cyan-200 overflow-x-auto">
                        {sampleEmbedCode}
                      </pre>
                    </div>
                  )}

                  {/* Existing Keys List */}
                  <div className="flex flex-col gap-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      ইস্যুকৃত API Keys
                    </h3>
                    {apiKeys.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
                        এখনও কোনো API Key তৈরি করা হয়নি।
                      </div>
                    ) : (
                      apiKeys.map((rec) => (
                        <div
                          key={rec.keyHash}
                          className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-white truncate">
                                {rec.label}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  rec.active
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-rose-500/20 text-rose-300'
                                }`}
                              >
                                {rec.active ? 'ACTIVE' : 'REVOKED'}
                              </span>
                            </div>
                            <p className="text-xs text-cyan-300 font-mono mt-0.5">{rec.keyPrefix}</p>
                            <p className="text-[11px] text-slate-400 mt-1">
                              Domains: {rec.allowedDomains.length ? rec.allowedDomains.join(', ') : 'Any'} · Games: {rec.allowedGames.join(', ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleKey(rec)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                            >
                              {rec.active ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteKey(rec)}
                              aria-label="Delete key"
                              className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: CONTROL & API GUIDE */}
              {tab === 'guide' && (
                <div className="flex flex-col gap-5 text-sm leading-relaxed text-slate-200">
                  <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 sm:p-5">
                    <h3 className="font-display text-base font-bold text-cyan-300 mb-3">
                      ১. গেমের উইন কিভাবে নিয়ন্ত্রণ করবেন (গাইড)
                    </h3>
                    <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
                      <li>• <b className="text-white">Win Rate (%):</b> প্রতি ১০০ স্পিনে কত শতাংশ স্পিনে উইন আসবে। কম রাখলে (১৫–২৫%) গেম কঠিন হবে; বেশি রাখলে (৫০–৭০%) ঘন ঘন জয় আসবে।</li>
                      <li>• <b className="text-white">RTP / Payout Scale (%):</b> জয়ের অ্যামাউন্টের স্কেল নিয়ন্ত্রণ করে। যেমন `70%` দিলে সাধারণ জয় ছোট হবে, `105%` দিলে জয় বড় হবে।</li>
                      <li>• <b className="text-white">Big Win Boost (%):</b> বড়/হাই-ভ্যালু সিম্বল ও ক্যাসকেড জয়ের হার বাড়ায়।</li>
                      <li>• <b className="text-white">Scatter / Free Spins Rate (%):</b> ফ্রি স্পিন বোনাস কত দ্রুত আসবে তা নির্ধারণ করে।</li>
                      <li>• <b className="text-white">Max Multiplier Cap:</b> সর্বোচ্চ কত `X` গুন পর্যন্ত উঠতে পারবে তা সীমাবদ্ধ করে (যেমন ১২X, ৫০X বা ৯৯X)।</li>
                      <li>• <b className="text-white">প্রস্তাবিত সেটিংস:</b> স্বাভাবিক ক্যাসিনোর জন্য <b>Balanced</b>, বেশি হাউস-এজ রাখতে চাইলে <b>Tight</b>, আর প্রমোশনাল/আকর্ষণীয় গেমপ্লের জন্য <b>Generous</b> ব্যবহার করুন।</li>
                    </ul>
                  </div>

                  <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="font-display text-base font-bold text-cyan-300">
                        ২. যেকোনো ক্যাসিনো সাইটে গেম এম্বেড করার নিয়ম
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopy('embed', sampleEmbedCode)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        {copiedId === 'embed' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === 'embed' ? 'Copied' : 'Copy Code'}</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 mb-3">
                      API Keys ট্যাব থেকে একটি কী তৈরি করে এবং আপনার <b>Published Public URL</b> বসিয়ে নিচের কোডটি অন্য যেকোনো ক্যাসিনো ওয়েবসাইটে দিন (<span className="text-amber-300">ais-dev / ais-pre</span> প্রিভিউ লিংক ব্যবহার করলে Google 403 দেখাবে):
                    </p>
                    <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] sm:text-xs text-cyan-200 overflow-x-auto">
                      {sampleEmbedCode}
                    </pre>
                    <p className="text-xs text-slate-400 mt-3">
                      Available Game IDs:{' '}
                      {GAMES.map((g) => (
                        <code key={g.id} className="mx-1 px-1.5 py-0.5 rounded bg-slate-950 text-amber-300">
                          {g.id}
                        </code>
                      ))}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface SliderCardProps {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}

function SliderCard({ label, hint, value, min, max, step, unit, onChange }: SliderCardProps) {
  return (
    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-white">{label}</span>
        <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 text-sm font-bold tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-cyan-400 cursor-pointer"
      />
      <p className="text-[11px] text-slate-400">{hint}</p>
    </div>
  );
}
