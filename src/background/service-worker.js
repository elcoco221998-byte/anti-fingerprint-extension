/**
 * AegisFP v2.2 — Manifest V3 Background Service Worker
 *
 * Coordinates:
 * - Dynamic MAIN + ISOLATED content script registration with zero-race preset + device slot bootstrap & whitelist excludeMatches
 * - One-click "New Device Profile" generator + chrome.browsingData clean sweep (site-scoped or global)
 * - Native Chrome WebRTC IP Handling Policy (chrome.privacy.network)
 * - Static & Dynamic Declarative Net Request rulesets (Client Hints, GPC, Accept-Language)
 * - Per-tab telemetry, badge counter, and ring-buffered activity logs
 */

import {
  STORAGE_KEYS,
  PROFILES,
  DEVICE_SLOTS,
  REGION_PRESETS,
  WEBRTC_POLICIES,
  normalizeDomain,
  domainToExcludePatterns,
  hostMatchesDomain,
  generateDeviceLabel,
  resolveSiteConfig,
  sanitizeConfig,
} from '../shared/constants.js';
import {
  getConfig,
  saveConfig,
  getActiveSeed,
  rotateSeed,
  formatSeedShort,
} from '../shared/storage.js';

const SCRIPT_ID_MAIN = 'aegisfp-main';
const SCRIPT_ID_BRIDGE = 'aegisfp-bridge';
const ACCEPT_LANG_RULE_ID = 9001;
const DEVICE_HINTS_RULE_ID = 9002;
const MAX_LOG_ENTRIES = 200;

let syncChain = Promise.resolve();

function enqueueSync(fn) {
  syncChain = syncChain.then(fn, fn);
  return syncChain;
}

function detectHostOsCohort() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  if (/Android/i.test(ua)) return 'android';
  if (/Mac|Macintosh/i.test(ua)) return 'mac';
  if (/Win/i.test(ua)) return 'windows';
  return 'linux';
}

function getPresetScriptPath(profile) {
  if (profile === 'subtle') return 'src/inject/preset-subtle.js';
  if (profile === 'strict') return 'src/inject/preset-strict.js';
  return 'src/inject/preset-balanced.js';
}

function getSlotScriptPath(deviceSlot) {
  const idx = Number.isInteger(deviceSlot) ? ((deviceSlot % DEVICE_SLOTS.length) + DEVICE_SLOTS.length) % DEVICE_SLOTS.length : 0;
  return `src/inject/slot-${idx}.js`;
}

function getEpochScriptPath(seedEpoch) {
  const idx = Number.isInteger(seedEpoch) ? (seedEpoch & 7) : 0;
  return `src/inject/epoch-${idx}.js`;
}

/**
 * Synchronize dynamic MAIN & ISOLATED content scripts with current config, deviceSlot, seedEpoch & whitelist.
 */
async function syncContentScripts(config) {
  const existing = await chrome.scripting.getRegisteredContentScripts();
  const idsToRemove = existing
    .map((s) => s.id)
    .filter((id) => id === SCRIPT_ID_MAIN || id === SCRIPT_ID_BRIDGE);

  if (idsToRemove.length > 0) {
    try {
      await chrome.scripting.unregisterContentScripts({ ids: idsToRemove });
    } catch {}
  }

  if (!config.enabled) return;

  const excludePatterns = [];
  for (const dom of config.whitelist || []) {
    for (const pat of domainToExcludePatterns(dom)) {
      if (!excludePatterns.includes(pat)) excludePatterns.push(pat);
    }
  }

  const presetJs = getPresetScriptPath(config.profile);
  const slotJs = getSlotScriptPath(config.deviceSlot);
  const epochJs = getEpochScriptPath(config.seedEpoch);
  const common = {
    matches: ['http://*/*', 'https://*/*'],
    runAt: 'document_start',
    allFrames: true,
    persistAcrossSessions: true,
  };
  if (excludePatterns.length > 0) {
    common.excludeMatches = excludePatterns;
  }

  const scriptsWithFallback = [
    {
      ...common,
      id: SCRIPT_ID_MAIN,
      js: [presetJs, slotJs, epochJs, 'src/inject/main.js'],
      world: 'MAIN',
      matchOriginAsFallback: true,
    },
    {
      ...common,
      id: SCRIPT_ID_BRIDGE,
      js: ['src/content/bridge.js'],
      world: 'ISOLATED',
      matchOriginAsFallback: true,
    },
  ];

  try {
    await chrome.scripting.registerContentScripts(scriptsWithFallback);
  } catch {
    const fallbackScripts = scriptsWithFallback.map(({ matchOriginAsFallback, ...rest }) => rest);
    await chrome.scripting.registerContentScripts(fallbackScripts);
  }
}

