/**
 * PlayDock Live Win-Control & Seamless Wallet Bridge
 * Receives validated Admin config and relays real-mode wallet actions via same-origin postMessage.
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

  /* ==================== SEAMLESS WALLET CLIENT BRIDGE ==================== */
  var qs = new URLSearchParams(window.location.search);
  var realMode = qs.get('embedMode') === 'real';
  var walletCurrency = (qs.get('currency') || 'BDT').toUpperCase();
  var walletBalance = null;
  var pending = {};
  var listeners = [];
  var seq = 1;

  var CURRENCY_SYMBOLS = {
    BDT: '৳',
    USD: '$',
    EUR: '€',
    GBP: '£',
    INR: '₹',
    MYR: 'RM',
    PKR: 'Rs',
    THB: '฿'
  };

  function makeTrxId(prefix) {
    var rand =
      window.crypto && typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : String(Math.random()).slice(2, 14);
    return (prefix || 'trx') + '_' + Date.now() + '_' + rand;
  }

  function notifyBalance() {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](walletBalance, walletCurrency, realMode); } catch (_) {}
    }
  }

  function requestWallet(action, amount, trxId) {
    if (!realMode || window.parent === window) {
      return Promise.resolve({ ok: false, error: 'Wallet bridge unavailable.' });
    }
    var reqId = 'wr_' + Date.now() + '_' + (seq++);
    return new Promise(function (resolve) {
      var timer = setTimeout(function () {
        delete pending[reqId];
        resolve({ ok: false, error: 'Wallet request timed out.' });
      }, 10000);
      pending[reqId] = { resolve: resolve, timer: timer };
      window.parent.postMessage(
        {
          type: 'PLAYDOCK_WALLET_REQ',
          reqId: reqId,
          action: action,
          amount: amount,
          trxId: trxId
        },
        window.location.origin
      );
    });
  }

  window.addEventListener('message', function (ev) {
    if (ev.origin !== window.location.origin) return;
    var d = ev.data;
    if (!d) return;

    if (d.type === 'PLAYDOCK_CONFIG' && d.settings) {
      var s = d.settings;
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
      return;
    }

    if (d.type === 'PLAYDOCK_WALLET_INIT') {
      realMode = d.mode === 'real';
      if (typeof d.currency === 'string' && d.currency.trim()) {
        walletCurrency = d.currency.trim().toUpperCase();
      }
      if (realMode && typeof d.balance === 'number' && Number.isFinite(d.balance)) {
        walletBalance = Math.round(d.balance * 100) / 100;
        notifyBalance();
      }
      return;
    }

    if (d.type === 'PLAYDOCK_WALLET_RES' && d.reqId && pending[d.reqId]) {
      var entry = pending[d.reqId];
      delete pending[d.reqId];
      clearTimeout(entry.timer);
      if (typeof d.currency === 'string' && d.currency.trim()) {
        walletCurrency = d.currency.trim().toUpperCase();
      }
      if (typeof d.balance === 'number' && Number.isFinite(d.balance)) {
        walletBalance = Math.round(d.balance * 100) / 100;
        notifyBalance();
      }
      entry.resolve({
        ok: d.ok === true,
        balance: walletBalance,
        currency: walletCurrency,
        error: d.error
      });
    }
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

  window.PD_WALLET = {
    isReal: function () { return realMode; },
    currency: function () { return walletCurrency; },
    symbol: function () { return CURRENCY_SYMBOLS[walletCurrency] || (walletCurrency + ' '); },
    getBalance: function () { return walletBalance; },
    onBalance: function (cb) {
      if (typeof cb === 'function') {
        listeners.push(cb);
        if (realMode && walletBalance !== null) cb(walletBalance, walletCurrency, true);
      }
    },
    makeTrxId: makeTrxId,
    fetchBalance: function () { return requestWallet('balance'); },
    bet: function (amount, trxId) { return requestWallet('bet', amount, trxId || makeTrxId('bet')); },
    win: function (amount, trxId) { return requestWallet('win', amount, trxId || makeTrxId('win')); },
    refund: function (amount, trxId) { return requestWallet('refund', amount, trxId || makeTrxId('ref')); }
  };
})();
