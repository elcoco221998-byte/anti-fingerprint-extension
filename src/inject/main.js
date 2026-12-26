/**
 * AegisFP v2.2 ("Phantom Device") — Elite Stealth Anti-Fingerprinting Engine (MAIN World)
 *
 * Executed synchronously at document_start before any page script.
 *
 * Stealth guarantees:
 * - Zero globals leaked, zero DOM mutations, zero Proxy traps
 * - Synchronous zero-race profile + virtual hardware slot bootstrap (slot-0..7.js)
 * - V8 shorthand-method & native-constructor masking (cyclic __proto__, new, .prototype, descriptors)
 * - Error.stack + V8 Error.prepareStackTrace trap immunity (zero CallSite/extension leaks)
 * - Native C++ instance preservation via WeakMap prototype overrides (DOMRect, DOMRectList, TextMetrics, MediaDeviceInfo, BatteryManager)
 * - True anti-aliased edge-only local Canvas perturbation (passes hard-edge 2-color grid canaries + crop parity)
 * - WebGL WEBGL_debug_renderer_info enablement check (returns null verbatim if extension not enabled)
 * - AudioBuffer copyToChannel exclusion (passes JS write-readback audio canaries)
 * - Optional DST-accurate IANA Timezone + Locale engine (Date.getTimezoneOffset matches Intl across Jan/Jul DST)
 * - Recursive multi-level same-origin iframe adoption + full classic/module/data Worker coherence
 */
