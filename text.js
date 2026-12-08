// text.js — pure, testable helpers for browser-ai-text.
// No DOM / no network / no model dependency here: everything in this
// file is unit-testable with node:test.

export const MODEL_ID = 'Xenova/SmolLM2-135M-Instruct';
export const MODEL_SIZE_MB = 140; // quantized (q8) weights, approx.
export const MAX_INPUT_CHARS = 2000;
export const MAX_HISTORY_MESSAGES = 20;

export const DEFAULT_SETTINGS = Object.freeze({
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 128,
});

/** System-prompt presets. The model answers in English by default. */
export const PRESETS = Object.freeze({
  general: Object.freeze({
    label: 'General chat',
    system:
      'You are a helpful assistant. Answer concisely and clearly.',
  }),
  haiku: Object.freeze({
    label: 'Haiku poet',
    system:
      'You are a haiku poet. Answer the user with a short haiku (5-7-5 syllables) and one sentence explaining it.',
  }),
  storyteller: Object.freeze({
    label: 'Storyteller',
    system:
      'You are a creative storyteller. Continue the user’s idea as a vivid short story of about 100 words.',
  }),
  code: Object.freeze({
    label: 'Code helper',
    system:
      'You are a senior software engineer. Answer with short, correct code and a brief explanation. Prefer JavaScript unless asked otherwise.',
  }),
  tutor: Object.freeze({
    label: 'English tutor',
    system:
      'You are a friendly English tutor. Explain simply, give one example, and end with a quick practice question.',
  }),
  summarizer: Object.freeze({
    label: 'Summarizer',
    system:
      'You are a summarizer. Summarize the user’s text in at most 3 bullet points.',
  }),
});

export function getPreset(id) {
  return PRESETS[id] || PRESETS.general;
}

export function presetIds() {
  return Object.keys(PRESETS);
}

/**
 * Build the messages array for the text-generation pipeline.
 * history is an array of {role, content} (user/assistant only).
 */
export function buildMessages(presetId, history, userText) {
  const preset = getPreset(presetId);
  const messages = [{ role: 'system', content: preset.system }];
  const trimmed = Array.isArray(history)
    ? history
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
        .slice(-MAX_HISTORY_MESSAGES)
    : [];
  for (const m of trimmed) messages.push({ role: m.role, content: String(m.content) });
  messages.push({ role: 'user', content: sanitizeInput(userText) });
  return messages;
}

/** Trim input and cap it at MAX_INPUT_CHARS. Non-strings become ''. */
export function sanitizeInput(text) {
  if (typeof text !== 'string') return '';
  return text.trim().slice(0, MAX_INPUT_CHARS);
}

