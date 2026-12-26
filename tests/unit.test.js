import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_CONFIG,
  PROFILES,
  normalizeDomain,
  domainToExcludePatterns,
  hostMatchesDomain,
  sanitizeConfig,
  resolveSiteConfig,
} from '../src/shared/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('Manifest V3, icons, DNR rulesets, and UI CSP hygiene', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.background?.service_worker);
  assert.ok(fs.existsSync(path.join(ROOT, manifest.background.service_worker)));

  for (const iconPath of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(ROOT, iconPath)), `Missing icon: ${iconPath}`);
    assert.ok(fs.statSync(path.join(ROOT, iconPath)).size > 100);
  }

  for (let i = 0; i < 8; i++) {
    assert.ok(fs.existsSync(path.join(ROOT, `src/inject/slot-${i}.js`)), `Missing slot-${i}.js`);
    assert.ok(fs.existsSync(path.join(ROOT, `src/inject/epoch-${i}.js`)), `Missing epoch-${i}.js`);
  }

  for (const rs of manifest.declarative_net_request.rule_resources) {
    const ruleFile = path.join(ROOT, rs.path);
    assert.ok(fs.existsSync(ruleFile), `Missing DNR ruleset: ${rs.path}`);
    const parsed = JSON.parse(fs.readFileSync(ruleFile, 'utf8'));
    assert.ok(Array.isArray(parsed) && parsed.length > 0);
  }

  // Ensure zero inline event handlers or inline scripts in extension HTML pages
  for (const htmlFile of ['src/ui/popup.html', 'src/ui/options.html']) {
    const html = fs.readFileSync(path.join(ROOT, htmlFile), 'utf8');
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, `Inline event handler found in ${htmlFile}`);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, `Inline <script> found in ${htmlFile}`);
  }
});

test('Domain normalization, excludeMatches patterns, and config resolution', () => {
  assert.equal(normalizeDomain('https://Sub.Example.COM:8443/path?a=1'), 'sub.example.com');
  assert.equal(normalizeDomain('*.github.com'), 'github.com');
  assert.equal(normalizeDomain('localhost'), 'localhost');
  assert.equal(normalizeDomain('not a domain!!'), null);

  assert.deepEqual(domainToExcludePatterns('figma.com'), [
    '*://figma.com/*',
    '*://*.figma.com/*',
  ]);
  assert.deepEqual(domainToExcludePatterns('localhost'), ['*://localhost/*']);

  assert.equal(hostMatchesDomain('app.figma.com', 'figma.com'), true);
  assert.equal(hostMatchesDomain('notfigma.com', 'figma.com'), false);

  const sanitized = sanitizeConfig({
    profile: 'strict',
    whitelist: ['https://Bank.Example.com/login', 'invalid!!'],
    siteProfiles: { 'docs.google.com': 'subtle', 'bad host': 'strict' },
  });
  assert.equal(sanitized.profile, 'strict');
  assert.deepEqual(sanitized.whitelist, ['bank.example.com']);
  assert.deepEqual(sanitized.siteProfiles, { 'docs.google.com': 'subtle' });

  const resolvedWhitelisted = resolveSiteConfig(sanitized, 'secure.bank.example.com');
  assert.equal(resolvedWhitelisted.enabled, false);
  assert.equal(resolvedWhitelisted.whitelisted, true);

  const resolvedOverride = resolveSiteConfig(sanitized, 'docs.google.com');
  assert.equal(resolvedOverride.enabled, true);
  assert.equal(resolvedOverride.profile, 'subtle');
  assert.equal(resolvedOverride.modules.webgl, PROFILES.subtle.modules.webgl);
});

/**
 * Create a realistic simulated browser realm in node:vm to unit-test main.js stealth invariants.
 */
