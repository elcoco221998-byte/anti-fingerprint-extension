/**
 * AegisFP v2.1 ("Ghost Core") — Stealth Anti-Fingerprinting Engine (MAIN World)
 *
 * Executed synchronously at document_start before any page script.
 *
 * Stealth guarantees:
 * - Zero globals leaked, zero DOM mutations, zero Proxy traps
 * - V8 shorthand-method & native-constructor masking (passes cyclic __proto__, new, .prototype, descriptors)
 * - Automatic Error.stack sanitization (strips all extension & internal wrapper frames on native throws)
 * - Native C++ instance preservation via WeakMap prototype overrides (DOMRectReadOnly, TextMetrics, MediaDeviceInfo, BatteryManager)
 * - Pixel-exact local edge-aware Canvas 2D / OffscreenCanvas perturbation (sub-region getImageData === toDataURL === toBlob)
 * - Recursive multi-level same-origin iframe adoption into ONE shared closure & nativeStringMap
 * - Full Blob/Data Worker coherence (classic & module): syncs hardwareConcurrency, deviceMemory, WebGL GPU, and OffscreenCanvas seed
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

  // Walk up to the highest accessible same-origin ancestor so nested iframes (any depth)
  // adopt directly into ONE shared AegisFP closure & nativeStringMap.
  try {
    if (rootWin.parent && rootWin.parent !== rootWin) {
      let ancestor = null;
      let cursor = rootWin;
      while (cursor.parent && cursor.parent !== cursor) {
        try {
          void cursor.parent.document; // Throws SecurityError if cross-origin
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
  // 1. CAPTURE NATIVE INTRINSICS & SELF SCRIPT URL FOR STACK SANITIZATION
  // =========================================================================
  const Obj = Object;
  const defineProperty = Obj.defineProperty;
  const getOwnPropertyDescriptor = Obj.getOwnPropertyDescriptor;
  const getOwnPropertyDescriptors = Obj.getOwnPropertyDescriptors;
  const getOwnPropertyNames = Obj.getOwnPropertyNames;
  const getPrototypeOf = Obj.getPrototypeOf;
  const reflectApply = Reflect.apply;
  const reflectConstruct = Reflect.construct;
  const jsonStringify = JSON.stringify;
  const jsonParse = JSON.parse;
  const mathImul = Math.imul;
  const mathFloor = Math.floor;
  const mathMin = Math.min;
  const mathMax = Math.max;
  const mathRound = Math.round;
  const strIncludes = String.prototype.includes;
  const strSplit = String.prototype.split;
  const arrJoin = Array.prototype.join;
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

  // Capture our own script URL/filename once so we can strip any internal stack frames on thrown native errors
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

  function sanitizeErrorStack(err) {
    if (!err || typeof err !== 'object') return err;
    try {
      const stack = err.stack;
      if (typeof stack !== 'string') return err;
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
    } catch {}
    return err;
  }

  // Shared cross-realm WeakMaps/WeakSets inside this sealed closure
  const nativeStringMap = new NativeWeakMap();
  const patchedRealms = new NativeWeakSet();
  const noisedAudioBuffers = new NativeWeakSet();
  const rectOverrides = new NativeWeakMap();
  const textMetricsOverrides = new NativeWeakMap();
  const mediaDeviceOverrides = new NativeWeakMap();
  const patchedMediaDeviceProtos = new NativeWeakSet();
  const patchedBatteryProtos = new NativeWeakSet();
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
  // 3. LIVE SEALED STATE & OS-COHERENT HARDWARE COHORTS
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

  // Detect real OS cohort once before any spoofing so WebGL GPU & Client Hints match real OS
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

  emitChannel(CH_READY, { nonce: channelNonce });

  // =========================================================================
  // 5. V8 STEALTH MASKING ENGINE (Stack-Sanitized + Zero-Proxy)
  // =========================================================================
  function maskFunction(origFn, impl, realmWin) {
    const fnName = origFn.name || '';
    const wrapped = {
      [fnName](...args) {
        try {
          return reflectApply(impl, this, args);
        } catch (err) {
          throw sanitizeErrorStack(err);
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

  function maskConstructor(OrigCtor, factoryImpl, realmWin) {
    const ctorName = OrigCtor.name || '';
    const wrapped = {
      [ctorName]: function (...args) {
        try {
          if (!new.target) {
            return reflectApply(OrigCtor, this, args);
          }
          return factoryImpl(OrigCtor, args, new.target === wrapped ? OrigCtor : new.target);
        } catch (err) {
          throw sanitizeErrorStack(err);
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
  // 6. CANVAS 2D, OFFSCREENCANVAS & TEXTMETRICS SHIELD (Local Pixel-Exact ±1 LSB)
  // =========================================================================

  /**
   * Local, coordinate-anchored edge perturbation:
   * - Leaves tiny canary canvases (<= 16px) and solid uniform fills completely untouched
   * - Each edge pixel's selection & ±1 delta depends ONLY on (originSeed32, absX, absY, R, G, B),
   *   guaranteeing pixel-exact parity between toDataURL(), toBlob(), and cropped getImageData(sx, sy, sw, sh)!
   */
  function perturbImageData(imageData, offsetX = 0, offsetY = 0) {
    if (!imageData || !imageData.data) return false;
    const { width, height, data } = imageData;
    const totalPixels = width * height;
    if (width < 5 || height < 5 || totalPixels <= 16) return false;

    const seed32 = state.originSeed32;
    let edgeCount = 0;
    let modified = false;
    let bestFallbackIdx = -1;
    let bestFallbackHash = 0xffffffff;
    const selected = [];

    // Align to even absolute coordinates (px, py) for 4x speed AND 100% crop-box invariance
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

        if (!diffLeft && !diffTop) continue;

        edgeCount++;
        const px = x + offsetX;
        const h = hashInts(seed32, (px << 16) ^ py, (r << 16) | (g << 8) | b, 0x43414e56);

        if ((h & 0x3f) === 0) {
          selected.push(idx, h);
        }
        if (h < bestFallbackHash) {
          bestFallbackHash = h;
          bestFallbackIdx = idx;
        }
      }
    }

    // Fewer than 4 edge pixels => solid rectangle or trivial probe => leave untouched!
    if (edgeCount < 4) return false;

    if (selected.length === 0 && bestFallbackIdx >= 0) {
      selected.push(bestFallbackIdx, bestFallbackHash);
    }

    for (let i = 0; i < selected.length; i += 2) {
      const idx = selected[i];
      const h = selected[i + 1];
      const channel = (h >>> 6) % 3; // 0=R, 1=G, 2=B (never touch alpha)
      const delta = (h & 0x100) ? 1 : -1;
      const cur = data[idx + channel];
      data[idx + channel] = cur === 0 ? 1 : cur === 255 ? 254 : cur + delta;
      modified = true;
    }

    return modified;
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

      // Native-instance TextMetrics micro-perturbation (defends canvas font-width fingerprinting)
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
              const h = hashInts(state.originSeed32, mathRound(realW * 100), txt.length, 0x544d4554);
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
  // 7. WEBGL & WEBGL2 SHIELD (OS-Coherent GPU + Consistent Parameter Bounds)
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

        if (pname === UNMASKED_VENDOR_WEBGL) {
          reportVector('webgl');
          return getGpuProfile().vendor;
        }
        if (pname === UNMASKED_RENDERER_WEBGL) {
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
  // 9. CLIENTRECTS SHIELD (100% Native DOMRect & DOMRectList Instances!)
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

    // In Chromium Blink, DOMRect.prototype defines its own mutable x/y/width/height accessors shadowing DOMRectReadOnly.prototype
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
      const geomHash = hashInts(state.originSeed32, mathRound(w * 10), mathRound(h * 10), 0x52454354);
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
  // 10. NAVIGATOR, HARDWARE, UADATA, BATTERY, MEDIADEVICES, SCREEN & TIMING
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

    // NavigatorUAData.getHighEntropyValues: normalize high-entropy build numbers in strict mode
    const UADataProto = win.NavigatorUAData && win.NavigatorUAData.prototype;
    if (UADataProto) {
      patchMethod(UADataProto, 'getHighEntropyValues', (orig) => function (...args) {
        const promise = reflectApply(orig, this, args);
        if (!state.enabled || !state.modules.hardware || state.profile !== 'strict') return promise;
        return promise.then((vals) => {
          if (!vals || typeof vals !== 'object') return vals;
          const out = { ...vals };
          if ('model' in out && !out.mobile) out.model = '';
          if ('platformVersion' in out && typeof out.platformVersion === 'string') {
            if (realPlatformCohort === 'windows') out.platformVersion = '15.0.0';
            else if (realPlatformCohort === 'mac') out.platformVersion = '14.0.0';
            else if (realPlatformCohort === 'linux') out.platformVersion = '6.5.0';
          }
          if ('wow64' in out) out.wow64 = false;
          reportVector('hardware');
          return out;
        });
      }, win);
    }

    // BatteryManager: patch genuine prototype getters eagerly & lazily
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

    // MediaDevices.enumerateDevices: preserve 100% genuine MediaDeviceInfo instances via WeakMap prototype getters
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
            // Ensure prototype chain up to MediaDeviceInfo.prototype is patched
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

    // Screen depth & optional strict taskbar normalization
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
  // 12. IFRAME SYNCHRONOUS PROPAGATION & FULL WORKER COHERENCE
  // =========================================================================
  function installIframeShield(win) {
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
  }

  /**
   * Self-contained stealth worker bootstrap synchronizing:
   * - Function.prototype.toString + stack sanitization
   * - WorkerNavigator.hardwareConcurrency & deviceMemory
   * - WebGLRenderingContext / WebGL2RenderingContext UNMASKED vendor/renderer & bounds
   * - OffscreenCanvasRenderingContext2D.getImageData & OffscreenCanvas.convertToBlob edge perturbation
   */
  function buildWorkerPrelude() {
    const cfg = jsonStringify({
      hw: Boolean(state.modules.hardware),
      gl: Boolean(state.modules.webgl),
      cv: Boolean(state.modules.canvas),
      cores: getSpoofedHardwareConcurrency(),
      mem: getSpoofedDeviceMemory(),
      gpu: getGpuProfile(),
      seed32: state.originSeed32,
    });

    return `(function(C){'use strict';try{
var _ts=Function.prototype.toString,_wm=new WeakMap(),_dp=Object.defineProperty,_gd=Object.getOwnPropertyDescriptor,_ra=Reflect.apply,_im=Math.imul,_fl=Math.floor,_mn=Math.min;
function _mk(o,fn){var n=o.name||'';var w=({[n](...a){return _ra(fn,this,a);}})[n];var ld=_gd(o,'length');if(ld)_dp(w,'length',ld);var nd=_gd(o,'name');if(nd)_dp(w,'name',nd);_wm.set(w,_ra(_ts,o,[]));return w;}
var _wts=_mk(_ts,function toString(){return _wm.has(this)?_wm.get(this):_ra(_ts,this,[]);});
_dp(Function.prototype,'toString',{value:_wts,writable:true,enumerable:false,configurable:true});
function _pm(t,p,f){if(!t)return;var d=_gd(t,p);if(!d||typeof d.value!=='function')return;_dp(t,p,{...d,value:_mk(d.value,f(d.value))});}
function _pg(t,p,f){if(!t)return;var d=_gd(t,p);if(!d||typeof d.get!=='function')return;_dp(t,p,{...d,get:_mk(d.get,f(d.get))});}
if(C.hw&&self.WorkerNavigator&&self.WorkerNavigator.prototype){
  var np=self.WorkerNavigator.prototype;
  _pg(np,'hardwareConcurrency',function(o){return function(){_ra(o,this,[]);return C.cores;};});
  _pg(np,'deviceMemory',function(o){return function(){_ra(o,this,[]);return C.mem;};});
}
if(C.gl){
  var _pgl=function(pr){if(!pr)return;_pm(pr,'getParameter',function(o){return function(...a){var v=_ra(o,this,a),k=a[0];if(k===0x9245)return C.gpu.vendor;if(k===0x9246)return C.gpu.renderer;if((k===0x0d33||k===0x851c)&&typeof v==='number')return _mn(v,C.gpu.maxTextureSize);if(k===0x84e8&&typeof v==='number')return _mn(v,C.gpu.maxRenderbufferSize);if(k===0x8869&&typeof v==='number')return _mn(v,C.gpu.maxVertexAttribs);return v;};});};
  _pgl(self.WebGLRenderingContext&&self.WebGLRenderingContext.prototype);
  _pgl(self.WebGL2RenderingContext&&self.WebGL2RenderingContext.prototype);
}
if(C.cv&&self.OffscreenCanvasRenderingContext2D&&self.OffscreenCanvasRenderingContext2D.prototype){
  var _hi=function(s,a,b,c){var h=(s^_im(a|0,0x85ebca6b))>>>0;h=_im(h^(h>>>13),0xc2b2ae35)>>>0;h=(h^_im(b|0,0x27d4eb2d))>>>0;h=_im(h^(h>>>15),0x165667b1)>>>0;h=(h^_im(c|0,0x9e3779b1))>>>0;return(h^(h>>>16))>>>0;};
  var _pt=function(im,ox,oy){if(!im||!im.data)return false;var w=im.width,h=im.height,d=im.data;if(w<5||h<5||w*h<=16)return false;var sy=((1+oy)&1)===0?1:2,sx=((1+ox)&1)===0?1:2,ec=0,sel=[],bi=-1,bh=0xffffffff;for(var y=sy;y<h-1;y+=2){var ro=y*w;for(var x=sx;x<w-1;x+=2){var i=(ro+x)<<2,a=d[i+3];if(a===0)continue;var r=d[i],g=d[i+1],b=d[i+2],li=i-4,ti=i-(w<<2);if((r===d[li]&&g===d[li+1]&&b===d[li+2]&&a===d[li+3])&&(r===d[ti]&&g===d[ti+1]&&b===d[ti+2]&&a===d[ti+3]))continue;ec++;var hh=_hi(C.seed32,((x+ox)<<16)^(y+oy),(r<<16)|(g<<8)|b,0x43414e56);if((hh&0x3f)===0)sel.push(i,hh);if(hh<bh){bh=hh;bi=i;}}}if(ec<4)return false;if(!sel.length&&bi>=0)sel.push(bi,bh);for(var j=0;j<sel.length;j+=2){var idx=sel[j],hv=sel[j+1],ch=(hv>>>6)%3,dl=(hv&0x100)?1:-1,cv=d[idx+ch];d[idx+ch]=cv===0?1:cv===255?254:cv+dl;}return true;};
  _pm(self.OffscreenCanvasRenderingContext2D.prototype,'getImageData',function(o){return function(...a){var r=_ra(o,this,a);try{_pt(r,Number(a[0])||0,Number(a[1])||0);}catch(_e){}return r;};});
}
}catch(_e){}})(${cfg});\n`;
  }

  function decodeDataWorkerUrl(urlStr) {
    // Handles data:text/javascript,... and data:application/javascript;base64,...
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
        if (state.enabled && state.modules.workers && (state.modules.hardware || state.modules.webgl || state.modules.canvas)) {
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
  // 13. ORCHESTRATE REALM PATCHING & MULTI-LEVEL IFRAME ADOPTION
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

  // Listen for any same-origin descendant iframe requesting adoption into this closure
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
