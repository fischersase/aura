// Unit tests for full Aura UI i18n, OS locale auto-detection, and first-run setup language picker.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const i18n = require('../src/renderer/i18n');

test('i18n: detectSystemLanguage maps OS locales accurately and falls back to English', () => {
  assert.strictEqual(i18n.detectSystemLanguage('de-DE'), 'Deutsch');
  assert.strictEqual(i18n.detectSystemLanguage('de_AT.UTF-8'), 'Deutsch');
  assert.strictEqual(i18n.detectSystemLanguage('fr-FR'), 'Français');
  assert.strictEqual(i18n.detectSystemLanguage('es-MX'), 'Español');
  assert.strictEqual(i18n.detectSystemLanguage('ja-JP'), '日本語');
  assert.strictEqual(i18n.detectSystemLanguage('zh-CN'), '中文 (简体)');
  assert.strictEqual(i18n.detectSystemLanguage('ar-SA'), 'العربية');
  assert.strictEqual(i18n.detectSystemLanguage('ko-KR'), '한국어');
  assert.strictEqual(i18n.detectSystemLanguage('en-US'), 'English');
  // Unknown / unsupported locale falls back to English when no other candidate matches:
  assert.strictEqual(i18n.normalizeLanguage('xx-YY'), 'English');
});

test('i18n: translates strings across languages with interpolation and RTL detection', () => {
  assert.strictEqual(i18n.t('setup.welcome.title', 'English'), 'Welcome to Aura');
  assert.strictEqual(i18n.t('setup.welcome.title', 'Deutsch'), 'Willkommen bei Aura');
  assert.strictEqual(i18n.t('setup.welcome.title', 'Français'), 'Bienvenue sur Aura');
  assert.strictEqual(i18n.t('setup.welcome.title', 'Español'), 'Bienvenido a Aura');
  assert.strictEqual(i18n.t('setup.welcome.title', '日本語'), 'Aura へようこそ');
  assert.strictEqual(i18n.t('tray.version', 'English', { version: '0.26.0' }), 'Version 0.26.0');
  assert.strictEqual(
    i18n.t('update.verLine', 'Deutsch', { current: '0.25.0', latest: '0.26.0' }),
    'Installiert: v0.25.0 → Neu: v0.26.0'
  );
  assert.strictEqual(i18n.isRtl('العربية'), true);
  assert.strictEqual(i18n.isRtl('English'), false);
  assert.strictEqual(i18n.isRtl('Deutsch'), false);
});

test('i18n: first-run setup wizard has language dropdown and all UI pages load i18n.js', () => {
  const rendererDir = path.join(__dirname, '..', 'src', 'renderer');
  for (const page of ['setup.html', 'panel.html', 'settings.html', 'zentrale.html', 'update.html']) {
    const html = fs.readFileSync(path.join(rendererDir, page), 'utf8');
    assert.match(html, /<script src="i18n\.js"><\/script>/, `${page} must load i18n.js`);
    assert.match(html, /data-i18n=/, `${page} must have data-i18n attributes`);
  }
  const setupHtml = fs.readFileSync(path.join(rendererDir, 'setup.html'), 'utf8');
  assert.match(setupHtml, /<select id="setupLanguage">[\s\S]*<option value="English">English<\/option>/);
  assert.match(setupHtml, /<option value="Deutsch">Deutsch<\/option>/);
  assert.match(setupHtml, /<option value="日本語">日本語<\/option>/);
});

function extractVisibleHtmlText(html) {
  let out = '';
  let i = 0;
  const len = html.length;
  while (i < len) {
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }
    if (html[i] === '<') {
      const gt = html.indexOf('>', i + 1);
      if (gt === -1) break;
      const tag = html
        .slice(i + 1, gt)
        .trim()
        .toLowerCase();
      if (tag.startsWith('style') || tag.startsWith('script')) {
        const name = tag.startsWith('style') ? 'style' : 'script';
        const closeIdx = html.toLowerCase().indexOf(`</${name}`, gt + 1);
        const closeGt = closeIdx === -1 ? -1 : html.indexOf('>', closeIdx);
        i = closeGt === -1 ? len : closeGt + 1;
        continue;
      }
      out += ' ';
      i = gt + 1;
      continue;
    }
    out += html[i++];
  }
  return out;
}

test('i18n audit: every data-i18n* key exists in EN & DE and zero untranslated German UI text remains in HTML', () => {
  const rendererDir = path.join(__dirname, '..', 'src', 'renderer');
  const pages = ['setup.html', 'panel.html', 'settings.html', 'zentrale.html', 'update.html'];
  const missingEn = [];
  const missingDe = [];
  const germanLeaks = [];

  for (const page of pages) {
    const html = fs.readFileSync(path.join(rendererDir, page), 'utf8');

    // 1. Check all data-i18n* keys exist in both EN and DE dictionaries
    const keyRe = /data-i18n(?:-(?:placeholder|title|aria))?="([^"]+)"/g;
    let m;
    while ((m = keyRe.exec(html)) !== null) {
      const k = m[1];
      if (!i18n.DICT.en[k]) missingEn.push(`${page}: ${k}`);
      if (!i18n.DICT.de[k]) missingDe.push(`${page}: ${k}`);
    }

    // 2. Extract visible text via state-machine scanner (excluding language picker names Deutsch & Türkçe)
    const visible = extractVisibleHtmlText(html)
      .split(/\s+/)
      .filter((w) => w !== 'Deutsch' && w !== 'Türkçe')
      .join(' ');

    const germanWordRe =
      /\b(Einstellungen|Speichern|Abbrechen|Übersicht|Werkzeuge|Aktionsprotokoll|Gedächtnis|Schlüssel|Tastenkürzel|Bildschirm|Systemprüfung|Freigabe|Anweisungen|Aufgaben|Entdecken|Verwalten|Schließen|Zurück|Weiter|Fertig)\b|[äöüÄÖÜß]/g;
    const leaks = visible.match(germanWordRe);
    if (leaks && leaks.length) {
      germanLeaks.push(`${page}: ${[...new Set(leaks)].join(', ')}`);
    }
  }

  assert.deepStrictEqual(missingEn, [], `Missing EN translations: ${missingEn.join('; ')}`);
  assert.deepStrictEqual(missingDe, [], `Missing DE translations: ${missingDe.join('; ')}`);
  assert.deepStrictEqual(germanLeaks, [], `Untranslated German UI text found: ${germanLeaks.join(' | ')}`);
});
