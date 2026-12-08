// @ts-check
// Einstellungen in %APPDATA%/Aura/settings.json (Linux: ~/.config/Aura).
// Der API-Key wird mit Electron safeStorage verschlüsselt (Windows DPAPI, unter Linux der Schlüsselbund).
const fs = require('fs');
const path = require('path');
const { app, safeStorage } = require('electron');
const { protectionOf, assertStorable, enableWeakIfAllowed } = require('./keystore');
const { SUPPORTED_LANGUAGES, detectSystemLanguage } = require('./renderer/i18n');

function defaultLanguage() {
  let appLocale = '';
  try {
    if (app && typeof app.getLocale === 'function') appLocale = app.getLocale() || '';
  } catch {}
  return detectSystemLanguage(appLocale);
}

const DEFAULTS = {
  // Kürzel, die unter Windows standardmäßig frei sind.
  hotkeyGemini: 'Control+Alt+Space', // Strg+Alt+G belegt Google Drive für Desktop
  hotkeyRambler: 'Alt+D',
  hotkeyLive: 'Control+Alt+L',
  hotkeyStop: 'Control+Alt+Escape', // Notbremse, nur aktiv solange der Agent arbeitet
  agentEnabled: true, // Aura darf Werkzeuge nutzen (Befehle, Dateien, Programme öffnen)
  autoApprove: false, // Kompatibilität: true entspricht permissionPreset 'turbo'
  permissionPreset: 'default', // Antigravity-Modus: 'request_review' | 'default' | 'auto' | 'turbo'
  agentVersion: 'v2', // 'v2' = Agent auf Google ADK (agent/), 'v1' = bisheriger Agent; Umgebungsvariable AURA_AGENT_VERSION gewinnt
  provider: 'gemini', // 'gemini' (API-Key) oder 'ollama' (lokal)
  ollamaUrl: 'http://127.0.0.1:11434',
  ollamaModel: 'gemma4:e4b', // Chat, Rambler-Nachbearbeitung und Live bei provider 'ollama'
  ollamaContext: 16384, // Kontextlänge für Agent-Aufträge (Tokens); mit 24 GB Grafikspeicher geht auch 32768
  whisperModel: 'onnx-community/whisper-small', // lokale Spracherkennung
  chatModel: 'gemini-3.8-flash',
  reasoningModel: 'gemini-2.5-pro',
  orchestratorMode: 'auto', // 'auto' = Echtzeit-Orchestrator (Reflex + Nano + Fast/Reasoning), 'single' = festes Modell
  autoLatestModels: true, // prüft live per Gemini-API und aktualisiert veraltete / neueste Modelle automatisch
  localNanoRouter: true, // Stufe 1: lokales FunctionGemma-270M für natürliche Gerätebefehle (falls installiert)
  ramblerModel: 'gemini-3.8-flash',
  // Spracheingabe im Chat mit Gemini: günstigstes aktuelles Modell mit Audioeingabe (0,30 $/Mio. Audio-Tokens ≈ 0,1 ct/Minute).
  dictationModel: 'gemini-3.5-flash-lite',
  liveModel: 'gemini-3.8-live',
  liveVoice: '',
  language: defaultLanguage(),
  theme: 'dark',
  panelCorner: 'bottom-right',
  // Panel size chosen by the user (resize grip / enlarge button); null = default.
  panelSize: null,
  glowStay: true, // Rand leuchtet, solange das Fenster offen ist (false = nur kurz aufleuchten)
  liveFps: 1,
  autostart: true,
  monthlyBudgetUsd: 10, // lokales Limit; Spend-Cap in AI Studio zusätzlich empfohlen
  setupDone: false,
  skippedUpdateVersion: '',
  installId: '',
  adminApiUrl: 'https://aura-prod.tailc7b22c.ts.net', // Standard-Endpunkt (nur aktiv bei Opt-In oder Feedback)
  telemetryMetricsOptIn: false, // Stufe 1: Anonyme Nutzungs- & Performance-Statistiken
  telemetryTracesOptIn: false, // Stufe 2: Geschwärzte Chat- & Agent-Protokolle zur Verbesserung
  includeScreenInChat: false,
  apiKeyEnc: ''
};

// Nutzerprofil: was Aura über dich wissen darf (fließt in die Systemanweisung ein, wenn share an ist).
// locationMode (AURA-116): 'device' (OS GPS + network fallback, default), 'ip' (approximate), 'profile' (only the place above).
const DEFAULT_PROFILE = {
  name: '',
  location: '',
  occupation: '',
  about: '',
  preferences: '',
  share: true,
  locationMode: 'device'
};

/** @type {Record<string, any> | null} */
let cache = null;
const file = () => path.join(app.getPath('userData'), 'settings.json');
const localStateFile = () => path.join(app.getPath('userData'), 'Local State');

function readOsCryptKey() {
  try {
    const raw = JSON.parse(fs.readFileSync(localStateFile(), 'utf8'));
    return (raw && raw.os_crypt && typeof raw.os_crypt.encrypted_key === 'string' && raw.os_crypt.encrypted_key) || '';
  } catch {
    return '';
  }
}

