/**
 * AegisFP — Popup Controller
 */

import { PROFILES, VECTOR_LABELS } from '../shared/constants.js';

const el = {
  root: document.getElementById('popupRoot'),
  globalToggle: document.getElementById('globalToggle'),
  globalStatusBadge: document.getElementById('globalStatusBadge'),
  globalStatusText: document.getElementById('globalStatusText'),
  siteHost: document.getElementById('siteHost'),
  siteStatusBadge: document.getElementById('siteStatusBadge'),
  siteStatusText: document.getElementById('siteStatusText'),
  whitelistBtn: document.getElementById('whitelistBtn'),
  reloadBanner: document.getElementById('reloadBanner'),
  reloadTabBtn: document.getElementById('reloadTabBtn'),
  customBadge: document.getElementById('customBadge'),
  profileSummary: document.getElementById('profileSummary'),
  profileButtons: Array.from(document.querySelectorAll('[data-profile]')),
  seedShort: document.getElementById('seedShort'),
  rotateSeedBtn: document.getElementById('rotateSeedBtn'),
  rotateIcon: document.getElementById('rotateIcon'),
  totalProbes: document.getElementById('totalProbes'),
  vectorList: document.getElementById('vectorList'),
  emptyTelemetry: document.getElementById('emptyTelemetry'),
  openOptionsBtn: document.getElementById('openOptionsBtn'),
  openDiagBtn: document.getElementById('openDiagBtn'),
  toast: document.getElementById('toast'),
};

let currentState = null;
let toastTimer = null;

function showToast(text) {
  el.toast.textContent = text;
  el.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.classList.remove('visible');
  }, 2100);
}

function sendMsg(payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false });
    });
  });
}

function render(state) {
  if (!state || !state.ok) return;
  currentState = state;
  const { config, seedShort, hostname, isWebPage, whitelisted, tabTelemetry } = state;

  // Global status
  el.globalToggle.checked = config.enabled;
  el.root.classList.toggle('paused-overlay', !config.enabled);
  el.globalStatusBadge.className = `status-badge ${config.enabled ? 'active' : 'muted'}`;
  el.globalStatusText.textContent = config.enabled ? 'Activo' : 'Pausado';

  // Site section
  if (!isWebPage) {
    el.siteHost.textContent = 'Página interna del navegador';
    el.siteStatusBadge.className = 'status-badge muted';
    el.siteStatusText.textContent = 'No aplicable';
    el.whitelistBtn.classList.add('hidden');
  } else {
    el.siteHost.textContent = hostname;
    el.whitelistBtn.classList.remove('hidden');
    if (!config.enabled) {
      el.siteStatusBadge.className = 'status-badge muted';
      el.siteStatusText.textContent = 'Protección pausada';
      el.whitelistBtn.textContent = whitelisted ? 'Quitar excepción' : 'Excepción';
    } else if (whitelisted) {
      el.siteStatusBadge.className = 'status-badge warn';
      el.siteStatusText.textContent = 'En lista blanca (0% inyección)';
      el.whitelistBtn.textContent = 'Proteger sitio';
    } else {
      el.siteStatusBadge.className = 'status-badge active';
      el.siteStatusText.textContent = 'Escudo activo';
      el.whitelistBtn.textContent = 'Excepción';
    }
  }

  // Profile selector
  const isCustom = config.profile === 'custom';
  el.customBadge.classList.toggle('hidden', !isCustom);
  for (const btn of el.profileButtons) {
    btn.classList.toggle('active', btn.dataset.profile === config.profile);
  }
  if (isCustom) {
    el.profileSummary.textContent = 'Configuración personalizada de módulos desde Opciones avanzadas.';
  } else if (PROFILES[config.profile]) {
    el.profileSummary.textContent = PROFILES[config.profile].summary;
  }

  // Seed
  el.seedShort.textContent = seedShort;

  // Telemetry
  const vectors = (tabTelemetry && tabTelemetry.vectors) || {};
  const entries = Object.entries(vectors)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const total = entries.reduce((sum, [, c]) => sum + c, 0);
  el.totalProbes.textContent = String(total);
  el.vectorList.textContent = '';

  if (entries.length === 0) {
    el.emptyTelemetry.classList.remove('hidden');
  } else {
    el.emptyTelemetry.classList.add('hidden');
    for (const [vec, count] of entries) {
      const chip = document.createElement('span');
      chip.className = 'vector-chip';

      const name = document.createElement('span');
      name.textContent = VECTOR_LABELS[vec] || vec;

      const badge = document.createElement('span');
      badge.className = 'vector-count mono';
      badge.textContent = String(count);

      chip.append(name, badge);
      el.vectorList.appendChild(chip);
    }
  }
}

async function refresh() {
  const state = await sendMsg({ type: 'GET_POPUP_STATE' });
  render(state);
}

// Event Listeners
el.globalToggle.addEventListener('change', async () => {
  if (!currentState) return;
  const enabled = el.globalToggle.checked;
  const res = await sendMsg({
    type: 'UPDATE_CONFIG',
    config: { ...currentState.config, enabled },
  });
  if (res.ok) {
    showToast(enabled ? 'Protección activada' : 'Protección pausada');
    if (currentState.isWebPage) el.reloadBanner.classList.remove('hidden');
    await refresh();
  }
});

for (const btn of el.profileButtons) {
  btn.addEventListener('click', async () => {
    const profile = btn.dataset.profile;
    const res = await sendMsg({ type: 'APPLY_PROFILE', profile });
    if (res.ok) {
      showToast(`Perfil: ${PROFILES[profile]?.label || profile}`);
      if (currentState?.isWebPage) el.reloadBanner.classList.remove('hidden');
      await refresh();
    }
  });
}

el.whitelistBtn.addEventListener('click', async () => {
  if (!currentState || !currentState.hostname) return;
  const res = await sendMsg({
    type: 'TOGGLE_WHITELIST',
    domain: currentState.hostname,
  });
  if (res.ok) {
    showToast(res.whitelisted ? 'Añadido a lista blanca' : 'Protección restaurada');
    el.reloadBanner.classList.remove('hidden');
    await refresh();
  }
});

el.reloadTabBtn.addEventListener('click', async () => {
  if (currentState && typeof currentState.tabId === 'number') {
    await chrome.tabs.reload(currentState.tabId);
    window.close();
  }
});

el.rotateSeedBtn.addEventListener('click', async () => {
  el.rotateIcon.classList.add('spinning');
  const res = await sendMsg({ type: 'ROTATE_SEED' });
  setTimeout(() => el.rotateIcon.classList.remove('spinning'), 380);
  if (res.ok) {
    el.seedShort.textContent = res.seedShort;
    showToast('Nueva identidad generada');
    if (currentState?.isWebPage) el.reloadBanner.classList.remove('hidden');
  }
});

el.openOptionsBtn.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

el.openDiagBtn.addEventListener('click', () => {
  const url = chrome.runtime.getURL('src/ui/options.html#diagnostics');
  chrome.tabs.create({ url });
});

refresh();
