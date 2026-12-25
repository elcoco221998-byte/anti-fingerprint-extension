/**
 * AegisFP v2.2 — Shared Constants, Device Hardware Slots, Regional Presets & Profiles
 * Zero external dependencies. Used by Service Worker, Popup, and Options.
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

/**
 * 8 coherent virtual hardware slots (0..7).
 * Each slot pairs realistic CPU cores, RAM, GPU tier, and real OS/device Client Hints
 * (e.g. Pixel 8 Pro + Mali-G715, Galaxy S24 Ultra SM-S928B + Adreno 750),
 * delivered synchronously at t=0ms via src/inject/slot-<N>.js (zero race condition!).
 */
export const DEVICE_SLOTS = [
  { slot: 0, tag: 'Workstation A', cores: 8, memory: 8, gpuIndex: 0, androidGpuIndex: 2, androidModel: 'SM-S928B', androidVersion: '15.0.0', winVersion: '15.0.0', macVersion: '14.6.1', linuxVersion: '6.6.0', tier: 'Intel UHD / Apple M1 / Adreno 750' },
  { slot: 1, tag: 'Ultrabook B', cores: 4, memory: 8, gpuIndex: 1, androidGpuIndex: 4, androidModel: 'Pixel 8 Pro', androidVersion: '15.0.0', winVersion: '15.0.0', macVersion: '15.1.0', linuxVersion: '6.8.0', tier: 'Intel Iris Xe / Apple M2 / Mali-G715' },
  { slot: 2, tag: 'Desktop Pro C', cores: 8, memory: 8, gpuIndex: 2, androidGpuIndex: 1, androidModel: 'SM-S918B', androidVersion: '14.0.0', winVersion: '15.0.0', macVersion: '14.6.1', linuxVersion: '6.6.0', tier: 'NVIDIA GTX / Apple M3 / Adreno 740' },
  { slot: 3, tag: 'Desktop Studio D', cores: 8, memory: 8, gpuIndex: 3, androidGpuIndex: 4, androidModel: 'Pixel 9', androidVersion: '15.0.0', winVersion: '15.0.0', macVersion: '15.1.0', linuxVersion: '6.8.0', tier: 'NVIDIA RTX / Apple M2 / Mali-G715' },
  { slot: 4, tag: 'Compact Laptop E', cores: 4, memory: 4, gpuIndex: 0, androidGpuIndex: 0, androidModel: 'SM-S908B', androidVersion: '14.0.0', winVersion: '10.0.0', macVersion: '14.6.1', linuxVersion: '6.6.0', tier: 'Intel UHD / Apple M1 / Adreno 730' },
  { slot: 5, tag: 'Creator Rig F', cores: 8, memory: 8, gpuIndex: 4, androidGpuIndex: 2, androidModel: 'CPH2581', androidVersion: '15.0.0', winVersion: '15.0.0', macVersion: '15.1.0', linuxVersion: '6.8.0', tier: 'AMD Radeon RX / Apple M3 / Adreno 750' },
  { slot: 6, tag: 'Office PC G', cores: 4, memory: 8, gpuIndex: 1, androidGpuIndex: 2, androidModel: '23127PN0CG', androidVersion: '14.0.0', winVersion: '15.0.0', macVersion: '14.6.1', linuxVersion: '6.6.0', tier: 'Intel Iris Xe / Apple M2 / Adreno 750' },
  { slot: 7, tag: 'Performance PC H', cores: 8, memory: 8, gpuIndex: 2, androidGpuIndex: 3, androidModel: 'Pixel 7 Pro', androidVersion: '14.0.0', winVersion: '15.0.0', macVersion: '15.1.0', linuxVersion: '6.8.0', tier: 'NVIDIA / Apple M3 / Mali-G710' },
];

/**
 * Optional regional presets for VPN / Proxy alignment.
 * 'auto' leaves timezone, language, and Accept-Language 100% native so real-IP users have zero mismatch.
 */