function createMockRealm(origin = 'https://alpha.example.test', bootProfile = 'balanced') {
  const listeners = new Map();

  class MockEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail ?? null;
      this._stopped = false;
    }
    stopImmediatePropagation() {
      this._stopped = true;
    }
  }
  class MockCustomEvent extends MockEvent {}
  class MockEventTarget {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    }
    dispatchEvent(evt) {
      const list = listeners.get(evt.type) || [];
      for (const fn of list) {
        fn.call(this, evt);
        if (evt._stopped) break;
      }
      return true;
    }
  }

  class MockDOMRect {
    constructor(x = 0, y = 0, width = 0, height = 0) {
      this.x = x;
      this.y = y;
      this.width = width;
      this.height = height;
      this.left = x;
      this.top = y;
      this.right = x + width;
      this.bottom = y + height;
    }
  }
  class MockDOMRectList {}
  class MockElement {
    getBoundingClientRect() {
      return new MockDOMRect(10, 20, 120.25, 18.5);
    }
    getClientRects() {
      const list = [new MockDOMRect(10, 20, 120.25, 18.5)];
      list.item = (i) => list[i] || null;
      return list;
    }
  }

  class MockCanvasRenderingContext2D {
    constructor(canvas) {
      this._canvas = canvas;
    }
    drawImage() {}
    putImageData(imgData) {
      this._canvas._imgData = imgData;
    }
    getImageData(sx, sy, sw, sh) {
      const src = this._canvas._imgData;
      return {
        width: sw || src.width,
        height: sh || src.height,
        data: new Uint8ClampedArray(src.data),
      };
    }
  }

  class MockHTMLCanvasElement {
    constructor(w = 64, h = 64) {
      this.width = w;
      this.height = h;
      this._imgData = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    }
    getContext() {
      return new MockCanvasRenderingContext2D(this);
    }
    toDataURL() {
      return 'data:image/png;base64,' + Buffer.from(this._imgData.data).toString('base64');
    }
    toBlob(cb) {
      cb(Buffer.from(this._imgData.data));
    }
  }

  class MockWebGLRenderingContext {
    getParameter(pname) {
      if (pname === 0x9245) return 'Real Vendor Inc.';
      if (pname === 0x9246) return 'Real Secret GPU 9999';
      if (pname === 0x0d33) return 32768;
      return 0;
    }
    readPixels() {}
  }

  class MockAudioBuffer {
    constructor(data) {
      this._ch0 = new Float32Array(data);
    }
    getChannelData(ch) {
      if (ch !== 0) throw new RangeError('Invalid channel');
      return this._ch0;
    }
    copyFromChannel(dest) {
      dest.set(this._ch0.subarray(0, dest.length));
    }
  }

  class MockNavigator {}
  Object.defineProperty(MockNavigator.prototype, 'hardwareConcurrency', {
    get() {
      if (!(this instanceof MockNavigator)) throw new TypeError('Illegal invocation');
      return 16;
    },
    configurable: true,
    enumerable: true,
  });
  Object.defineProperty(MockNavigator.prototype, 'deviceMemory', {
    get() {
      if (!(this instanceof MockNavigator)) throw new TypeError('Illegal invocation');
      return 16;
    },
    configurable: true,
    enumerable: true,
  });
  Object.defineProperty(MockNavigator.prototype, 'userAgent', {
    get() { return 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'; },
    configurable: true,
  });
  Object.defineProperty(MockNavigator.prototype, 'platform', {
    get() { return 'Linux x86_64'; },
    configurable: true,
  });

  class MockScreen {}
  Object.defineProperty(MockScreen.prototype, 'colorDepth', {
    get() { return 30; },
    configurable: true,
  });
  Object.defineProperty(MockScreen.prototype, 'pixelDepth', {
    get() { return 30; },
    configurable: true,
  });

  let perfCounter = 100.123456;
  class MockPerformance {
    now() {
      perfCounter += 0.037;
      return perfCounter;
    }
  }

  class MockDocument {
    createElement(tag) {
      if (tag === 'canvas') return new MockHTMLCanvasElement();
      return new MockElement();
    }
  }

  const sandbox = {
    location: { origin, pathname: '/test', hostname: new URL(origin).hostname },
    Event: MockEvent,
    CustomEvent: MockCustomEvent,
    EventTarget: MockEventTarget,
    DOMRect: MockDOMRect,
    DOMRectList: MockDOMRectList,
    Element: MockElement,
    HTMLCanvasElement: MockHTMLCanvasElement,
    CanvasRenderingContext2D: MockCanvasRenderingContext2D,
    WebGLRenderingContext: MockWebGLRenderingContext,
    AudioBuffer: MockAudioBuffer,
    Navigator: MockNavigator,
    navigator: new MockNavigator(),
    Screen: MockScreen,
    screen: new MockScreen(),
    Performance: MockPerformance,
    performance: new MockPerformance(),
    Document: MockDocument,
    document: new MockDocument(),
    crypto: globalThis.crypto,
    setTimeout,
  };
  Object.setPrototypeOf(sandbox, MockEventTarget.prototype);
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  const keysBefore = new Set(Object.getOwnPropertyNames(sandbox));

  const presetCode = fs.readFileSync(path.join(ROOT, `src/inject/preset-${bootProfile}.js`), 'utf8');
  const mainCode = fs.readFileSync(path.join(ROOT, 'src/inject/main.js'), 'utf8');
  vm.runInContext(presetCode, ctx);
  vm.runInContext(mainCode, ctx);

  const keysAfter = Object.getOwnPropertyNames(sandbox);
  const leakedKeys = keysAfter.filter((k) => !keysBefore.has(k));

  return { ctx, sandbox, leakedKeys };
}

