/**
 * AegisFP v2.2 — Options Dashboard Controller
 */

import {
  DEFAULT_CONFIG,
  DEVICE_SLOTS,
  REGION_PRESETS,
  MODULE_DEFINITIONS,
  PROFILES,
  VECTOR_LABELS,
  normalizeDomain,
} from '../shared/constants.js';

const navButtons = Array.from(document.querySelectorAll('.nav-item'));
const sections = {
  shields: document.getElementById('section-shields'),
  sites: document.getElementById('section-sites'),
  identity: document.getElementById('section-identity'),
  diagnostics: document.getElementById('section-diagnostics'),
};

const el = {
  sidebarVersion: document.getElementById('sidebarVersion'),
  optProfileBadge: document.getElementById('optProfileBadge'),
  optProfileSummary: document.getElementById('optProfileSummary'),
  optProfileBtns: Array.from(document.querySelectorAll('[data-opt-profile]')),
  moduleList: document.getElementById('moduleList'),
  webrtcPolicySelect: document.getElementById('webrtcPolicySelect'),
  stripClientHintsToggle: document.getElementById('stripClientHintsToggle'),
  sendGpcToggle: document.getElementById('sendGpcToggle'),
  showBadgeToggle: document.getElementById('showBadgeToggle'),
  logEnabledToggle: document.getElementById('logEnabledToggle'),
  whitelistForm: document.getElementById('whitelistForm'),
  whitelistInput: document.getElementById('whitelistInput'),
  whitelistContainer: document.getElementById('whitelistContainer'),
  siteProfileForm: document.getElementById('siteProfileForm'),
  siteProfileDomain: document.getElementById('siteProfileDomain'),
  siteProfileSelect: document.getElementById('siteProfileSelect'),
  siteProfileContainer: document.getElementById('siteProfileContainer'),
  optDeviceLabel: document.getElementById('optDeviceLabel'),
  optDeviceSpecs: document.getElementById('optDeviceSpecs'),
  optSeedFull: document.getElementById('optSeedFull'),
  chkCleanCookies: document.getElementById('chkCleanCookies'),
  chkCleanStorage: document.getElementById('chkCleanStorage'),
  chkCleanSW: document.getElementById('chkCleanSW'),
  chkCleanCache: document.getElementById('chkCleanCache'),
  optNewDeviceCleanBtn: document.getElementById('optNewDeviceCleanBtn'),
  optNewDeviceOnlyBtn: document.getElementById('optNewDeviceOnlyBtn'),
  regionPresetSelect: document.getElementById('regionPresetSelect'),
  seedRotationSelect: document.getElementById('seedRotationSelect'),
  exportConfigBtn: document.getElementById('exportConfigBtn'),
  importConfigBtn: document.getElementById('importConfigBtn'),
  importFileInput: document.getElementById('importFileInput'),
  resetConfigBtn: document.getElementById('resetConfigBtn'),
  refreshDiagBtn: document.getElementById('refreshDiagBtn'),
  diagGrid: document.getElementById('diagGrid'),
  refreshLogsBtn: document.getElementById('refreshLogsBtn'),
  clearLogsBtn: document.getElementById('clearLogsBtn'),
  logFilterInput: document.getElementById('logFilterInput'),
  logTableBody: document.getElementById('logTableBody'),
  toast: document.getElementById('toast'),
};

let config = null;
let cachedLogs = [];
let toastTimer = null;

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('visible'), 2400);
}

function sendMsg(payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (res) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(res || { ok: false });
    });
  });
}

// Populate regional preset dropdown once
for (const preset of Object.values(REGION_PRESETS)) {
  const opt = document.createElement('option');
  opt.value = preset.id;
  opt.textContent = preset.label;
  el.regionPresetSelect.appendChild(opt);
}

function switchSection(name) {
  if (!sections[name]) name = 'shields';
  for (const [key, node] of Object.entries(sections)) {
    node.classList.toggle('hidden', key !== name);
  }
  for (const btn of navButtons) {
    btn.classList.toggle('active', btn.dataset.section === name);
  }
  if (name === 'diagnostics') {
    loadDiagnostics();
    loadLogs();
  }
}

for (const btn of navButtons) {
  btn.addEventListener('click', () => {
    const sec = btn.dataset.section;
    history.replaceState(null, '', `#${sec}`);
    switchSection(sec);
  });
}