/**
 * Synchronize native Chrome WebRTC IP Handling Policy.
 */
async function syncWebRTCPolicy(config) {
  if (!chrome.privacy?.network?.webRTCIPHandlingPolicy) return;
  const targetValue = config.enabled
    ? (config.webrtcPolicy || WEBRTC_POLICIES.PUBLIC_ONLY)
    : WEBRTC_POLICIES.DEFAULT;
  try {
    await chrome.privacy.network.webRTCIPHandlingPolicy.set({ value: targetValue });
  } catch {}
}

/**
 * Synchronize Static & Dynamic Declarative Net Request rules (Client Hints, Device Model/OS, GPC, Accept-Language).
 */
async function syncDnrRules(config) {
  if (chrome.declarativeNetRequest?.updateEnabledRulesets) {
    const enableRulesetIds = [];
    const disableRulesetIds = [];

    if (config.enabled && config.stripClientHints) {
      enableRulesetIds.push('headers_strict');
    } else {
      disableRulesetIds.push('headers_strict');
    }

    if (config.enabled && config.sendGpc) {
      enableRulesetIds.push('gpc_header');
    } else {
      disableRulesetIds.push('gpc_header');
    }

    try {
      await chrome.declarativeNetRequest.updateEnabledRulesets({
        enableRulesetIds,
        disableRulesetIds,
      });
    } catch {}
  }

  // Dynamic Accept-Language + coherent virtual Device Client Hints (Sec-CH-UA-Model, Platform-Version, Device-Memory)
  if (chrome.declarativeNetRequest?.updateDynamicRules) {
    const region = REGION_PRESETS[config.regionPreset] || REGION_PRESETS.auto;
    const slotInfo = DEVICE_SLOTS[(config.deviceSlot || 0) % DEVICE_SLOTS.length] || DEVICE_SLOTS[0];
    const osCohort = detectHostOsCohort();
    const whitelistDomains = Array.isArray(config.whitelist) && config.whitelist.length > 0
      ? config.whitelist
      : undefined;
    const addRules = [];

    if (config.enabled && region.acceptLanguage) {
      const cond = {
        urlFilter: '*',
        resourceTypes: [
          'main_frame',
          'sub_frame',
          'xmlhttprequest',
          'script',
          'other',
        ],
      };
      if (whitelistDomains) cond.excludedRequestDomains = whitelistDomains;
      addRules.push({
        id: ACCEPT_LANG_RULE_ID,
        priority: 2,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Accept-Language', operation: 'set', value: region.acceptLanguage },
          ],
        },
        condition: cond,
      });
    }

    if (config.enabled && config.modules?.hardware) {
      let modelVal = '""';
      let platVerVal = `"${slotInfo.linuxVersion || '6.6.0'}"`;
      if (osCohort === 'android') {
        modelVal = `"${slotInfo.androidModel || 'Pixel 8 Pro'}"`;
        platVerVal = `"${slotInfo.androidVersion || '15.0.0'}"`;
      } else if (osCohort === 'windows') {
        platVerVal = `"${slotInfo.winVersion || '15.0.0'}"`;
      } else if (osCohort === 'mac') {
        platVerVal = `"${slotInfo.macVersion || '14.6.1'}"`;
      }

      const memVal = String(slotInfo.memory || 8);
      const cond = {
        urlFilter: '*',
        resourceTypes: [
          'main_frame',
          'sub_frame',
          'xmlhttprequest',
          'script',
          'image',
          'stylesheet',
          'font',
          'media',
          'other',
        ],
      };
      if (whitelistDomains) cond.excludedRequestDomains = whitelistDomains;

      addRules.push({
        id: DEVICE_HINTS_RULE_ID,
        priority: 3,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            { header: 'Sec-CH-UA-Model', operation: 'set', value: modelVal },
            { header: 'Sec-CH-UA-Platform-Version', operation: 'set', value: platVerVal },
            { header: 'Sec-CH-Device-Memory', operation: 'set', value: memVal },
            { header: 'Device-Memory', operation: 'set', value: memVal },
          ],
        },
        condition: cond,
      });
    }

    try {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: [ACCEPT_LANG_RULE_ID, DEVICE_HINTS_RULE_ID],
        addRules,
      });
    } catch {}
  }
}