test('MAIN world engine leaks zero globals and passes V8 stealth & CreepJS lie checks', () => {
  const { ctx, sandbox, leakedKeys } = createMockRealm('https://site-a.example', 'balanced');

  assert.deepEqual(leakedKeys, [], `Leaked globals detected: ${leakedKeys.join(', ')}`);
  assert.equal('__aegis_boot__' in sandbox, false);

  const report = vm.runInContext(`
    (() => {
      const checks = {};
      const toDataURL = HTMLCanvasElement.prototype.toDataURL;
      const getImageData = CanvasRenderingContext2D.prototype.getImageData;
      const glGetParam = WebGLRenderingContext.prototype.getParameter;
      const hwDesc = Object.getOwnPropertyDescriptor(Navigator.prototype, 'hardwareConcurrency');
      const hwGet = hwDesc.get;

      checks.toStringSelf = Function.prototype.toString.toString().includes('[native code]');
      checks.toDataURLToString = toDataURL.toString().includes('toDataURL');
      checks.getImageDataNoProto = !('prototype' in getImageData);
      checks.hwGetterNoProto = !('prototype' in hwGet);
      checks.hwName = hwGet.name;
      checks.hwLength = hwGet.length;

      try { new toDataURL(); checks.notCtor = false; } catch (e) { checks.notCtor = e instanceof TypeError; }
      try { Object.setPrototypeOf(toDataURL, toDataURL); checks.cycle1 = false; } catch (e) { checks.cycle1 = e instanceof TypeError && /Cyclic/.test(e.message); }
      try { Object.setPrototypeOf(hwGet, Object.create(hwGet)); checks.cycle2 = false; } catch (e) { checks.cycle2 = e instanceof TypeError && /Cyclic/.test(e.message); }
      try { hwGet.call({}); checks.illegalThis = false; } catch (e) { checks.illegalThis = Boolean(e && e.name === 'TypeError'); }
      try { Function.prototype.toString.call({}); checks.badToStringThis = false; } catch (e) { checks.badToStringThis = e instanceof TypeError; }

      checks.hwValue = navigator.hardwareConcurrency;
      checks.memValue = navigator.deviceMemory;
      checks.colorDepth = screen.colorDepth;

      const gl = new WebGLRenderingContext();
      checks.webglVendor = gl.getParameter(0x9245);
      checks.webglRenderer = gl.getParameter(0x9246);

      return checks;
    })();
  `, ctx);

  assert.equal(report.toStringSelf, true);
  assert.equal(report.toDataURLToString, true);
  assert.equal(report.getImageDataNoProto, true);
  assert.equal(report.hwGetterNoProto, true);
  assert.equal(report.notCtor, true);
  assert.equal(report.cycle1, true);
  assert.equal(report.cycle2, true);
  assert.equal(report.illegalThis, true);
  assert.equal(report.badToStringThis, true);
  assert.ok([4, 8].includes(report.hwValue));
  assert.ok([4, 8].includes(report.memValue));
  assert.equal(report.colorDepth, 24);
  assert.notEqual(report.webglRenderer, 'Real Secret GPU 9999');
  assert.match(report.webglRenderer, /ANGLE|Mesa|Intel|AMD/);
});

