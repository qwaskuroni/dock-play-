/**
 * PlayDock — Reusable Standalone Game Loader (Drop-in for any future HTML5 game)
 *
 * Usage inside any HTML5 / Slot game's index.html:
 *   <script src="/playdock-loader.js" data-game-title="Your Game Name"></script>
 *
 * Optional API:
 *   window.PlayDockLoader.setProgress(75);
 *   window.PlayDockLoader.done();
 *   window.PlayDockLoader.show('Next Round');
 */
(function () {
  if (window.PlayDockLoader) return;

  const currentScript = document.currentScript;
  const initialTitle = currentScript?.getAttribute('data-game-title') || document.title || '';
  const autoHide = currentScript?.getAttribute('data-auto-hide') !== 'false';

  const style = document.createElement('style');
  style.textContent = `
    #pd-loader-overlay {
      position: fixed; inset: 0; z-index: 999999;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      background: radial-gradient(circle at 50% 42%, rgba(6,182,212,.16) 0%, rgba(139,92,246,.1) 34%, #060b16 74%), #060b16;
      color: #f8fafc; font-family: 'Outfit', system-ui, -apple-system, sans-serif;
      transition: opacity .38s ease, transform .38s ease;
    }
    #pd-loader-overlay.pd-hide { opacity: 0; transform: scale(1.03); pointer-events: none; }
    .pd-emblem { position: relative; width: 116px; height: 116px; display: flex; align-items: center; justify-content: center; }
    .pd-ring-1 { position: absolute; inset: 0; animation: pdCw 8s linear infinite; }
    .pd-ring-2 { position: absolute; inset: 10px; animation: pdCcw 3.6s linear infinite; }
    .pd-core {
      position: relative; width: 66px; height: 66px; border-radius: 16px;
      background: linear-gradient(135deg, #1e293b, #0f172a 55%, #020617);
      border: 1px solid rgba(252,211,77,.45);
      box-shadow: 0 0 32px rgba(6,182,212,.28);
      display: flex; align-items: center; justify-content: center; overflow: hidden;
    }
    .pd-sheen {
      position: absolute; top: 0; bottom: 0; width: 32px;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,.32), transparent);
      animation: pdShimmer 2.1s cubic-bezier(.22,1,.36,1) infinite;
    }
    .pd-word { margin-top: 18px; font-size: 32px; font-weight: 700; letter-spacing: -.02em; }
    .pd-word span { background: linear-gradient(90deg,#67e8f9,#fde68a,#a78bfa); -webkit-background-clip: text; color: transparent; }
    .pd-title { margin-top: 4px; font-size: 13px; color: #cbd5e1; }
    .pd-bar-wrap { margin-top: 22px; width: 240px; max-width: 78vw; }
    .pd-track { height: 10px; border-radius: 999px; background: rgba(30,41,59,.92); border: 1px solid rgba(51,65,85,.85); overflow: hidden; }
    .pd-fill { position: relative; height: 100%; width: 0%; border-radius: 999px; background: linear-gradient(90deg,#22d3ee,#8b5cf6,#fbbf24); transition: width .16s ease-out; overflow: hidden; }
    .pd-meta { margin-top: 8px; display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; color: #94a3b8; }
    .pd-meta b { color: #67e8f9; }
    @keyframes pdCw { to { transform: rotate(360deg); } }
    @keyframes pdCcw { to { transform: rotate(-360deg); } }
    @keyframes pdShimmer { 0% { transform: translateX(-140%) skewX(-18deg); } 100% { transform: translateX(320%) skewX(-18deg); } }
  `;
  document.head.appendChild(style);

  const el = document.createElement('div');
  el.id = 'pd-loader-overlay';
  el.setAttribute('role', 'status');
  el.innerHTML = `
    <div class="pd-emblem">
      <svg class="pd-ring-1" viewBox="0 0 120 120" aria-hidden="true">
        <defs><linearGradient id="pdsg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22d3ee"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#8b5cf6"/></linearGradient></defs>
        <circle cx="60" cy="60" r="54" fill="none" stroke="url(#pdsg)" stroke-width="2.5" stroke-dasharray="62 22 18 22 62 22" stroke-linecap="round"/>
      </svg>
      <svg class="pd-ring-2" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(34,211,238,.55)" stroke-width="2" stroke-dasharray="34 40" stroke-linecap="round"/>
      </svg>
      <div class="pd-core">
        <span class="pd-sheen"></span>
        <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true">
          <defs><linearGradient id="pdig" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fde68a"/><stop offset="45%" stop-color="#22d3ee"/><stop offset="100%" stop-color="#a78bfa"/></linearGradient></defs>
          <path d="M11 7.5L28 18L11 28.5V7.5Z" fill="url(#pdig)"/>
        </svg>
      </div>
    </div>
    <div class="pd-word">Play<span>Dock</span></div>
    <div class="pd-title" id="pd-loader-title"></div>
    <div class="pd-bar-wrap">
      <div class="pd-track"><div class="pd-fill" id="pd-loader-fill"><span class="pd-sheen"></span></div></div>
      <div class="pd-meta"><span id="pd-loader-state">Loading...</span><b id="pd-loader-pct">0%</b></div>
    </div>
  `;

  function mount() {
    if (!document.getElementById('pd-loader-overlay')) {
      (document.body || document.documentElement).appendChild(el);
    }
    el.querySelector('#pd-loader-title').textContent = initialTitle;
  }

  let pct = 0;
  let timer = null;

  function setProgress(value) {
    pct = Math.max(0, Math.min(100, Math.round(value)));
    const fill = el.querySelector('#pd-loader-fill');
    const txt = el.querySelector('#pd-loader-pct');
    const st = el.querySelector('#pd-loader-state');
    if (fill) fill.style.width = pct + '%';
    if (txt) txt.textContent = pct + '%';
    if (st) st.textContent = pct >= 100 ? 'Ready' : 'Loading...';
  }

  function done() {
    clearInterval(timer);
    setProgress(100);
    setTimeout(() => el.classList.add('pd-hide'), 180);
  }

  function show(title) {
    mount();
    if (typeof title === 'string') el.querySelector('#pd-loader-title').textContent = title;
    el.classList.remove('pd-hide');
    setProgress(0);
  }

  window.PlayDockLoader = { show, setProgress, done };

  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  if (autoHide) {
    const start = performance.now();
    timer = setInterval(() => {
      const ratio = Math.min(1, (performance.now() - start) / 1600);
      setProgress((1 - Math.pow(1 - ratio, 2.4)) * 96);
    }, 32);
    window.addEventListener('load', () => {
      setTimeout(done, 450);
    }, { once: true });
  }
})();