/** Clamp sampling settings into their valid ranges. */
export function clampSettings(settings = {}) {
  const temperature = clampNumber(settings.temperature, 0, 2, DEFAULT_SETTINGS.temperature);
  const topP = clampNumber(settings.topP, 0.05, 1, DEFAULT_SETTINGS.topP);
  const maxTokens = Math.round(
    clampNumber(settings.maxTokens, 16, 512, DEFAULT_SETTINGS.maxTokens),
  );
  return { temperature, topP, maxTokens };
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Rough token estimate: ~4 characters per token for English text. */
export function estimateTokens(text) {
  if (typeof text !== 'string' || text.length === 0) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

/** '12.3 tok/s' — '—' when the inputs are unusable. */
export function formatSpeed(tokens, ms) {
  if (!Number.isFinite(tokens) || !Number.isFinite(ms) || ms <= 0 || tokens < 0) return '—';
  return `${(tokens / (ms / 1000)).toFixed(1)} tok/s`;
}

/** 1234 ms -> '1.2 s'. */
export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

/** Export a chat history as Markdown. */
export function buildMarkdownExport(messages) {
  const lines = ['# Browser AI Text — chat export', ''];
  for (const m of messages || []) {
    if (!m || typeof m.content !== 'string') continue;
    const who = m.role === 'user' ? 'You' : m.role === 'assistant' ? 'SmolLM2' : 'System';
    lines.push(`## ${who}`, '', m.content, '');
  }
  return lines.join('\n');
}

/** Export a chat history as pretty JSON. */
export function buildJsonExport(messages) {
  return JSON.stringify(
    {
      model: MODEL_ID,
      exportedAt: new Date().toISOString(),
      messages: (messages || []).filter((m) => m && typeof m.content === 'string'),
    },
    null,
    2,
  );
}

// ---------------------------------------------------------------------------
// Demo-mode fallback: a tiny Markov-chain generator trained on a built-in
// corpus. Used only when the real model cannot be loaded, so the demo
// never goes blank. Deterministic for a given seed (testable).
// ---------------------------------------------------------------------------

export const DEMO_CORPUS = [
  'The browser is a powerful computer that runs in every pocket and on every desk.',
  'A small model can answer questions without sending your words to a server.',
  'Privacy means your text stays on your own device from the first token to the last.',
  'WebAssembly turns the browser into a fast runtime for machine learning.',
  'Quantization shrinks a neural network so it fits in a web page.',
  'Streaming tokens feel alive because the answer appears word by word.',
  'A language model predicts the next word, one token at a time.',
  'Local inference works offline once the weights are cached in the browser.',
  'Temperature controls how surprising the next word will be.',
  'A good prompt is half of a good answer.',
  'The model reads the chat history and continues the conversation.',
  'Open weights let anyone inspect, remix, and learn from a real model.',
  'Small models are fast, cheap, and honest about what they do not know.',
  'The web platform keeps adding new APIs for on-device intelligence.',
  'You can chat with an AI that lives entirely inside this page.',
];

function tokenize(sentence) {
  return sentence.split(/\s+/).filter(Boolean);
}

/** Build an order-2 Markov chain: key 'w1 w2' -> list of next words. */
export function buildMarkov(corpus, order = 2) {
  const chain = new Map();
  const starts = [];
  for (const sentence of corpus || []) {
    const words = tokenize(sentence);
    if (words.length <= order) continue;
    starts.push(words.slice(0, order).join(' '));
    for (let i = 0; i + order < words.length; i++) {
      const key = words.slice(i, i + order).join(' ');
      const next = words[i + order];
      if (!chain.has(key)) chain.set(key, []);
      chain.get(key).push(next);
    }
  }
  return { chain, starts, order };
}

/** mulberry32 — a tiny seeded PRNG so demo output is reproducible. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a hash — turns a prompt string into a stable numeric seed. */
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Generate demo text from the Markov chain. Returns 1-3 sentences.
 * `rand` defaults to a seeded PRNG derived from the prompt, so the same
 * prompt always yields the same demo reply.
 */
export function generateMarkov(model, prompt = '', maxWords = 60, rand = null) {
  const rng = rand || seededRandom(hashString(String(prompt)));
  const { chain, starts } = model;
  if (!starts.length) return 'Demo mode is ready. Try asking something else.';
  let key = starts[Math.floor(rng() * starts.length)];
  const words = key.split(' ');
  let guard = 0;
  while (words.length < maxWords && guard < maxWords * 2) {
    guard++;
    const nexts = chain.get(key);
    if (!nexts || !nexts.length) break;
    const next = nexts[Math.floor(rng() * nexts.length)];
    words.push(next);
    key = words.slice(-model.order).join(' ');
    if (/[.!?]$/.test(next) && words.length >= 12 && rng() < 0.4) break;
  }
  let text = words.join(' ');
  if (!/[.!?]$/.test(text)) text += '.';
  return text;
}

/** One demo reply for a user prompt (Markov, seeded by the prompt). */
export function demoReply(prompt) {
  const model = buildMarkov(DEMO_CORPUS, 2);
  return generateMarkov(model, prompt, 60);
}