async function syncAllSystems(config) {
  return enqueueSync(async () => {
    const cfg = config || (await getConfig());
    await getActiveSeed(cfg);
    await Promise.all([
      syncContentScripts(cfg),
      syncWebRTCPolicy(cfg),
      syncDnrRules(cfg),
    ]);
    await refreshAllTabBadges(cfg);
  });
}

/**
 * Clean tracking data via Chrome's native browsingData API (never touches bookmarks/history/passwords).
 */
async function cleanTrackingData({ scope, origin, cleanOptions }) {
  if (!chrome.browsingData?.remove) {
    return { cleaned: false, reason: 'browsingData API unavailable' };
  }

  const opts = cleanOptions || {};
  const dataTypes = {
    cookies: opts.cookies !== false,
    localStorage: opts.storage !== false,
    indexedDB: opts.storage !== false,
    cacheStorage: opts.storage !== false,
    fileSystems: opts.storage !== false,
    serviceWorkers: opts.serviceWorkers !== false,
    cache: opts.cache !== false,
  };

  if (scope === 'site') {
    if (!origin || !/^https?:\/\//i.test(origin)) {
      return { cleaned: false, reason: 'No active web origin' };
    }
    try {
      await chrome.browsingData.remove({ origins: [origin] }, dataTypes);
      return { cleaned: true, scope: 'site', origin };
    } catch {
      // Fallback: some Chromium builds disallow 'cache' with origins filter -> remove site storage + cookies cleanly
      const { cache, ...originSafeTypes } = dataTypes;
      await chrome.browsingData.remove({ origins: [origin] }, originSafeTypes);
      return { cleaned: true, scope: 'site', origin };
    }
  }

  if (scope === 'all') {
    await chrome.browsingData.remove({ since: 0 }, dataTypes);
    return { cleaned: true, scope: 'all' };
  }

  return { cleaned: false, scope: 'fingerprint_only' };
}

/**
 * Pick a guaranteed-new hardware slot distinct from currentSlot using crypto randomness.
 */
function pickNextDeviceSlot(currentSlot) {
  const candidates = [];
  for (let i = 0; i < DEVICE_SLOTS.length; i++) {
    if (i !== currentSlot) candidates.push(i);
  }
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return candidates[buf[0] % candidates.length];
}

// =========================================================================
// PER-TAB TELEMETRY & BADGE MANAGEMENT
// =========================================================================
function tabTelemetryKey(tabId) {
  return `tab_tel_${tabId}`;
}

