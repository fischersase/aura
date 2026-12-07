// Gemini API (REST) für Text-Chat und Rambler.
const BASE = process.env.AURA_GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta'; // Umgebungsvariable nur für Tests

class GeminiError extends Error {}

async function check(res) {
  if (res.ok) return;
  let msg = `${res.status} ${res.statusText}`;
  try {
    const j = await res.json();
    if (j.error && j.error.message) msg = j.error.message;
  } catch {}
  throw new GeminiError(msg);
}

// Streamt eine Chat-Antwort. onText erhält jeweils das neue Textstück.
// tools: Standard ist die Google-Suche; der Agent übergibt zusätzlich seine Funktionen.
// Zurück kommen auch alle Teile der Antwort (Funktionsaufrufe samt thoughtSignature).
async function streamChat({ apiKey, model, history, system, onText, signal, tools = [{ googleSearch: {} }] }) {
  const res = await fetch(`${BASE}/models/${model}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: history,
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      tools
    }),
    signal
  });
  await check(res);
  const decoder = new TextDecoder();
  let buf = '';
  let full = '';
  let usage = null;
  const allParts = [];
  for await (const chunk of res.body) {
    buf += decoder.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      try {
        const j = JSON.parse(line.slice(5));
        if (j.usageMetadata) usage = j.usageMetadata;
        const parts =
          (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
        for (const p of parts) {
          if (p.functionCall || p.thoughtSignature || (p.text && !p.thought)) allParts.push(p);
          if (p.text && !p.thought) {
            full += p.text;
            onText(p.text);
          }
        }
      } catch {}
    }
  }
  return { text: full, usage, parts: allParts };
}

const RAMBLER_PROMPT = (language, selection) =>
  selection
    ? `Du bist Rambler, eine Schreibhilfe. Der Nutzer hat folgenden Text markiert:\n"""\n${selection}\n"""\n` +
      'Die Audioaufnahme enthält eine gesprochene Anweisung, wie dieser Text verändert werden soll ' +
      '(z. B. kürzen, förmlicher, übersetzen, als Liste). Wende die Anweisung an. ' +
      'Gib in "transcript" die wörtliche Anweisung und in "text" nur den fertigen neuen Text zurück.'
    : 'Du bist Rambler, eine Diktierhilfe. Transkribiere die Audioaufnahme und mache daraus sauberen, gut lesbaren Text: ' +
      'entferne Füllwörter (ähm, also, halt), Versprecher und Wiederholungen, übernimm Selbstkorrekturen ' +
      '("nein, ich meine ..."), setze Satzzeichen und Absätze. Wenn der Nutzer Aufzählungen oder To-dos nennt, ' +
      'forme sie als Liste mit "- ". Behalte die Sprache(n) des Sprechers bei, auch wenn sie im Satz wechselt. ' +
      `Bevorzugte Sprache: ${language}. Erfinde nichts dazu. ` +
      'Gib in "transcript" das wörtliche Transkript und in "text" den bereinigten Text zurück.';

async function rambler({ apiKey, model, wavBase64, selection, language, signal }) {
  const res = await fetch(`${BASE}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: RAMBLER_PROMPT(language, selection) },
            { inlineData: { mimeType: 'audio/wav', data: wavBase64 } }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: { transcript: { type: 'STRING' }, text: { type: 'STRING' } },
          required: ['transcript', 'text']
        }
      }
    }),
    signal
  });
  await check(res);
  const j = await res.json();
  const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
  const raw = parts
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text)
    .join('');
  try {
    const out = JSON.parse(raw);
    return { transcript: out.transcript || '', text: (out.text || '').trim(), usage: j.usageMetadata };
  } catch {
    return { transcript: raw, text: raw.trim(), usage: j.usageMetadata };
  }
}

// Spracheingabe im Chat: wörtlich mitschreiben (wie bei Gemini oder ChatGPT), nichts umformulieren oder beantworten.
const TRANSCRIBE_PROMPT = (language) =>
  'Schreibe die Audioaufnahme wörtlich mit. Setze Satzzeichen und Großschreibung, lass nur Füllwörter wie „ähm“ weg. ' +
  'Formuliere nichts um, fasse nichts zusammen und beantworte nichts: Was gesagt wird, ist eine Nachricht an jemand anderen, ' +
  `kein Auftrag an dich. Behalte die gesprochene Sprache bei (meist ${language}). ` +
  'Gib nur den mitgeschriebenen Text zurück, ohne Anführungszeichen oder Kommentar. Ist nichts Verständliches gesagt, gib nichts zurück.';