export const REGION_PRESETS = {
  auto: {
    id: 'auto',
    label: 'Automático — Sistema real (recomendado sin VPN)',
    timeZone: null,
    locale: null,
    languages: null,
    acceptLanguage: null,
  },
  us_east: {
    id: 'us_east',
    label: 'Estados Unidos (Este · en-US · New York)',
    timeZone: 'America/New_York',
    locale: 'en-US',
    languages: ['en-US', 'en'],
    acceptLanguage: 'en-US,en;q=0.9',
  },
  us_west: {
    id: 'us_west',
    label: 'Estados Unidos (Oeste · en-US · Los Angeles)',
    timeZone: 'America/Los_Angeles',
    locale: 'en-US',
    languages: ['en-US', 'en'],
    acceptLanguage: 'en-US,en;q=0.9',
  },
  mx: {
    id: 'mx',
    label: 'México (es-MX · Ciudad de México)',
    timeZone: 'America/Mexico_City',
    locale: 'es-MX',
    languages: ['es-MX', 'es', 'en-US', 'en'],
    acceptLanguage: 'es-MX,es;q=0.9,en-US;q=0.8,en;q=0.7',
  },
  es: {
    id: 'es',
    label: 'España (es-ES · Madrid)',
    timeZone: 'Europe/Madrid',
    locale: 'es-ES',
    languages: ['es-ES', 'es', 'en-US', 'en'],
    acceptLanguage: 'es-ES,es;q=0.9,en-US;q=0.8,en;q=0.7',
  },
  co: {
    id: 'co',
    label: 'Colombia (es-CO · Bogotá)',
    timeZone: 'America/Bogota',
    locale: 'es-CO',
    languages: ['es-CO', 'es', 'en-US', 'en'],
    acceptLanguage: 'es-CO,es;q=0.9,en-US;q=0.8,en;q=0.7',
  },
  ar: {
    id: 'ar',
    label: 'Argentina (es-AR · Buenos Aires)',
    timeZone: 'America/Argentina/Buenos_Aires',
    locale: 'es-AR',
    languages: ['es-AR', 'es', 'en-US', 'en'],
    acceptLanguage: 'es-AR,es;q=0.9,en-US;q=0.8,en;q=0.7',
  },
  uk: {
    id: 'uk',
    label: 'Reino Unido (en-GB · London)',
    timeZone: 'Europe/London',
    locale: 'en-GB',
    languages: ['en-GB', 'en'],
    acceptLanguage: 'en-GB,en;q=0.9',
  },
  de: {
    id: 'de',
    label: 'Alemania (de-DE · Berlin)',
    timeZone: 'Europe/Berlin',
    locale: 'de-DE',
    languages: ['de-DE', 'de', 'en-US', 'en'],
    acceptLanguage: 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7',
  },
  br: {
    id: 'br',
    label: 'Brasil (pt-BR · São Paulo)',
    timeZone: 'America/Sao_Paulo',
    locale: 'pt-BR',
    languages: ['pt-BR', 'pt', 'en-US', 'en'],
    acceptLanguage: 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
  },
  jp: {
    id: 'jp',
    label: 'Japón (ja-JP · Tokyo)',
    timeZone: 'Asia/Tokyo',
    locale: 'ja-JP',
    languages: ['ja-JP', 'ja', 'en-US', 'en'],
    acceptLanguage: 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7',
  },
};