async function getTabTelemetry(tabId) {
  if (typeof tabId !== 'number' || tabId < 0) return { vectors: {}, total: 0, hostname: '' };
  try {
    const key = tabTelemetryKey(tabId);
    const data = await chrome.storage.session.get(key);
    return data[key] || { vectors: {}, total: 0, hostname: '' };
  } catch {
    return { vectors: {}, total: 0, hostname: '' };
  }
}

async function setTabTelemetry(tabId, value) {
  if (typeof tabId !== 'number' || tabId < 0) return;
  try {
    await chrome.storage.session.set({ [tabTelemetryKey(tabId)]: value });
  } catch {}
}

async function clearTabTelemetry(tabId) {
  if (typeof tabId !== 'number' || tabId < 0) return;
  try {
    await chrome.storage.session.remove(tabTelemetryKey(tabId));
  } catch {}
}

async function updateTabBadge(tabId, config, hostnameOverride) {
  if (typeof tabId !== 'number' || tabId < 0) return;
  const cfg = config || (await getConfig());

  if (!cfg.enabled) {
    try {
      await chrome.action.setBadgeText({ tabId, text: 'OFF' });
      await chrome.action.setBadgeBackgroundColor({ tabId, color: '#64748B' });
    } catch {}
    return;
  }

  let hostname = hostnameOverride || '';
  if (!hostname) {
    try {
      const tab = await chrome.tabs.get(tabId);
      if (tab?.url && /^https?:\/\//i.test(tab.url)) {
        hostname = new URL(tab.url).hostname;
      }
    } catch {}
  }

  const whitelisted = hostname && cfg.whitelist.some((d) => hostMatchesDomain(hostname, d));
  if (whitelisted || !cfg.showBadge) {
    try { await chrome.action.setBadgeText({ tabId, text: '' }); } catch {}
    return;
  }

  const tel = await getTabTelemetry(tabId);
  const count = tel.total || 0;
  try {
    const text = count === 0 ? '' : count > 99 ? '99+' : String(count);
    await chrome.action.setBadgeText({ tabId, text });
    if (text) {
      await chrome.action.setBadgeBackgroundColor({ tabId, color: '#059669' });
    }
  } catch {}
}

async function refreshAllTabBadges(config) {
  try {
    const tabs = await chrome.tabs.query({});
    await Promise.all(
      tabs.map((tab) => {
        let host = '';
        if (tab.url && /^https?:\/\//i.test(tab.url)) {
          try { host = new URL(tab.url).hostname; } catch {}
        }
        return updateTabBadge(tab.id, config, host);
      })
    );
  } catch {}
}

async function appendLogEntries(hostname, vectors, ts) {
  const cfg = await getConfig();
  if (!cfg.logEnabled || !hostname) return;

  try {
    const stored = await chrome.storage.local.get(STORAGE_KEYS.LOGS);
    const logs = Array.isArray(stored[STORAGE_KEYS.LOGS]) ? stored[STORAGE_KEYS.LOGS] : [];
    const vectorList = Object.entries(vectors).filter(([, c]) => c > 0);
    if (vectorList.length === 0) return;

    const entry = {
      ts: ts || Date.now(),
      hostname,
      vectors: Object.fromEntries(vectorList),
      total: vectorList.reduce((acc, [, c]) => acc + c, 0),
    };

    const head = logs[0];
    if (head && head.hostname === hostname && Math.abs(entry.ts - head.ts) < 3000) {
      for (const [k, v] of vectorList) {
        head.vectors[k] = (head.vectors[k] || 0) + v;
      }
      head.total += entry.total;
      head.ts = entry.ts;
    } else {
      logs.unshift(entry);
    }

    if (logs.length > MAX_LOG_ENTRIES) {
      logs.length = MAX_LOG_ENTRIES;
    }
    await chrome.storage.local.set({ [STORAGE_KEYS.LOGS]: logs });
  } catch {}
}

