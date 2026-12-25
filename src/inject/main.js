/**
 * AegisFP — Stealth Anti-Fingerprinting Engine (MAIN World)
 *
 * Executed synchronously at document_start before any page script.
 * Zero globals leaked, zero DOM mutations, V8-native function masking,
 * deterministic per-origin/session perturbation, synchronous iframe & blob worker coherence.
 */
(() => {
  'use strict';

  // Read and immediately erase the zero-race bootstrap preset hint (runs before any page code).
  let bootProfile = 'balanced';
  try {
    if (typeof globalThis.__aegis_boot__ === 'string') {
      bootProfile = globalThis.__aegis_boot__;
      delete globalThis.__aegis_boot__;
    }
  } catch {}

  const rootWin = globalThis;
  if (!rootWin || typeof rootWin !== 'object') return;

  // Same-origin child frame adoption: hand off child realm to parent's AegisFP closure
  // so parent & all same-origin iframes share ONE nativeStringMap, ONE state, and ZERO double-wrapping.
  try {
    if (rootWin.parent && rootWin.parent !== rootWin) {
      const parentWin = rootWin.parent;
      // Throws SecurityError immediately if cross-origin
      void parentWin.document;
      const parentOrigin = parentWin.location && parentWin.location.origin ? parentWin.location.origin : '';
      let h = 0x811c9dc5;
      const s = `adopt|${parentOrigin}`;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      const adoptEventName = `aeg_ad_${h.toString(36)}`;
      const handoff = { childWin: rootWin, adopted: false };
      parentWin.dispatchEvent(new parentWin.CustomEvent(adoptEventName, { detail: handoff, bubbles: false }));
      if (handoff.adopted) {
        return; // Parent patched this realm synchronously with shared nativeStringMap & state!
      }
    }
  } catch {}

  // =========================================================================
  // 1. CAPTURE NATIVE INTRINSICS (Immune to later page prototype tampering)
  // =========================================================================
  const Obj = Object;
  const defineProperty = Obj.defineProperty;
  const getOwnPropertyDescriptor = Obj.getOwnPropertyDescriptor;
  const getOwnPropertyDescriptors = Obj.getOwnPropertyDescriptors;
  const getOwnPropertyNames = Obj.getOwnPropertyNames;
  const getPrototypeOf = Obj.getPrototypeOf;
  const objCreate = Obj.create;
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
  const NativeWeakMap = WeakMap;
  const NativeWeakSet = WeakSet;
  const NativeMap = Map;
  const NativeCustomEvent = rootWin.CustomEvent;
  const nativeAddEventListener = EventTarget.prototype.addEventListener;
  const nativeDispatchEvent = EventTarget.prototype.dispatchEvent;
  const nativeStopImmediatePropagation = Event.prototype.stopImmediatePropagation;
  const wmGet = NativeWeakMap.prototype.get;
  const wmSet = NativeWeakMap.prototype.set;
  const wmHas = NativeWeakMap.prototype.has;
  const wsAdd = NativeWeakSet.prototype.add;
  const wsHas = NativeWeakSet.prototype.has;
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

  // Shared cross-realm WeakMap mapping wrapped functions -> original native toString() text.
  const nativeStringMap = new NativeWeakMap();
  const patchedRealms = new NativeWeakSet();
  const noisedAudioBuffers = new NativeWeakSet();
  const blobUrlMap = new NativeMap();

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
  // 3. LIVE SEALED STATE & PROFILES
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
  const initialDay = new Date().toISOString().slice(0, 10);

  const state = {
    enabled: true,
    profile: PRESET_MODULES[bootProfile] ? bootProfile : 'balanced',
    modules: { ...(PRESET_MODULES[bootProfile] || PRESET_MODULES.balanced) },
    seed: `boot|${initialDay}|${originKey}`,
    originSeed32: fnv1a32(`boot|${initialDay}|${originKey}`),
    // Sticky-once locks: once page observes a static hardware/GPU property, never mutate it mid-document.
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
    state.originSeed32 = fnv1a32(`${state.seed}|${originKey}`);
  }
  recomputeSeed32();

  // Detect real OS cohort once before any spoofing so WebGL GPU matches real platform.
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
      },
      {
        vendor: 'Google Inc. (Intel)',
        renderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
      {
        vendor: 'Google Inc. (NVIDIA)',
        renderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 (0x00002184) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 32768, maxRenderbufferSize: 32768, maxVertexAttribs: 16,
      },
      {
        vendor: 'Google Inc. (NVIDIA)',
        renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 32768, maxRenderbufferSize: 32768, maxVertexAttribs: 16,
      },
      {
        vendor: 'Google Inc. (AMD)',
        renderer: 'ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
    ],
    mac: [
      {
        vendor: 'Google Inc. (Apple)',
        renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
      {
        vendor: 'Google Inc. (Apple)',
        renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
      {
        vendor: 'Google Inc. (Apple)',
        renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
    ],
    linux: [
      {
        vendor: 'Google Inc. (Intel)',
        renderer: 'ANGLE (Intel, Mesa Intel(R) UHD Graphics 630 (CFL GT2), OpenGL 4.6)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
      {
        vendor: 'Google Inc. (Intel)',
        renderer: 'ANGLE (Intel, Mesa Intel(R) Iris(R) Xe Graphics (TGL GT2), OpenGL 4.6)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
      {
        vendor: 'Google Inc. (AMD)',
        renderer: 'ANGLE (AMD, AMD Radeon RX 6600 (radeonsi, navi23, LLVM 15.0.7, DRM 3.49), OpenGL 4.6)',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
    ],
    android: [
      {
        vendor: 'Qualcomm',
        renderer: 'Adreno (TM) 730',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
      {
        vendor: 'ARM',
        renderer: 'Mali-G710',
        maxTextureSize: 16384, maxRenderbufferSize: 16384, maxVertexAttribs: 16,
      },
    ],
  };

  function getGpuProfile() {
    if (state.locked.gpuProfile) return state.locked.gpuProfile;
    const pool = GPU_COHORTS[realPlatformCohort] || GPU_COHORTS.linux;
    const rng = createPRNG(`${state.seed}|${originKey}|webgl_gpu`);
    const picked = pool[rng.nextUint32() % pool.length];
    state.locked.gpuProfile = picked;
    return picked;
  }

  function getSpoofedHardwareConcurrency() {
    if (state.locked.hardwareConcurrency !== null) return state.locked.hardwareConcurrency;
    const buckets = [4, 8];
    const rng = createPRNG(`${state.seed}|${originKey}|hw_cores`);
    const val = buckets[rng.nextUint32() % buckets.length];
    state.locked.hardwareConcurrency = val;
    return val;
  }

  function getSpoofedDeviceMemory() {
    if (state.locked.deviceMemory !== null) return state.locked.deviceMemory;
    const buckets = [4, 8];
    const rng = createPRNG(`${state.seed}|${originKey}|hw_mem`);
    const val = buckets[rng.nextUint32() % buckets.length];
    state.locked.deviceMemory = val;
    return val;
  }

  function getRectMicroOffset() {
    if (state.locked.rectOffset) return state.locked.rectOffset;
    const rng = createPRNG(`${state.seed}|${originKey}|rects`);
    const scale = state.profile === 'strict' ? 0.0008 : 0.0003;
    const dx = (rng.nextFloat() * 2 - 1) * scale;
    const dy = (rng.nextFloat() * 2 - 1) * scale;
    state.locked.rectOffset = { dx, dy };
    return state.locked.rectOffset;
  }

  // =========================================================================
  // 4. STEALTH ISOLATED <-> MAIN CHANNEL (Capture-phase + Nonce Authenticated)
  // =========================================================================
  function deriveChannelPrefix() {
    const loc = (() => {
      try {
        return `${rootWin.location.origin}|${rootWin.location.pathname}`;
      } catch {
        return 'opaque';
      }
    })();
    return `aeg_${fnv1a32(`ch|${loc}`).toString(36)}`;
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
    return `${fnv1a32(String(Date.now()))}_${fnv1a32(String(Math.random()))}`;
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
    const now = Date.now();
    state.telemetryCounts[vector] = (state.telemetryCounts[vector] || 0) + 1;
    // Throttle high-frequency vectors (e.g., rects/hardware) to avoid IPC overhead
    const last = state.telemetryLastSent[vector] || 0;
    if (now - last < 400) return;
    state.telemetryLastSent[vector] = now;
    const count = state.telemetryCounts[vector];
    state.telemetryCounts[vector] = 0;
    emitChannel(CH_TELEMETRY, { nonce: channelNonce, vector, count, ts: now });
  }

  // Listen for bridge ping & authenticated config updates BEFORE any page script exists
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
        if (typeof msg.enabled === 'boolean') state.enabled = msg.enabled;
        if (typeof msg.profile === 'string') state.profile = msg.profile;
        if (msg.modules && typeof msg.modules === 'object') {
          state.modules = { ...state.modules, ...msg.modules };
        }
        if (typeof msg.seed === 'string' && msg.seed.length >= 8) {
          const seedChanged = msg.seed !== state.seed;
          state.seed = msg.seed;
          recomputeSeed32();
          if (msg.forceResetLocks && seedChanged) {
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

  // Announce readiness immediately in case bridge.js registered first
  emitChannel(CH_READY, { nonce: channelNonce });

  // =========================================================================
  // 5. V8 STEALTH MASKING ENGINE (Passes CreepJS, Prototype & Cycle Checks)
  // =========================================================================

  /**
   * Wrap a non-constructor function (method or getter) using a shorthand method object.
   * Unlike Proxy:
   * - Passes Object.setPrototypeOf(fn, fn) -> throws exact TypeError: Cyclic __proto__ value
   * - Has NO .prototype property
   * - Cannot be called with `new` (throws TypeError: ... is not a constructor)
   * - Exact .name, .length descriptors, and Function.prototype.toString() output
   */
  function maskFunction(origFn, impl, realmWin) {
    const fnName = origFn.name || '';
    const wrapped = {
      [fnName](...args) {
        return reflectApply(impl, this, args);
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

    // Ensure prototype matches target realm's Function.prototype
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

  /**
   * Wrap a constructor cleanly WITHOUT Proxy, preserving instanceof, prototype,
   * static properties, subclassing, and cyclic __proto__ errors.
   */
  function maskConstructor(OrigCtor, factoryImpl, realmWin) {
    const ctorName = OrigCtor.name || '';
    const wrapped = {
      [ctorName]: function (...args) {
        if (!new.target) {
          // Triggers exact native "Please use the 'new' operator" TypeError
          return reflectApply(OrigCtor, this, args);
        }
        return factoryImpl(OrigCtor, args, new.target === wrapped ? OrigCtor : new.target);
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

    // Bind exact original prototype so instanceof and prototype chain match 100%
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

    // Copy static own properties (excluding length, name, prototype)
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
    const wrapped = maskFunction(orig, wrapperFactory(orig), realmWin);
    try {
      defineProperty(target, prop, {
        ...desc,
        value: wrapped,
      });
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
    const wrappedGet = maskFunction(origGet, getterFactory(origGet), realmWin);
    try {
      defineProperty(target, prop, {
        ...desc,
        get: wrappedGet,
      });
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
  // 6. CANVAS 2D & OFFSCREENCANVAS SHIELD (Edge-Aware Deterministic ±1 LSB)
  // =========================================================================

  /**
   * Perturbs ONLY non-uniform anti-aliased edge pixels by ±1 LSB deterministically.
   * - Leaves 1x1 / tiny canary canvases untouched (passes pixel-readback lie checks)
   * - Leaves solid single-color rectangles untouched (passes uniform-fill checks)
   * - Produces identical perturbations for getImageData, toDataURL, and toBlob
   */
  function perturbImageData(imageData, offsetX = 0, offsetY = 0) {
    if (!imageData || !imageData.data) return false;
    const { width, height, data } = imageData;
    const totalPixels = width * height;
    if (width < 5 || height < 5 || totalPixels <= 16) return false;

    // Sample stride to keep 4K canvases under ~1ms
    const strideY = height > 400 ? mathFloor(height / 200) : 1;
    const strideX = width > 400 ? mathFloor(width / 200) : 1;

    const edgeIndices = [];
    const maxCandidates = 256;

    for (let y = 1; y < height - 1; y += strideY) {
      const rowOffset = y * width;
      for (let x = 1; x < width - 1; x += strideX) {
        const idx = (rowOffset + x) << 2;
        const a = data[idx + 3];
        if (a === 0) continue;

        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        // Compare with left and top neighbor to detect anti-aliased edges / gradients
        const leftIdx = idx - 4;
        const topIdx = idx - (width << 2);
        const diffLeft =
          r !== data[leftIdx] ||
          g !== data[leftIdx + 1] ||
          b !== data[leftIdx + 2] ||
          a !== data[leftIdx + 3];
        const diffTop =
          r !== data[topIdx] ||
          g !== data[topIdx + 1] ||
          b !== data[topIdx + 2] ||
          a !== data[topIdx + 3];

        if (diffLeft || diffTop) {
          edgeIndices.push(idx, x + offsetX, y + offsetY);
          if (edgeIndices.length >= maxCandidates * 3) break;
        }
      }
      if (edgeIndices.length >= maxCandidates * 3) break;
    }

    const candidateCount = edgeIndices.length / 3;
    // Fewer than 4 edge pixels means a solid fill or trivial shape — skip!
    if (candidateCount < 4) return false;

    const seed32 = state.originSeed32;
    const perturbStep = mathMax(1, mathFloor(candidateCount / 32));
    let modified = false;

    for (let i = 0; i < candidateCount; i += perturbStep) {
      const base = i * 3;
      const idx = edgeIndices[base];
      const px = edgeIndices[base + 1];
      const py = edgeIndices[base + 2];
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const h = hashInts(seed32, (px << 16) ^ py, (r << 16) | (g << 8) | b, 0x43414e56);
      const channel = h % 3; // 0=R, 1=G, 2=B (never touch alpha)
      const delta = (h & 8) ? 1 : -1;
      const cur = data[idx + channel];
      const next = cur === 0 ? 1 : cur === 255 ? 254 : cur + delta;
      data[idx + channel] = next;
      modified = true;
    }

    return modified;
  }

  function installCanvasShield(win) {
    const HTMLCanvas = win.HTMLCanvasElement;
    const Ctx2D = win.CanvasRenderingContext2D;
    const Offscreen = win.OffscreenCanvas;
    const OffscreenCtx2D = win.OffscreenCanvasRenderingContext2D;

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
    const nativeCreateElement = win.document
      ? getOwnPropertyDescriptor(win.Document.prototype, 'createElement')?.value
      : null;

    function cloneAndPerturbCanvas(sourceCanvas) {
      if (!nativeCreateElement || !nativeGetContext || !nativeDrawImage || !nativeGetImageData || !nativePutImageData) {
        return null;
      }
      const w = sourceCanvas.width;
      const h = sourceCanvas.height;
      if (!w || !h || w < 5 || h < 5) return null;

      const scratch = reflectApply(nativeCreateElement, win.document, ['canvas']);
      scratch.width = w;
      scratch.height = h;
      const sctx = reflectApply(nativeGetContext, scratch, ['2d', { willReadFrequently: true }]);
      if (!sctx) return null;

      reflectApply(nativeDrawImage, sctx, [sourceCanvas, 0, 0]);
      const imgData = reflectApply(nativeGetImageData, sctx, [0, 0, w, h]);
      const changed = perturbImageData(imgData, 0, 0);
      if (!changed) return null;

      reflectApply(nativePutImageData, sctx, [imgData, 0, 0]);
      return scratch;
    }

    if (HTMLCanvas && HTMLCanvas.prototype) {
      patchMethod(HTMLCanvas.prototype, 'toDataURL', (orig) => function (...args) {
        if (!state.enabled || !state.modules.canvas) {
          return reflectApply(orig, this, args);
        }
        // Validate `this` first via native throw if not HTMLCanvasElement
        if (!(this instanceof HTMLCanvas)) {
          return reflectApply(orig, this, args);
        }
        try {
          const scratch = cloneAndPerturbCanvas(this);
          if (scratch) {
            reportVector('canvas');
            return reflectApply(orig, scratch, args);
          }
        } catch {
          // Tainted canvas or unusual state -> fall back cleanly to native (preserves SecurityError)
        }
        return reflectApply(orig, this, args);
      }, win);

      patchMethod(HTMLCanvas.prototype, 'toBlob', (orig) => function (...args) {
        if (!state.enabled || !state.modules.canvas) {
          return reflectApply(orig, this, args);
        }
        if (!(this instanceof HTMLCanvas)) {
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
      patchMethod(Ctx2D.prototype, 'getImageData', (orig) => function (...args) {
        const result = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.canvas) return result;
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

    if (OffscreenCtx2D && OffscreenCtx2D.prototype) {
      patchMethod(OffscreenCtx2D.prototype, 'getImageData', (orig) => function (...args) {
        const result = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.canvas) return result;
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
      const nativeOffscreenGetImg = OffscreenCtx2D && OffscreenCtx2D.prototype
        ? getOwnPropertyDescriptor(OffscreenCtx2D.prototype, 'getImageData')?.value
        : null;
      const nativeOffscreenPutImg = OffscreenCtx2D && OffscreenCtx2D.prototype
        ? getOwnPropertyDescriptor(OffscreenCtx2D.prototype, 'putImageData')?.value
        : null;

      patchMethod(Offscreen.prototype, 'convertToBlob', (orig) => function (...args) {
        if (!state.enabled || !state.modules.canvas) {
          return reflectApply(orig, this, args);
        }
        try {
          if (this instanceof Offscreen && this.width >= 5 && this.height >= 5 && nativeOffscreenGetCtx && nativeOffscreenGetImg && nativeOffscreenPutImg) {
            const copy = new Offscreen(this.width, this.height);
            const cctx = reflectApply(nativeOffscreenGetCtx, copy, ['2d']);
            if (cctx) {
              cctx.drawImage(this, 0, 0);
              const imgData = reflectApply(nativeOffscreenGetImg, cctx, [0, 0, this.width, this.height]);
              if (perturbImageData(imgData, 0, 0)) {
                reflectApply(nativeOffscreenPutImg, cctx, [imgData, 0, 0]);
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
  // 7. WEBGL & WEBGL2 SHIELD (OS-Coherent GPU Profile + Edge readPixels)
  // =========================================================================
  function installWebGLShield(win) {
    const UNMASKED_VENDOR_WEBGL = 0x9245;
    const UNMASKED_RENDERER_WEBGL = 0x9246;
    const MAX_TEXTURE_SIZE = 0x0d33;
    const MAX_RENDERBUFFER_SIZE = 0x84e8;
    const MAX_VERTEX_ATTRIBS = 0x8869;

    function patchWebGLProto(proto) {
      if (!proto) return;

      patchMethod(proto, 'getParameter', (orig) => function (...args) {
        const nativeVal = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.webgl) return nativeVal;
        const pname = args[0];

        if (pname === UNMASKED_VENDOR_WEBGL) {
          reportVector('webgl');
          return getGpuProfile().vendor;
        }
        if (pname === UNMASKED_RENDERER_WEBGL) {
          reportVector('webgl');
          return getGpuProfile().renderer;
        }
        if (pname === MAX_TEXTURE_SIZE && typeof nativeVal === 'number') {
          return mathMin(nativeVal, getGpuProfile().maxTextureSize);
        }
        if (pname === MAX_RENDERBUFFER_SIZE && typeof nativeVal === 'number') {
          return mathMin(nativeVal, getGpuProfile().maxRenderbufferSize);
        }
        if (pname === MAX_VERTEX_ATTRIBS && typeof nativeVal === 'number') {
          return mathMin(nativeVal, getGpuProfile().maxVertexAttribs);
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
          if (pixels instanceof Uint8Array && width >= 5 && height >= 5 && pixels.length >= width * height * 4) {
            const fakeImg = { width, height, data: pixels };
            if (perturbImageData(fakeImg, Number(args[0]) || 0, Number(args[1]) || 0)) {
              reportVector('webgl');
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
  // 8. AUDIOCONTEXT & ANALYSER SHIELD (Inaudible < -140 dB Deterministic)
  // =========================================================================
  function perturbAudioFloatArray(arr, salt) {
    if (!arr || !arr.length) return false;
    // Detect completely silent buffer and leave untouched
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

    const seed32 = state.originSeed32;
    const step = mathMax(1, mathFloor(len / 64));
    for (let i = 0; i < len; i += step) {
      const v = arr[i];
      if (!Number.isFinite(v) || v === 0) continue;
      const h = hashInts(seed32, i, salt, 0x41554449);
      const sign = (h & 1) ? 1 : -1;
      // ~1e-7 amplitude: below -140 dB, completely inaudible, breaks audio fingerprint hashes
      const mag = (1 + ((h >>> 1) % 7)) * 1e-7;
      arr[i] = v + sign * mag;
    }
    return true;
  }

  function installAudioShield(win) {
    const AudioBuf = win.AudioBuffer;
    if (AudioBuf && AudioBuf.prototype) {
      const nativeGetChannelData = getOwnPropertyDescriptor(AudioBuf.prototype, 'getChannelData')?.value;

      patchMethod(AudioBuf.prototype, 'getChannelData', (orig) => function (...args) {
        const data = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.audio) return data;
        try {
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
        // Trigger perturbation on underlying channel buffer once so copyFromChannel matches getChannelData identically
        if (state.enabled && state.modules.audio && nativeGetChannelData && args.length >= 2) {
          try {
            const ch = reflectApply(nativeGetChannelData, this, [args[1]]);
            if (ch && !reflectApply(wsHas, noisedAudioBuffers, [ch])) {
              reflectApply(wsAdd, noisedAudioBuffers, [ch]);
              if (perturbAudioFloatArray(ch, (args[1] | 0) + 17)) {
                reportVector('audio');
              }
            }
          } catch {}
        }
        return reflectApply(orig, this, args);
      }, win);
    }

    const Analyser = win.AnalyserNode;
    if (Analyser && Analyser.prototype) {
      patchMethod(Analyser.prototype, 'getFloatFrequencyData', (orig) => function (array) {
        const res = reflectApply(orig, this, [array]);
        if (state.enabled && state.modules.audio && array instanceof Float32Array) {
          if (perturbAudioFloatArray(array, 101)) reportVector('audio');
        }
        return res;
      }, win);

      patchMethod(Analyser.prototype, 'getFloatTimeDomainData', (orig) => function (array) {
        const res = reflectApply(orig, this, [array]);
        if (state.enabled && state.modules.audio && array instanceof Float32Array) {
          if (perturbAudioFloatArray(array, 102)) reportVector('audio');
        }
        return res;
      }, win);

      patchMethod(Analyser.prototype, 'getByteFrequencyData', (orig) => function (array) {
        const res = reflectApply(orig, this, [array]);
        if (state.enabled && state.modules.audio && array instanceof Uint8Array && array.length > 0) {
          const seed32 = state.originSeed32;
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
  // 9. CLIENTRECTS & FONT METRICS SHIELD (Sub-pixel Coherent DOMRects)
  // =========================================================================
  function adjustDOMRect(win, rect) {
    if (!rect) return rect;
    const w = rect.width;
    const h = rect.height;
    if (w === 0 && h === 0) return rect;

    const { dx, dy } = getRectMicroOffset();
    // Deterministic slight modulation by geometry so identical glyphs/boxes stay identical
    const geomHash = hashInts(state.originSeed32, mathRound(w * 10), mathRound(h * 10), 0x52454354);
    const scaleX = 0.5 + ((geomHash & 0xff) / 255);
    const scaleY = 0.5 + (((geomHash >>> 8) & 0xff) / 255);
    const nx = rect.x + dx * scaleX;
    const ny = rect.y + dy * scaleY;
    const nw = w > 0 ? w + dx * 0.5 * scaleX : 0;
    const nh = h > 0 ? h + dy * 0.5 * scaleY : 0;

    if (typeof win.DOMRect === 'function') {
      return new win.DOMRect(nx, ny, nw, nh);
    }
    return rect;
  }

  function wrapRectList(win, origList) {
    if (!origList || !origList.length) return origList;
    const proto = win.DOMRectList ? win.DOMRectList.prototype : null;
    const listObj = proto ? objCreate(proto) : {};
    const items = [];
    for (let i = 0; i < origList.length; i++) {
      const adj = adjustDOMRect(win, origList[i]);
      items.push(adj);
      defineProperty(listObj, i, { value: adj, enumerable: true, configurable: true });
    }
    defineProperty(listObj, 'length', { value: items.length, enumerable: false, configurable: true });
    defineProperty(listObj, 'item', {
      value: maskFunction(
        origList.item || function item(index) { return items[index] || null; },
        function item(index) { return items[index] || null; },
        win
      ),
      enumerable: false,
      configurable: true,
    });
    if (typeof Symbol !== 'undefined' && Symbol.iterator) {
      defineProperty(listObj, Symbol.iterator, {
        value: function* () {
          for (let i = 0; i < items.length; i++) yield items[i];
        },
        enumerable: false,
        configurable: true,
      });
    }
    return listObj;
  }

  function installRectsShield(win) {
    if (win.Element && win.Element.prototype) {
      patchMethod(win.Element.prototype, 'getBoundingClientRect', (orig) => function () {
        const rect = reflectApply(orig, this, []);
        if (!state.enabled || !state.modules.rects) return rect;
        try {
          if (rect.width > 0 || rect.height > 0) {
            reportVector('rects');
            return adjustDOMRect(win, rect);
          }
        } catch {}
        return rect;
      }, win);

      patchMethod(win.Element.prototype, 'getClientRects', (orig) => function () {
        const list = reflectApply(orig, this, []);
        if (!state.enabled || !state.modules.rects || !list || list.length === 0) return list;
        try {
          reportVector('rects');
          return wrapRectList(win, list);
        } catch {}
        return list;
      }, win);
    }

    if (win.Range && win.Range.prototype) {
      patchMethod(win.Range.prototype, 'getBoundingClientRect', (orig) => function () {
        const rect = reflectApply(orig, this, []);
        if (!state.enabled || !state.modules.rects) return rect;
        try {
          if (rect.width > 0 || rect.height > 0) {
            reportVector('rects');
            return adjustDOMRect(win, rect);
          }
        } catch {}
        return rect;
      }, win);

      patchMethod(win.Range.prototype, 'getClientRects', (orig) => function () {
        const list = reflectApply(orig, this, []);
        if (!state.enabled || !state.modules.rects || !list || list.length === 0) return list;
        try {
          reportVector('rects');
          return wrapRectList(win, list);
        } catch {}
        return list;
      }, win);
    }
  }

  // =========================================================================
  // 10. NAVIGATOR, HARDWARE, BATTERY, MEDIADEVICES, SCREEN & TIMING SHIELDS
  // =========================================================================
  function installSystemShields(win) {
    const NavProto = win.Navigator && win.Navigator.prototype;
    if (NavProto) {
      patchGetter(NavProto, 'hardwareConcurrency', (origGet) => function () {
        // Call native first so illegal `this` throws exact native TypeError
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

    // BatteryManager: patch prototype getters eagerly and lazily via getBattery()
    const patchedBatProtos = new NativeWeakSet();
    function patchBatteryProto(batProto) {
      if (!batProto || reflectApply(wsHas, patchedBatProtos, [batProto])) return;
      reflectApply(wsAdd, patchedBatProtos, [batProto]);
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
          try {
            if (bat) patchBatteryProto(getPrototypeOf(bat));
          } catch {}
          return bat;
        });
      }, win);
    }

    // MediaDevices.enumerateDevices: hash deviceId/groupId ONLY when labels are empty (no granted permission)
    const MediaDevProto = win.MediaDevices && win.MediaDevices.prototype;
    if (MediaDevProto) {
      patchMethod(MediaDevProto, 'enumerateDevices', (orig) => function () {
        const promise = reflectApply(orig, this, []);
        if (!state.enabled || !state.modules.mediaDevices) return promise;
        return promise.then((devices) => {
          if (!Array.isArray(devices)) return devices;
          // If user granted camera/mic permission on this site, labels are non-empty -> pass through untouched!
          const hasGrantedPermission = devices.some((d) => d && d.label && d.label.length > 0);
          if (hasGrantedPermission) return devices;

          reportVector('mediaDevices');
          return devices.map((dev, idx) => {
            if (!dev) return dev;
            const newDeviceId = dev.deviceId && dev.deviceId !== 'default' && dev.deviceId !== 'communications'
              ? shaLikeHex64(`${state.seed}|${originKey}|dev|${dev.kind}|${idx}`)
              : dev.deviceId;
            const newGroupId = dev.groupId
              ? shaLikeHex64(`${state.seed}|${originKey}|grp|${dev.groupId}`)
              : dev.groupId;

            const proto = getPrototypeOf(dev);
            const clone = objCreate(proto);
            defineProperty(clone, 'deviceId', { value: newDeviceId, enumerable: true });
            defineProperty(clone, 'groupId', { value: newGroupId, enumerable: true });
            defineProperty(clone, 'kind', { value: dev.kind, enumerable: true });
            defineProperty(clone, 'label', { value: '', enumerable: true });
            if (typeof dev.toJSON === 'function') {
              defineProperty(clone, 'toJSON', {
                value: maskFunction(dev.toJSON, function toJSON() {
                  return {
                    deviceId: newDeviceId,
                    kind: dev.kind,
                    label: '',
                    groupId: newGroupId,
                  };
                }, win),
                enumerable: false,
                configurable: true,
              });
            }
            return clone;
          });
        });
      }, win);
    }

    // Screen depth & optional strict taskbar normalization (preserving all geometry invariants)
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

    // Timing coarsening (Strict mode): monotonic 100us (0.1ms) resolution
    const PerfProto = win.Performance && win.Performance.prototype;
    if (PerfProto) {
      let lastCoarsenedNow = 0;
      patchMethod(PerfProto, 'now', (orig) => function () {
        const realNow = reflectApply(orig, this, []);
        if (!state.enabled || !state.modules.timing) return realNow;
        const coarsened = mathFloor(realNow * 10) / 10;
        if (coarsened > lastCoarsenedNow) lastCoarsenedNow = coarsened;
        return lastCoarsenedNow;
      }, win);
    }
  }

  // =========================================================================
  // 11. WEBRTC JS-LEVEL SDP FILTER (Optional Strict Mode Layer)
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
  // 12. IFRAME SYNCHRONOUS PROPAGATION & BLOB WORKER COHERENCE
  // =========================================================================
  function installIframeShield(win) {
    function patchFrameProto(proto) {
      if (!proto) return;

      patchGetter(proto, 'contentWindow', (origGet) => function () {
        const childWin = reflectApply(origGet, this, []);
        if (state.enabled && state.modules.iframes && childWin) {
          try {
            // Accessing document triggers SecurityError immediately on cross-origin iframes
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
  }

  function buildWorkerPrelude() {
    const cores = getSpoofedHardwareConcurrency();
    const mem = getSpoofedDeviceMemory();
    return `(function(){'use strict';try{var _ts=Function.prototype.toString,_wm=new WeakMap(),_dp=Object.defineProperty,_gd=Object.getOwnPropertyDescriptor,_ra=Reflect.apply;function _mk(o,fn){var n=o.name||'';var w=({[n](){return _ra(fn,this,arguments);}})[n];var ld=_gd(o,'length');if(ld)_dp(w,'length',ld);var nd=_gd(o,'name');if(nd)_dp(w,'name',nd);_wm.set(w,_ra(_ts,o,[]));return w;}var _wts=_mk(_ts,function toString(){return _wm.has(this)?_wm.get(this):_ra(_ts,this,[]);});_dp(Function.prototype,'toString',{value:_wts,writable:true,enumerable:false,configurable:true});var np=self.WorkerNavigator&&self.WorkerNavigator.prototype;if(np){var cd=_gd(np,'hardwareConcurrency');if(cd&&cd.get){var cg=cd.get;_dp(np,'hardwareConcurrency',{...cd,get:_mk(cg,function(){_ra(cg,this,[]);return ${cores};})});}var md=_gd(np,'deviceMemory');if(md&&md.get){var mg=md.get;_dp(np,'deviceMemory',{...md,get:_mk(mg,function(){_ra(mg,this,[]);return ${mem};})});}}}catch(_e){}})();\n`;
  }

  function installWorkerShield(win) {
    if (!win.URL || !win.Worker || !win.Blob) return;

    const nativeCreateObjectURL = getOwnPropertyDescriptor(win.URL, 'createObjectURL')?.value;
    const nativeRevokeObjectURL = getOwnPropertyDescriptor(win.URL, 'revokeObjectURL')?.value;

    if (typeof nativeCreateObjectURL === 'function') {
      patchMethod(win.URL, 'createObjectURL', (orig) => function (obj) {
        const url = reflectApply(orig, this, [obj]);
        try {
          if (obj instanceof win.Blob && typeof url === 'string' && url.startsWith('blob:')) {
            // Bounded cache (max 64 entries) to avoid any memory retention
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
      patchMethod(win.URL, 'revokeObjectURL', (orig) => function (url) {
        try { reflectApply(mapDelete, blobUrlMap, [url]); } catch {}
        return reflectApply(orig, this, [url]);
      }, win);
    }

    const desc = getOwnPropertyDescriptor(win, 'Worker');
    if (!desc || typeof desc.value !== 'function') return;

    const OrigWorker = desc.value;
    const WrappedWorker = maskConstructor(
      OrigWorker,
      (Ctor, args, newTarget) => {
        if (state.enabled && state.modules.workers && state.modules.hardware) {
          try {
            const scriptURL = args[0];
            const options = args[1];
            const urlStr = typeof scriptURL === 'string' ? scriptURL : (scriptURL && scriptURL.href) || '';
            const isModule = options && options.type === 'module';

            if (!isModule && urlStr.startsWith('blob:') && nativeCreateObjectURL) {
              const origBlob = reflectApply(mapGet, blobUrlMap, [urlStr]);
              if (origBlob) {
                const patchedBlob = new win.Blob([buildWorkerPrelude(), origBlob], {
                  type: origBlob.type || 'application/javascript',
                });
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
            }
          } catch {}
        }
        return reflectConstruct(Ctor, args, newTarget);
      },
      win
    );

    try {
      defineProperty(win, 'Worker', {
        ...desc,
        value: WrappedWorker,
      });
    } catch {}
  }

  // =========================================================================
  // 13. ORCHESTRATE REALM PATCHING
  // =========================================================================
  function patchRealm(win) {
    if (!win || reflectApply(wsHas, patchedRealms, [win])) return;
    reflectApply(wsAdd, patchedRealms, [win]);

    try { installToStringMask(win); } catch {}
    try { installCanvasShield(win); } catch {}
    try { installWebGLShield(win); } catch {}
    try { installAudioShield(win); } catch {}
    try { installRectsShield(win); } catch {}
    try { installSystemShields(win); } catch {}
    try { installWebRTCShield(win); } catch {}
    try { installIframeShield(win); } catch {}
    try { installWorkerShield(win); } catch {}
  }

  patchRealm(rootWin);

  // Listen for same-origin child iframes requesting adoption into this closure
  try {
    const adoptEventName = `aeg_ad_${fnv1a32(`adopt|${originKey}`).toString(36)}`;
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
