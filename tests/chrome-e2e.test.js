/**
 * AegisFP — Real Google Chrome E2E & CreepJS-Style Stealth Audit
 *
 * Launches real Chrome with the unpacked extension loaded, connects via native
 * Node 22 WebSocket + Chrome DevTools Protocol (zero npm dependencies!),
 * verifies service worker boot, MAIN-world injection, CreepJS stealth invariants,
 * iframe & blob worker coherence, cross-origin unlinkability, and zero console errors
 * on Popup and Options pages.
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FIXTURE_HTML = fs.readFileSync(path.join(__dirname, 'fixture.html'), 'utf8');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function waitForDebugPort(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      return await fetchJson(`http://127.0.0.1:${port}/json/list`);
    } catch {
      await sleep(200);
    }
  }
  throw new Error('Timed out waiting for Chrome DevTools endpoint');
}

async function main() {
  // 1. Start two local HTTP origins to test cross-origin unlinkability
  const server1 = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(FIXTURE_HTML);
  });
  const server2 = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(FIXTURE_HTML);
  });

  await new Promise((r) => server1.listen(0, '127.0.0.1', r));
  await new Promise((r) => server2.listen(0, '127.0.0.1', r));
  const port1 = server1.address().port;
  const port2 = server2.address().port;

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegisfp-chrome-'));
  const debugPort = 9222 + Math.floor(Math.random() * 500);

  const chrome = spawn(
    'google-chrome',
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      `--user-data-dir=${userDataDir}`,
      `--remote-debugging-port=${debugPort}`,
      '--enable-unsafe-extension-debugging',
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let chromeStderr = '';
  chrome.stderr.on('data', (chunk) => { chromeStderr += chunk.toString(); });

  try {
    // Wait for Chrome DevTools endpoint and load our unpacked extension via official CDP
    await waitForDebugPort(debugPort);
    const verInfo = await fetchJson(`http://127.0.0.1:${debugPort}/json/version`);
    const browserCdp = new CdpClient(verInfo.webSocketDebuggerUrl);
    await browserCdp.connect();
    const loadRes = await browserCdp.send('Extensions.loadUnpacked', { path: ROOT });
    const extId = loadRes.id;
    assert.ok(extId, 'Extensions.loadUnpacked did not return an extension ID');
    browserCdp.close();
    console.log(`[E2E] Extension loaded via CDP Extensions.loadUnpacked (ID: ${extId})`);

    // Wait for extension service worker to finish onInstalled dynamic script registration
    let swTarget = null;
    for (let i = 0; i < 30; i++) {
      const targets = await fetchJson(`http://127.0.0.1:${debugPort}/json/list`);
      swTarget = targets.find((t) => t.type === 'service_worker' && t.url.includes(extId));
      if (swTarget) break;
      await sleep(200);
    }
    assert.ok(swTarget, 'Extension service worker did not start after loadUnpacked');
    await sleep(600);

    // 2. Helper to open a URL in a new tab and run JS evaluation
    async function openAndEval(url, evalExpr) {
      const target = await fetchJson(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
      const cdp = new CdpClient(target.webSocketDebuggerUrl);
      await cdp.connect();
      await cdp.send('Runtime.enable');
      await cdp.send('Page.enable');
      await sleep(900); // Let page load & bridge sync complete

      const evalRes = await cdp.send('Runtime.evaluate', {
        expression: evalExpr,
        awaitPromise: true,
        returnByValue: true,
      });

      const exceptions = cdp.events
        .filter((e) => e.method === 'Runtime.exceptionThrown')
        .map((e) => e.params?.exceptionDetails?.text || 'exception');

      cdp.close();
      await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`).catch(() => {});
      return { value: evalRes?.result?.value, exceptions };
    }

    // 3. Run full Stealth Audit on Origin 1
    const origin1Url = `http://127.0.0.1:${port1}/`;
    const run1 = await openAndEval(origin1Url, 'window.__runStealthAudit()');
    assert.deepEqual(run1.exceptions, [], `Uncaught exceptions on Origin 1: ${run1.exceptions.join('; ')}`);
    assert.ok(run1.value, 'Stealth audit returned no value on Origin 1');
    console.log('[E2E] Origin 1 Audit:', JSON.stringify(run1.value, null, 2));

    for (const [checkName, passed] of Object.entries(run1.value.checks)) {
      assert.equal(passed, true, `Stealth check FAILED on Origin 1: ${checkName} (errors: ${run1.value.errors.join('; ')})`);
    }

    // 4. Reload Origin 1 -> fingerprint MUST remain deterministic across reload
    const run1Reload = await openAndEval(origin1Url, 'window.__runStealthAudit()');
    assert.equal(
      run1Reload.value.metrics.canvasSample,
      run1.value.metrics.canvasSample,
      'Canvas fingerprint MUST be deterministic across reloads on the same origin'
    );
    assert.equal(
      run1Reload.value.metrics.audioSum,
      run1.value.metrics.audioSum,
      'Audio fingerprint MUST be deterministic across reloads on the same origin'
    );

    // 5. Open Origin 2 -> fingerprint MUST be unlinkable (different) from Origin 1
    const origin2Url = `http://127.0.0.1:${port2}/`;
    const run2 = await openAndEval(origin2Url, 'window.__runStealthAudit()');
    assert.deepEqual(run2.exceptions, [], `Uncaught exceptions on Origin 2: ${run2.exceptions.join('; ')}`);
    assert.notEqual(
      run2.value.metrics.canvasSample,
      run1.value.metrics.canvasSample,
      'Canvas fingerprint MUST differ across distinct origins'
    );
    assert.notEqual(
      run2.value.metrics.audioSum,
      run1.value.metrics.audioSum,
      'Audio fingerprint MUST differ across distinct origins'
    );
    console.log('[E2E] Cross-origin unlinkability & same-origin determinism PASSED!');

    // 6. Verify Popup & Options pages load with ZERO runtime errors & valid diagnostics
    const popupCheck = await openAndEval(
      `chrome-extension://${extId}/src/ui/popup.html`,
      '({ title: document.title, seed: document.getElementById("seedShort")?.textContent, activeBtn: document.querySelector(".segmented-btn.active")?.dataset?.profile })'
    );
    assert.deepEqual(popupCheck.exceptions, [], `Popup runtime errors: ${popupCheck.exceptions.join('; ')}`);
    assert.ok(popupCheck.value.seed && !popupCheck.value.seed.includes('----'), `Popup seed did not load: ${popupCheck.value.seed}`);
    console.log('[E2E] Popup UI check PASSED:', popupCheck.value);

    const optionsCheck = await openAndEval(
      `chrome-extension://${extId}/src/ui/options.html#diagnostics`,
      '({ title: document.title, modules: document.querySelectorAll("#moduleList .setting-row").length, diagCards: document.querySelectorAll("#diagGrid .diag-item").length, diagText: document.getElementById("diagGrid")?.innerText })'
    );
    assert.deepEqual(optionsCheck.exceptions, [], `Options runtime errors: ${optionsCheck.exceptions.join('; ')}`);
    assert.equal(optionsCheck.value.modules, 12, 'All 12 shield modules should render in Options');
    assert.equal(optionsCheck.value.diagCards, 6, 'All 6 diagnostic cards should render');
    assert.match(optionsCheck.value.diagText, /Registrado y activo/, 'Diagnostics must confirm MAIN & ISOLATED scripts registered');
    console.log('[E2E] Options UI & Diagnostics check PASSED!');

    console.log('\n✅ ALL REAL-CHROME E2E & STEALTH AUDIT CHECKS PASSED!');
  } finally {
    const exitPromise = new Promise((resolve) => chrome.once('exit', resolve));
    chrome.kill('SIGTERM');
    await Promise.race([exitPromise, sleep(2000)]);
    server1.close();
    server2.close();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(path.join(ROOT, '_metadata'), { recursive: true, force: true }); } catch {}
    if (chromeStderr.includes('FATAL')) {
      console.error('Chrome fatal stderr:', chromeStderr);
    }
  }
}

main().catch((err) => {
  console.error('❌ E2E FAILED:', err);
  process.exit(1);
});