test('Canvas edge-aware perturbation preserves solid fills & tiny probes, alters complex drawings deterministically', () => {
  const realmA = createMockRealm('https://origin-a.test', 'balanced');
  const realmB = createMockRealm('https://origin-b.test', 'balanced');

  const testScript = `
    (() => {
      // 1. Solid red 20x20 rectangle (canary lie-detector test) -> MUST NOT be modified
      const solid = new HTMLCanvasElement(20, 20);
      for (let i = 0; i < solid._imgData.data.length; i += 4) {
        solid._imgData.data[i] = 200;
        solid._imgData.data[i + 1] = 40;
        solid._imgData.data[i + 2] = 40;
        solid._imgData.data[i + 3] = 255;
      }
      const solidBefore = Array.from(solid._imgData.data);
      const solidRead = solid.getContext('2d').getImageData(0, 0, 20, 20);
      const solidUnchanged = solidBefore.every((v, i) => v === solidRead.data[i]);

      // 1b. Monochrome 21x120 BrowserScan n0() canary (#66666666 + alpha-varying "H") -> MUST NOT be modified
      const monoCanary = new HTMLCanvasElement(21, 120);
      for (let y = 0; y < 120; y++) {
        for (let x = 0; x < 21; x++) {
          const idx = (y * 21 + x) * 4;
          monoCanary._imgData.data[idx] = 102;
          monoCanary._imgData.data[idx + 1] = 102;
          monoCanary._imgData.data[idx + 2] = 102;
          monoCanary._imgData.data[idx + 3] = (y >= 6 && y <= 14 && x >= 5 && x <= 14) ? (102 + ((x + y) * 5) % 60) : 102;
        }
      }
      const monoBefore = Array.from(monoCanary._imgData.data);
      const monoRead = monoCanary.getContext('2d').getImageData(0, 0, 21, 120);
      const monoUnchanged = monoBefore.every((v, i) => v === monoRead.data[i]);

      // 2. Multi-hue anti-aliased semi-transparent 40x40 canvas -> RGB MUST stay 100% untouched, alpha LSB flipped by <=1 deterministically
      const complex = new HTMLCanvasElement(40, 40);
      for (let y = 0; y < 40; y++) {
        for (let x = 0; x < 40; x++) {
          const idx = (y * 40 + x) * 4;
          complex._imgData.data[idx] = x < 20 ? 0 : 255;
          complex._imgData.data[idx + 1] = 255;
          complex._imgData.data[idx + 2] = y < 20 ? 0 : 255;
          // Smooth anti-aliased alpha transition 40..236
          complex._imgData.data[idx + 3] = 40 + (((x + y) * 3) % 196);
        }
      }
      const origCopy = Array.from(complex._imgData.data);
      const read1 = Array.from(complex.getContext('2d').getImageData(0, 0, 40, 40).data);
      const read2 = Array.from(complex.getContext('2d').getImageData(0, 0, 40, 40).data);

      let diffs = 0;
      let rgbDiffs = 0;
      let maxDelta = 0;
      for (let i = 0; i < origCopy.length; i++) {
        const d = Math.abs(origCopy[i] - read1[i]);
        if (d > 0) {
          diffs++;
          if ((i & 3) !== 3) rgbDiffs++;
        }
        if (d > maxDelta) maxDelta = d;
      }
      const deterministic = read1.every((v, i) => v === read2[i]);
      const liveCanvasUntouched = origCopy.every((v, i) => v === complex._imgData.data[i]);

      return { solidUnchanged, monoUnchanged, diffs, rgbDiffs, maxDelta, deterministic, liveCanvasUntouched, sig: read1.join(',') };
    })();
  `;

  const resA = vm.runInContext(testScript, realmA.ctx);
  const resB = vm.runInContext(testScript, realmB.ctx);

  assert.equal(resA.solidUnchanged, true, 'Solid color canvas must stay untouched');
  assert.equal(resA.monoUnchanged, true, 'Monochrome 21x120 BrowserScan n0() canary must stay untouched');
  assert.equal(resA.rgbDiffs, 0, 'RGB channels must NEVER be modified');
  assert.ok(resA.diffs > 0, 'Anti-aliased semi-transparent canvas must flip alpha LSB');
  assert.equal(resA.maxDelta, 1, 'Alpha perturbation must never exceed +-1 LSB');
  assert.equal(resA.deterministic, true, 'Repeated reads on same origin must be 100% deterministic');
  assert.equal(resA.liveCanvasUntouched, true, 'Original live canvas must never be mutated');
  assert.notEqual(resA.sig, resB.sig, 'Different origins must produce different canvas fingerprints');
});

