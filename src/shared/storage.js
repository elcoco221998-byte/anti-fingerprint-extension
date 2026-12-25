/**
 * AegisFP — Chrome Storage & Cryptographic Seed Management
 */

import {
  STORAGE_KEYS,
  SEED_ROTATION,
  sanitizeConfig,
} from './constants.js';

/**
 * Generate a cryptographically secure 256-bit hex seed.
 */
export function generateCryptoSeed() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Compute a short display fingerprint of a seed (first 12 hex chars grouped).
 */
export function formatSeedShort(seed) {
  if (!seed || typeof seed !== 'string') return '---- ---- ----';
  const clean = seed.replace(/[^a-f0-9]/gi, '').toUpperCase().slice(0, 12);
  return clean.replace(/(.{4})(?=.)/g, '$1 ');
}

/**
 * Read and sanitize the persisted extension configuration.
 */
export async function getConfig() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.CONFIG);
  return sanitizeConfig(data[STORAGE_KEYS.CONFIG]);
}

/**
 * Persist sanitized extension configuration.
 */
export async function saveConfig(nextConfig) {
  const clean = sanitizeConfig(nextConfig);
  await chrome.storage.local.set({ [STORAGE_KEYS.CONFIG]: clean });
  return clean;
}

/**
 * Get or create the active master seed according to the user's rotation policy.
 */
export async function getActiveSeed(config) {
  const cfg = config || (await getConfig());

  if (cfg.seedRotation === SEED_ROTATION.MANUAL) {
    if (cfg.manualSeed && cfg.manualSeed.length >= 16) {
      return cfg.manualSeed;
    }
    const fresh = generateCryptoSeed();
    await saveConfig({ ...cfg, manualSeed: fresh });
    return fresh;
  }

  if (cfg.seedRotation === SEED_ROTATION.DAILY) {
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const stored = await chrome.storage.local.get(STORAGE_KEYS.SESSION_SEED);
    const entry = stored[STORAGE_KEYS.SESSION_SEED];
    if (entry && entry.day === today && typeof entry.seed === 'string' && entry.seed.length >= 16) {
      return entry.seed;
    }
    const fresh = generateCryptoSeed();
    await chrome.storage.local.set({
      [STORAGE_KEYS.SESSION_SEED]: { day: today, seed: fresh },
    });
    return fresh;
  }

  // Default: SESSION rotation via chrome.storage.session (persists across SW sleep, clears on browser restart)
  try {
    const stored = await chrome.storage.session.get(STORAGE_KEYS.SESSION_SEED);
    if (typeof stored[STORAGE_KEYS.SESSION_SEED] === 'string' && stored[STORAGE_KEYS.SESSION_SEED].length >= 16) {
      return stored[STORAGE_KEYS.SESSION_SEED];
    }
    const fresh = generateCryptoSeed();
    await chrome.storage.session.set({ [STORAGE_KEYS.SESSION_SEED]: fresh });
    return fresh;
  } catch {
    // Fallback if storage.session is unavailable in an older context
    const stored = await chrome.storage.local.get(STORAGE_KEYS.SESSION_SEED);
    const entry = stored[STORAGE_KEYS.SESSION_SEED];
    if (entry && typeof entry.seed === 'string' && entry.seed.length >= 16) {
      return entry.seed;
    }
    const fresh = generateCryptoSeed();
    await chrome.storage.local.set({
      [STORAGE_KEYS.SESSION_SEED]: { day: 'fallback', seed: fresh },
    });
    return fresh;
  }
}

/**
 * Force-rotate the active master seed immediately.
 */
export async function rotateSeed(config) {
  const cfg = config || (await getConfig());
  const fresh = generateCryptoSeed();

  if (cfg.seedRotation === SEED_ROTATION.MANUAL) {
    await saveConfig({ ...cfg, manualSeed: fresh });
  } else if (cfg.seedRotation === SEED_ROTATION.DAILY) {
    const today = new Date().toISOString().slice(0, 10);
    await chrome.storage.local.set({
      [STORAGE_KEYS.SESSION_SEED]: { day: today, seed: fresh },
    });
  } else {
    try {
      await chrome.storage.session.set({ [STORAGE_KEYS.SESSION_SEED]: fresh });
    } catch {
      await chrome.storage.local.set({
        [STORAGE_KEYS.SESSION_SEED]: { day: 'fallback', seed: fresh },
      });
    }
  }
  return fresh;
}