async function notifyAllTabsConfigUpdated(seedRotated = false) {
  try {
    const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
    for (const tab of tabs) {
      if (typeof tab.id !== 'number') continue;
      chrome.tabs.sendMessage(tab.id, { type: 'CONFIG_UPDATED', seedRotated }, () => {
        void chrome.runtime.lastError;
      });
    }
  } catch {}
}

// =========================================================================
// LIFECYCLE HOOKS
// =========================================================================
chrome.runtime.onInstalled.addListener(async () => {
  const cfg = await getConfig();
  const isAndroid = detectHostOsCohort() === 'android';
  if (!cfg.deviceCreatedAt) {
    const initialSlot = pickNextDeviceSlot(-1);
    const initialized = await saveConfig({
      ...cfg,
      deviceSlot: initialSlot,
      seedEpoch: 0,
      deviceLabel: generateDeviceLabel(initialSlot, isAndroid),
      deviceCreatedAt: Date.now(),
    });
    await syncAllSystems(initialized);
  } else {
    await syncAllSystems(cfg);
  }
});

chrome.runtime.onStartup.addListener(() => {
  syncAllSystems().catch(() => {});
});

enqueueSync(async () => {
  try {
    const cfg = await getConfig();
    const existing = await chrome.scripting.getRegisteredContentScripts();
    const hasMain = existing.some((s) => s.id === SCRIPT_ID_MAIN);
    if (cfg.enabled && !hasMain) {
      await syncContentScripts(cfg);
      await syncWebRTCPolicy(cfg);
      await syncDnrRules(cfg);
    }
  } catch {}
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'loading') {
    let host = '';
    if (tab?.url && /^https?:\/\//i.test(tab.url)) {
      try { host = new URL(tab.url).hostname; } catch {}
    }
    setTabTelemetry(tabId, { vectors: {}, total: 0, hostname: host })
      .then(() => updateTabBadge(tabId, null, host))
      .catch(() => {});
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  clearTabTelemetry(tabId).catch(() => {});
});