test('AudioBuffer, DOMRect invariants, and strict Performance.now monotonicity', () => {
  const { ctx } = createMockRealm('https://strict.example.test', 'strict');

  const res = vm.runInContext(`
    (() => {
      // Silent audio buffer -> untouched
      const silent = new AudioBuffer(new Float32Array(256));
      const silentOut = silent.getChannelData(0);
      const silentUntouched = silentOut.every((v) => v === 0);

      // Signal audio buffer -> subtle inaudible perturbation, identical on 2nd call
      const src = new Float32Array(512);
      for (let i = 0; i < src.length; i++) src[i] = Math.sin(i * 0.1) * 0.5;
      const origSnapshot = Array.from(src);
      const buf = new AudioBuffer(src);
      const ch1 = Array.from(buf.getChannelData(0));
      const ch2 = Array.from(buf.getChannelData(0));
      let audioDiffs = 0;
      let maxAudioDelta = 0;
      for (let i = 0; i < origSnapshot.length; i++) {
        const d = Math.abs(origSnapshot[i] - ch1[i]);
        if (d > 0) audioDiffs++;
        if (d > maxAudioDelta) maxAudioDelta = d;
      }
      const audioConsistent = ch1.every((v, i) => v === ch2[i]);

      // DOMRect invariants
      const el = new Element();
      const r1 = el.getBoundingClientRect();
      const r2 = el.getBoundingClientRect();
      const rectInvariants =
        r1 instanceof DOMRect &&
        Math.abs((r1.left + r1.width) - r1.right) < 1e-12 &&
        Math.abs((r1.top + r1.height) - r1.bottom) < 1e-12 &&
        r1.x === r1.left &&
        r1.y === r1.top &&
        r1.width === r2.width &&
        Math.abs(r1.width - 120.25) < 0.01 &&
        r1.width !== 120.25;

      // Monotonic coarsened performance.now()
      const times = [];
      for (let i = 0; i < 20; i++) times.push(performance.now());
      let monotonic = true;
      for (let i = 1; i < times.length; i++) {
        if (times[i] < times[i - 1]) monotonic = false;
      }

      return { silentUntouched, audioDiffs, maxAudioDelta, audioConsistent, rectInvariants, monotonic };
    })();
  `, ctx);

  assert.equal(res.silentUntouched, true);
  assert.ok(res.audioDiffs > 0);
  assert.ok(res.maxAudioDelta < 1e-5, `Audio perturbation too loud: ${res.maxAudioDelta}`);
  assert.equal(res.audioConsistent, true);
  assert.equal(res.rectInvariants, true);
  assert.equal(res.monotonic, true);
});