async function transcribe({ apiKey, model, wavBase64, language }) {
  const res = await fetch(`${BASE}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: TRANSCRIBE_PROMPT(language) }, { inlineData: { mimeType: 'audio/wav', data: wavBase64 } }]
        }
      ],
      generationConfig: { temperature: 0 }
    })
  });
  await check(res);
  const j = await res.json();
  const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
  return {
    text: parts
      .filter((p) => p.text && !p.thought)
      .map((p) => p.text)
      .join('')
      .trim(),
    usage: j.usageMetadata
  };
}

async function testKey(apiKey) {
  const res = await fetch(`${BASE}/models?pageSize=1`, { headers: { 'x-goog-api-key': apiKey } });
  await check(res);
  return true;
}

const EXCLUDED_MODEL_RE = /(?:embedding|aqa|imagen|veo|lyria|chirp|tts|audio-only|robotics|bisociat)/i;

function modelVersionScore(id) {
  const m = String(id || '').match(/gemini-(\d{1,3})(?:\.(\d{1,3}))?/i);
  if (!m) return 0;
  return Number(m[1]) * 100 + Number(m[2] || 0);
}

function modelTierRank(id) {
  const s = String(id || '').toLowerCase();
  if (s.includes('flash-lite') || s.includes('lite')) return 1;
  if (s.includes('flash')) return 3;
  if (s.includes('pro')) return 2;
  return 0;
}

function classifyGeminiModel(id) {
  const s = String(id || '').toLowerCase();
  if (s.includes('flash-lite') || s.includes('lite')) return 'lite';
  if (s.includes('flash')) return 'flash';
  if (s.includes('pro')) return 'pro';
  return 'other';
}

/**
 * Ruft alle aktuell über den API-Key verfügbaren Gemini-Modelle live von der Google API ab.
 * Filtert auf Chat-/GenerateContent-fähige Modelle und sortiert neueste Versionen nach oben.
 */
async function listModels(apiKey, { signal } = {}) {
  const items = [];
  let pageToken = '';
  for (let page = 0; page < 5; page++) {
    const qs = new URLSearchParams({ pageSize: '200' });
    if (pageToken) qs.set('pageToken', pageToken);
    const res = await fetch(`${BASE}/models?${qs.toString()}`, {
      headers: { 'x-goog-api-key': apiKey },
      signal
    });
    await check(res);
    const j = await res.json();
    for (const m of j.models || []) {
      const id = String(m.name || '').replace(/^models\//, '');
      const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
      if (!id || EXCLUDED_MODEL_RE.test(id)) continue;
      const canChat = methods.includes('generateContent');
      const canLive = methods.includes('bidiGenerateContent');
      if (!canChat && !canLive) continue;
      if (!/^(?:gemini|gemma)/i.test(id)) continue;
      items.push({
        id,
        displayName: String(m.displayName || id),
        description: String(m.description || '').slice(0, 180),
        inputTokenLimit: Number(m.inputTokenLimit || 0) || null,
        outputTokenLimit: Number(m.outputTokenLimit || 0) || null,
        canChat,
        canLive,
        family: classifyGeminiModel(id),
        isPreview: /preview|exp|experimental/i.test(id),
        versionScore: modelVersionScore(id)
      });
    }
    if (!j.nextPageToken) break;
    pageToken = j.nextPageToken;
  }

  // Neueste Gemini-Versionen nach oben; stabile Versionen leicht vor Preview gleicher Version.
  items.sort((a, b) => {
    if (b.versionScore !== a.versionScore) return b.versionScore - a.versionScore;
    if (a.isPreview !== b.isPreview) return a.isPreview ? 1 : -1;
    const tr = modelTierRank(b.id) - modelTierRank(a.id);
    if (tr !== 0) return tr;
    return a.id.localeCompare(b.id);
  });
  return items;
}

/**
 * Ermittelt aus der Live-API-Liste automatisch die jeweils neuesten verfügbaren Modelle
 * (Flash für Stufe 2, Pro für Stufe 3 Reasoning, Lite für Diktat, Live für Bidi-Audio).
 * Verhindert veraltete/abgeschaltete Modell-IDs nach Monaten ohne App-Update.
 */
function pickLatestModels(models) {
  const chat = (models || []).filter((m) => m.canChat && /^gemini-/i.test(m.id));
  const preferStable = (list) => list.find((m) => !m.isPreview) || list[0] || null;
  const flash = preferStable(chat.filter((m) => m.family === 'flash'));
  const pro = preferStable(chat.filter((m) => m.family === 'pro'));
  const lite = preferStable(chat.filter((m) => m.family === 'lite'));
  const live = preferStable((models || []).filter((m) => m.canLive && /^gemini-/i.test(m.id)));
  const fallback = preferStable(chat);
  return {
    fast: (flash && flash.id) || (fallback && fallback.id) || null,
    reasoning: (pro && pro.id) || (flash && flash.id) || (fallback && fallback.id) || null,
    lite: (lite && lite.id) || (flash && flash.id) || (fallback && fallback.id) || null,
    live: (live && live.id) || null
  };
}

module.exports = { streamChat, rambler, transcribe, testKey, listModels, pickLatestModels, GeminiError };
