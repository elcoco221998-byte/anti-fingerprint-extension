/**
 * AegisFP — Shared Constants, Protection Profiles & Realistic Hardware Cohorts
 * Zero external dependencies. Used by Service Worker, Bridge, Popup, and Options.
 */

export const STORAGE_KEYS = {
  CONFIG: 'aegisfp_config_v2',
  SESSION_SEED: 'aegisfp_session_seed_v2',
  LOGS: 'aegisfp_logs_v2',
};

export const PROFILE_IDS = {
  SUBTLE: 'subtle',
  BALANCED: 'balanced',
  STRICT: 'strict',
  CUSTOM: 'custom',
};

export const WEBRTC_POLICIES = {
  DEFAULT: 'default',
  PUBLIC_ONLY: 'default_public_interface_only',
  DISABLE_NON_PROXIED_UDP: 'disable_non_proxied_udp',
};

export const SEED_ROTATION = {
  SESSION: 'session',
  DAILY: 'daily',
  MANUAL: 'manual',
};

export const MODULE_DEFINITIONS = [
  {
    id: 'canvas',
    name: 'Canvas 2D & OffscreenCanvas',
    description: 'Perturbación determinista ±1 LSB solo en píxeles de borde anti-aliased; pasa pruebas de lectura de color sólido.',
    category: 'graphics',
  },
  {
    id: 'webgl',
    name: 'WebGL / WebGL2 & GPU',
    description: 'Normaliza vendor/renderer a un perfil GPU coherente con tu SO y aplica ruido sutil en readPixels.',
    category: 'graphics',
  },
  {
    id: 'audio',
    name: 'AudioContext & Analyser',
    description: 'Ruido inaudible (~1e-7, < -140 dB) y determinista por sesión en AudioBuffer y AnalyserNode.',
    category: 'media',
  },
  {
    id: 'rects',
    name: 'ClientRects & Métricas de Fuentes',
    description: 'Micro-desplazamiento subpíxel coherente (±0.0002 px) manteniendo invariantes DOMRect sin alterar layouts.',
    category: 'layout',
  },
  {
    id: 'hardware',
    name: 'Navigator & Hardware',
    description: 'Agrupa hardwareConcurrency y deviceMemory en buckets comunes para reducir entropía sin contradicciones.',
    category: 'system',
  },
  {
    id: 'battery',
    name: 'Battery Status API',
    description: 'Devuelve un estado de carga estándar (100% conectado) evitando rastreo por nivel de batería.',
    category: 'system',
  },
  {
    id: 'mediaDevices',
    name: 'MediaDevices Enumeration',
    description: 'Hashea deviceId/groupId de forma determinista por origen mientras no haya permisos concedidos.',
    category: 'media',
  },
  {
    id: 'screen',
    name: 'Screen & Profundidad de Color',
    description: 'Normaliza colorDepth/pixelDepth a 24-bit y estandariza métricas de barra de tareas en modo estricto.',
    category: 'system',
  },
  {
    id: 'timing',
    name: 'Resolución de Temporizadores',
    description: 'Reduce la precisión de performance.now() a bloques monotónicos de 100 µs contra ataques de tiempo.',
    category: 'system',
  },
  {
    id: 'webrtcSdp',
    name: 'Filtro SDP WebRTC (JS)',
    description: 'Filtra candidatos ICE locales (LAN/host) en RTCPeerConnection además de la política nativa de Chrome.',
    category: 'network',
  },
  {
    id: 'iframes',
    name: 'Sincronización de Iframes',
    description: 'Aplica el escudo sincrónicamente a iframes dinámicos (about:blank / srcdoc) evitando detección cross-realm.',
    category: 'stealth',
  },
  {
    id: 'workers',
    name: 'Coherencia de Blob Workers',
    description: 'Propaga hardwareConcurrency y deviceMemory coherentes a Workers creados vía Blob URL.',
    category: 'stealth',
  },
];

