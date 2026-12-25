/**
 * AegisFP — ISOLATED World Bridge
 *
 * Performs authenticated capture-phase handshake with src/inject/main.js,
 * delivers the active session seed + per-site resolved config, and relays
 * neutralized fingerprinting telemetry to the background service worker.
 */
(() => {
  'use strict';

  function fnv1a32(str, init = 0x811c9dc5) {
    let h = init >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function deriveChannelPrefix() {
    const loc = (() => {
      try {
        return `${window.location.origin}|${window.location.pathname}`;
      } catch {
        return 'opaque';
      }
    })();
    return `ev_${fnv1a32(`ch|${loc}`).toString(36)}`;
  }

  const chPrefix = deriveChannelPrefix();
  const CH_PING = `${chPrefix}_p`;
  const CH_READY = `${chPrefix}_r`;
  const CH_CONFIG = `${chPrefix}_c`;
  const CH_TELEMETRY = `${chPrefix}_t`;

  let mainNonce = null;
  let pendingConfig = null;
  const telemetryQueue = {};
  let flushTimer = null;

  function pushConfigToMain(payload) {
    if (!mainNonce || !payload) return;
    try {
      const evt = new CustomEvent(CH_CONFIG, {
        detail: JSON.stringify({ ...payload, nonce: mainNonce }),
        bubbles: false,
        cancelable: false,
      });
      window.dispatchEvent(evt);
    } catch {}
  }

  function flushTelemetry() {
    flushTimer = null;
    const vectors = Object.keys(telemetryQueue);
    if (vectors.length === 0) return;

    const batch = {};
    for (const v of vectors) {
      batch[v] = telemetryQueue[v];
      delete telemetryQueue[v];
    }

    try {
      chrome.runtime.sendMessage(
        {
          type: 'TELEMETRY_BATCH',
          hostname: window.location.hostname || '',
          origin: window.location.origin || '',
          vectors: batch,
          ts: Date.now(),
        },
        () => {
          // Ignore chrome.runtime.lastError when SW is reloading or tab closing
          void chrome.runtime.lastError;
        }
      );
    } catch {}
  }

  // Receive MAIN world nonce in capture phase before page scripts can see it
  window.addEventListener(
    CH_READY,
    (evt) => {
      evt.stopImmediatePropagation();
      try {
        if (typeof evt.detail !== 'string') return;
        const data = JSON.parse(evt.detail);
        if (data && typeof data.nonce === 'string' && !mainNonce) {
          mainNonce = data.nonce;
          if (pendingConfig) {
            pushConfigToMain(pendingConfig);
          }
        }
      } catch {}
    },
    true
  );

  // Receive telemetry events from MAIN world in capture phase
  window.addEventListener(
    CH_TELEMETRY,
    (evt) => {
      evt.stopImmediatePropagation();
      try {
        if (typeof evt.detail !== 'string') return;
        const data = JSON.parse(evt.detail);
        if (!data || !mainNonce || data.nonce !== mainNonce) return;
        if (typeof data.vector !== 'string') return;
        const inc = Number(data.count) || 1;
        telemetryQueue[data.vector] = (telemetryQueue[data.vector] || 0) + inc;
        if (!flushTimer) {
          flushTimer = setTimeout(flushTelemetry, 450);
        }
      } catch {}
    },
    true
  );

  // Ping MAIN world in case main.js booted before bridge.js
  try {
    window.dispatchEvent(new CustomEvent(CH_PING, { bubbles: false, cancelable: false }));
  } catch {}

  // Request resolved site config & active session seed from background service worker
  function fetchAndSyncConfig(forceResetLocks = false) {
    try {
      chrome.runtime.sendMessage(
        {
          type: 'GET_SITE_RUNTIME_CONFIG',
          hostname: window.location.hostname || '',
        },
        (response) => {
          if (chrome.runtime.lastError || !response || !response.ok) return;
          pendingConfig = {
            enabled: response.enabled,
            profile: response.profile,
            deviceSlot: response.deviceSlot,
            seedEpoch: response.seedEpoch,
            region: response.region,
            modules: response.modules,
            seed: response.seed,
            forceResetLocks,
          };
          if (mainNonce) {
            pushConfigToMain(pendingConfig);
          } else {
            // Re-ping MAIN world once in case of ordering
            window.dispatchEvent(new CustomEvent(CH_PING, { bubbles: false, cancelable: false }));
          }
        }
      );
    } catch {}
  }

  fetchAndSyncConfig(false);

  // Live config / seed updates pushed from Service Worker
  chrome.runtime.onMessage.addListener((message) => {
    if (!message || typeof message !== 'object') return;
    if (message.type === 'CONFIG_UPDATED') {
      fetchAndSyncConfig(Boolean(message.seedRotated));
    }
  });
})();