function renderModules() {
  el.moduleList.textContent = '';
  for (const mod of MODULE_DEFINITIONS) {
    const row = document.createElement('div');
    row.className = 'setting-row';

    const info = document.createElement('div');
    info.className = 'setting-info';

    const name = document.createElement('div');
    name.className = 'setting-name';
    name.textContent = mod.name;

    const desc = document.createElement('div');
    desc.className = 'setting-desc';
    desc.textContent = mod.description;

    info.append(name, desc);

    const label = document.createElement('label');
    label.className = 'switch';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(config.modules[mod.id]);
    input.addEventListener('change', async () => {
      const nextModules = { ...config.modules, [mod.id]: input.checked };
      await saveAndRender({ ...config, profile: 'custom', modules: nextModules }, `${mod.name} actualizado`);
    });

    const track = document.createElement('span');
    track.className = 'switch-track';

    label.append(input, track);
    row.append(info, label);
    el.moduleList.appendChild(row);
  }
}

function renderWhitelist() {
  el.whitelistContainer.textContent = '';
  if (!config.whitelist.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No hay dominios en lista blanca todavía.';
    el.whitelistContainer.appendChild(empty);
    return;
  }

  for (const dom of config.whitelist) {
    const item = document.createElement('div');
    item.className = 'domain-item';

    const name = document.createElement('span');
    name.className = 'domain-name mono';
    name.textContent = dom;

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'btn btn-ghost';
    rm.textContent = 'Eliminar';
    rm.addEventListener('click', async () => {
      const next = config.whitelist.filter((d) => d !== dom);
      await saveAndRender({ ...config, whitelist: next }, `${dom} eliminado de lista blanca`);
    });

    item.append(name, rm);
    el.whitelistContainer.appendChild(item);
  }
}

function renderSiteProfiles() {
  el.siteProfileContainer.textContent = '';
  const entries = Object.entries(config.siteProfiles || {});
  if (!entries.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No hay reglas específicas por dominio.';
    el.siteProfileContainer.appendChild(empty);
    return;
  }

  for (const [dom, prof] of entries.sort((a, b) => a[0].localeCompare(b[0]))) {
    const item = document.createElement('div');
    item.className = 'domain-item';

    const left = document.createElement('div');
    const name = document.createElement('span');
    name.className = 'domain-name mono';
    name.textContent = dom;

    const badge = document.createElement('span');
    badge.className = 'status-badge active';
    badge.style.marginLeft = '10px';
    badge.textContent = PROFILES[prof]?.label || prof;

    left.append(name, badge);

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'btn btn-ghost';
    rm.textContent = 'Quitar';
    rm.addEventListener('click', async () => {
      const next = { ...config.siteProfiles };
      delete next[dom];
      await saveAndRender({ ...config, siteProfiles: next }, `Regla para ${dom} eliminada`);
    });

    item.append(left, rm);
    el.siteProfileContainer.appendChild(item);
  }
}

function renderConfig() {
  if (!config) return;

  const isCustom = config.profile === 'custom';
  el.optProfileBadge.textContent = isCustom
    ? 'Personalizado'
    : PROFILES[config.profile]?.label || config.profile;
  el.optProfileSummary.textContent = isCustom
    ? 'Algunos módulos fueron ajustados manualmente.'
    : PROFILES[config.profile]?.summary || '';

  for (const btn of el.optProfileBtns) {
    btn.classList.toggle('active', btn.dataset.optProfile === config.profile);
  }

  const slotInfo = DEVICE_SLOTS[config.deviceSlot % DEVICE_SLOTS.length] || DEVICE_SLOTS[0];
  el.optDeviceLabel.textContent = config.deviceLabel || slotInfo.tag;
  el.optDeviceSpecs.textContent = `Slot ${slotInfo.slot} · ${slotInfo.cores} cores · ${slotInfo.memory} GB RAM · Cohorte GPU: ${slotInfo.tier}`;

  el.webrtcPolicySelect.value = config.webrtcPolicy;
  el.stripClientHintsToggle.checked = Boolean(config.stripClientHints);
  el.sendGpcToggle.checked = Boolean(config.sendGpc);
  el.showBadgeToggle.checked = Boolean(config.showBadge);
  el.logEnabledToggle.checked = Boolean(config.logEnabled);
  el.regionPresetSelect.value = config.regionPreset || 'auto';
  el.seedRotationSelect.value = config.seedRotation;

  renderModules();
  renderWhitelist();
  renderSiteProfiles();
}

async function saveAndRender(nextConfig, toastMessage) {
  const res = await sendMsg({ type: 'UPDATE_CONFIG', config: nextConfig });
  if (res.ok) {
    config = res.config;
    renderConfig();
    if (toastMessage) showToast(toastMessage);
  } else {
    showToast('Error al guardar cambios');
  }
}

async function loadState() {
  const res = await sendMsg({ type: 'GET_POPUP_STATE' });
  if (!res.ok) return;
  config = res.config;
  el.optSeedFull.textContent = res.seed || '';
  const manifest = chrome.runtime.getManifest();
  el.sidebarVersion.textContent = `v${manifest.version} · MV${manifest.manifest_version}`;
  renderConfig();
}