export const PROFILES = {
  subtle: {
    id: 'subtle',
    label: 'Discreto',
    summary: 'Canvas, Audio y protección WebRTC LAN. Máxima compatibilidad con apps complejas.',
    webrtcPolicy: WEBRTC_POLICIES.PUBLIC_ONLY,
    stripClientHints: false,
    sendGpc: false,
    modules: {
      canvas: true,
      webgl: false,
      audio: true,
      rects: false,
      hardware: false,
      battery: true,
      mediaDevices: true,
      screen: false,
      timing: false,
      webrtcSdp: false,
      iframes: true,
      workers: false,
    },
  },
  balanced: {
    id: 'balanced',
    label: 'Equilibrado',
    summary: 'Protección integral e indetectable para navegación diaria sin romper sitios ni videollamadas.',
    webrtcPolicy: WEBRTC_POLICIES.PUBLIC_ONLY,
    stripClientHints: false,
    sendGpc: true,
    modules: {
      canvas: true,
      webgl: true,
      audio: true,
      rects: true,
      hardware: true,
      battery: true,
      mediaDevices: true,
      screen: true,
      timing: false,
      webrtcSdp: false,
      iframes: true,
      workers: true,
    },
  },
  strict: {
    id: 'strict',
    label: 'Estricto',
    summary: 'Máximo sigilo: WebRTC estricto, cabeceras Client Hints reducidas, temporizadores y SDP.',
    webrtcPolicy: WEBRTC_POLICIES.DISABLE_NON_PROXIED_UDP,
    stripClientHints: true,
    sendGpc: true,
    modules: {
      canvas: true,
      webgl: true,
      audio: true,
      rects: true,
      hardware: true,
      battery: true,
      mediaDevices: true,
      screen: true,
      timing: true,
      webrtcSdp: true,
      iframes: true,
      workers: true,
    },
  },
};

export const DEFAULT_CONFIG = {
  version: 2,
  enabled: true,
  profile: PROFILE_IDS.BALANCED,
  modules: { ...PROFILES.balanced.modules },
  webrtcPolicy: PROFILES.balanced.webrtcPolicy,
  stripClientHints: PROFILES.balanced.stripClientHints,
  sendGpc: PROFILES.balanced.sendGpc,
  seedRotation: SEED_ROTATION.SESSION,
  manualSeed: '',
  showBadge: true,
  logEnabled: true,
  whitelist: [],
  siteProfiles: {},
};

export const VECTOR_LABELS = {
  canvas: 'Canvas 2D',
  webgl: 'WebGL / GPU',
  audio: 'AudioContext',
  rects: 'ClientRects',
  hardware: 'Navigator / HW',
  battery: 'Battery API',
  mediaDevices: 'MediaDevices',
  screen: 'Screen',
  timing: 'Timing',
  webrtc: 'WebRTC',
  iframe: 'Iframe Sync',
  worker: 'Worker Sync',
};

/**
 * Normalize a user-supplied domain or URL to a clean lowercase hostname.
 * Returns null if invalid.
 */