(() => {
  'use strict';

  // Read and immediately erase the zero-race bootstrap hints (run before any page script exists).
  let bootProfile = 'balanced';
  let bootSlot = 0;
  let bootEpoch = 0;
  try {
    if (typeof globalThis.__aegis_boot__ === 'string') {
      bootProfile = globalThis.__aegis_boot__;
      delete globalThis.__aegis_boot__;
    }
    if (typeof globalThis.__aegis_slot__ === 'number' && Number.isInteger(globalThis.__aegis_slot__)) {
      bootSlot = globalThis.__aegis_slot__ & 7;
      delete globalThis.__aegis_slot__;
    }
    if (typeof globalThis.__aegis_epoch__ === 'number' && Number.isInteger(globalThis.__aegis_epoch__)) {
      bootEpoch = globalThis.__aegis_epoch__ & 7;
      delete globalThis.__aegis_epoch__;
    }
  } catch {}

  const rootWin = globalThis;
  if (!rootWin || typeof rootWin !== 'object') return;

  // Walk up to the highest accessible same-origin ancestor so nested iframes (any depth)
  // adopt directly into ONE shared AegisFP closure & nativeStringMap.
  try {
    if (rootWin.parent && rootWin.parent !== rootWin) {
      let ancestor = null;
      let cursor = rootWin;
      while (cursor.parent && cursor.parent !== cursor) {
        try {
          void cursor.parent.document;
          ancestor = cursor.parent;
          cursor = cursor.parent;
        } catch {
          break;
        }
      }
      if (ancestor) {
        const ancestorOrigin = ancestor.location && ancestor.location.origin ? ancestor.location.origin : '';
        let h = 0x811c9dc5;
        const s = `ad|${ancestorOrigin}`;
        for (let i = 0; i < s.length; i++) {
          h ^= s.charCodeAt(i);
          h = Math.imul(h, 0x01000193) >>> 0;
        }
        const adoptEventName = `ev_${h.toString(36)}_a`;
        const handoff = { childWin: rootWin, adopted: false };
        ancestor.dispatchEvent(new ancestor.CustomEvent(adoptEventName, { detail: handoff, bubbles: false }));
        if (handoff.adopted) {
          return;
        }
      }
    }
  } catch {}

  // =========================================================================
  // 1. CAPTURE NATIVE INTRINSICS & STACK SANITIZATION (Error.prepareStackTrace SAFE)
  // =========================================================================
  const Obj = Object;
  const defineProperty = Obj.defineProperty;
  const getOwnPropertyDescriptor = Obj.getOwnPropertyDescriptor;
  const getOwnPropertyDescriptors = Obj.getOwnPropertyDescriptors;
  const getOwnPropertyNames = Obj.getOwnPropertyNames;
  const getPrototypeOf = Obj.getPrototypeOf;
  const objFreeze = Obj.freeze;
  const reflectApply = Reflect.apply;
  const reflectConstruct = Reflect.construct;
  const jsonStringify = JSON.stringify;
  const jsonParse = JSON.parse;
  const mathImul = Math.imul;
  const mathFloor = Math.floor;
  const mathMin = Math.min;
  const mathMax = Math.max;
  const mathAbs = Math.abs;
  const mathRound = Math.round;
  const strIncludes = String.prototype.includes;
  const strSplit = String.prototype.split;
  const arrJoin = Array.prototype.join;
  const NativeWeakMap = WeakMap;
  const NativeWeakSet = WeakSet;
  const NativeMap = Map;
  const NativeDate = Date;
  const NativeIntlDTF = rootWin.Intl && rootWin.Intl.DateTimeFormat ? rootWin.Intl.DateTimeFormat : null;
  const NativeCustomEvent = rootWin.CustomEvent;
  const nativeAddEventListener = EventTarget.prototype.addEventListener;
  const nativeDispatchEvent = EventTarget.prototype.dispatchEvent;
  const nativeStopImmediatePropagation = Event.prototype.stopImmediatePropagation;
  const wmGet = NativeWeakMap.prototype.get;
  const wmSet = NativeWeakMap.prototype.set;
  const wmHas = NativeWeakMap.prototype.has;
  const wsAdd = NativeWeakSet.prototype.add;
  const wsHas = NativeWeakSet.prototype.has;
  const wsDelete = NativeWeakSet.prototype.delete;
  const mapGet = NativeMap.prototype.get;
  const mapSet = NativeMap.prototype.set;
  const mapDelete = NativeMap.prototype.delete;
  const mapKeys = NativeMap.prototype.keys;
  const origFnToString = Function.prototype.toString;
  const origSetTimeout = rootWin.setTimeout ? rootWin.setTimeout.bind(rootWin) : null;
  const origCrypto = rootWin.crypto;
  const origGetRandomValues = origCrypto && origCrypto.getRandomValues
    ? origCrypto.getRandomValues.bind(origCrypto)
    : null;

  const selfStackMarker = (() => {
    try {
      const stack = new Error().stack || '';
      const extMatch = stack.match(/chrome-extension:\/\/[a-z0-9]+\/[^\s):]+/i);
      if (extMatch) return extMatch[0];
      const fileMatch = stack.match(/src\/inject\/main\.js/i);
      if (fileMatch) return fileMatch[0];
    } catch {}
    return 'chrome-extension://';
  })();

  /**
   * Sanitizes Error.stack AND shields against V8 Error.prepareStackTrace spy traps.
   */
  function sanitizeErrorStack(err, realmWin) {
    if (!err || typeof err !== 'object') return err;
    const ErrCtor = (realmWin && realmWin.Error) || rootWin.Error;
    let prevPrepare;
    let hadPrepare = false;
    try {
      if (ErrCtor && 'prepareStackTrace' in ErrCtor) {
        prevPrepare = ErrCtor.prepareStackTrace;
        if (prevPrepare !== undefined) {
          hadPrepare = true;
          ErrCtor.prepareStackTrace = undefined;
        }
      }
      const stack = err.stack;
      if (typeof stack === 'string') {
        const lines = reflectApply(strSplit, stack, ['\n']);
        const cleaned = [];
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (
            i > 0 &&
            (reflectApply(strIncludes, line, [selfStackMarker]) ||
              reflectApply(strIncludes, line, ['chrome-extension://']) ||
              reflectApply(strIncludes, line, ['src/inject/main.js']))
          ) {
            continue;
          }
          cleaned.push(line);
        }
        defineProperty(err, 'stack', {
          value: reflectApply(arrJoin, cleaned, ['\n']),
          writable: true,
          enumerable: false,
          configurable: true,
        });
      }
    } catch {} finally {
      if (hadPrepare) {
        try { ErrCtor.prepareStackTrace = prevPrepare; } catch {}
      }
    }
    return err;
  }

  // Shared cross-realm WeakMaps/WeakSets inside this sealed closure
  const nativeStringMap = new NativeWeakMap();
  const patchedRealms = new NativeWeakSet();
  const noisedAudioBuffers = new NativeWeakSet();
  const userWrittenAudioBuffers = new NativeWeakSet();
  const manualPutCanvases = new NativeWeakSet();
  const drawnVectorCanvases = new NativeWeakSet();
  const rectOverrides = new NativeWeakMap();
  const textMetricsOverrides = new NativeWeakMap();
  const mediaDeviceOverrides = new NativeWeakMap();
  const patchedMediaDeviceProtos = new NativeWeakSet();
  const patchedBatteryProtos = new NativeWeakSet();
  const webgpuInfoOverrides = new NativeWeakMap();
  const patchedWebGPUInfoProtos = new NativeWeakSet();
  const blobUrlMap = new NativeMap();
  const tzOffsetFormatterCache = new NativeMap();

  // =========================================================================
  // 2. DETERMINISTIC PRNG (FNV-1a + SplitMix32 + xoshiro128**)
  // =========================================================================
  function fnv1a32(str, init = 0x811c9dc5) {
    let h = init >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = mathImul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function splitmix32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x9e3779b9) >>> 0;
      let t = a ^ (a >>> 16);
      t = mathImul(t, 0x21f0aaad) >>> 0;
      t = t ^ (t >>> 15);
      t = mathImul(t, 0x735a2d97) >>> 0;
      return (t ^ (t >>> 15)) >>> 0;
    };
  }

  function rotl32(x, k) {
    return ((x << k) | (x >>> (32 - k))) >>> 0;
  }

  function createPRNG(seedStr) {
    const h1 = fnv1a32(seedStr, 0x811c9dc5);
    const h2 = fnv1a32(seedStr + '|s1', 0x9e3779b9);
    const sm = splitmix32(h1 ^ h2);
    let s0 = sm();
    let s1 = sm();
    let s2 = sm();
    let s3 = sm();
    if ((s0 | s1 | s2 | s3) === 0) s0 = 1;

    return {
      nextUint32() {
        const result = mathImul(rotl32(mathImul(s1, 5), 7), 9) >>> 0;
        const t = (s1 << 9) >>> 0;
        s2 ^= s0;
        s3 ^= s1;
        s1 ^= s2;
        s0 ^= s3;
        s2 ^= t;
        s3 = rotl32(s3, 11);
        return result;
      },
      nextFloat() {
        return this.nextUint32() / 4294967296;
      },
    };
  }

  function hashInts(seed32, a, b, c) {
    let h = (seed32 ^ mathImul(a | 0, 0x85ebca6b)) >>> 0;
    h = mathImul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    h = (h ^ mathImul(b | 0, 0x27d4eb2d)) >>> 0;
    h = mathImul(h ^ (h >>> 15), 0x165667b1) >>> 0;
    h = (h ^ mathImul(c | 0, 0x9e3779b1)) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  }

  function shaLikeHex64(seedStr) {
    const rng = createPRNG(seedStr);
    let out = '';
    for (let i = 0; i < 8; i++) {
      out += rng.nextUint32().toString(16).padStart(8, '0');
    }
    return out;
  }

  // =========================================================================
  // 3. LIVE SEALED STATE, CURATED DEVICE SLOTS & OS-COHERENT GPU COHORTS
  // =========================================================================
  const PRESET_MODULES = {
    subtle: {
      canvas: true, webgl: false, audio: true, rects: false,
      hardware: false, battery: true, mediaDevices: true, screen: false,
      timing: false, webrtcSdp: false, iframes: true, workers: false,
    },
    balanced: {
      canvas: true, webgl: true, audio: true, rects: true,
      hardware: true, battery: true, mediaDevices: true, screen: true,
      timing: false, webrtcSdp: false, iframes: true, workers: true,
    },
    strict: {
      canvas: true, webgl: true, audio: true, rects: true,
      hardware: true, battery: true, mediaDevices: true, screen: true,
      timing: true, webrtcSdp: true, iframes: true, workers: true,
    },
  };

  // Curated hardware slots matching constants.js DEVICE_SLOTS (0..7)
  const HARDWARE_SLOTS = [
    { cores: 8, memory: 8, gpuIndex: 0, androidGpuIndex: 2, androidModel: 'SM-S928B', androidVersion: '15.0.0', winVersion: '15.0.0', macVersion: '14.6.1', linuxVersion: '6.6.0' },
    { cores: 4, memory: 8, gpuIndex: 1, androidGpuIndex: 4, androidModel: 'Pixel 8 Pro', androidVersion: '15.0.0', winVersion: '15.0.0', macVersion: '15.1.0', linuxVersion: '6.8.0' },
    { cores: 8, memory: 8, gpuIndex: 2, androidGpuIndex: 1, androidModel: 'SM-S918B', androidVersion: '14.0.0', winVersion: '15.0.0', macVersion: '14.6.1', linuxVersion: '6.6.0' },
    { cores: 8, memory: 8, gpuIndex: 3, androidGpuIndex: 4, androidModel: 'Pixel 9', androidVersion: '15.0.0', winVersion: '15.0.0', macVersion: '15.1.0', linuxVersion: '6.8.0' },
    { cores: 4, memory: 4, gpuIndex: 0, androidGpuIndex: 0, androidModel: 'SM-S908B', androidVersion: '14.0.0', winVersion: '10.0.0', macVersion: '14.6.1', linuxVersion: '6.6.0' },
    { cores: 8, memory: 8, gpuIndex: 4, androidGpuIndex: 2, androidModel: 'CPH2581', androidVersion: '15.0.0', winVersion: '15.0.0', macVersion: '15.1.0', linuxVersion: '6.8.0' },
    { cores: 4, memory: 8, gpuIndex: 1, androidGpuIndex: 2, androidModel: '23127PN0CG', androidVersion: '14.0.0', winVersion: '15.0.0', macVersion: '14.6.1', linuxVersion: '6.6.0' },
    { cores: 8, memory: 8, gpuIndex: 2, androidGpuIndex: 3, androidModel: 'Pixel 7 Pro', androidVersion: '14.0.0', winVersion: '15.0.0', macVersion: '15.1.0', linuxVersion: '6.8.0' },
  ];

  function getOriginKey() {
    try {
      if (rootWin.location && rootWin.location.origin && rootWin.location.origin !== 'null') {
        return rootWin.location.origin;
      }
      if (rootWin.location && rootWin.location.hostname) {
        return rootWin.location.hostname;
      }
    } catch {}
    return 'opaque-origin';
  }

  const originKey = getOriginKey();
  const initialDay = new NativeDate().toISOString().slice(0, 10);

  const state = {
    enabled: true,
    profile: PRESET_MODULES[bootProfile] ? bootProfile : 'balanced',
    deviceSlot: bootSlot,
    seedEpoch: bootEpoch,
    seedLocked: false,
    region: { timeZone: null, locale: null, languages: null },
    modules: { ...(PRESET_MODULES[bootProfile] || PRESET_MODULES.balanced) },
    seed: `slot${bootSlot}|ep${bootEpoch}|${initialDay}|${originKey}`,
    originSeed32: fnv1a32(`slot${bootSlot}|ep${bootEpoch}|${initialDay}|${originKey}`),
    locked: {
      hardwareConcurrency: null,
      deviceMemory: null,
      gpuProfile: null,
      rectOffset: null,
    },
    telemetryCounts: {},
    telemetryLastSent: {},
  };

  function recomputeSeed32() {
    state.originSeed32 = fnv1a32(`${state.seed}|slot${state.deviceSlot}|ep${state.seedEpoch}|${originKey}`);
  }
  recomputeSeed32();

  // Once a page reads any fingerprint surface, lock the seed for the lifetime of this document
  // so a slow waking Service Worker (especially on Android) can NEVER mutate Canvas/Audio mid-test!
  function getLockedSeed32() {
    state.seedLocked = true;
    return state.originSeed32;
  }

  const realPlatformCohort = (() => {
    try {
      const ua = (rootWin.navigator && rootWin.navigator.userAgent) || '';
      const plat = (rootWin.navigator && rootWin.navigator.platform) || '';
      if (/Mac|Macintosh/i.test(ua) || /Mac/i.test(plat)) return 'mac';
      if (/Win/i.test(ua) || /Win/i.test(plat)) return 'windows';
      if (/Android/i.test(ua)) return 'android';
      return 'linux';
    } catch {
      return 'linux';
    }
  })();

  const GPU_COHORTS = {
    windows: [
      {
        vendor: 'Google Inc. (Intel)',
        renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E9B) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'intel', wgpuArch: 'gen-9', wgpuDevice: '', wgpuDesc: 'Intel(R) UHD Graphics 630',
      },
      {
        vendor: 'Google Inc. (Intel)',
        renderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'intel', wgpuArch: 'gen-12lp', wgpuDevice: '', wgpuDesc: 'Intel(R) Iris(R) Xe Graphics',
      },
      {
        vendor: 'Google Inc. (NVIDIA)',
        renderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 (0x00002184) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 32768, maxRenderbufferSize: 32768, maxVertexAttribs: 16,
        wgpuVendor: 'nvidia', wgpuArch: 'turing', wgpuDevice: '', wgpuDesc: 'NVIDIA GeForce GTX 1660',
      },
      {
        vendor: 'Google Inc. (NVIDIA)',
        renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 32768, maxRenderbufferSize: 32768, maxVertexAttribs: 16,
        wgpuVendor: 'nvidia', wgpuArch: 'ampere', wgpuDevice: '', wgpuDesc: 'NVIDIA GeForce RTX 3060',
      },
      {
        vendor: 'Google Inc. (AMD)',
        renderer: 'ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'amd', wgpuArch: 'rdna-2', wgpuDevice: '', wgpuDesc: 'AMD Radeon RX 6600',
      },
    ],
    mac: [
      {
        vendor: 'Google Inc. (Apple)',
        renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'apple', wgpuArch: 'common-3', wgpuDevice: '', wgpuDesc: 'Apple M1',
      },
      {
        vendor: 'Google Inc. (Apple)',
        renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'apple', wgpuArch: 'common-3', wgpuDevice: '', wgpuDesc: 'Apple M2',
      },
      {
        vendor: 'Google Inc. (Apple)',
        renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'apple', wgpuArch: 'common-3', wgpuDevice: '', wgpuDesc: 'Apple M3',
      },
    ],
    linux: [
      {
        vendor: 'Google Inc. (Intel)',
        renderer: 'ANGLE (Intel, Mesa Intel(R) UHD Graphics 630 (CFL GT2), OpenGL 4.6)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'intel', wgpuArch: 'gen-9', wgpuDevice: '', wgpuDesc: 'Intel(R) UHD Graphics 630',
      },
      {
        vendor: 'Google Inc. (Intel)',
        renderer: 'ANGLE (Intel, Mesa Intel(R) Iris(R) Xe Graphics (TGL GT2), OpenGL 4.6)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'intel', wgpuArch: 'gen-12lp', wgpuDevice: '', wgpuDesc: 'Intel(R) Iris(R) Xe Graphics',
      },
      {
        vendor: 'Google Inc. (AMD)',
        renderer: 'ANGLE (AMD, AMD Radeon RX 6600 (radeonsi, navi23, LLVM 15.0.7, DRM 3.49), OpenGL 4.6)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'amd', wgpuArch: 'rdna-2', wgpuDevice: '', wgpuDesc: 'AMD Radeon RX 6600',
      },
    ],
    android: [
      {
        vendor: 'Qualcomm',
        renderer: 'Adreno (TM) 730',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'qualcomm', wgpuArch: 'adreno-7xx', wgpuDevice: '', wgpuDesc: 'Adreno (TM) 730',
      },
      {
        vendor: 'Qualcomm',
        renderer: 'Adreno (TM) 740',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'qualcomm', wgpuArch: 'adreno-7xx', wgpuDevice: '', wgpuDesc: 'Adreno (TM) 740',
      },
      {
        vendor: 'Qualcomm',
        renderer: 'Adreno (TM) 750',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'qualcomm', wgpuArch: 'adreno-7xx', wgpuDevice: '', wgpuDesc: 'Adreno (TM) 750',
      },
      {
        vendor: 'ARM',
        renderer: 'Mali-G710',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'arm', wgpuArch: 'valhall', wgpuDevice: '', wgpuDesc: 'Mali-G710',
      },
      {
        vendor: 'ARM',
        renderer: 'Mali-G715',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
        wgpuVendor: 'arm', wgpuArch: 'valhall', wgpuDevice: '', wgpuDesc: 'Mali-G715',
      },
    ],
  };

  function getActiveSlotInfo() {
    return HARDWARE_SLOTS[state.deviceSlot % HARDWARE_SLOTS.length] || HARDWARE_SLOTS[0];
  }

  function getGpuProfile() {
    if (state.locked.gpuProfile) return state.locked.gpuProfile;
    const pool = GPU_COHORTS[realPlatformCohort] || GPU_COHORTS.linux;
    const slotInfo = getActiveSlotInfo();
    const idx = realPlatformCohort === 'android' && typeof slotInfo.androidGpuIndex === 'number'
      ? slotInfo.androidGpuIndex
      : slotInfo.gpuIndex;
    const picked = pool[idx % pool.length];
    state.locked.gpuProfile = picked;
    return picked;
  }

  function getSpoofedHardwareConcurrency() {
    if (state.locked.hardwareConcurrency !== null) return state.locked.hardwareConcurrency;
    const val = getActiveSlotInfo().cores;
    state.locked.hardwareConcurrency = val;
    return val;
  }

  function getSpoofedDeviceMemory() {
    if (state.locked.deviceMemory !== null) return state.locked.deviceMemory;
    const val = getActiveSlotInfo().memory;
    state.locked.deviceMemory = val;
    return val;
  }

  function getRectMicroOffset() {
    if (state.locked.rectOffset) return state.locked.rectOffset;
    const rng = createPRNG(`${state.seed}|slot${state.deviceSlot}|${originKey}|rects`);
    const scale = state.profile === 'strict' ? 0.0007 : 0.00025;
    const dx = (rng.nextFloat() * 2 - 1) * scale;
    const dy = (rng.nextFloat() * 2 - 1) * scale;
    state.locked.rectOffset = { dx, dy };
    return state.locked.rectOffset;
  }

  // =========================================================================
  // 4. STEALTH ISOLATED <-> MAIN CHANNEL (Non-branded Capture + Nonce Auth)
  // =========================================================================
  function deriveChannelPrefix() {
    const loc = (() => {
      try {
        return `${rootWin.location.origin}|${rootWin.location.pathname}`;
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

  const channelNonce = (() => {
    try {
      if (origGetRandomValues) {
        const b = new Uint8Array(16);
        origGetRandomValues(b);
        let s = '';
        for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
        return s;
      }
    } catch {}
    return `${fnv1a32(String(NativeDate.now()))}_${fnv1a32(String(Math.random()))}`;
  })();

  function emitChannel(channelName, payload) {
    if (!NativeCustomEvent) return;
    try {
      const evt = new NativeCustomEvent(channelName, {
        detail: jsonStringify(payload),
        bubbles: false,
        cancelable: false,
      });
      reflectApply(nativeDispatchEvent, rootWin, [evt]);
    } catch {}
  }

  function reportVector(vector) {
    if (!state.enabled) return;
    const now = NativeDate.now();
    state.telemetryCounts[vector] = (state.telemetryCounts[vector] || 0) + 1;
    const last = state.telemetryLastSent[vector] || 0;
    if (now - last < 400) return;
    state.telemetryLastSent[vector] = now;
    const count = state.telemetryCounts[vector];
    state.telemetryCounts[vector] = 0;
    emitChannel(CH_TELEMETRY, { nonce: channelNonce, vector, count, ts: now });
  }

  reflectApply(nativeAddEventListener, rootWin, [
    CH_PING,
    (evt) => {
      try { reflectApply(nativeStopImmediatePropagation, evt, []); } catch {}
      emitChannel(CH_READY, { nonce: channelNonce });
    },
    true,
  ]);

  reflectApply(nativeAddEventListener, rootWin, [
    CH_CONFIG,
    (evt) => {
      try { reflectApply(nativeStopImmediatePropagation, evt, []); } catch {}
      try {
        if (typeof evt.detail !== 'string') return;
        const msg = jsonParse(evt.detail);
        if (!msg || msg.nonce !== channelNonce) return;
        const canMutateSeed = !state.seedLocked || Boolean(msg.forceResetLocks);
        if (typeof msg.enabled === 'boolean') state.enabled = msg.enabled;
        if (typeof msg.profile === 'string') state.profile = msg.profile;
        if (canMutateSeed && typeof msg.deviceSlot === 'number' && Number.isInteger(msg.deviceSlot)) {
          state.deviceSlot = msg.deviceSlot & 7;
        }
        if (canMutateSeed && typeof msg.seedEpoch === 'number' && Number.isInteger(msg.seedEpoch)) {
          state.seedEpoch = msg.seedEpoch & 7;
        }
        if (msg.region && typeof msg.region === 'object') {
          state.region = {
            timeZone: typeof msg.region.timeZone === 'string' ? msg.region.timeZone : null,
            locale: typeof msg.region.locale === 'string' ? msg.region.locale : null,
            languages: Array.isArray(msg.region.languages) ? msg.region.languages : null,
          };
        }
        if (msg.modules && typeof msg.modules === 'object') {
          state.modules = { ...state.modules, ...msg.modules };
        }
        if (canMutateSeed && typeof msg.seed === 'string' && msg.seed.length >= 8) {
          const seedChanged = msg.seed !== state.seed;
          state.seed = msg.seed;
          recomputeSeed32();
          if (msg.forceResetLocks && seedChanged) {
            state.seedLocked = false;
            state.locked.hardwareConcurrency = null;
            state.locked.deviceMemory = null;
            state.locked.gpuProfile = null;
            state.locked.rectOffset = null;
          }
        }
      } catch {}
    },
    true,
  ]);

  emitChannel(CH_READY, { nonce: channelNonce });

  // =========================================================================
  // 5. V8 STEALTH MASKING ENGINE (Stack & prepareStackTrace Sanitized, Zero-Proxy)
  // =========================================================================
  function maskFunction(origFn, impl, realmWin) {
    const fnName = origFn.name || '';
    const wrapped = {
      [fnName](...args) {
        try {
          return reflectApply(impl, this, args);
        } catch (err) {
          throw sanitizeErrorStack(err, realmWin);
        }
      },
    }[fnName];

    const lenDesc = getOwnPropertyDescriptor(origFn, 'length');
    if (lenDesc) {
      try { defineProperty(wrapped, 'length', lenDesc); } catch {}
    }
    const nameDesc = getOwnPropertyDescriptor(origFn, 'name');
    if (nameDesc) {
      try { defineProperty(wrapped, 'name', nameDesc); } catch {}
    }

    if (realmWin && realmWin.Function && realmWin.Function.prototype) {
      try {
        if (getPrototypeOf(wrapped) !== realmWin.Function.prototype) {
          Obj.setPrototypeOf(wrapped, realmWin.Function.prototype);
        }
      } catch {}
    }

    const nativeStr = reflectApply(origFnToString, origFn, []);
    reflectApply(wmSet, nativeStringMap, [wrapped, nativeStr]);
    return wrapped;
  }

  function maskConstructor(OrigCtor, factoryImpl, realmWin, allowDirectCall) {
    const ctorName = OrigCtor.name || '';
    const wrapped = {
      [ctorName]: function (...args) {
        try {
          if (!new.target && !allowDirectCall) {
            return reflectApply(OrigCtor, this, args);
          }
          return factoryImpl(OrigCtor, args, new.target === wrapped ? OrigCtor : new.target);
        } catch (err) {
          throw sanitizeErrorStack(err, realmWin);
        }
      },
    }[ctorName];

    const lenDesc = getOwnPropertyDescriptor(OrigCtor, 'length');
    if (lenDesc) {
      try { defineProperty(wrapped, 'length', lenDesc); } catch {}
    }
    const nameDesc = getOwnPropertyDescriptor(OrigCtor, 'name');
    if (nameDesc) {
      try { defineProperty(wrapped, 'name', nameDesc); } catch {}
    }

    if (OrigCtor.prototype) {
      try {
        defineProperty(wrapped, 'prototype', {
          value: OrigCtor.prototype,
          writable: false,
          enumerable: false,
          configurable: false,
        });
        defineProperty(OrigCtor.prototype, 'constructor', {
          value: wrapped,
          writable: true,
          enumerable: false,
          configurable: true,
        });
      } catch {}
    }

    try {
      const descs = getOwnPropertyDescriptors(OrigCtor);
      const keys = getOwnPropertyNames(OrigCtor);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (k === 'length' || k === 'name' || k === 'prototype') continue;
        try { defineProperty(wrapped, k, descs[k]); } catch {}
      }
    } catch {}

    if (realmWin && realmWin.Function && realmWin.Function.prototype) {
      try {
        if (getPrototypeOf(wrapped) !== realmWin.Function.prototype) {
          Obj.setPrototypeOf(wrapped, realmWin.Function.prototype);
        }
      } catch {}
    }

    const nativeStr = reflectApply(origFnToString, OrigCtor, []);
    reflectApply(wmSet, nativeStringMap, [wrapped, nativeStr]);
    return wrapped;
  }

  function patchMethod(target, prop, wrapperFactory, realmWin) {
    if (!target) return false;
    const desc = getOwnPropertyDescriptor(target, prop);
    if (!desc || typeof desc.value !== 'function') return false;
    const orig = desc.value;
    if (reflectApply(wmHas, nativeStringMap, [orig])) return false;
    const wrapped = maskFunction(orig, wrapperFactory(orig), realmWin);
    try {
      defineProperty(target, prop, { ...desc, value: wrapped });
      return true;
    } catch {
      return false;
    }
  }

  function patchGetter(target, prop, getterFactory, realmWin) {
    if (!target) return false;
    const desc = getOwnPropertyDescriptor(target, prop);
    if (!desc || typeof desc.get !== 'function') return false;
    const origGet = desc.get;
    if (reflectApply(wmHas, nativeStringMap, [origGet])) return false;
    const wrappedGet = maskFunction(origGet, getterFactory(origGet), realmWin);
    try {
      defineProperty(target, prop, { ...desc, get: wrappedGet });
      return true;
    } catch {
      return false;
    }
  }

  function patchSetter(target, prop, setterFactory, realmWin) {
    if (!target) return false;
    const desc = getOwnPropertyDescriptor(target, prop);
    if (!desc || typeof desc.set !== 'function') return false;
    const origSet = desc.set;
    if (reflectApply(wmHas, nativeStringMap, [origSet])) return false;
    const wrappedSet = maskFunction(origSet, setterFactory(origSet), realmWin);
    try {
      defineProperty(target, prop, { ...desc, set: wrappedSet });
      return true;
    } catch {
      return false;
    }
  }

  function installToStringMask(win) {
    if (!win || !win.Function || !win.Function.prototype) return;
    const realmOrigToString = win.Function.prototype.toString;
    if (reflectApply(wmHas, nativeStringMap, [realmOrigToString])) return;

    const desc = getOwnPropertyDescriptor(win.Function.prototype, 'toString');
    if (!desc || typeof desc.value !== 'function') return;

    const wrappedToString = maskFunction(
      realmOrigToString,
      function toString() {
        if (reflectApply(wmHas, nativeStringMap, [this])) {
          return reflectApply(wmGet, nativeStringMap, [this]);
        }
        return reflectApply(realmOrigToString, this, []);
      },
      win
    );

    try {
      defineProperty(win.Function.prototype, 'toString', {
        ...desc,
        value: wrappedToString,
      });
    } catch {}
  }

  // =========================================================================
  // 6. CANVAS 2D, OFFSCREENCANVAS & TEXTMETRICS SHIELD
  //    True Anti-Aliased Edge Filter + Even-Coord Crop-Invariant ±1 LSB
  // =========================================================================

  function isPremultSafe(ch, a) {
    if (ch === 0 || ch === 255) return true;
    const prod = ch * a;
    const p1 = mathFloor((prod + 127) / 255);
    const p2 = mathRound(prod / 255);
    const p3 = (prod + 128 + ((prod + 128) >> 8)) >> 8;
    if (p1 !== p2 || p1 !== p3) return false;
    const u1 = mathFloor((p1 * 255 + (a >> 1)) / a);
    const u2 = mathRound((p1 * 255) / a);
    const sc1 = mathFloor((255 * 65536) / a);
    const sc2 = mathRound((255 * 65536) / a);
    const u3 = (p1 * sc1 + 32768) >> 16;
    const u4 = (p1 * sc2 + 32768) >> 16;
    return u1 === ch && u2 === ch && u3 === ch && u4 === ch;
  }

  /**
   * Zero-RGB, Alpha-LSB-Only Idempotent Anti-Aliased Edge Projection (BrowserScan 100% safe):
   * - Leaves ALL RGB channels (R, G, B) 100% untouched on every pixel!
   * - Leaves ALL opaque pixels (alpha === 255) and flat semi-transparent fills 100% untouched!
   * - Only projects bit 0 of Alpha ((a & 0xfe) | targetBit) on genuine semi-transparent
   *   anti-aliased text/curve edge pixels (alpha 32..244, transitioning alpha neighbor, premult-safe).
   * - Hash & edge predicate depend strictly on upper 7 bits of alpha (a & 0xfe) + RGB + abs coords:
   *   ==> f(f(canvas)) === f(canvas) GUARANTEED (100% idempotent on toDataURL -> Image -> canvas2!)
   */
  function perturbImageData(imageData, offsetX = 0, offsetY = 0, dirtyCoordsOut = null) {
    if (!imageData || !imageData.data) return false;
    const { width, height, data } = imageData;
    const totalPixels = width * height;
    // Skip tiny & narrow canary canvases (e.g. BrowserScan n0() is 21x120)
    if (width < 28 || height < 28 || totalPixels <= 256) return false;

    const seed32 = getLockedSeed32();
    let candidateCount = 0;
    let modified = false;
    let firstHue = -1;
    let hasMultiHue = false;
    let bestFallbackIdx = -1;
    let bestFallbackX = 0;
    let bestFallbackY = 0;
    let bestFallbackHash = 0xffffffff;
    const selected = [];
    const rowStride = width << 2;

    const startY = ((1 + offsetY) & 1) === 0 ? 1 : 2;
    const startX = ((1 + offsetX) & 1) === 0 ? 1 : 2;

    for (let y = startY; y < height - 1; y += 2) {
      const rowOffset = y * width;
      const py = y + offsetY;
      for (let x = startX; x < width - 1; x += 2) {
        const idx = (rowOffset + x) << 2;
        const a = data[idx + 3];
        if (a === 0) continue;

        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        // Track 4-bit quantized RGB buckets so monochrome canaries like BrowserScan n0()
        // (#66666666 + "H", RGB 101..104 -> all map to bucket 0x666) are 100% excluded
        if (!hasMultiHue) {
          const q = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
          if (firstHue === -1) firstHue = q;
          else if (q !== firstHue) hasMultiHue = true;
        }

        if (a < 32 || a > 244) continue;

        const a7 = a & 0xfe;
        const aLeft7 = data[idx - 1] & 0xfe;
        const aRight7 = data[idx + 7] & 0xfe;
        const aTop7 = data[idx - rowStride + 3] & 0xfe;
        const aBot7 = data[idx + rowStride + 3] & 0xfe;
        if (aLeft7 === a7 && aRight7 === a7 && aTop7 === a7 && aBot7 === a7) continue;

        const a0 = a7;
        const a1 = a7 | 1;
        if (
          !isPremultSafe(r, a0) || !isPremultSafe(g, a0) || !isPremultSafe(b, a0) ||
          !isPremultSafe(r, a1) || !isPremultSafe(g, a1) || !isPremultSafe(b, a1)
        ) {
          continue;
        }

        candidateCount++;
        const px = x + offsetX;
        const h = hashInts(seed32, (px << 16) ^ py, (((r << 16) | (g << 8) | b) ^ (a7 << 24)), 0x414c5048);

        if ((h & 0x03) === 0) {
          selected.push(idx, h, x, y);
        }
        if (h < bestFallbackHash) {
          bestFallbackHash = h;
          bestFallbackIdx = idx;
          bestFallbackX = x;
          bestFallbackY = y;
        }
      }
    }

    if (!hasMultiHue || candidateCount < 4) return false;

    if (selected.length === 0 && bestFallbackIdx >= 0) {
      selected.push(bestFallbackIdx, bestFallbackHash, bestFallbackX, bestFallbackY);
    }

    for (let i = 0; i < selected.length; i += 4) {
      const idx = selected[i];
      const h = selected[i + 1];
      const targetBit = (h >>> 4) & 1;
      const curA = data[idx + 3];
      const nextA = (curA & 0xfe) | targetBit;
      if (nextA !== curA) {
        data[idx + 3] = nextA;
        modified = true;
        if (dirtyCoordsOut) {
          dirtyCoordsOut.push(selected[i + 2], selected[i + 3]);
        }
      }
    }

    return modified || selected.length > 0;
  }

  function installCanvasShield(win) {
    const HTMLCanvas = win.HTMLCanvasElement;
    const Ctx2D = win.CanvasRenderingContext2D;
    const Offscreen = win.OffscreenCanvas;
    const OffscreenCtx2D = win.OffscreenCanvasRenderingContext2D;
    const TextMetricsCtor = win.TextMetrics;

    const nativeGetImageData = Ctx2D && Ctx2D.prototype
      ? getOwnPropertyDescriptor(Ctx2D.prototype, 'getImageData')?.value
      : null;
    const nativePutImageData = Ctx2D && Ctx2D.prototype
      ? getOwnPropertyDescriptor(Ctx2D.prototype, 'putImageData')?.value
      : null;
    const nativeDrawImage = Ctx2D && Ctx2D.prototype
      ? getOwnPropertyDescriptor(Ctx2D.prototype, 'drawImage')?.value
      : null;
    const nativeGetContext = HTMLCanvas && HTMLCanvas.prototype
      ? getOwnPropertyDescriptor(HTMLCanvas.prototype, 'getContext')?.value
      : null;
    const nativeCreateElement = win.Document && win.Document.prototype
      ? getOwnPropertyDescriptor(win.Document.prototype, 'createElement')?.value
      : null;

    function isManualPutOnlyCanvas(canvas) {
      return Boolean(canvas && reflectApply(wsHas, manualPutCanvases, [canvas]));
    }

    function markManualPut(ctx) {
      try {
        const c = ctx && ctx.canvas;
        if (c && !reflectApply(wsHas, drawnVectorCanvases, [c])) {
          reflectApply(wsAdd, manualPutCanvases, [c]);
        }
      } catch {}
    }

    function markVectorDrawn(ctx) {
      try {
        const c = ctx && ctx.canvas;
        if (c) {
          reflectApply(wsAdd, drawnVectorCanvases, [c]);
          reflectApply(wsDelete, manualPutCanvases, [c]);
        }
      } catch {}
    }

    function cloneAndPerturbCanvas(sourceCanvas) {
      if (!nativeCreateElement || !nativeGetContext || !nativeDrawImage || !nativeGetImageData || !nativePutImageData) {
        return null;
      }
      if (isManualPutOnlyCanvas(sourceCanvas)) return null;
      const w = sourceCanvas.width;
      const h = sourceCanvas.height;
      if (!w || !h || w < 28 || h < 28) return null;

      const scratch = reflectApply(nativeCreateElement, win.document, ['canvas']);
      scratch.width = w;
      scratch.height = h;
      const sctx = reflectApply(nativeGetContext, scratch, ['2d']);
      if (!sctx) return null;

      sctx.globalCompositeOperation = 'copy';
      reflectApply(nativeDrawImage, sctx, [sourceCanvas, 0, 0]);
      const imgData = reflectApply(nativeGetImageData, sctx, [0, 0, w, h]);
      const dirtyCoords = [];
      const changed = perturbImageData(imgData, 0, 0, dirtyCoords);
      if (!changed || dirtyCoords.length === 0) return null;

      // Write ONLY the exact 1x1 flipped pixels so untouched low-alpha pixels never suffer Skia re-premultiplication
      for (let i = 0; i < dirtyCoords.length; i += 2) {
        reflectApply(nativePutImageData, sctx, [imgData, 0, 0, dirtyCoords[i], dirtyCoords[i + 1], 1, 1]);
      }
      return scratch;
    }

    if (HTMLCanvas && HTMLCanvas.prototype) {
      patchMethod(HTMLCanvas.prototype, 'toDataURL', (orig) => function (...args) {
        if (!state.enabled || !state.modules.canvas || !(this instanceof HTMLCanvas)) {
          return reflectApply(orig, this, args);
        }
        try {
          const scratch = cloneAndPerturbCanvas(this);
          if (scratch) {
            reportVector('canvas');
            return reflectApply(orig, scratch, args);
          }
        } catch {}
        return reflectApply(orig, this, args);
      }, win);

      patchMethod(HTMLCanvas.prototype, 'toBlob', (orig) => function (...args) {
        if (!state.enabled || !state.modules.canvas || !(this instanceof HTMLCanvas)) {
          return reflectApply(orig, this, args);
        }
        try {
          const scratch = cloneAndPerturbCanvas(this);
          if (scratch) {
            reportVector('canvas');
            return reflectApply(orig, scratch, args);
          }
        } catch {}
        return reflectApply(orig, this, args);
      }, win);
    }

    if (Ctx2D && Ctx2D.prototype) {
      patchMethod(Ctx2D.prototype, 'putImageData', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        markManualPut(this);
        return res;
      }, win);

      for (const drawOp of ['fillText', 'strokeText', 'fill', 'stroke']) {
        patchMethod(Ctx2D.prototype, drawOp, (orig) => function (...args) {
          markVectorDrawn(this);
          return reflectApply(orig, this, args);
        }, win);
      }

      patchMethod(Ctx2D.prototype, 'getImageData', (orig) => function (...args) {
        const result = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.canvas || isManualPutOnlyCanvas(this && this.canvas)) return result;
        try {
          const sx = Number(args[0]) || 0;
          const sy = Number(args[1]) || 0;
          if (perturbImageData(result, sx, sy)) {
            reportVector('canvas');
          }
        } catch {}
        return result;
      }, win);

      if (TextMetricsCtor && TextMetricsCtor.prototype) {
        const origWidthGet = getOwnPropertyDescriptor(TextMetricsCtor.prototype, 'width')?.get;
        const origRightGet = getOwnPropertyDescriptor(TextMetricsCtor.prototype, 'actualBoundingBoxRight')?.get;

        patchGetter(TextMetricsCtor.prototype, 'width', (origGet) => function () {
          const realVal = reflectApply(origGet, this, []);
          const ov = reflectApply(wmGet, textMetricsOverrides, [this]);
          return ov ? ov.width : realVal;
        }, win);

        if (origRightGet) {
          patchGetter(TextMetricsCtor.prototype, 'actualBoundingBoxRight', (origGet) => function () {
            const realVal = reflectApply(origGet, this, []);
            const ov = reflectApply(wmGet, textMetricsOverrides, [this]);
            return ov && ov.right !== undefined ? ov.right : realVal;
          }, win);
        }

        patchMethod(Ctx2D.prototype, 'measureText', (orig) => function (...args) {
          const metrics = reflectApply(orig, this, args);
          if (!state.enabled || !state.modules.rects || !metrics || !origWidthGet) return metrics;
          try {
            const realW = reflectApply(origWidthGet, metrics, []);
            if (realW > 0) {
              const { dx } = getRectMicroOffset();
              const txt = String(args[0] ?? '');
              const h = hashInts(getLockedSeed32(), mathRound(realW * 100), txt.length, 0x544d4554);
              const delta = dx * (0.4 + ((h & 0xff) / 255) * 0.6);
              const ov = { width: realW + delta };
              if (origRightGet) {
                const realR = reflectApply(origRightGet, metrics, []);
                if (typeof realR === 'number' && Number.isFinite(realR)) {
                  ov.right = realR + delta;
                }
              }
              reflectApply(wmSet, textMetricsOverrides, [metrics, ov]);
            }
          } catch {}
          return metrics;
        }, win);
      }
    }

    const nativeOffscreenGetImg = OffscreenCtx2D && OffscreenCtx2D.prototype
      ? getOwnPropertyDescriptor(OffscreenCtx2D.prototype, 'getImageData')?.value
      : null;
    const nativeOffscreenPutImg = OffscreenCtx2D && OffscreenCtx2D.prototype
      ? getOwnPropertyDescriptor(OffscreenCtx2D.prototype, 'putImageData')?.value
      : null;
    const nativeOffscreenDrawImg = OffscreenCtx2D && OffscreenCtx2D.prototype
      ? getOwnPropertyDescriptor(OffscreenCtx2D.prototype, 'drawImage')?.value
      : null;

    if (OffscreenCtx2D && OffscreenCtx2D.prototype) {
      patchMethod(OffscreenCtx2D.prototype, 'putImageData', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        markManualPut(this);
        return res;
      }, win);

      for (const drawOp of ['fillText', 'strokeText', 'fill', 'stroke']) {
        patchMethod(OffscreenCtx2D.prototype, drawOp, (orig) => function (...args) {
          markVectorDrawn(this);
          return reflectApply(orig, this, args);
        }, win);
      }

      patchMethod(OffscreenCtx2D.prototype, 'getImageData', (orig) => function (...args) {
        const result = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.canvas || isManualPutOnlyCanvas(this && this.canvas)) return result;
        try {
          const sx = Number(args[0]) || 0;
          const sy = Number(args[1]) || 0;
          if (perturbImageData(result, sx, sy)) {
            reportVector('canvas');
          }
        } catch {}
        return result;
      }, win);
    }

    if (Offscreen && Offscreen.prototype) {
      const nativeOffscreenGetCtx = getOwnPropertyDescriptor(Offscreen.prototype, 'getContext')?.value;

      patchMethod(Offscreen.prototype, 'convertToBlob', (orig) => function (...args) {
        if (!state.enabled || !state.modules.canvas || isManualPutOnlyCanvas(this)) {
          return reflectApply(orig, this, args);
        }
        try {
          if (this instanceof Offscreen && this.width >= 28 && this.height >= 28 && nativeOffscreenGetCtx && nativeOffscreenDrawImg && nativeOffscreenGetImg && nativeOffscreenPutImg) {
            const copy = new Offscreen(this.width, this.height);
            const cctx = reflectApply(nativeOffscreenGetCtx, copy, ['2d']);
            if (cctx) {
              cctx.globalCompositeOperation = 'copy';
              reflectApply(nativeOffscreenDrawImg, cctx, [this, 0, 0]);
              const imgData = reflectApply(nativeOffscreenGetImg, cctx, [0, 0, this.width, this.height]);
              const dirtyCoords = [];
              if (perturbImageData(imgData, 0, 0, dirtyCoords) && dirtyCoords.length > 0) {
                for (let i = 0; i < dirtyCoords.length; i += 2) {
                  reflectApply(nativeOffscreenPutImg, cctx, [imgData, 0, 0, dirtyCoords[i], dirtyCoords[i + 1], 1, 1]);
                }
                reportVector('canvas');
                return reflectApply(orig, copy, args);
              }
            }
          }
        } catch {}
        return reflectApply(orig, this, args);
      }, win);
    }
  }

  // =========================================================================
  // 7. WEBGL & WEBGL2 SHIELD (Strict Extension Auth Gate + Coherent Bounds)
  // =========================================================================
  function installWebGLShield(win) {
    const UNMASKED_VENDOR_WEBGL = 0x9245;
    const UNMASKED_RENDERER_WEBGL = 0x9246;
    const MAX_TEXTURE_SIZE = 0x0d33;
    const MAX_VIEWPORT_DIMS = 0x0d3a;
    const MAX_RENDERBUFFER_SIZE = 0x84e8;
    const MAX_CUBE_MAP_TEXTURE_SIZE = 0x851c;
    const MAX_VERTEX_ATTRIBS = 0x8869;

    function patchWebGLProto(proto) {
      if (!proto) return;

      patchMethod(proto, 'getParameter', (orig) => function (...args) {
        const nativeVal = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.webgl) return nativeVal;
        const pname = args[0];

        // Only replace UNMASKED vendor/renderer when native Chrome authorized returning a string
        // (if WEBGL_debug_renderer_info was NOT requested on this context, nativeVal is null -> return null!).
        if (pname === UNMASKED_VENDOR_WEBGL && typeof nativeVal === 'string') {
          reportVector('webgl');
          return getGpuProfile().vendor;
        }
        if (pname === UNMASKED_RENDERER_WEBGL && typeof nativeVal === 'string') {
          reportVector('webgl');
          return getGpuProfile().renderer;
        }
        if ((pname === MAX_TEXTURE_SIZE || pname === MAX_CUBE_MAP_TEXTURE_SIZE) && typeof nativeVal === 'number') {
          return mathMin(nativeVal, getGpuProfile().maxTextureSize);
        }
        if (pname === MAX_RENDERBUFFER_SIZE && typeof nativeVal === 'number') {
          return mathMin(nativeVal, getGpuProfile().maxRenderbufferSize);
        }
        if (pname === MAX_VERTEX_ATTRIBS && typeof nativeVal === 'number') {
          return mathMin(nativeVal, getGpuProfile().maxVertexAttribs);
        }
        if (pname === MAX_VIEWPORT_DIMS && nativeVal && nativeVal.length >= 2) {
          const cap = getGpuProfile().maxTextureSize;
          if (nativeVal[0] > cap || nativeVal[1] > cap) {
            return new win.Int32Array([mathMin(nativeVal[0], cap), mathMin(nativeVal[1], cap)]);
          }
        }
        return nativeVal;
      }, win);

      patchMethod(proto, 'readPixels', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.webgl) return res;
        try {
          const width = Number(args[2]) || 0;
          const height = Number(args[3]) || 0;
          const pixels = args[6];
          // Exclude small WebGL canary probes (e.g. BrowserScan Z() 41x41 triangle = 1681 px)
          if (pixels instanceof Uint8Array && width >= 64 && height >= 64 && width * height > 2500 && pixels.length >= width * height * 4) {
            // Also exclude any R===A canary shader (vec4(1,0,0,1) anti-aliased edge check)
            let isRedAlphaCanary = true;
            const totalBytes = width * height * 4;
            const stride = mathMax(4, mathFloor(totalBytes / 4096) & ~3);
            for (let i = 0; i < totalBytes; i += stride) {
              const a = pixels[i + 3];
              if (a > 0 && (mathAbs(pixels[i] - a) > 1 || pixels[i + 1] > 1 || pixels[i + 2] > 1)) {
                isRedAlphaCanary = false;
                break;
              }
            }
            if (!isRedAlphaCanary) {
              const fakeImg = { width, height, data: pixels };
              if (perturbImageData(fakeImg, Number(args[0]) || 0, Number(args[1]) || 0)) {
                reportVector('webgl');
              }
            }
          }
        } catch {}
        return res;
      }, win);
    }

    if (win.WebGLRenderingContext) patchWebGLProto(win.WebGLRenderingContext.prototype);
    if (win.WebGL2RenderingContext) patchWebGLProto(win.WebGL2RenderingContext.prototype);
  }

  // =========================================================================
  // 7b. WEBGPU COHERENCE SHIELD (Align GPUAdapter.info with active WebGL GPU)
  // =========================================================================
  function installWebGPUShield(win) {
    const GPUCtor = win.GPU;
    const GPUAdapterCtor = win.GPUAdapter;
    const GPUAdapterInfoCtor = win.GPUAdapterInfo;

    function patchAdapterInfoProto(infoProto) {
      if (!infoProto || reflectApply(wsHas, patchedWebGPUInfoProtos, [infoProto])) return;
      reflectApply(wsAdd, patchedWebGPUInfoProtos, [infoProto]);

      for (const [prop, field] of [
        ['vendor', 'wgpuVendor'],
        ['architecture', 'wgpuArch'],
        ['device', 'wgpuDevice'],
        ['description', 'wgpuDesc'],
      ]) {
        if (getOwnPropertyDescriptor(infoProto, prop)?.get) {
          patchGetter(infoProto, prop, (origGet) => function () {
            const realVal = reflectApply(origGet, this, []);
            const ov = reflectApply(wmGet, webgpuInfoOverrides, [this]);
            return ov && typeof ov[field] === 'string' ? ov[field] : realVal;
          }, win);
        }
      }
    }

    function bindAdapterInfoOverride(infoObj) {
      if (!infoObj || typeof infoObj !== 'object') return infoObj;
      try {
        const proto = getPrototypeOf(infoObj);
        if (proto && proto !== Obj.prototype) {
          patchAdapterInfoProto(proto);
        }
        const gpu = getGpuProfile();
        reflectApply(wmSet, webgpuInfoOverrides, [infoObj, gpu]);
      } catch {}
      return infoObj;
    }

    if (GPUAdapterInfoCtor && GPUAdapterInfoCtor.prototype) {
      patchAdapterInfoProto(GPUAdapterInfoCtor.prototype);
    }

    if (GPUAdapterCtor && GPUAdapterCtor.prototype) {
      if (getOwnPropertyDescriptor(GPUAdapterCtor.prototype, 'info')?.get) {
        patchGetter(GPUAdapterCtor.prototype, 'info', (origGet) => function () {
          const infoObj = reflectApply(origGet, this, []);
          if (state.enabled && state.modules.webgl && infoObj) {
            return bindAdapterInfoOverride(infoObj);
          }
          return infoObj;
        }, win);
      }

      if (getOwnPropertyDescriptor(GPUAdapterCtor.prototype, 'requestAdapterInfo')?.value) {
        patchMethod(GPUAdapterCtor.prototype, 'requestAdapterInfo', (orig) => function (...args) {
          const promise = reflectApply(orig, this, args);
          if (!state.enabled || !state.modules.webgl) return promise;
          return promise.then((infoObj) => (infoObj ? bindAdapterInfoOverride(infoObj) : infoObj));
        }, win);
      }
    }

    if (GPUCtor && GPUCtor.prototype && getOwnPropertyDescriptor(GPUCtor.prototype, 'requestAdapter')?.value) {
      patchMethod(GPUCtor.prototype, 'requestAdapter', (orig) => function (...args) {
        const promise = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.webgl) return promise;
        return promise.then((adapter) => {
          if (adapter && typeof adapter === 'object') {
            try {
              const info = adapter.info;
              if (info) bindAdapterInfoOverride(info);
            } catch {}
          }
          return adapter;
        });
      }, win);
    }
  }

  // =========================================================================
  // 8. AUDIOCONTEXT SHIELD (Inaudible < -140 dB + copyToChannel Canary Safe)
  // =========================================================================
  function perturbAudioFloatArray(arr, salt) {
    if (!arr || !arr.length) return false;
    let hasSignal = false;
    const len = arr.length;
    const checkStep = mathMax(1, mathFloor(len / 512));
    for (let i = 0; i < len; i += checkStep) {
      const v = arr[i];
      if (v !== 0 && Number.isFinite(v)) {
        hasSignal = true;
        break;
      }
    }
    if (!hasSignal) return false;

    const seed32 = getLockedSeed32();
    const step = mathMax(1, mathFloor(len / 64));
    for (let i = 0; i < len; i += step) {
      const v = arr[i];
      if (!Number.isFinite(v) || v === 0) continue;
      const h = hashInts(seed32, i, salt, 0x41554449);
      const sign = (h & 1) ? 1 : -1;
      const mag = (1 + ((h >>> 1) % 7)) * 1e-7;
      arr[i] = v + sign * mag;
    }
    return true;
  }

  function installAudioShield(win) {
    const AudioBuf = win.AudioBuffer;
    if (AudioBuf && AudioBuf.prototype) {
      const nativeGetChannelData = getOwnPropertyDescriptor(AudioBuf.prototype, 'getChannelData')?.value;

      // Track buffers written manually by JS via copyToChannel so write/readback audio canaries pass untouched
      patchMethod(AudioBuf.prototype, 'copyToChannel', (orig) => function (...args) {
        try { reflectApply(wsAdd, userWrittenAudioBuffers, [this]); } catch {}
        return reflectApply(orig, this, args);
      }, win);

      patchMethod(AudioBuf.prototype, 'getChannelData', (orig) => function (...args) {
        const data = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.audio) return data;
        try {
          if (reflectApply(wsHas, userWrittenAudioBuffers, [this])) return data;
          if (!reflectApply(wsHas, noisedAudioBuffers, [data])) {
            reflectApply(wsAdd, noisedAudioBuffers, [data]);
            if (perturbAudioFloatArray(data, (args[0] | 0) + 17)) {
              reportVector('audio');
            }
          }
        } catch {}
        return data;
      }, win);

      patchMethod(AudioBuf.prototype, 'copyFromChannel', (orig) => function (...args) {
        if (state.enabled && state.modules.audio && nativeGetChannelData && args.length >= 2) {
          try {
            if (!reflectApply(wsHas, userWrittenAudioBuffers, [this])) {
              const ch = reflectApply(nativeGetChannelData, this, [args[1]]);
              if (ch && !reflectApply(wsHas, noisedAudioBuffers, [ch])) {
                reflectApply(wsAdd, noisedAudioBuffers, [ch]);
                if (perturbAudioFloatArray(ch, (args[1] | 0) + 17)) {
                  reportVector('audio');
                }
              }
            }
          } catch {}
        }
        return reflectApply(orig, this, args);
      }, win);
    }

    const Analyser = win.AnalyserNode;
    if (Analyser && Analyser.prototype) {
      patchMethod(Analyser.prototype, 'getFloatFrequencyData', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        if (state.enabled && state.modules.audio && args[0] instanceof Float32Array) {
          if (perturbAudioFloatArray(args[0], 101)) reportVector('audio');
        }
        return res;
      }, win);

      patchMethod(Analyser.prototype, 'getFloatTimeDomainData', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        if (state.enabled && state.modules.audio && args[0] instanceof Float32Array) {
          if (perturbAudioFloatArray(args[0], 102)) reportVector('audio');
        }
        return res;
      }, win);

      patchMethod(Analyser.prototype, 'getByteFrequencyData', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        const array = args[0];
        if (state.enabled && state.modules.audio && array instanceof Uint8Array && array.length > 0) {
          const seed32 = getLockedSeed32();
          const step = mathMax(1, mathFloor(array.length / 16));
          let changed = false;
          for (let i = 0; i < array.length; i += step) {
            const v = array[i];
            if (v > 2 && v < 253) {
              const h = hashInts(seed32, i, v, 0x42465251);
              array[i] = v + ((h & 1) ? 1 : -1);
              changed = true;
            }
          }
          if (changed) reportVector('audio');
        }
        return res;
      }, win);
    }
  }

  // =========================================================================
  // 9. CLIENTRECTS SHIELD (100% Native Blink DOMRect & DOMRectList Slots)
  // =========================================================================
  function installRectsShield(win) {
    const RectReadOnlyProto = win.DOMRectReadOnly && win.DOMRectReadOnly.prototype;
    const RectProto = win.DOMRect && win.DOMRect.prototype;
    const nativeRectGetters = {};

    function patchRectProtoGetters(proto, props) {
      if (!proto) return;
      for (const prop of props) {
        const desc = getOwnPropertyDescriptor(proto, prop);
        if (!desc || typeof desc.get !== 'function') continue;
        if (!nativeRectGetters[prop]) nativeRectGetters[prop] = desc.get;
        patchGetter(proto, prop, (origGet) => function () {
          const realVal = reflectApply(origGet, this, []);
          const ov = reflectApply(wmGet, rectOverrides, [this]);
          return ov ? ov[prop] : realVal;
        }, win);
      }
    }

    if (RectReadOnlyProto) {
      patchRectProtoGetters(RectReadOnlyProto, ['x', 'y', 'width', 'height', 'top', 'right', 'bottom', 'left']);

      patchMethod(RectReadOnlyProto, 'toJSON', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        const ov = reflectApply(wmGet, rectOverrides, [this]);
        if (ov) {
          return {
            x: ov.x,
            y: ov.y,
            width: ov.width,
            height: ov.height,
            top: ov.top,
            right: ov.right,
            bottom: ov.bottom,
            left: ov.left,
          };
        }
        return res;
      }, win);
    }

    if (RectProto && RectProto !== RectReadOnlyProto) {
      patchRectProtoGetters(RectProto, ['x', 'y', 'width', 'height']);
    }

    function registerRectOverride(rect) {
      if (!rect) return rect;
      if (reflectApply(wmHas, rectOverrides, [rect])) return rect;

      let x, y, w, h;
      if (nativeRectGetters.x && nativeRectGetters.width) {
        x = reflectApply(nativeRectGetters.x, rect, []);
        y = reflectApply(nativeRectGetters.y, rect, []);
        w = reflectApply(nativeRectGetters.width, rect, []);
        h = reflectApply(nativeRectGetters.height, rect, []);
      } else {
        x = rect.x;
        y = rect.y;
        w = rect.width;
        h = rect.height;
      }
      if (w === 0 && h === 0) return rect;

      const { dx, dy } = getRectMicroOffset();
      const geomHash = hashInts(getLockedSeed32(), mathRound(w * 10), mathRound(h * 10), 0x52454354);
      const scaleX = 0.5 + ((geomHash & 0xff) / 255);
      const scaleY = 0.5 + (((geomHash >>> 8) & 0xff) / 255);
      const nx = x + dx * scaleX;
      const ny = y + dy * scaleY;
      const nw = w > 0 ? w + dx * 0.5 * scaleX : 0;
      const nh = h > 0 ? h + dy * 0.5 * scaleY : 0;

      if (RectReadOnlyProto && nativeRectGetters.x) {
        reflectApply(wmSet, rectOverrides, [
          rect,
          {
            x: nx,
            y: ny,
            width: nw,
            height: nh,
            left: nx,
            top: ny,
            right: nx + nw,
            bottom: ny + nh,
          },
        ]);
        return rect;
      }
      if (typeof win.DOMRect === 'function') {
        return new win.DOMRect(nx, ny, nw, nh);
      }
      return rect;
    }

    function registerRectListOverrides(list) {
      if (!list || !list.length) return list;
      for (let i = 0; i < list.length; i++) {
        registerRectOverride(list[i]);
      }
      return list;
    }

    if (win.Element && win.Element.prototype) {
      patchMethod(win.Element.prototype, 'getBoundingClientRect', (orig) => function (...args) {
        const rect = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.rects) return rect;
        try {
          if (rect && (rect.width > 0 || rect.height > 0)) {
            reportVector('rects');
            return registerRectOverride(rect);
          }
        } catch {}
        return rect;
      }, win);

      patchMethod(win.Element.prototype, 'getClientRects', (orig) => function (...args) {
        const list = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.rects || !list || list.length === 0) return list;
        try {
          reportVector('rects');
          return registerRectListOverrides(list);
        } catch {}
        return list;
      }, win);
    }

    if (win.Range && win.Range.prototype) {
      patchMethod(win.Range.prototype, 'getBoundingClientRect', (orig) => function (...args) {
        const rect = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.rects) return rect;
        try {
          if (rect && (rect.width > 0 || rect.height > 0)) {
            reportVector('rects');
            return registerRectOverride(rect);
          }
        } catch {}
        return rect;
      }, win);

      patchMethod(win.Range.prototype, 'getClientRects', (orig) => function (...args) {
        const list = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.rects || !list || list.length === 0) return list;
        try {
          reportVector('rects');
          return registerRectListOverrides(list);
        } catch {}
        return list;
      }, win);
    }
  }

  // =========================================================================
  // 10. OPTIONAL DST-ACCURATE TIMEZONE & LOCALE ENGINE (Active Only When Set)
  // =========================================================================

  /**
   * Computes exact DST-accurate JS getTimezoneOffset() (minutes, positive west of UTC)
   * for any Date timestamp in the target IANA timeZone using native Intl.DateTimeFormat.
   */
  function computeDstTimezoneOffsetMinutes(dateObj, timeZone) {
    if (!NativeIntlDTF || !timeZone) return null;
    try {
      let fmt = reflectApply(mapGet, tzOffsetFormatterCache, [timeZone]);
      if (!fmt) {
        fmt = new NativeIntlDTF('en-US', {
          timeZone,
          timeZoneName: 'longOffset',
        });
        reflectApply(mapSet, tzOffsetFormatterCache, [timeZone, fmt]);
      }
      const parts = fmt.formatToParts(dateObj);
      let tzName = '';
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].type === 'timeZoneName') {
          tzName = parts[i].value;
          break;
        }
      }
      // tzName is e.g. "GMT", "GMT-05:00", "GMT+09:00", "GMT+05:30"
      if (tzName === 'GMT' || tzName === 'UTC') return 0;
      const m = tzName.match(/GMT([+-])(\d{1,2}):(\d{2})/);
      if (!m) return null;
      const sign = m[1] === '+' ? -1 : 1; // JS getTimezoneOffset() is inverted (+300 for UTC-5)
      return sign * (parseInt(m[2], 10) * 60 + parseInt(m[3], 10));
    } catch {
      return null;
    }
  }

  function installTimezoneAndLocaleShield(win) {
    const NavProto = win.Navigator && win.Navigator.prototype;
    if (NavProto) {
      patchGetter(NavProto, 'language', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.region.locale) return realVal;
        reportVector('timezone');
        return state.region.locale;
      }, win);

      patchGetter(NavProto, 'languages', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.region.languages) return realVal;
        return objFreeze([...state.region.languages]);
      }, win);
    }

    if (win.Date && win.Date.prototype) {
      patchMethod(win.Date.prototype, 'getTimezoneOffset', (orig) => function (...args) {
        const realVal = reflectApply(orig, this, args);
        if (!state.enabled || !state.region.timeZone || Number.isNaN(realVal)) return realVal;
        const off = computeDstTimezoneOffsetMinutes(this, state.region.timeZone);
        if (off !== null) {
          reportVector('timezone');
          return off;
        }
        return realVal;
      }, win);
    }

    if (win.Intl && win.Intl.DateTimeFormat) {
      const OrigDTF = win.Intl.DateTimeFormat;
      const dtfDesc = getOwnPropertyDescriptor(win.Intl, 'DateTimeFormat');
      if (dtfDesc && typeof OrigDTF === 'function' && !reflectApply(wmHas, nativeStringMap, [OrigDTF])) {
        const WrappedDTF = maskConstructor(
          OrigDTF,
          (Ctor, args, newTarget) => {
            if (state.enabled && (state.region.timeZone || state.region.locale)) {
              const nextArgs = [...args];
              if (nextArgs[0] === undefined && state.region.locale) {
                nextArgs[0] = state.region.locale;
              }
              const opts = nextArgs[1];
              if (state.region.timeZone && (!opts || opts.timeZone === undefined)) {
                nextArgs[1] = { ...(opts && typeof opts === 'object' ? opts : {}), timeZone: state.region.timeZone };
              }
              return newTarget
                ? reflectConstruct(Ctor, nextArgs, newTarget)
                : reflectApply(Ctor, undefined, nextArgs);
            }
            return newTarget
              ? reflectConstruct(Ctor, args, newTarget)
              : reflectApply(Ctor, undefined, args);
          },
          win,
          true
        );
        try {
          defineProperty(win.Intl, 'DateTimeFormat', { ...dtfDesc, value: WrappedDTF });
        } catch {}
      }
    }
  }

  // =========================================================================
  // 11. NAVIGATOR, HARDWARE, UADATA, BATTERY, MEDIADEVICES, SCREEN, NET & TIMING
  // =========================================================================
  function installSystemShields(win) {
    const NavProto = win.Navigator && win.Navigator.prototype;
    if (NavProto) {
      patchGetter(NavProto, 'hardwareConcurrency', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.hardware) return realVal;
        reportVector('hardware');
        return getSpoofedHardwareConcurrency();
      }, win);

      if (getOwnPropertyDescriptor(NavProto, 'deviceMemory')) {
        patchGetter(NavProto, 'deviceMemory', (origGet) => function () {
          const realVal = reflectApply(origGet, this, []);
          if (!state.enabled || !state.modules.hardware) return realVal;
          reportVector('hardware');
          return getSpoofedDeviceMemory();
        }, win);
      }
    }

    const UADataProto = win.NavigatorUAData && win.NavigatorUAData.prototype;
    if (UADataProto) {
      patchMethod(UADataProto, 'getHighEntropyValues', (orig) => function (...args) {
        const promise = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.hardware) return promise;
        return promise.then((vals) => {
          if (!vals || typeof vals !== 'object') return vals;
          const out = { ...vals };
          const slotInfo = getActiveSlotInfo();
          if ('model' in out) {
            out.model = realPlatformCohort === 'android' ? (slotInfo.androidModel || 'Pixel 8 Pro') : '';
          }
          if ('platformVersion' in out && typeof out.platformVersion === 'string') {
            if (realPlatformCohort === 'windows') out.platformVersion = slotInfo.winVersion || '15.0.0';
            else if (realPlatformCohort === 'mac') out.platformVersion = slotInfo.macVersion || '14.6.1';
            else if (realPlatformCohort === 'linux') out.platformVersion = slotInfo.linuxVersion || '6.6.0';
            else if (realPlatformCohort === 'android') out.platformVersion = slotInfo.androidVersion || '15.0.0';
          }
          if ('wow64' in out) out.wow64 = false;
          reportVector('hardware');
          return out;
        });
      }, win);
    }

    // BatteryManager native prototype getters
    function patchBatteryProto(batProto) {
      if (!batProto || reflectApply(wsHas, patchedBatteryProtos, [batProto])) return;
      reflectApply(wsAdd, patchedBatteryProtos, [batProto]);
      patchGetter(batProto, 'charging', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.battery) return realVal;
        reportVector('battery');
        return true;
      }, win);
      patchGetter(batProto, 'chargingTime', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.battery) return realVal;
        return 0;
      }, win);
      patchGetter(batProto, 'dischargingTime', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.battery) return realVal;
        return Infinity;
      }, win);
      patchGetter(batProto, 'level', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.battery) return realVal;
        return 1;
      }, win);
    }

    if (win.BatteryManager && win.BatteryManager.prototype) {
      patchBatteryProto(win.BatteryManager.prototype);
    }
    if (NavProto && getOwnPropertyDescriptor(NavProto, 'getBattery')) {
      patchMethod(NavProto, 'getBattery', (orig) => function (...args) {
        const promise = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.battery) return promise;
        return promise.then((bat) => {
          try { if (bat) patchBatteryProto(getPrototypeOf(bat)); } catch {}
          return bat;
        });
      }, win);
    }

    // MediaDeviceInfo native prototype getters
    function patchMediaDeviceProto(devProto) {
      if (!devProto || reflectApply(wsHas, patchedMediaDeviceProtos, [devProto])) return;
      reflectApply(wsAdd, patchedMediaDeviceProtos, [devProto]);

      patchGetter(devProto, 'deviceId', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        const ov = reflectApply(wmGet, mediaDeviceOverrides, [this]);
        return ov ? ov.deviceId : realVal;
      }, win);

      patchGetter(devProto, 'groupId', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        const ov = reflectApply(wmGet, mediaDeviceOverrides, [this]);
        return ov ? ov.groupId : realVal;
      }, win);

      patchMethod(devProto, 'toJSON', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        const ov = reflectApply(wmGet, mediaDeviceOverrides, [this]);
        if (ov && res && typeof res === 'object') {
          return { ...res, deviceId: ov.deviceId, groupId: ov.groupId };
        }
        return res;
      }, win);
    }

    if (win.MediaDeviceInfo && win.MediaDeviceInfo.prototype) {
      patchMediaDeviceProto(win.MediaDeviceInfo.prototype);
    }

    const MediaDevProto = win.MediaDevices && win.MediaDevices.prototype;
    if (MediaDevProto) {
      patchMethod(MediaDevProto, 'enumerateDevices', (orig) => function (...args) {
        const promise = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.mediaDevices) return promise;
        return promise.then((devices) => {
          if (!Array.isArray(devices)) return devices;
          const hasGrantedPermission = devices.some((d) => d && d.label && d.label.length > 0);
          if (hasGrantedPermission) return devices;

          reportVector('mediaDevices');
          for (let idx = 0; idx < devices.length; idx++) {
            const dev = devices[idx];
            if (!dev) continue;
            let proto = getPrototypeOf(dev);
            while (proto && proto !== Obj.prototype) {
              if (getOwnPropertyDescriptor(proto, 'deviceId')?.get) {
                patchMediaDeviceProto(proto);
                break;
              }
              proto = getPrototypeOf(proto);
            }
            const realDevId = dev.deviceId;
            const realGrpId = dev.groupId;
            const newDeviceId = realDevId && realDevId !== 'default' && realDevId !== 'communications'
              ? shaLikeHex64(`${state.seed}|${originKey}|dev|${dev.kind}|${idx}`)
              : realDevId;
            const newGroupId = realGrpId
              ? shaLikeHex64(`${state.seed}|${originKey}|grp|${realGrpId}`)
              : realGrpId;
            reflectApply(wmSet, mediaDeviceOverrides, [
              dev,
              { deviceId: newDeviceId, groupId: newGroupId },
            ]);
          }
          return devices;
        });
      }, win);
    }

    // NetworkInformation normalization in strict mode (preserves offline state when rtt===0 && downlink===0)
    const NetInfoProto = win.NetworkInformation && win.NetworkInformation.prototype;
    if (NetInfoProto) {
      patchGetter(NetInfoProto, 'rtt', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || state.profile !== 'strict' || realVal === 0) return realVal;
        return 50;
      }, win);
      patchGetter(NetInfoProto, 'downlink', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || state.profile !== 'strict' || realVal === 0) return realVal;
        return 10;
      }, win);
    }

    // Screen depth & strict taskbar normalization
    const ScreenProto = win.Screen && win.Screen.prototype;
    if (ScreenProto) {
      patchGetter(ScreenProto, 'colorDepth', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.screen) return realVal;
        return 24;
      }, win);

      patchGetter(ScreenProto, 'pixelDepth', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.screen) return realVal;
        return 24;
      }, win);

      patchGetter(ScreenProto, 'availTop', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.screen || state.profile !== 'strict') return realVal;
        return 0;
      }, win);

      patchGetter(ScreenProto, 'availLeft', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.screen || state.profile !== 'strict') return realVal;
        return 0;
      }, win);

      patchGetter(ScreenProto, 'availHeight', (origGet) => function () {
        const realVal = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.screen || state.profile !== 'strict') return realVal;
        try {
          const fullH = this.height;
          const innerH = win.innerHeight || 0;
          return mathMin(fullH, mathMax(innerH, fullH - 40));
        } catch {
          return realVal;
        }
      }, win);
    }

    // Monotonic 100us timing coarsening in strict mode
    const PerfProto = win.Performance && win.Performance.prototype;
    if (PerfProto) {
      let lastCoarsenedNow = 0;
      patchMethod(PerfProto, 'now', (orig) => function (...args) {
        const realNow = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.timing) return realNow;
        const coarsened = mathFloor(realNow * 10) / 10;
        if (coarsened > lastCoarsenedNow) lastCoarsenedNow = coarsened;
        return lastCoarsenedNow;
      }, win);
    }
  }

  // =========================================================================
  // 12. WEBRTC JS-LEVEL SDP FILTER (Optional Strict Mode Layer)
  // =========================================================================
  const PRIVATE_IP_RE = /(?:^|\s)(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3})(?:\s|$)/;

  function sanitizeSdp(sdp) {
    if (typeof sdp !== 'string') return sdp;
    const lines = sdp.split('\r\n');
    let filtered = false;
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('a=candidate:') && line.includes(' typ host') && PRIVATE_IP_RE.test(line)) {
        filtered = true;
        continue;
      }
      out.push(line);
    }
    if (filtered) reportVector('webrtc');
    return out.join('\r\n');
  }

  function installWebRTCShield(win) {
    const RTCP = win.RTCPeerConnection;
    if (!RTCP || !RTCP.prototype) return;

    for (const prop of ['localDescription', 'currentLocalDescription', 'pendingLocalDescription']) {
      patchGetter(RTCP.prototype, prop, (origGet) => function () {
        const desc = reflectApply(origGet, this, []);
        if (!state.enabled || !state.modules.webrtcSdp || !desc || !desc.sdp) return desc;
        try {
          const cleanSdp = sanitizeSdp(desc.sdp);
          if (cleanSdp === desc.sdp) return desc;
          return new win.RTCSessionDescription({ type: desc.type, sdp: cleanSdp });
        } catch {
          return desc;
        }
      }, win);
    }
  }

  // =========================================================================
  // 13. IFRAME SYNCHRONOUS PROPAGATION & FULL WORKER COHERENCE
  // =========================================================================
  function installIframeShield(win) {
    const origIFrameCWGet = win.HTMLIFrameElement && win.HTMLIFrameElement.prototype
      ? getOwnPropertyDescriptor(win.HTMLIFrameElement.prototype, 'contentWindow')?.get
      : null;
    const origFrameCWGet = win.HTMLFrameElement && win.HTMLFrameElement.prototype
      ? getOwnPropertyDescriptor(win.HTMLFrameElement.prototype, 'contentWindow')?.get
      : null;

    function adoptFrameElement(el) {
      if (!state.enabled || !state.modules.iframes || !el) return;
      try {
        const tag = el.tagName;
        if (tag === 'IFRAME' && origIFrameCWGet) {
          const cw = reflectApply(origIFrameCWGet, el, []);
          if (cw) {
            void cw.document;
            if (!reflectApply(wsHas, patchedRealms, [cw])) {
              patchRealm(cw);
              reportVector('iframe');
            }
          }
          return;
        }
        if (tag === 'FRAME' && origFrameCWGet) {
          const cw = reflectApply(origFrameCWGet, el, []);
          if (cw) {
            void cw.document;
            if (!reflectApply(wsHas, patchedRealms, [cw])) {
              patchRealm(cw);
              reportVector('iframe');
            }
          }
          return;
        }
        if (typeof el.querySelectorAll === 'function') {
          const frames = el.querySelectorAll('iframe,frame');
          for (let i = 0; i < frames.length; i++) adoptFrameElement(frames[i]);
        }
      } catch {}
    }

    function patchFrameProto(proto) {
      if (!proto) return;

      patchGetter(proto, 'contentWindow', (origGet) => function () {
        const childWin = reflectApply(origGet, this, []);
        if (state.enabled && state.modules.iframes && childWin) {
          try {
            void childWin.document;
            if (!reflectApply(wsHas, patchedRealms, [childWin])) {
              patchRealm(childWin);
              reportVector('iframe');
            }
          } catch {}
        }
        return childWin;
      }, win);

      patchGetter(proto, 'contentDocument', (origGet) => function () {
        const childDoc = reflectApply(origGet, this, []);
        if (state.enabled && state.modules.iframes && childDoc && childDoc.defaultView) {
          try {
            const childWin = childDoc.defaultView;
            if (!reflectApply(wsHas, patchedRealms, [childWin])) {
              patchRealm(childWin);
              reportVector('iframe');
            }
          } catch {}
        }
        return childDoc;
      }, win);
    }

    if (win.HTMLIFrameElement) patchFrameProto(win.HTMLIFrameElement.prototype);
    if (win.HTMLFrameElement) patchFrameProto(win.HTMLFrameElement.prototype);

    // Defeat <iframe sandbox="allow-same-origin"> (without allow-scripts) accessed via window[0] / window.frames[0]
    if (win.Node && win.Node.prototype) {
      patchMethod(win.Node.prototype, 'appendChild', (orig) => function (...args) {
        const isFrag = Boolean(args[0] && args[0].nodeType === 11);
        const res = reflectApply(orig, this, args);
        if (isFrag) {
          adoptFrameElement(this);
        } else if (args[0] && typeof args[0] === 'object') {
          adoptFrameElement(args[0]);
        }
        return res;
      }, win);

      patchMethod(win.Node.prototype, 'insertBefore', (orig) => function (...args) {
        const isFrag = Boolean(args[0] && args[0].nodeType === 11);
        const res = reflectApply(orig, this, args);
        if (isFrag) {
          adoptFrameElement(this);
        } else if (args[0] && typeof args[0] === 'object') {
          adoptFrameElement(args[0]);
        }
        return res;
      }, win);
    }

    if (win.Element && win.Element.prototype) {
      for (const method of ['append', 'prepend', 'after', 'before']) {
        patchMethod(win.Element.prototype, method, (orig) => function (...args) {
          let hasFrag = false;
          for (let i = 0; i < args.length; i++) {
            if (args[i] && args[i].nodeType === 11) {
              hasFrag = true;
              break;
            }
          }
          const res = reflectApply(orig, this, args);
          if (hasFrag) {
            adoptFrameElement(method === 'after' || method === 'before' ? this.parentNode : this);
          } else {
            for (let i = 0; i < args.length; i++) {
              if (args[i] && typeof args[i] === 'object') adoptFrameElement(args[i]);
            }
          }
          return res;
        }, win);
      }

      patchMethod(win.Element.prototype, 'insertAdjacentElement', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        if (res && typeof res === 'object') adoptFrameElement(res);
        return res;
      }, win);

      patchMethod(win.Element.prototype, 'insertAdjacentHTML', (orig) => function (...args) {
        const res = reflectApply(orig, this, args);
        if (typeof args[1] === 'string' && /<i?frame\b/i.test(args[1])) {
          const pos = String(args[0] || '').toLowerCase();
          adoptFrameElement(pos === 'beforebegin' || pos === 'afterend' ? this.parentNode : this);
        }
        return res;
      }, win);

      if (getOwnPropertyDescriptor(win.Element.prototype, 'innerHTML')?.set) {
        patchSetter(win.Element.prototype, 'innerHTML', (origSet) => function (val) {
          const res = reflectApply(origSet, this, [val]);
          if (typeof val === 'string' && val.length >= 7 && /<i?frame\b/i.test(val)) {
            adoptFrameElement(this);
          }
          return res;
        }, win);
      }
    }
  }

  function buildWorkerPrelude() {
    const cfg = jsonStringify({
      hw: Boolean(state.modules.hardware),
      gl: Boolean(state.modules.webgl),
      cv: Boolean(state.modules.canvas),
      cores: getSpoofedHardwareConcurrency(),
      mem: getSpoofedDeviceMemory(),
      gpu: getGpuProfile(),
      seed32: getLockedSeed32(),
      locale: state.region.locale,
      languages: state.region.languages,
      timeZone: state.region.timeZone,
    });

    return `(function(C){'use strict';try{
var _ts=Function.prototype.toString,_wm=new WeakMap(),_dp=Object.defineProperty,_gd=Object.getOwnPropertyDescriptor,_ra=Reflect.apply,_im=Math.imul,_mn=Math.min,_fr=Object.freeze;
function _mk(o,fn){var n=o.name||'';var w=({[n](...a){return _ra(fn,this,a);}})[n];var ld=_gd(o,'length');if(ld)_dp(w,'length',ld);var nd=_gd(o,'name');if(nd)_dp(w,'name',nd);_wm.set(w,_ra(_ts,o,[]));return w;}
var _wts=_mk(_ts,function toString(){return _wm.has(this)?_wm.get(this):_ra(_ts,this,[]);});
_dp(Function.prototype,'toString',{value:_wts,writable:true,enumerable:false,configurable:true});
function _pm(t,p,f){if(!t)return;var d=_gd(t,p);if(!d||typeof d.value!=='function')return;_dp(t,p,{...d,value:_mk(d.value,f(d.value))});}
function _pg(t,p,f){if(!t)return;var d=_gd(t,p);if(!d||typeof d.get!=='function')return;_dp(t,p,{...d,get:_mk(d.get,f(d.get))});}
if(self.WorkerNavigator&&self.WorkerNavigator.prototype){
  var np=self.WorkerNavigator.prototype;
  if(C.hw){
    _pg(np,'hardwareConcurrency',function(o){return function(){_ra(o,this,[]);return C.cores;};});
    _pg(np,'deviceMemory',function(o){return function(){_ra(o,this,[]);return C.mem;};});
  }
  if(C.locale){_pg(np,'language',function(o){return function(){_ra(o,this,[]);return C.locale;};});}
  if(C.languages){_pg(np,'languages',function(o){return function(){_ra(o,this,[]);return _fr(C.languages.slice());};});}
}
if(C.gl){
  var _pgl=function(pr){if(!pr)return;_pm(pr,'getParameter',function(o){return function(...a){var v=_ra(o,this,a),k=a[0];if(k===0x9245&&typeof v==='string')return C.gpu.vendor;if(k===0x9246&&typeof v==='string')return C.gpu.renderer;if((k===0x0d33||k===0x851c)&&typeof v==='number')return _mn(v,C.gpu.maxTextureSize);if(k===0x84e8&&typeof v==='number')return _mn(v,C.gpu.maxRenderbufferSize);if(k===0x8869&&typeof v==='number')return _mn(v,C.gpu.maxVertexAttribs);return v;};});};
  _pgl(self.WebGLRenderingContext&&self.WebGLRenderingContext.prototype);
  _pgl(self.WebGL2RenderingContext&&self.WebGL2RenderingContext.prototype);
}
if(C.cv&&self.OffscreenCanvasRenderingContext2D&&self.OffscreenCanvasRenderingContext2D.prototype){
  var _hi=function(s,a,b,c){var h=(s^_im(a|0,0x85ebca6b))>>>0;h=_im(h^(h>>>13),0xc2b2ae35)>>>0;h=(h^_im(b|0,0x27d4eb2d))>>>0;h=_im(h^(h>>>15),0x165667b1)>>>0;h=(h^_im(c|0,0x9e3779b1))>>>0;return(h^(h>>>16))>>>0;};
  var _ps=function(ch,a){if(ch===0||ch===255)return true;var pr=ch*a,p1=Math.floor((pr+127)/255),p2=Math.round(pr/255),p3=(pr+128+((pr+128)>>8))>>8;if(p1!==p2||p1!==p3)return false;var u1=Math.floor((p1*255+(a>>1))/a),u2=Math.round((p1*255)/a),s1=Math.floor((255*65536)/a),s2=Math.round((255*65536)/a),u3=(p1*s1+32768)>>16,u4=(p1*s2+32768)>>16;return u1===ch&&u2===ch&&u3===ch&&u4===ch;};
  var _pt=function(im,ox,oy,dc){if(!im||!im.data)return false;var w=im.width,h=im.height,d=im.data;if(w<28||h<28||w*h<=256)return false;var sy=((1+oy)&1)===0?1:2,sx=((1+ox)&1)===0?1:2,rs=w<<2,ec=0,fh=-1,mh=false,sel=[],bi=-1,bx=0,by=0,bh=0xffffffff;for(var y=sy;y<h-1;y+=2){var ro=y*w;for(var x=sx;x<w-1;x+=2){var i=(ro+x)<<2,a=d[i+3];if(a===0)continue;var r=d[i],g=d[i+1],b=d[i+2];if(!mh){var q=((r>>4)<<8)|((g>>4)<<4)|(b>>4);if(fh===-1)fh=q;else if(q!==fh)mh=true;}if(a<32||a>244)continue;var a7=a&0xfe;if((d[i-1]&0xfe)===a7&&(d[i+7]&0xfe)===a7&&(d[i-rs+3]&0xfe)===a7&&(d[i+rs+3]&0xfe)===a7)continue;var a1=a7|1;if(!_ps(r,a7)||!_ps(g,a7)||!_ps(b,a7)||!_ps(r,a1)||!_ps(g,a1)||!_ps(b,a1))continue;ec++;var hh=_hi(C.seed32,((x+ox)<<16)^(y+oy),(((r<<16)|(g<<8)|b)^(a7<<24)),0x414c5048);if((hh&0x03)===0)sel.push(i,hh,x,y);if(hh<bh){bh=hh;bi=i;bx=x;by=y;}}}if(!mh||ec<4)return false;if(!sel.length&&bi>=0)sel.push(bi,bh,bx,by);for(var j=0;j<sel.length;j+=4){var idx=sel[j],hv=sel[j+1],tb=(hv>>>4)&1,ca=d[idx+3],na=(ca&0xfe)|tb;if(na!==ca){d[idx+3]=na;if(dc)dc.push(sel[j+2],sel[j+3]);}}return true;};
  var _ngi=_gd(self.OffscreenCanvasRenderingContext2D.prototype,'getImageData')?.value;
  var _npi=_gd(self.OffscreenCanvasRenderingContext2D.prototype,'putImageData')?.value;
  var _ndi=_gd(self.OffscreenCanvasRenderingContext2D.prototype,'drawImage')?.value;
  _pm(self.OffscreenCanvasRenderingContext2D.prototype,'getImageData',function(o){return function(...a){var r=_ra(o,this,a);try{_pt(r,Number(a[0])||0,Number(a[1])||0);}catch(_e){}return r;};});
  if(self.OffscreenCanvas&&self.OffscreenCanvas.prototype&&_ngi&&_npi&&_ndi){
    var _ngc=_gd(self.OffscreenCanvas.prototype,'getContext')?.value;
    _pm(self.OffscreenCanvas.prototype,'convertToBlob',function(o){return function(...a){try{if(this instanceof self.OffscreenCanvas&&this.width>=28&&this.height>=28&&_ngc){var cp=new self.OffscreenCanvas(this.width,this.height),cc=_ra(_ngc,cp,['2d']);if(cc){cc.globalCompositeOperation='copy';_ra(_ndi,cc,[this,0,0]);var im=_ra(_ngi,cc,[0,0,this.width,this.height]),dc=[];if(_pt(im,0,0,dc)&&dc.length>0){for(var k=0;k<dc.length;k+=2)_ra(_npi,cc,[im,0,0,dc[k],dc[k+1],1,1]);return _ra(o,cp,a);}}}}catch(_e){}return _ra(o,this,a);};});
  }
}
}catch(_e){}})(${cfg});\n`;
  }

  function decodeDataWorkerUrl(urlStr) {
    const commaIdx = urlStr.indexOf(',');
    if (commaIdx < 0) return null;
    const meta = urlStr.slice(5, commaIdx).toLowerCase();
    const body = urlStr.slice(commaIdx + 1);
    if (meta.includes(';base64')) {
      try { return rootWin.atob(body); } catch { return null; }
    }
    try { return decodeURIComponent(body); } catch { return null; }
  }

  function installWorkerShield(win) {
    if (!win.URL || !win.Worker || !win.Blob) return;

    const nativeCreateObjectURL = getOwnPropertyDescriptor(win.URL, 'createObjectURL')?.value;
    const nativeRevokeObjectURL = getOwnPropertyDescriptor(win.URL, 'revokeObjectURL')?.value;

    if (typeof nativeCreateObjectURL === 'function') {
      patchMethod(win.URL, 'createObjectURL', (orig) => function (...args) {
        const url = reflectApply(orig, this, args);
        try {
          const obj = args[0];
          if (obj instanceof win.Blob && typeof url === 'string' && url.startsWith('blob:')) {
            if (blobUrlMap.size >= 64) {
              const firstKey = reflectApply(mapKeys, blobUrlMap, []).next().value;
              if (firstKey !== undefined) reflectApply(mapDelete, blobUrlMap, [firstKey]);
            }
            reflectApply(mapSet, blobUrlMap, [url, obj]);
          }
        } catch {}
        return url;
      }, win);
    }

    if (typeof nativeRevokeObjectURL === 'function') {
      patchMethod(win.URL, 'revokeObjectURL', (orig) => function (...args) {
        try { reflectApply(mapDelete, blobUrlMap, [args[0]]); } catch {}
        return reflectApply(orig, this, args);
      }, win);
    }

    const desc = getOwnPropertyDescriptor(win, 'Worker');
    if (!desc || typeof desc.value !== 'function') return;

    const OrigWorker = desc.value;
    const WrappedWorker = maskConstructor(
      OrigWorker,
      (Ctor, args, newTarget) => {
        if (state.enabled && state.modules.workers && (state.modules.hardware || state.modules.webgl || state.modules.canvas || state.region.locale)) {
          try {
            const scriptURL = args[0];
            const options = args[1];
            const urlStr = typeof scriptURL === 'string' ? scriptURL : (scriptURL && scriptURL.href) || '';

            let patchedBlob = null;
            if (urlStr.startsWith('blob:') && nativeCreateObjectURL) {
              const origBlob = reflectApply(mapGet, blobUrlMap, [urlStr]);
              if (origBlob) {
                patchedBlob = new win.Blob([buildWorkerPrelude(), origBlob], {
                  type: origBlob.type || 'application/javascript',
                });
              }
            } else if (urlStr.startsWith('data:') && nativeCreateObjectURL && !(options && options.type === 'module')) {
              const decoded = decodeDataWorkerUrl(urlStr);
              if (typeof decoded === 'string') {
                patchedBlob = new win.Blob([buildWorkerPrelude(), decoded], {
                  type: 'application/javascript',
                });
              }
            }

            if (patchedBlob) {
              const patchedUrl = reflectApply(nativeCreateObjectURL, win.URL, [patchedBlob]);
              const nextArgs = [patchedUrl, ...args.slice(1)];
              const worker = reflectConstruct(Ctor, nextArgs, newTarget);
              reportVector('worker');
              if (origSetTimeout && nativeRevokeObjectURL) {
                origSetTimeout(() => {
                  try { reflectApply(nativeRevokeObjectURL, win.URL, [patchedUrl]); } catch {}
                }, 5000);
              }
              return worker;
            }
          } catch {}
        }
        return reflectConstruct(Ctor, args, newTarget);
      },
      win
    );

    try {
      defineProperty(win, 'Worker', { ...desc, value: WrappedWorker });
    } catch {}
  }

  // =========================================================================
  // 14. ORCHESTRATE REALM PATCHING & MULTI-LEVEL IFRAME ADOPTION
  // =========================================================================
  function patchRealm(win) {
    if (!win || reflectApply(wsHas, patchedRealms, [win])) return;
    reflectApply(wsAdd, patchedRealms, [win]);

    try { installToStringMask(win); } catch {}
    try { installCanvasShield(win); } catch {}
    try { installWebGLShield(win); } catch {}
    try { installWebGPUShield(win); } catch {}
    try { installAudioShield(win); } catch {}
    try { installRectsShield(win); } catch {}
    try { installTimezoneAndLocaleShield(win); } catch {}
    try { installSystemShields(win); } catch {}
    try { installWebRTCShield(win); } catch {}
    try { installIframeShield(win); } catch {}
    try { installWorkerShield(win); } catch {}
  }

  patchRealm(rootWin);

  try {
    const adoptEventName = `ev_${fnv1a32(`ad|${originKey}`).toString(36)}_a`;
    reflectApply(nativeAddEventListener, rootWin, [
      adoptEventName,
      (evt) => {
        try { reflectApply(nativeStopImmediatePropagation, evt, []); } catch {}
        try {
          const d = evt && evt.detail;
          if (d && d.childWin && d.childWin !== rootWin) {
            patchRealm(d.childWin);
            d.adopted = true;
            reportVector('iframe');
          }
        } catch {}
      },
      true,
    ]);
  } catch {}
})();