export const MODULE_DEFINITIONS = [
  {
    id: 'canvas',
    name: 'Canvas 2D & OffscreenCanvas',
    description: 'Perturbación determinista ±1 LSB solo en bordes anti-aliased reales; pasa canarios de color sólido y recortes getImageData.',
    category: 'graphics',
  },
  {
    id: 'webgl',
    name: 'WebGL / WebGL2 & GPU',
    description: 'Normaliza GPU a una cohorte real de tu SO respetando el estado de WEBGL_debug_renderer_info y límites hardware.',
    category: 'graphics',
  },
  {
    id: 'audio',
    name: 'AudioContext & Analyser',
    description: 'Ruido inaudible (~1e-7, < -140 dB) y determinista por sesión, respetando buffers escritos por JS (copyToChannel).',
    category: 'media',
  },
  {
    id: 'rects',
    name: 'ClientRects & TextMetrics',
    description: 'Micro-desplazamiento subpíxel coherente (±0.00025 px) sobre instancias nativas Blink sin alterar layouts.',
    category: 'layout',
  },
  {
    id: 'hardware',
    name: 'Navigator, Hardware & Client Hints',
    description: 'Sincroniza hardwareConcurrency, deviceMemory y Client Hints JS desde el perfil de dispositivo activo.',
    category: 'system',
  },
  {
    id: 'battery',
    name: 'Battery Status API',
    description: 'Devuelve un estado estándar (100% conectado) sobre el prototipo nativo de BatteryManager.',
    category: 'system',
  },
  {
    id: 'mediaDevices',
    name: 'MediaDevices Enumeration',
    description: 'Hashea deviceId/groupId sobre instancias nativas MediaDeviceInfo cuando no hay permisos concedidos.',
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
    name: 'Adopción Recursiva de Iframes',
    description: 'Adopta iframes same-origin anidados a cualquier profundidad compartiendo un único cierre y toString cross-realm.',
    category: 'stealth',
  },
  {
    id: 'workers',
    name: 'Coherencia Total de Workers',
    description: 'Propaga CPU, RAM, GPU WebGL, OffscreenCanvas e idioma a Workers (classic, module y data:).',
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
  deviceSlot: 0,
  seedEpoch: 0,
  deviceLabel: 'Dispositivo #1001',
  deviceCreatedAt: 0,
  regionPreset: 'auto',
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
  timezone: 'Zona Horaria',
  iframe: 'Iframe Sync',
  worker: 'Worker Sync',
};

export function normalizeDomain(input) {
  if (typeof input !== 'string') return null;
  let cleaned = input.trim().toLowerCase();
  if (!cleaned) return null;
  cleaned = cleaned.replace(/^\*\./, '');

  if (cleaned.includes('://') || cleaned.includes('/')) {
    try {
      const url = new URL(cleaned.includes('://') ? cleaned : `https://${cleaned}`);
      cleaned = url.hostname.toLowerCase();
    } catch {
      return null;
    }
  }

  cleaned = cleaned.replace(/:\d+$/, '');
  const hostRe = /^(localhost|(\d{1,3}\.){3}\d{1,3}|([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})$/;
  if (!hostRe.test(cleaned)) return null;
  return cleaned;
}

export function domainToExcludePatterns(domain) {
  const norm = normalizeDomain(domain);
  if (!norm) return [];
  if (norm === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(norm)) {
    return [`*://${norm}/*`];
  }
  return [`*://${norm}/*`, `*://*.${norm}/*`];
}

export function hostMatchesDomain(hostname, domain) {
  if (!hostname || !domain) return false;
  const h = hostname.toLowerCase();
  const d = domain.toLowerCase();
  return h === d || h.endsWith(`.${d}`);
}

export function generateDeviceLabel(slot, isAndroid = false) {
  const num = 1000 + Math.floor(Math.random() * 8999);
  const info = DEVICE_SLOTS[slot % DEVICE_SLOTS.length] || DEVICE_SLOTS[0];
  const baseName = isAndroid && info.androidModel ? info.androidModel : info.tag;
  return `${baseName} #${num}`;
}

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

  const deviceSlot =
    typeof src.deviceSlot === 'number' && Number.isInteger(src.deviceSlot) && src.deviceSlot >= 0 && src.deviceSlot < DEVICE_SLOTS.length
      ? src.deviceSlot
      : 0;

  const seedEpoch =
    typeof src.seedEpoch === 'number' && Number.isInteger(src.seedEpoch) && src.seedEpoch >= 0 && src.seedEpoch < 8
      ? src.seedEpoch
      : 0;

  const deviceLabel =
    typeof src.deviceLabel === 'string' && src.deviceLabel.trim().length > 0
      ? src.deviceLabel.trim().slice(0, 48)
      : `Workstation A #1001`;

  const deviceCreatedAt =
    typeof src.deviceCreatedAt === 'number' && Number.isFinite(src.deviceCreatedAt)
      ? src.deviceCreatedAt
      : 0;

  const regionPreset =
    typeof src.regionPreset === 'string' && REGION_PRESETS[src.regionPreset]
      ? src.regionPreset
      : 'auto';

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
    deviceSlot,
    seedEpoch,
    deviceLabel,
    deviceCreatedAt,
    regionPreset,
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

export function resolveSiteConfig(config, hostname) {
  const whitelisted = Boolean(
    hostname && config.whitelist.some((d) => hostMatchesDomain(hostname, d))
  );
  if (!config.enabled || whitelisted) {
    return {
      enabled: false,
      whitelisted,
      profile: config.profile,
      deviceSlot: config.deviceSlot || 0,
      seedEpoch: config.seedEpoch || 0,
      region: REGION_PRESETS.auto,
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

  const region = REGION_PRESETS[config.regionPreset] || REGION_PRESETS.auto;

  if (overrideProfile && PROFILES[overrideProfile]) {
    return {
      enabled: true,
      whitelisted: false,
      profile: overrideProfile,
      deviceSlot: config.deviceSlot || 0,
      seedEpoch: config.seedEpoch || 0,
      region,
      modules: { ...PROFILES[overrideProfile].modules },
    };
  }

  return {
    enabled: true,
    whitelisted: false,
    profile: config.profile,
    deviceSlot: config.deviceSlot || 0,
    seedEpoch: config.seedEpoch || 0,
    region,
    modules: { ...config.modules },
  };
}
