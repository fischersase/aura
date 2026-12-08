// Aura connector catalog in the app (src/connectors.js, AURA-96).
const test = require('node:test');
const assert = require('node:assert');
const c = require('../src/connectors');

test('catalog entries come with ready settings', () => {
  const atlassian = c.byId('atlassian');
  assert.strictEqual(atlassian.config.auth, 'oauth');
  assert.strictEqual(atlassian.config.url, 'https://mcp.atlassian.com/v2/mcp');
  assert.strictEqual(c.forUrl('https://mcp.atlassian.com/v2/mcp/').id, 'atlassian', 'trailing slash ignored');
  assert.strictEqual(c.forUrl('https://mcp.atlassian.com/v1/mcp/').id, 'atlassian', 'legacy v1 URL still recognized');
  assert.strictEqual(
    c.migrateServerConfig({ url: 'https://mcp.atlassian.com/v1/mcp', auth: 'oauth' }).url,
    'https://mcp.atlassian.com/v2/mcp',
    'legacy v1 URL auto-migrates to v2'
  );
  assert.strictEqual(c.forUrl('https://example.com/mcp'), null);
  assert.strictEqual(c.forUrl(''), null);
});

test('credentials go to the vault; the config only holds a reference', () => {
  const stored = [];
  const cfg = c.configFor(
    c.byId('github'),
    { GITHUB_TOKEN: '  github_pat_abc  ' },
    (k) => `GITHUB_${k}`,
    (name, value, note) => stored.push({ name, value, note })
  );
  assert.deepStrictEqual(stored, [
    { name: 'GITHUB_GITHUB_TOKEN', value: 'github_pat_abc', note: 'GitHub: Persönlicher Zugriffstoken (fine-grained)' }
  ]);
  assert.strictEqual(cfg.headers.Authorization, 'Bearer ${secret:GITHUB_GITHUB_TOKEN}');
  assert.strictEqual(cfg.catalogId, 'github');
  assert.ok(!JSON.stringify(cfg).includes('github_pat_abc'));
});

test('missing credentials and unavailable entries are refused', () => {
  const noop = () => {};
  assert.throws(() => c.configFor(c.byId('github'), {}, (k) => k, noop), /Persönlicher Zugriffstoken/);
  assert.throws(() => c.configFor(c.byId('mail'), { MAIL_ADDRESS: 'a@gmail.com' }, (k) => k, noop), /App-Passwort/);
  assert.throws(
    () => c.configFor(c.byId('mail'), { MAIL_ADDRESS: 'ungueltig-ohne-at', MAIL_PASSWORD: 'x' }, (k) => k, noop),
    /gültige E-Mail-Adresse/
  );
  // Common domain typo (@gmailcom) is automatically healed to @gmail.com:
  const healed = c.configFor(
    c.byId('mail'),
    { MAIL_ADDRESS: 'fischer.sase@gmailcom', MAIL_PASSWORD: 'abcd efgh ijkl mnop' },
    (k) => k,
    noop
  );
  assert.strictEqual(healed.env.MAIL_ADDRESS, 'fischer.sase@gmail.com');
  // Google Workspace uses browser OAuth 2.0 sign-in (no app password required):
  const storedWs = [];
  const wsCfg = c.configFor(
    c.byId('google-workspace'),
    { GOOGLE_OAUTH_CLIENT_ID: '12345.apps.googleusercontent.com' },
    (k) => `GW_${k}`,
    (name) => storedWs.push(name)
  );
  assert.strictEqual(wsCfg.builtin, 'google_workspace');
  assert.strictEqual(wsCfg.auth, 'oauth');
  assert.strictEqual(wsCfg.env.GOOGLE_OAUTH_TOKEN, '${secret:GOOGLE_OAUTH_TOKEN}');
  assert.strictEqual(wsCfg.env.GOOGLE_OAUTH_CLIENT_ID, '12345.apps.googleusercontent.com');
  assert.strictEqual(wsCfg.env.GOOGLE_OAUTH_CLIENT_SECRET, '');
  assert.deepStrictEqual(storedWs, []);
  const soon = { id: 'soon', title: 'Bald', status: 'coming', credentials: [] };
  assert.throws(() => c.configFor(soon, {}, (k) => k, noop), /noch nicht verfügbar/);
  const oauth = c.configFor(c.byId('atlassian'), {}, (k) => k, noop);
  assert.deepStrictEqual(Object.keys(oauth).sort(), ['auth', 'catalogId', 'description', 'url']);
});