// =========================================================================
// MESSAGE ROUTER
// =========================================================================
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  const handle = async () => {
    switch (message.type) {
      case 'GET_SITE_RUNTIME_CONFIG': {
        const config = await getConfig();
        const seed = await getActiveSeed(config);
        const hostname = message.hostname || '';
        const resolved = resolveSiteConfig(config, hostname);
        return {
          ok: true,
          enabled: resolved.enabled,
          profile: resolved.profile,
          deviceSlot: resolved.deviceSlot,
          seedEpoch: resolved.seedEpoch,
          region: resolved.region,
          modules: resolved.modules,
          seed,
        };
      }

      case 'TELEMETRY_BATCH': {
        const tabId = sender?.tab?.id;
        const vectors = message.vectors && typeof message.vectors === 'object' ? message.vectors : {};
        const hostname = message.hostname || '';
        if (typeof tabId === 'number') {
          const current = await getTabTelemetry(tabId);
          const merged = { ...(current.vectors || {}) };
          let added = 0;
          for (const [k, v] of Object.entries(vectors)) {
            const n = Number(v) || 0;
            if (n > 0) {
              merged[k] = (merged[k] || 0) + n;
              added += n;
            }
          }
          await setTabTelemetry(tabId, {
            vectors: merged,
            total: (current.total || 0) + added,
            hostname: hostname || current.hostname || '',
          });
          await updateTabBadge(tabId, null, hostname);
        }
        await appendLogEntries(hostname, vectors, message.ts);
        return { ok: true };
      }

      case 'GET_POPUP_STATE': {
        const config = await getConfig();
        const seed = await getActiveSeed(config);
        let activeTab = null;
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          activeTab = tab || null;
        } catch {}

        let hostname = '';
        let origin = '';
        let isWebPage = false;
        if (activeTab?.url && /^https?:\/\//i.test(activeTab.url)) {
          try {
            const parsed = new URL(activeTab.url);
            hostname = parsed.hostname;
            origin = parsed.origin;
            isWebPage = true;
          } catch {}
        }

        const resolved = resolveSiteConfig(config, hostname);
        const tabTelemetry = activeTab ? await getTabTelemetry(activeTab.id) : { vectors: {}, total: 0 };
        const deviceInfo = DEVICE_SLOTS[config.deviceSlot % DEVICE_SLOTS.length] || DEVICE_SLOTS[0];
        const regionInfo = REGION_PRESETS[config.regionPreset] || REGION_PRESETS.auto;
        const osCohort = detectHostOsCohort();

        return {
          ok: true,
          config,
          seed,
          seedShort: formatSeedShort(seed),
          deviceInfo,
          regionInfo,
          osCohort,
          tabId: activeTab?.id ?? null,
          hostname,
          origin,
          isWebPage,
          whitelisted: resolved.whitelisted,
          effectiveEnabled: resolved.enabled,
          effectiveProfile: resolved.profile,
          tabTelemetry,
        };
      }

      case 'GENERATE_NEW_DEVICE': {
        const scope = message.scope || 'site'; // 'site' | 'all' | 'fingerprint_only'
        const current = await getConfig();
        const isAndroid = detectHostOsCohort() === 'android';
        const nextSlot = pickNextDeviceSlot(current.deviceSlot);
        const nextEpoch = ((current.seedEpoch || 0) + 1) & 7;
        const nextLabel = generateDeviceLabel(nextSlot, isAndroid);

        const nextConfig = await saveConfig({
          ...current,
          deviceSlot: nextSlot,
          seedEpoch: nextEpoch,
          deviceLabel: nextLabel,
          deviceCreatedAt: Date.now(),
        });

        const nextSeed = await rotateSeed(nextConfig);

        // 1. Clean tracking storage via chrome.browsingData (if requested)
        let cleanResult = { cleaned: false, scope };
        if (scope === 'site' || scope === 'all') {
          cleanResult = await cleanTrackingData({
            scope,
            origin: message.origin,
            cleanOptions: message.cleanOptions,
          });
        }

        // 2. Re-register MAIN world content script with new zero-race slot-<N>.js + epoch-<E>.js + Client Hints DNR BEFORE reloading
        await syncAllSystems(nextConfig);
        await notifyAllTabsConfigUpdated(true);

        // 3. Optionally reload the active tab so it boots cleanly as the brand-new device
        if (message.reloadTab && typeof message.tabId === 'number') {
          try {
            await chrome.tabs.reload(message.tabId, { bypassCache: true });
          } catch {}
        }

        return {
          ok: true,
          config: nextConfig,
          seed: nextSeed,
          seedShort: formatSeedShort(nextSeed),
          deviceInfo: DEVICE_SLOTS[nextSlot],
          cleanResult,
        };
      }

      case 'UPDATE_CONFIG': {
        const incoming = message.config;
        const saved = await saveConfig(incoming);
        await syncAllSystems(saved);
        await notifyAllTabsConfigUpdated(false);
        return { ok: true, config: saved };
      }

      case 'APPLY_PROFILE': {
        const profileId = message.profile;
        const preset = PROFILES[profileId];
        if (!preset) return { ok: false, error: 'Invalid profile' };
        const current = await getConfig();
        const updated = await saveConfig({
          ...current,
          profile: preset.id,
          modules: { ...preset.modules },
          webrtcPolicy: preset.webrtcPolicy,
          stripClientHints: preset.stripClientHints,
          sendGpc: preset.sendGpc,
        });
        await syncAllSystems(updated);
        await notifyAllTabsConfigUpdated(false);
        return { ok: true, config: updated };
      }

      case 'TOGGLE_WHITELIST': {
        const domain = normalizeDomain(message.domain);
        if (!domain) return { ok: false, error: 'Dominio inválido' };
        const current = await getConfig();
        const exists = current.whitelist.some((d) => hostMatchesDomain(domain, d));
        let nextWhitelist;
        if (typeof message.forceState === 'boolean') {
          if (message.forceState) {
            nextWhitelist = Array.from(new Set([...current.whitelist, domain]));
          } else {
            nextWhitelist = current.whitelist.filter((d) => !hostMatchesDomain(domain, d));
          }
        } else {
          nextWhitelist = exists
            ? current.whitelist.filter((d) => !hostMatchesDomain(domain, d))
            : [...current.whitelist, domain];
        }
        const saved = await saveConfig({ ...current, whitelist: nextWhitelist });
        await syncAllSystems(saved);
        await notifyAllTabsConfigUpdated(false);
        return {
          ok: true,
          config: saved,
          whitelisted: saved.whitelist.some((d) => hostMatchesDomain(domain, d)),
        };
      }

      case 'ROTATE_SEED': {
        const config = await getConfig();
        const nextEpoch = ((config.seedEpoch || 0) + 1) & 7;
        const updated = await saveConfig({ ...config, seedEpoch: nextEpoch });
        const nextSeed = await rotateSeed(updated);
        await syncContentScripts(updated);
        await notifyAllTabsConfigUpdated(true);
        return {
          ok: true,
          seed: nextSeed,
          seedShort: formatSeedShort(nextSeed),
        };
      }

      case 'GET_LOGS': {
        const stored = await chrome.storage.local.get(STORAGE_KEYS.LOGS);
        return {
          ok: true,
          logs: Array.isArray(stored[STORAGE_KEYS.LOGS]) ? stored[STORAGE_KEYS.LOGS] : [],
        };
      }

      case 'CLEAR_LOGS': {
        await chrome.storage.local.set({ [STORAGE_KEYS.LOGS]: [] });
        return { ok: true };
      }

      case 'GET_DIAGNOSTICS': {
        const config = await getConfig();
        const seed = await getActiveSeed(config);
        const scripts = await chrome.scripting.getRegisteredContentScripts();
        let webrtcState = { value: 'unknown', levelOfControl: 'unknown' };
        if (chrome.privacy?.network?.webRTCIPHandlingPolicy) {
          try {
            webrtcState = await chrome.privacy.network.webRTCIPHandlingPolicy.get({});
          } catch {}
        }
        let dnrRulesets = [];
        if (chrome.declarativeNetRequest?.getEnabledRulesets) {
          try {
            dnrRulesets = await chrome.declarativeNetRequest.getEnabledRulesets();
          } catch {}
        }
        let dynamicRules = [];
        if (chrome.declarativeNetRequest?.getDynamicRules) {
          try {
            dynamicRules = await chrome.declarativeNetRequest.getDynamicRules();
          } catch {}
        }
        return {
          ok: true,
          manifestVersion: chrome.runtime.getManifest().manifest_version,
          extensionVersion: chrome.runtime.getManifest().version,
          enabled: config.enabled,
          profile: config.profile,
          deviceSlot: config.deviceSlot,
          deviceLabel: config.deviceLabel,
          regionPreset: config.regionPreset,
          seedShort: formatSeedShort(seed),
          registeredScripts: scripts.map((s) => ({
            id: s.id,
            world: s.world,
            runAt: s.runAt,
            allFrames: s.allFrames,
            js: s.js,
            excludeCount: (s.excludeMatches || []).length,
          })),
          webrtc: webrtcState,
          dnrRulesets,
          dynamicRulesCount: dynamicRules.length,
        };
      }

      case 'IMPORT_CONFIG': {
        const clean = sanitizeConfig(message.config);
        const saved = await saveConfig(clean);
        await syncAllSystems(saved);
        await notifyAllTabsConfigUpdated(false);
        return { ok: true, config: saved };
      }

      default:
        return { ok: false, error: 'Unknown message type' };
    }
  };

  handle()
    .then((res) => sendResponse(res))
    .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));

  return true;
});
