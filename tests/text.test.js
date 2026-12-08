// tests/text.test.js — unit tests for text.js (node:test, no DOM/network).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODEL_ID,
  DEFAULT_SETTINGS,
  PRESETS,
  buildJsonExport,
  buildMarkdownExport,
  buildMarkov,
  buildMessages,
  clampSettings,
  demoReply,
  estimateTokens,
  formatDuration,
  formatSpeed,
  generateMarkov,
  getPreset,
  hashString,
  presetIds,
  sanitizeInput,
  seededRandom,
} from '../text.js';

test('MODEL_ID points at the SmolLM2 instruct checkpoint', () => {
  assert.equal(MODEL_ID, 'Xenova/SmolLM2-135M-Instruct');
});

test('getPreset falls back to general for unknown ids', () => {
  assert.equal(getPreset('nope').label, PRESETS.general.label);
  assert.equal(getPreset(undefined).label, PRESETS.general.label);
});

test('presetIds lists six presets', () => {
  assert.deepEqual(presetIds(), [
    'general',
    'haiku',
    'storyteller',
    'code',
    'tutor',
    'summarizer',
  ]);
});

test('buildMessages puts system first, history in order, user last', () => {
  const history = [
    { role: 'user', content: 'Hi' },
    { role: 'assistant', content: 'Hello!' },
  ];
  const msgs = buildMessages('haiku', history, '  write one  ');
  assert.equal(msgs[0].role, 'system');
  assert.match(msgs[0].content, /haiku/i);
  assert.equal(msgs[1].content, 'Hi');
  assert.equal(msgs[2].content, 'Hello!');
  assert.equal(msgs[3].role, 'user');
  assert.equal(msgs[3].content, 'write one');
});

test('buildMessages drops non-chat roles and caps history', () => {
  const history = Array.from({ length: 30 }, (_, i) => ({
    role: i % 2 ? 'assistant' : 'user',
    content: `m${i}`,
  }));
  history.push({ role: 'system', content: 'injected' });
  const msgs = buildMessages('general', history, 'go');
  assert.equal(msgs.length, 1 + 20 + 1);
  assert.ok(!msgs.some((m) => m.content === 'injected'));
});

test('sanitizeInput trims, caps length, rejects non-strings', () => {
  assert.equal(sanitizeInput('  hello  '), 'hello');
  assert.equal(sanitizeInput('x'.repeat(5000)).length, 2000);
  assert.equal(sanitizeInput(42), '');
  assert.equal(sanitizeInput(null), '');
});

test('clampSettings clamps out-of-range values and uses defaults', () => {
  assert.deepEqual(clampSettings({}), DEFAULT_SETTINGS);
  assert.deepEqual(clampSettings({ temperature: 5, topP: 0, maxTokens: 9999 }), {
    temperature: 2,
    topP: 0.05,
    maxTokens: 512,
  });
  assert.deepEqual(clampSettings({ temperature: -1, topP: 2, maxTokens: 1 }), {
    temperature: 0,
    topP: 1,
    maxTokens: 16,
  });
  assert.deepEqual(clampSettings({ temperature: 'hot' }), DEFAULT_SETTINGS);
});

test('estimateTokens is ~chars/4 with a minimum of 1', () => {
  assert.equal(estimateTokens(''), 0);
  assert.equal(estimateTokens('hi'), 1);
  assert.equal(estimateTokens('x'.repeat(40)), 10);
  assert.equal(estimateTokens(null), 0);
});

test('formatSpeed computes tokens per second', () => {
  assert.equal(formatSpeed(50, 2000), '25.0 tok/s');
  assert.equal(formatSpeed(0, 1000), '0.0 tok/s');
  assert.equal(formatSpeed(10, 0), '—');
  assert.equal(formatSpeed(10, -5), '—');
});

test('formatDuration switches ms to seconds', () => {
  assert.equal(formatDuration(250), '250 ms');
  assert.equal(formatDuration(1500), '1.5 s');
  assert.equal(formatDuration(-1), '—');
});

test('buildMarkdownExport renders roles as headings', () => {
  const md = buildMarkdownExport([
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: 'Hi there' },
  ]);
  assert.match(md, /## You/);
  assert.match(md, /## SmolLM2/);
  assert.match(md, /Hello/);
  assert.match(md, /Hi there/);
});

test('buildJsonExport round-trips through JSON.parse', () => {
  const json = buildJsonExport([{ role: 'user', content: 'Hello' }]);
  const parsed = JSON.parse(json);
  assert.equal(parsed.model, MODEL_ID);
  assert.equal(parsed.messages.length, 1);
  assert.ok(typeof parsed.exportedAt === 'string');
});

test('seededRandom is deterministic per seed', () => {
  const a = seededRandom(42);
  const b = seededRandom(42);
  assert.equal(a(), b());
  assert.equal(a(), b()); // both sequences advance in lockstep
  assert.notEqual(seededRandom(1)(), seededRandom(2)());
});

test('hashString is stable and differs per input', () => {
  assert.equal(hashString('hello'), hashString('hello'));
  assert.notEqual(hashString('hello'), hashString('world'));
});

test('Markov generation is deterministic for a prompt and uses corpus words', () => {
  const model = buildMarkov(
    ['The quick brown fox jumps over the lazy dog.', 'The lazy dog sleeps all day long.'],
    2,
  );
  const a = generateMarkov(model, 'hello');
  const b = generateMarkov(model, 'hello');
  assert.equal(a, b);
  assert.ok(a.length > 0);
  assert.match(a, /[.!?]$/);
  for (const w of a.split(/\s+/)) {
    assert.ok(
      ['The', 'quick', 'brown', 'fox', 'jumps', 'over', 'the', 'lazy', 'dog.', 'dog', 'sleeps', 'all', 'day', 'long.'].includes(w),
      `unexpected word: ${w}`,
    );
  }
});

test('Markov handles an empty corpus gracefully', () => {
  const model = buildMarkov([], 2);
  assert.match(generateMarkov(model, 'x'), /Demo mode is ready/);
});

test('demoReply is deterministic and non-empty', () => {
  const a = demoReply('What is a browser?');
  const b = demoReply('What is a browser?');
  assert.equal(a, b);
  assert.ok(a.length > 10);
  assert.notEqual(demoReply('What is a browser?'), demoReply('Tell me a joke'));
});