async function loadDiagnostics() {
  const res = await sendMsg({ type: 'GET_DIAGNOSTICS' });
  el.diagGrid.textContent = '';
  if (!res.ok) return;

  const mainScript = res.registeredScripts.find((s) => s.id === 'aegisfp-main' && s.world === 'MAIN');
  const hasBridge = res.registeredScripts.some((s) => s.id === 'aegisfp-bridge' && s.world === 'ISOLATED');
  const regionInfo = REGION_PRESETS[res.regionPreset] || REGION_PRESETS.auto;

  const items = [
    {
      label: 'Inyección MAIN World (document_start)',
      value: !res.enabled
        ? 'Pausado por el usuario'
        : mainScript
        ? `Registrado y activo (slot-${res.deviceSlot}.js)`
        : 'No registrado',
    },
    {
      label: 'Puente ISOLATED World',
      value: !res.enabled ? 'Pausado por el usuario' : hasBridge ? 'Registrado y activo' : 'No registrado',
    },
    {
      label: 'Dispositivo virtual activo',
      value: `${res.deviceLabel} · ${res.seedShort}`,
    },
    {
      label: 'Región / Accept-Language DNR',
      value: regionInfo.id === 'auto'
        ? 'Automático (sistema real)'
        : `${regionInfo.timeZone} (${res.dynamicRulesCount} regla HTTP)`,
    },
    {
      label: 'Política WebRTC nativa',
      value: `${res.webrtc.value} (${res.webrtc.levelOfControl})`,
    },
    {
      label: 'Reglas HTTP estáticas & exclusiones',
      value: `${res.dnrRulesets.length ? res.dnrRulesets.join(', ') : 'Sin DNR estático'} · ${mainScript ? mainScript.excludeCount : 0} excl.`,
    },
  ];

  for (const item of items) {
    const card = document.createElement('div');
    card.className = 'diag-item';
    const lbl = document.createElement('div');
    lbl.className = 'diag-label';
    lbl.textContent = item.label;
    const val = document.createElement('div');
    val.className = 'diag-value mono';
    val.textContent = item.value;
    card.append(lbl, val);
    el.diagGrid.appendChild(card);
  }
}

function renderLogs() {
  const filter = (el.logFilterInput.value || '').trim().toLowerCase();
  const filtered = filter
    ? cachedLogs.filter((entry) => (entry.hostname || '').toLowerCase().includes(filter))
    : cachedLogs;

  el.logTableBody.textContent = '';
  if (!filtered.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 4;
    td.className = 'empty-state';
    td.style.padding = '16px 12px';
    td.textContent = filter ? 'Sin coincidencias para este filtro.' : 'Aún no hay eventos registrados.';
    tr.appendChild(td);
    el.logTableBody.appendChild(tr);
    return;
  }

  for (const entry of filtered) {
    const tr = document.createElement('tr');

    const tdTime = document.createElement('td');
    tdTime.className = 'mono';
    tdTime.textContent = new Date(entry.ts).toLocaleTimeString();

    const tdHost = document.createElement('td');
    tdHost.className = 'mono';
    tdHost.textContent = entry.hostname || '-';

    const tdVecs = document.createElement('td');
    for (const [k, v] of Object.entries(entry.vectors || {})) {
      const pill = document.createElement('span');
      pill.className = 'pill-inline';
      pill.textContent = `${VECTOR_LABELS[k] || k}: ${v}`;
      tdVecs.appendChild(pill);
    }

    const tdTotal = document.createElement('td');
    tdTotal.className = 'mono';
    tdTotal.textContent = String(entry.total || 0);

    tr.append(tdTime, tdHost, tdVecs, tdTotal);
    el.logTableBody.appendChild(tr);
  }
}

async function loadLogs() {
  const res = await sendMsg({ type: 'GET_LOGS' });
  if (res.ok) {
    cachedLogs = res.logs || [];
    renderLogs();
  }
}

async function triggerNewDevice(scope) {
  const cleanOptions = {
    cookies: el.chkCleanCookies.checked,
    storage: el.chkCleanStorage.checked,
    serviceWorkers: el.chkCleanSW.checked,
    cache: el.chkCleanCache.checked,
  };
  const res = await sendMsg({
    type: 'GENERATE_NEW_DEVICE',
    scope,
    cleanOptions,
    reloadTab: false,
  });
  if (res.ok) {
    config = res.config;
    el.optSeedFull.textContent = res.seed;
    renderConfig();
    showToast(
      scope === 'all'
        ? `Dispositivo limpiado · Nuevo perfil: ${config.deviceLabel}`
        : `Nuevo perfil generado: ${config.deviceLabel}`
    );
  } else {
    showToast('No se pudo generar el nuevo perfil');
  }
}

