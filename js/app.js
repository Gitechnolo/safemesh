/* ============================================================
   ReteSicura / SafeMesh — app.js (Core Application)
   Zero dependencies. Vanilla JS ESModules.
   Handles: routing, triage engine, med check, mesh init, settings
   ============================================================ */

import { CRDTNode } from './crdt.js';
import { MeshNode } from './mesh.js';
import { CryptoEngine } from './crypto.js';
import { TriageEngine } from './ai.js';
import { initI18n } from './i18n.js';

// Stato centrale in memoria: l'app resta operativa in locale anche senza rete
const state = {
  currentView: 'triover',
  crdt: null,
  mesh: null,
  crypto: null,
  triage: null,
  medications: [],
  peerId: crypto.randomUUID().slice(0, 8),
  nodeName: localStorage.getItem('netsicura_name') || 'Nodo-' + crypto.randomUUID().slice(0, 4),
  lang: localStorage.getItem('netsicura_lang') || 'it'
};

let lastMedCheckResult = null;

const DB_NAME = 'netsicura_db';
const DB_VERSION = 1;

function translate(key, params = {}) {
  if (window.i18n && typeof window.i18n.t === 'function') {
    return window.i18n.t(key, params);
  }
  return key;
}

// Persistenza locale su IndexedDB: ogni objectStore usa `id` come keyPath
async function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('medications')) {
        db.createObjectStore('medications', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('messages')) {
        db.createObjectStore('messages', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('peers')) {
        db.createObjectStore('peers', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(storeName, data) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(data);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function dbGetAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Registra eventi locali con vector clock CRDT e li salva nello store `messages`
async function recordCRDTEntry(type, data, customId = null) {
  state.crdt.tick(state.peerId);
  const entry = {
    type,
    id: customId || crypto.randomUUID(),
    version: { ...state.crdt.vectorClock },
    data,
    timestamp: Date.now()
  };
  await dbPut('messages', entry);
  state.crdt.append(entry);
  return entry;
}

function switchView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('#main-nav button').forEach(b => b.classList.remove('active'));
  const view = document.getElementById(`view-${viewName}`);
  const btn = document.querySelector(`#main-nav button[data-view="${viewName}"]`);
  if (view) view.classList.add('active');
  if (btn) btn.classList.add('active');
  state.currentView = viewName;
}

document.querySelectorAll('#main-nav button').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

function initTriage() {
  state.triage = new TriageEngine();
}

document.getElementById('triage-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const symptoms = {
    fever: document.getElementById('tri-fever').checked,
    breathing: document.getElementById('tri-breathing').checked,
    pain: document.getElementById('tri-pain').checked,
    dehydration: document.getElementById('tri-dehydration').checked,
    bleeding: document.getElementById('tri-bleeding').checked,
    neuro: document.getElementById('tri-neuro').checked
  };
  const age = parseInt(document.getElementById('tri-age').value, 10) || 0;

  const result = state.triage.analyze(symptoms, age, state.lang);
  const box = document.getElementById('triage-result');
  box.hidden = false;
  box.className = `result-box ${result.severity}`;
  box.innerHTML = `
    <strong>🩺 ${result.level}</strong><br>
    ${result.advice.replace(/\n/g, '<br>')}
    <br><small style="color:var(--text-muted)">ID: ${result.id} | ${new Date().toISOString()}</small>
  `;

  await recordCRDTEntry('triage', { symptoms, age, result }, result.id);
  logMesh(`Triage registrato: ${result.level}`);
});

function mergeUniqueMedications(baseList, extraList) {
  const seen = new Set();
  const merged = [];

  for (const med of [...baseList, ...extraList]) {
    const key = med.id
      ? `id:${String(med.id).toLowerCase()}`
      : `nb:${String(med.name || '').trim().toLowerCase()}|${String(med.batch || '').trim().toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(med);
    }
  }

  return merged;
}

// Unisce il catalogo JSON statico con i record locali su IndexedDB;
// in assenza del JSON in offline prosegue con i dati già presenti in locale
async function loadMedications() {
  let jsonMeds = [];
  try {
    const response = await fetch('data/medications.json');
    if (response.ok) {
      jsonMeds = await response.json();
    } else {
      console.warn('Medications JSON not found, using fallback');
    }
  } catch (e) {
    console.warn('Medications JSON not found, using fallback');
  }

  const dbMeds = await dbGetAll('medications');
  state.medications = mergeUniqueMedications(jsonMeds, dbMeds);

  const datalist = document.getElementById('med-suggestions');
  if (datalist) {
    const names = [...new Set(state.medications.map(m => m.name).filter(Boolean))];
    datalist.innerHTML = names.map(n => `<option value="${n}">`).join('');
  }
}

function renderMedCheckResult(result = lastMedCheckResult) {
  const box = document.getElementById('med-result');
  if (!box || !result) return;

  box.hidden = false;

  if (result.found && result.med) {
    const channels = result.med.authorized_channels || [];
    const channelsText = channels.length > 0
      ? channels.join(', ')
      : translate('medcheck.no_channels');

    box.className = 'result-box success';
    box.innerHTML = `
      <strong>${translate('medcheck.safe')} — ${result.med.name}</strong><br>
      ${translate('medcheck.batch_label')}: ${result.med.batch}<br>
      ${translate('medcheck.channels_label')}: ${channelsText}<br>
      <small style="color:var(--text-muted)">${translate('common.verified')} | ${result.checkedAt}</small>
    `;
  } else {
    box.className = 'result-box warning';
    box.innerHTML = `
      <strong>${translate('medcheck.not_found')}</strong><br>
      ${translate('medcheck.name_label')}: ${result.queryName} | ${translate('medcheck.batch_label')}: ${result.queryBatch}<br>
      <small style="color:var(--text-muted)">${translate('medcheck.not_found_hint')}</small>
    `;
  }
}

document.getElementById('med-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('med-name').value.trim().toLowerCase();
  const batch = document.getElementById('med-batch').value.trim();

  if (!name || !batch) {
    alert('Inserisci nome farmaco e numero lotto');
    return;
  }

  const med = state.medications.find(m =>
    m.name.toLowerCase().includes(name) && m.batch?.toLowerCase().includes(batch.toLowerCase())
  );

  const checkedAt = new Date().toISOString();

  if (med) {
    lastMedCheckResult = {
      found: true,
      med,
      checkedAt
    };
    renderMedCheckResult();
    logMesh(`Verifica farmaco OK: ${med.name}`);
  } else {
    lastMedCheckResult = {
      found: false,
      queryName: name,
      queryBatch: batch,
      checkedAt
    };
    renderMedCheckResult();
    logMesh(`Verifica farmaco non trovata: ${name}`);
    await recordCRDTEntry('med_check_pending', { name, batch });
  }
});

// Inizializza crittografia, log CRDT e trasporto P2P (Web Bluetooth / WebRTC)
function initMesh() {
  state.crypto = new CryptoEngine();
  state.crdt = new CRDTNode();
  state.mesh = new MeshNode(state.peerId, state.nodeName);
  window.mesh = state.mesh;

  document.getElementById('mesh-scan').addEventListener('click', async () => {
    await state.mesh.startScan();
    updateMeshStatus();
  });

  document.getElementById('mesh-broadcast').addEventListener('click', () => {
    document.getElementById('mesh-msg-form').classList.toggle('hidden');
  });

  document.getElementById('mesh-msg-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('mesh-msg-input').value.trim();
    if (!msg) return;

    const encrypted = await state.crypto.encryptMessage(msg);
    const entry = await recordCRDTEntry('mesh_message', {
      from: state.peerId,
      encrypted,
      timestamp: Date.now()
    });

    state.mesh.broadcast(entry);
    document.getElementById('mesh-msg-input').value = '';
    logMesh('Messaggio inviato (crittografato)');
  });

  updateMeshStatus();
  state.mesh.onPeer = (peer) => {
    logMesh(`Nodo rilevato: ${peer.name} (${peer.id})`);
    updateMeshStatus();
  };
  state.mesh.onMessage = (msg) => {
    logMesh(`Messaggio ricevuto: ${msg.data?.from || 'nodo'}`);
    state.crdt.append(msg);
  };
}

function updateMeshStatus() {
  const status = document.getElementById('mesh-status');
  if (!status) return;
  const peers = state.mesh?.peers || [];
  const stateLabel = state.mesh?.isScanning ? 'Scansione attiva' : 'In attesa';
  status.textContent = `📡 ${peers.length} nodo/i rilevato/i — ${stateLabel}`;

  if (peers.length > 0) {
    document.getElementById('mesh-broadcast').hidden = false;
  }
}

function logMesh(text) {
  const log = document.getElementById('mesh-log');
  if (!log) return;
  const p = document.createElement('p');
  p.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
  log.prepend(p);
}

async function applyLanguage(nextLang) {
  state.lang = nextLang;
  localStorage.setItem('netsicura_lang', nextLang);
  const selectEl = document.getElementById('setting-lang');
  if (selectEl && selectEl.value !== nextLang) {
    selectEl.value = nextLang;
  }

  if (window.i18n && typeof window.i18n.loadTranslations === 'function') {
    const ok = await window.i18n.loadTranslations(nextLang);
    if (ok && typeof window.i18n.applyTranslations === 'function') {
      window.i18n.applyTranslations();
    }
  }

  if (lastMedCheckResult) {
    renderMedCheckResult(lastMedCheckResult);
  }
}

// Valida struttura e campi minimi (`id`) prima di scrivere su IndexedDB,
// tutelando l'integrità dei dati locali senza bloccare la portabilità JSON
function sanitizeStoreItems(rawList) {
  if (!Array.isArray(rawList)) {
    return { valid: [], skipped: 0 };
  }

  const valid = [];
  let skipped = 0;

  for (const item of rawList) {
    const hasValidId =
      typeof item === 'object' &&
      item !== null &&
      !Array.isArray(item) &&
      ((typeof item.id === 'string' && item.id.trim().length > 0) ||
        (typeof item.id === 'number' && Number.isFinite(item.id)));

    if (hasValidId) {
      valid.push(item);
    } else {
      skipped += 1;
    }
  }

  return { valid, skipped };
}

function validateImportPayload(data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('Il file JSON deve contenere un oggetto radice valido.');
  }

  const stores = ['medications', 'messages', 'peers'];
  const presentStores = stores.filter((key) => Object.prototype.hasOwnProperty.call(data, key));

  if (presentStores.length === 0) {
    throw new Error('Nessuna sezione valida (medications, messages, peers) trovata nel file.');
  }

  const normalized = {};
  let totalValid = 0;
  let totalSkipped = 0;

  for (const store of presentStores) {
    if (data[store] !== undefined && data[store] !== null && !Array.isArray(data[store])) {
      throw new Error(`La sezione "${store}" deve essere un array.`);
    }
    const { valid, skipped } = sanitizeStoreItems(data[store] || []);
    normalized[store] = valid;
    totalValid += valid.length;
    totalSkipped += skipped;
  }

  if (totalValid === 0) {
    throw new Error('Nessun record valido con "id" trovato da importare.');
  }

  return { normalized, totalValid, totalSkipped };
}

function initSettings() {
  const nameInput = document.getElementById('setting-name');
  const langSelect = document.getElementById('setting-lang');

  nameInput.value = state.nodeName;
  langSelect.value = state.lang;

  nameInput.addEventListener('change', (e) => {
    state.nodeName = e.target.value;
    localStorage.setItem('netsicura_name', e.target.value);
    if (state.mesh) state.mesh.updateName(e.target.value);
  });

  langSelect.addEventListener('change', async (e) => {
    await applyLanguage(e.target.value);
  });

  document.getElementById('db-export').addEventListener('click', async () => {
    const data = {
      medications: await dbGetAll('medications'),
      messages: await dbGetAll('messages'),
      peers: await dbGetAll('peers'),
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `netsicura-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    document.getElementById('db-status').textContent = '✅ Database esportato';
  });

  document.getElementById('db-import').addEventListener('click', () => {
    const statusEl = document.getElementById('db-status');
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const { normalized, totalValid, totalSkipped } = validateImportPayload(parsed);

        for (const [store, items] of Object.entries(normalized)) {
          for (const item of items) {
            await dbPut(store, item);
          }
        }

        await loadMedications();

        statusEl.textContent = totalSkipped > 0
          ? `✅ Importati ${totalValid} record (${totalSkipped} elementi non validi ignorati)`
          : `✅ Database importato (${totalValid} record)`;
      } catch (err) {
        console.error('Errore importazione JSON:', err);
        statusEl.textContent = `❌ Importazione annullata: ${err.message || 'JSON non valido'}`;
      }
    };
    input.click();
  });
}

// Registra il Service Worker per il caching offline-first (`./sw.js`)
async function registerSW() {
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('./sw.js');
      console.log('Service Worker registrato');
    } catch (e) {
      console.warn('SW registration failed:', e);
    }
  }
}

async function init() {
  console.log('ReteSicura starting...');
  console.log('Peer ID:', state.peerId);
  console.log('Node name:', state.nodeName);

  initTriage();
  initMesh();
  const detectedLang = await initI18n();
  state.lang = detectedLang || state.lang;
  initSettings();
  await loadMedications();
  await registerSW();

  if (!navigator.bluetooth) {
    console.warn('Web Bluetooth non supportato — la mesh funzionerà solo via WebRTC');
  }

  switchView('triover');
  console.log('ReteSicura pronto');
}

init();