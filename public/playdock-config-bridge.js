/**
 * PlayDock Live Win-Control Bridge
 * Receives validated Admin win-control configuration via same-origin postMessage.
 */
(function () {
  var DEFAULTS = {
    enabled: true,
    mode: 'balanced',
    winRatePercent: 38,
    rtpTargetPercent: 92,
    bigWinRatePercent: 14,
    scatterRatePercent: 3.5,
    maxMultiplier: 50
  };

  window.PLAYDOCK_SETTINGS = Object.assign({}, DEFAULTS);

  var maintEl = null;
  function updateMaintenanceOverlay(enabled) {
    if (!enabled) {
      if (!maintEl) {
        maintEl = document.createElement('div');
        maintEl.id = 'pd-maintenance-overlay';
        maintEl.style.cssText =
          'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;background:rgba(6,12,24,0.96);color:#f8fafc;font-family:Outfit,system-ui,sans-serif;';
        var title = document.createElement('div');
        title.textContent = 'Game Under Maintenance';
        title.style.cssText = 'font-size:22px;font-weight:800;color:#22d3ee;';
        var desc = document.createElement('div');
        desc.textContent = 'এই গেমটি এডমিন সাময়িকভাবে বন্ধ রেখেছেন। অনুগ্রহ করে পরে চেষ্টা করুন।';
        desc.style.cssText = 'font-size:14px;color:#cbd5e1;max-width:340px;line-height:1.5;';
        maintEl.appendChild(title);
        maintEl.appendChild(desc);
        document.body.appendChild(maintEl);
      }
    } else if (maintEl) {
      maintEl.remove();
      maintEl = null;
    }
  }

  window.addEventListener('message', function (ev) {
    if (ev.origin !== window.location.origin) return;
    if (!ev.data || ev.data.type !== 'PLAYDOCK_CONFIG' || !ev.data.settings) return;
    var s = ev.data.settings;
    window.PLAYDOCK_SETTINGS = {
      enabled: s.enabled !== false,
      mode: typeof s.mode === 'string' ? s.mode : 'balanced',
      winRatePercent: Math.min(95, Math.max(5, Number(s.winRatePercent) || 38)),
      rtpTargetPercent: Math.min(110, Math.max(50, Number(s.rtpTargetPercent) || 92)),
      bigWinRatePercent: Math.min(50, Math.max(0, Number(s.bigWinRatePercent) || 14)),
      scatterRatePercent: Math.min(25, Math.max(0, Number(s.scatterRatePercent) || 3.5)),
      maxMultiplier: Math.min(100, Math.max(2, Number(s.maxMultiplier) || 50))
    };
    updateMaintenanceOverlay(window.PLAYDOCK_SETTINGS.enabled);
  });

  window.PD_CFG = {
    get: function () { return window.PLAYDOCK_SETTINGS; },
    isEnabled: function () { return window.PLAYDOCK_SETTINGS.enabled !== false; },
    payoutScale: function () { return window.PLAYDOCK_SETTINGS.rtpTargetPercent / 92; },
    maxMultiplier: function () { return window.PLAYDOCK_SETTINGS.maxMultiplier; },
    scatterChance: function (base) {
      return Math.min(0.28, Math.max(0, base * (window.PLAYDOCK_SETTINGS.scatterRatePercent / 3.5)));
    },
    hitRateScale: function () {
      return window.PLAYDOCK_SETTINGS.winRatePercent / 38;
    },
    bigWinBoost: function () {
      return window.PLAYDOCK_SETTINGS.bigWinRatePercent / 14;
    }
  };
})();