export function normalizeDomain(input) {
  if (typeof input !== 'string') return null;
  let cleaned = input.trim().toLowerCase();
  if (!cleaned) return null;

  // Strip wildcard prefix like *.example.com
  cleaned = cleaned.replace(/^\*\./, '');

  // If it looks like a URL, parse it
  if (cleaned.includes('://') || cleaned.includes('/')) {
    try {
      const url = new URL(cleaned.includes('://') ? cleaned : `https://${cleaned}`);
      cleaned = url.hostname.toLowerCase();
    } catch {
      return null;
    }
  }

  // Strip port if any
  cleaned = cleaned.replace(/:\d+$/, '');

  // Validate hostname syntax (standard DNS or localhost or IPv4)
  const hostRe = /^(localhost|(\d{1,3}\.){3}\d{1,3}|([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})$/;
  if (!hostRe.test(cleaned)) return null;
  return cleaned;
}

/**
 * Build Chrome match patterns for a whitelisted domain (root + subdomains).
 */
export function domainToExcludePatterns(domain) {
  const norm = normalizeDomain(domain);
  if (!norm) return [];
  if (norm === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(norm)) {
    return [`*://${norm}/*`];
  }
  return [`*://${norm}/*`, `*://*.${norm}/*`];
}

/**
 * Check whether a hostname matches a domain entry (exact or subdomain).
 */
export function hostMatchesDomain(hostname, domain) {
  if (!hostname || !domain) return false;
  const h = hostname.toLowerCase();
  const d = domain.toLowerCase();
  return h === d || h.endsWith(`.${d}`);
}

/**
 * Merge and sanitize a stored/imported config object against DEFAULT_CONFIG.
 */
export function sanitizeConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const validProfiles = new Set(Object.values(PROFILE_IDS));
  const profile = validProfiles.has(src.profile) ? src.profile : DEFAULT_CONFIG.profile;

  const basePreset = PROFILES[profile] || PROFILES.balanced;
  const modules = {};
  for (const mod of MODULE_DEFINITIONS) {
    if (src.modules && typeof src.modules[mod.id] === 'boolean') {
      modules[mod.id] = src.modules[mod.id];
    } else {
      modules[mod.id] = basePreset.modules[mod.id];
    }
  }

  const validWebrtc = new Set(Object.values(WEBRTC_POLICIES));
  const webrtcPolicy = validWebrtc.has(src.webrtcPolicy)
    ? src.webrtcPolicy
    : basePreset.webrtcPolicy;

  const validRot = new Set(Object.values(SEED_ROTATION));
  const seedRotation = validRot.has(src.seedRotation)
    ? src.seedRotation
    : DEFAULT_CONFIG.seedRotation;

  const whitelistSet = new Set();
  if (Array.isArray(src.whitelist)) {
    for (const item of src.whitelist) {
      const norm = normalizeDomain(item);
      if (norm) whitelistSet.add(norm);
    }
  }

  const siteProfiles = {};
  if (src.siteProfiles && typeof src.siteProfiles === 'object') {
    for (const [dom, prof] of Object.entries(src.siteProfiles)) {
      const norm = normalizeDomain(dom);
      if (norm && (prof === 'subtle' || prof === 'balanced' || prof === 'strict')) {
        siteProfiles[norm] = prof;
      }
    }
  }

  return {
    version: 2,
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_CONFIG.enabled,
    profile,
    modules,
    webrtcPolicy,
    stripClientHints: typeof src.stripClientHints === 'boolean'
      ? src.stripClientHints
      : basePreset.stripClientHints,
    sendGpc: typeof src.sendGpc === 'boolean' ? src.sendGpc : basePreset.sendGpc,
    seedRotation,
    manualSeed: typeof src.manualSeed === 'string' ? src.manualSeed.slice(0, 128) : '',
    showBadge: typeof src.showBadge === 'boolean' ? src.showBadge : true,
    logEnabled: typeof src.logEnabled === 'boolean' ? src.logEnabled : true,
    whitelist: Array.from(whitelistSet).sort(),
    siteProfiles,
  };
}

/**
 * Resolve effective runtime config for a specific hostname.
 */
export function resolveSiteConfig(config, hostname) {
  const whitelisted = Boolean(
    hostname && config.whitelist.some((d) => hostMatchesDomain(hostname, d))
  );
  if (!config.enabled || whitelisted) {
    return {
      enabled: false,
      whitelisted,
      profile: config.profile,
      modules: Object.fromEntries(MODULE_DEFINITIONS.map((m) => [m.id, false])),
    };
  }

  let overrideProfile = null;
  if (hostname && config.siteProfiles) {
    for (const [dom, prof] of Object.entries(config.siteProfiles)) {
      if (hostMatchesDomain(hostname, dom)) {
        overrideProfile = prof;
        break;
      }
    }
  }

  if (overrideProfile && PROFILES[overrideProfile]) {
    return {
      enabled: true,
      whitelisted: false,
      profile: overrideProfile,
      modules: { ...PROFILES[overrideProfile].modules },
    };
  }

  return {
    enabled: true,
    whitelisted: false,
    profile: config.profile,
    modules: { ...config.modules },
  };
}