test('tool prefix collisions match the agent (extensions/mcp.py)', () => {
  assert.strictEqual(c.prefix('my-notes'), 'mcp_my_notes');
  assert.deepStrictEqual(Object.keys(c.collisions(['my-notes', 'my_notes', 'my', 'other'])).sort(), [
    'my',
    'my-notes',
    'my_notes'
  ]);
  assert.deepStrictEqual(c.collisions(['Atlassian', 'GitHub']), {});
});

test('registry results are summarised for the agent', () => {
  const r = c.registrySummary({
    results: [
      {
        name: 'io.github.acme/spotify',
        title: 'Spotify',
        description: 'x'.repeat(500),
        env: [
          { name: 'SPOTIFY_TOKEN', secret: true },
          { name: 'REGION', required: false }
        ]
      }
    ]
  });
  assert.deepStrictEqual(r.results[0].needs, ['SPOTIFY_TOKEN']);
  assert.strictEqual(r.results[0].publisher, 'io.github.acme');
  assert.strictEqual(r.results[0].description.length, 300);
  assert.deepStrictEqual(c.registrySummary({ error: 'offline' }), { results: [], error: 'offline' });
});

test('expanded official MCP catalog includes finance, productivity, and dev connectors', () => {
  const expectedIds = [
    'stripe',
    'paypal',
    'alphavantage',
    'coingecko',
    'notion',
    'linear',
    'asana',
    'hubspot',
    'figma',
    'sentry',
    'supabase',
    'cloudflare',
    'vercel',
    'context7'
  ];
  for (const id of expectedIds) {
    const entry = c.byId(id);
    assert.ok(entry, `catalog should contain ${id}`);
    assert.strictEqual(entry.status, 'available');
    assert.ok(
      entry.config && entry.config.url && entry.config.url.startsWith('https://'),
      `${id} uses https remote URL`
    );
  }
  // Free public no-auth connector (CoinGecko) builds config cleanly with no credentials:
  const cgCfg = c.configFor(
    c.byId('coingecko'),
    {},
    (k) => k,
    () => {}
  );
  assert.strictEqual(cgCfg.url, 'https://mcp.coingecko.com/mcp');
  // Bearer token connector (Cloudflare) puts token into vault reference:
  const stored = [];
  const cfCfg = c.configFor(
    c.byId('cloudflare'),
    { CLOUDFLARE_API_TOKEN: 'cf_test_token' },
    (k) => `CF_${k}`,
    (name, value) => stored.push({ name, value })
  );
  assert.strictEqual(cfCfg.headers.Authorization, 'Bearer ${secret:CF_CLOUDFLARE_API_TOKEN}');
  assert.deepStrictEqual(stored, [{ name: 'CF_CLOUDFLARE_API_TOKEN', value: 'cf_test_token' }]);
});

test('language setting defaults to English and uses a dropdown in Settings and Zentrale', () => {
  const fs = require('fs');
  const path = require('path');
  const settingsHtml = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'settings.html'), 'utf8');
  const zentraleHtml = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'zentrale.html'), 'utf8');
  assert.match(settingsHtml, /<select id="language">[\s\S]*<option value="English">English/);
  assert.match(zentraleHtml, /<select id="cfgLanguage">[\s\S]*<option value="English">English/);
  assert.match(settingsHtml, /<option value="Deutsch">Deutsch<\/option>/);
  assert.match(zentraleHtml, /<option value="Deutsch">Deutsch<\/option>/);
});