// Event Bindings
for (const btn of el.optProfileBtns) {
  btn.addEventListener('click', async () => {
    const profile = btn.dataset.optProfile;
    const res = await sendMsg({ type: 'APPLY_PROFILE', profile });
    if (res.ok) {
      config = res.config;
      renderConfig();
      showToast(`Perfil aplicado: ${PROFILES[profile]?.label || profile}`);
    }
  });
}

el.webrtcPolicySelect.addEventListener('change', () => {
  saveAndRender({ ...config, webrtcPolicy: el.webrtcPolicySelect.value }, 'Política WebRTC actualizada');
});

el.stripClientHintsToggle.addEventListener('change', () => {
  saveAndRender({ ...config, stripClientHints: el.stripClientHintsToggle.checked }, 'Reglas Client Hints actualizadas');
});

el.sendGpcToggle.addEventListener('change', () => {
  saveAndRender({ ...config, sendGpc: el.sendGpcToggle.checked }, 'Cabecera GPC actualizada');
});

el.showBadgeToggle.addEventListener('change', () => {
  saveAndRender({ ...config, showBadge: el.showBadgeToggle.checked }, 'Preferencia de icono guardada');
});

el.logEnabledToggle.addEventListener('change', () => {
  saveAndRender({ ...config, logEnabled: el.logEnabledToggle.checked }, 'Preferencia de registro guardada');
});

el.whitelistForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const norm = normalizeDomain(el.whitelistInput.value);
  if (!norm) {
    showToast('Introduce un dominio válido (ej. ejemplo.com)');
    return;
  }
  const next = Array.from(new Set([...config.whitelist, norm]));
  el.whitelistInput.value = '';
  await saveAndRender({ ...config, whitelist: next }, `${norm} añadido a lista blanca`);
});

el.siteProfileForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const norm = normalizeDomain(el.siteProfileDomain.value);
  if (!norm) {
    showToast('Introduce un dominio válido');
    return;
  }
  const prof = el.siteProfileSelect.value;
  el.siteProfileDomain.value = '';
  const next = { ...config.siteProfiles, [norm]: prof };
  await saveAndRender({ ...config, siteProfiles: next }, `Perfil ${PROFILES[prof]?.label} asignado a ${norm}`);
});

el.optNewDeviceCleanBtn.addEventListener('click', () => triggerNewDevice('all'));
el.optNewDeviceOnlyBtn.addEventListener('click', () => triggerNewDevice('fingerprint_only'));

el.regionPresetSelect.addEventListener('change', () => {
  const regionPreset = el.regionPresetSelect.value;
  saveAndRender({ ...config, regionPreset }, 'Región y zona horaria actualizadas');
});

el.seedRotationSelect.addEventListener('change', () => {
  saveAndRender({ ...config, seedRotation: el.seedRotationSelect.value }, 'Política de rotación guardada');
});

el.exportConfigBtn.addEventListener('click', () => {
  if (!config) return;
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aegisfp-config-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Configuración exportada');
});

el.importConfigBtn.addEventListener('click', () => {
  el.importFileInput.click();
});

el.importFileInput.addEventListener('change', async () => {
  const file = el.importFileInput.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const res = await sendMsg({ type: 'IMPORT_CONFIG', config: parsed });
    if (res.ok) {
      config = res.config;
      renderConfig();
      showToast('Configuración importada correctamente');
    } else {
      showToast('No se pudo importar el archivo');
    }
  } catch {
    showToast('Archivo JSON inválido');
  }
  el.importFileInput.value = '';
});

el.resetConfigBtn.addEventListener('click', async () => {
  await saveAndRender({ ...DEFAULT_CONFIG }, 'Valores predeterminados restaurados');
});

el.refreshDiagBtn.addEventListener('click', () => {
  loadDiagnostics();
  showToast('Diagnóstico actualizado');
});

el.refreshLogsBtn.addEventListener('click', () => {
  loadLogs();
  showToast('Registro actualizado');
});

el.clearLogsBtn.addEventListener('click', async () => {
  const res = await sendMsg({ type: 'CLEAR_LOGS' });
  if (res.ok) {
    cachedLogs = [];
    renderLogs();
    showToast('Registro limpiado');
  }
});

el.logFilterInput.addEventListener('input', renderLogs);

const initialHash = (window.location.hash || '').replace(/^#/, '');
if (initialHash && sections[initialHash]) {
  switchSection(initialHash);
}
loadState();