// Stellt unter Windows vor dem App-Start sicher, dass Local State denselben DPAPI-Schlüssel behält,
// falls ein Installer-Update (taskkill) Local State zurückgesetzt hat.
function restoreOsCryptKey() {
  try {
    const s = load();
    if (!s.osCryptKeyBackup || !s.apiKeyEnc) return false;
    const lsPath = localStateFile();
    /** @type {Record<string, any>} */
    let raw = {};
    try {
      const parsed = JSON.parse(fs.readFileSync(lsPath, 'utf8'));
      if (parsed && typeof parsed === 'object') raw = parsed;
    } catch {}
    const current = raw.os_crypt && raw.os_crypt.encrypted_key;
    if (current === s.osCryptKeyBackup) return false;
    raw.os_crypt = { ...(raw.os_crypt || {}), encrypted_key: s.osCryptKeyBackup };
    fs.mkdirSync(path.dirname(lsPath), { recursive: true });
    fs.writeFileSync(lsPath, JSON.stringify(raw), { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

/** @returns {Record<string, any>} */
function load() {
  if (cache) return cache;
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(file(), 'utf8'));
  } catch {}
  const loaded = { ...DEFAULTS, ...(parsed || {}) };
  if (!parsed || !parsed.language) {
    loaded.language = defaultLanguage();
  }
  cache = loaded;
  return loaded;
}

/** @param {Record<string, any>} patch */
function save(patch) {
  const next = { ...load(), ...patch };
  const target = file();
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, target);
  cache = next;
  return next;
}

// Before AURA-93 a key was stored as base64 plaintext when no keystore was available. Such a value is still read
// (never delete a working key silently) and re-encrypted as soon as strong protection is available.
const LEGACY_PLAIN = /^AIza[0-9A-Za-z_-]{20,}$/;

function getApiKey() {
  const s = load();
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (!s.apiKeyEnc) return '';
  const buf = Buffer.from(s.apiKeyEnc, 'base64');
  if (safeStorage.isEncryptionAvailable()) {
    try {
      const dec = safeStorage.decryptString(buf);
      const osKey = readOsCryptKey();
      if (osKey && s.osCryptKeyBackup !== osKey) save({ osCryptKeyBackup: osKey });
      return dec;
    } catch {}
  }
  const plain = buf.toString('utf8');
  if (!LEGACY_PLAIN.test(plain)) return '';
  if (protectionOf(safeStorage) === 'strong') {
    const osKey = readOsCryptKey();
    save({
      apiKeyEnc: safeStorage.encryptString(plain).toString('base64'),
      apiKeyPlaintext: false,
      ...(osKey ? { osCryptKeyBackup: osKey } : {})
    });
  } else if (!s.apiKeyPlaintext) {
    save({ apiKeyPlaintext: true }); // shown as a warning in the settings and the Zentrale
  }
  return plain;
}

/**
 * Stores the Gemini key encrypted. Throws WeakProtectionError without a keyring, unless the user allowed weak
 * storage (AURA-93); there is no plaintext fallback any more.
 * @param {string | null | undefined} key
 */
function setApiKey(key) {
  const k = (key || '').trim();
  if (!k) {
    save({ apiKeyEnc: '', apiKeyPlaintext: false });
    return;
  }
  const allowWeak = !!load().allowWeakSecretStorage;
  assertStorable(protectionOf(safeStorage), allowWeak);
  enableWeakIfAllowed(safeStorage, allowWeak);
  const enc = safeStorage.encryptString(k).toString('base64');
  const osKey = readOsCryptKey();
  save({
    apiKeyEnc: enc,
    apiKeyPlaintext: false,
    ...(osKey ? { osCryptKeyBackup: osKey } : {})
  });
}

const VALID_PERMISSION_PRESETS = ['request_review', 'default', 'auto', 'turbo'];

/**
 * @param {unknown} preset
 * @param {boolean} [fallbackAutoApprove]
 * @returns {'request_review' | 'default' | 'auto' | 'turbo'}
 */
function normalizePermissionPreset(preset, fallbackAutoApprove = false) {
  const v = String(preset || '')
    .trim()
    .toLowerCase();
  if (v === 'request_review' || v === 'default' || v === 'auto' || v === 'turbo') return v;
  return fallbackAutoApprove ? 'turbo' : 'default';
}

// Einstellungen ohne Geheimnisse, für die Oberfläche.
function publicSettings() {
  const { apiKeyEnc: _enc, osCryptKeyBackup: _osKey, ...rest } = load();
  const key = getApiKey();
  return {
    ...rest,
    permissionPreset: normalizePermissionPreset(rest.permissionPreset, !!rest.autoApprove),
    hasApiKey: !!key,
    apiKeyHint: key ? `••••${key.slice(-4)}` : '',
    apiKeyFromEnv: !!process.env.GEMINI_API_KEY,
    secretProtection: protectionOf(safeStorage),
    platform: process.platform,
    version: app.getVersion(),
    session:
      process.platform === 'linux'
        ? process.env.XDG_SESSION_TYPE || (process.env.WAYLAND_DISPLAY ? 'wayland' : 'x11')
        : ''
  };
}

function profilePrompt() {
  const p = { ...DEFAULT_PROFILE, ...(load().profile || {}) };
  if (!p.share) return '';
  const lines = [
    p.name && `Name: ${p.name}`,
    p.location && `Ort/Zeitzone: ${p.location}`,
    p.occupation && `Beruf/Rolle: ${p.occupation}`,
    p.about && `Über den Nutzer: ${p.about}`,
    p.preferences && `Wünsche an Antworten: ${p.preferences}`
  ].filter(Boolean);
  return lines.length
    ? 'Profil des Nutzers (selbst angegeben; nutze es, wo es hilft, ohne es ungefragt aufzuzählen):\n' +
        lines.join('\n')
    : '';
}

const isLocal = () => load().provider === 'ollama';

// Startklar: lokal braucht keinen Key, Gemini schon.
const ready = () => isLocal() || !!getApiKey();

module.exports = {
  SUPPORTED_LANGUAGES,
  DEFAULTS,
  DEFAULT_PROFILE,
  VALID_PERMISSION_PRESETS,
  normalizePermissionPreset,
  profilePrompt,
  load,
  save,
  getApiKey,
  setApiKey,
  restoreOsCryptKey,
  publicSettings,
  isLocal,
  ready
};
