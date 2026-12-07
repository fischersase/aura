const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

test('gemini.listModels fetches live chat/live models, filters non-chat models, and sorts newest first', async () => {
  const srv = http.createServer((req, res) => {
    assert.equal(req.headers['x-goog-api-key'], 'test-key-123');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        models: [
          {
            name: 'models/text-embedding-004',
            displayName: 'Embedding',
            supportedGenerationMethods: ['embedContent']
          },
          {
            name: 'models/gemini-2.5-flash',
            displayName: 'Gemini 2.5 Flash',
            supportedGenerationMethods: ['generateContent']
          },
          {
            name: 'models/gemini-4.0-flash',
            displayName: 'Gemini 4.0 Flash',
            supportedGenerationMethods: ['generateContent']
          },
          {
            name: 'models/gemini-4.0-pro-preview',
            displayName: 'Gemini 4.0 Pro Preview',
            supportedGenerationMethods: ['generateContent']
          },
          {
            name: 'models/gemini-3.5-pro',
            displayName: 'Gemini 3.5 Pro',
            supportedGenerationMethods: ['generateContent']
          },
          {
            name: 'models/gemini-4.0-flash-lite',
            displayName: 'Gemini 4.0 Flash Lite',
            supportedGenerationMethods: ['generateContent']
          },
          {
            name: 'models/gemini-4.0-live',
            displayName: 'Gemini 4.0 Live',
            supportedGenerationMethods: ['bidiGenerateContent']
          }
        ]
      })
    );
  });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address();
  const prevBase = process.env.AURA_GEMINI_BASE;
  process.env.AURA_GEMINI_BASE = `http://127.0.0.1:${port}/v1beta`;
  delete require.cache[require.resolve('../src/gemini')];
  try {
    const gemini = require('../src/gemini');
    const list = await gemini.listModels('test-key-123');
    const ids = list.map((m) => m.id);
    assert.ok(!ids.includes('text-embedding-004'), 'Embedding-Modelle dürfen nicht erscheinen');
    assert.equal(ids[0], 'gemini-4.0-flash', 'Neuestes stabiles Flash-Modell muss ganz oben stehen');

    const latest = gemini.pickLatestModels(list);
    assert.equal(latest.fast, 'gemini-4.0-flash');
    assert.equal(latest.reasoning, 'gemini-3.5-pro', 'Stabiles Pro wird vor Preview bevorzugt');
    assert.equal(latest.lite, 'gemini-4.0-flash-lite');
    assert.equal(latest.live, 'gemini-4.0-live');
  } finally {
    if (prevBase === undefined) delete process.env.AURA_GEMINI_BASE;
    else process.env.AURA_GEMINI_BASE = prevBase;
    delete require.cache[require.resolve('../src/gemini')];
    srv.close();
  }
});

test('panel chat window includes direct model selector pill, 2-row compact composer, and popup menu', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'panel.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'panel.css'), 'utf8');
  const js = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'panel.js'), 'utf8');
  assert.ok(html.includes('id="modelBtn"'));
  assert.ok(html.includes('id="modelMenu"'));
  assert.ok(html.includes('id="modelRefresh"'));
  assert.ok(js.includes('window.api.listModels'));
  // Compact composer must stay 2-row column so textarea is never squeezed to 0px beside toolbar chips.
  const compactBlock = css.slice(css.indexOf('.card.compact #composer'), css.indexOf('.card.compact #composer') + 260);
  assert.ok(compactBlock.includes('flex-direction: column'), 'compact composer must be column layout');
  assert.ok(css.includes('.card.model-open'), 'compact card must expand when model menu opens');
});
