// app.js — UI wiring for browser-ai-text.
// The model is loaded lazily from the jsDelivr CDN (@xenova/transformers).
// If the CDN/model is unreachable, the page switches to a clearly labelled
// demo mode (a built-in Markov generator) so the demo never goes blank.
import {
  DEFAULT_SETTINGS,
  MODEL_ID,
  MODEL_SIZE_MB,
  buildJsonExport,
  buildMarkdownExport,
  buildMessages,
  clampSettings,
  demoReply,
  estimateTokens,
  formatDuration,
  formatSpeed,
  getPreset,
  presetIds,
  sanitizeInput,
} from './text.js?v=1';

const TRANSFORMERS_URL =
  'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2';

const I18N = {
  en: {
    title: 'Browser AI Text',
    subtitle:
      'On-device text generation — a real 135M-parameter LLM (SmolLM2) running in your browser. No server, no upload.',
    modelHeading: 'Neural model',
    modelDesc: `SmolLM2-135M-Instruct, quantized to ~${MODEL_SIZE_MB} MB, executed with ONNX Runtime Web (WebAssembly) inside this page. Your text never leaves this device.`,
    loadModel: 'Load model',
    useDemo: 'Use demo mode',
    loading: 'Loading model…',
    ready: 'Model ready',
    demoMode: 'Demo mode — the real model is not loaded',
    modelFailed: 'Model load failed. Demo mode is active.',
    chatHeading: 'Chat',
    placeholder: 'Ask SmolLM2 anything…',
    send: 'Send',
    stop: 'Stop',
    clear: 'Clear chat',
    exportMd: 'Export .md',
    exportJson: 'Export .json',
    settingsHeading: 'Generation settings',
    temperature: 'Temperature',
    topP: 'Top-p',
    maxTokens: 'Max new tokens',
    presetHeading: 'Assistant style',
    sampleHeading: 'Try one',
    generating: 'Generating…',
    stopped: '(stopped)',
    stats: (tokens, ms) =>
      `${tokens} tokens · ${formatDuration(ms)} · ${formatSpeed(tokens, ms)}`,
    demoStats: (tokens, ms) =>
      `${tokens} words (demo) · ${formatDuration(ms)}`,
    welcome:
      'Hello! I am SmolLM2, a small language model running entirely in your browser. Load the model above, or try demo mode to chat right away.',
    privacy:
      'Your prompts never leave this device. Generation runs locally in WebAssembly.',
    howHeading: 'How it works',
    howBody: [
      '1. Click “Load model”. The quantized SmolLM2-135M-Instruct weights (~140 MB) download once from Hugging Face and are cached by the browser.',
      '2. Your prompt is formatted with the model’s ChatML template and generated token-by-token with a TextStreamer, so the answer appears live.',
      '3. If the download fails (offline, slow network, blocked CDN), the page falls back to demo mode: a built-in Markov-chain generator answers instead, clearly labelled, so the demo never goes blank.',
      '4. Sampling controls (temperature, top-p, max tokens) are applied to every generation. Chat history is kept in memory only and can be exported as .md or .json.',
    ],
    emptyPrompt: 'Type a message first.',
    modelNotReady:
      'Load the model or switch to demo mode first.',
  },
  ja: {
    title: 'Browser AI Text',
    subtitle:
      'オンデバイス文章生成 — 1億3500万パラメータのLLM（SmolLM2）がブラウザ内で動きます。サーバ不要・アップロードなし。',
    modelHeading: 'ニューラルモデル',
    modelDesc: `SmolLM2-135M-Instruct（量子化で約${MODEL_SIZE_MB} MB）を ONNX Runtime Web（WebAssembly）でこのページ内で実行します。あなたのテキストはこの端末から出ません。`,
    loadModel: 'モデルを読み込む',
    useDemo: 'デモモードで使う',
    loading: 'モデル読み込み中…',
    ready: 'モデル準備完了',
    demoMode: 'デモモード — 本物のモデルは読み込まれていません',
    modelFailed: 'モデルの読み込みに失敗しました。デモモードで動作中です。',
    chatHeading: 'チャット',
    placeholder: 'SmolLM2 に何でも聞いてみてください…',
    send: '送信',
    stop: '停止',
    clear: 'チャットを消去',
    exportMd: '.md で保存',
    exportJson: '.json で保存',
    settingsHeading: '生成設定',
    temperature: 'Temperature',
    topP: 'Top-p',
    maxTokens: '最大トークン数',
    presetHeading: 'アシスタントのスタイル',
    sampleHeading: '試してみる',
    generating: '生成中…',
    stopped: '（停止）',
    stats: (tokens, ms) =>
      `${tokens} トークン · ${formatDuration(ms)} · ${formatSpeed(tokens, ms)}`,
    demoStats: (tokens, ms) =>
      `${tokens} 単語（デモ） · ${formatDuration(ms)}`,
    welcome:
      'こんにちは！私は SmolLM2、ブラウザ内で完全に動作する小さな言語モデルです。上のボタンからモデルを読み込むか、デモモードですぐにチャットを試せます。',
    privacy:
      'プロンプトがこの端末から出ることはありません。生成は WebAssembly でローカルに実行されます。',
    howHeading: '仕組み',
    howBody: [
      '1. 「モデルを読み込む」をクリックすると、量子化された SmolLM2-135M-Instruct の重み（約140 MB）が Hugging Face から一度だけダウンロードされ、ブラウザにキャッシュされます。',
      '2. プロンプトはモデルの ChatML テンプレートで整形され、TextStreamer でトークン単位に生成されるため、回答がライブで表示されます。',
      '3. ダウンロードに失敗した場合（オフライン・低速・CDNブロック）はデモモードに切り替わります。内蔵のマルコフ連鎖ジェネレータが回答するため、デモが真っ白になることはありません。',
      '4. サンプリング設定（temperature / top-p / 最大トークン数）は毎回の生成に適用されます。チャット履歴はメモリ内にのみ保持され、.md / .json で保存できます。',
    ],
    emptyPrompt: 'まずメッセージを入力してください。',
    modelNotReady:
      '先にモデルを読み込むか、デモモードに切り替えてください。',
  },
};

const SAMPLE_PROMPTS = [
  'Explain what a transformer is in one sentence.',
  'Write a haiku about the moon.',
  'Give me three tips for learning JavaScript.',
  'Summarize: The browser downloads the model once, caches it, and then runs every prompt locally without a server.',
];

const $ = (id) => document.getElementById(id);

let lang = 'en';
let generator = null; // transformers.js pipeline, once loaded
let modelState = 'idle'; // idle | loading | ready | failed
let demoMode = false;
let generating = false;
let stopRequested = false;
let history = []; // {role, content}
let presetId = 'general';
let settings = { ...DEFAULT_SETTINGS };

const t = () => I18N[lang];

function applyI18n() {
  const s = t();
  document.documentElement.lang = lang === 'ja' ? 'ja' : 'en';
  $('title').textContent = s.title;
  $('subtitle').textContent = s.subtitle;
  $('modelHeading').textContent = s.modelHeading;
  $('modelDesc').textContent = s.modelDesc;
  $('loadModelBtn').textContent = s.loadModel;
  $('demoModeBtn').textContent = s.useDemo;
  $('chatHeading').textContent = s.chatHeading;
  $('promptInput').placeholder = s.placeholder;
  $('sendBtn').textContent = s.send;
  $('stopBtn').textContent = s.stop;
  $('clearBtn').textContent = s.clear;
  $('exportMdBtn').textContent = s.exportMd;
  $('exportJsonBtn').textContent = s.exportJson;
  $('settingsHeading').textContent = s.settingsHeading;
  $('temperatureLabel').textContent = s.temperature;
  $('topPLabel').textContent = s.topP;
  $('maxTokensLabel').textContent = s.maxTokens;
  $('presetHeading').textContent = s.presetHeading;
  $('sampleHeading').textContent = s.sampleHeading;
  $('privacyNote').textContent = s.privacy;
  $('howHeading').textContent = s.howHeading;
  $('howBody').innerHTML = s.howBody.map((line) => `<p>${line}</p>`).join('');
  $('langToggle').textContent = lang === 'en' ? '日本語' : 'English';
  renderPresets();
  renderSamples();
  updateModelStatus();
}

function renderPresets() {
  const wrap = $('presetChips');
  wrap.innerHTML = '';
  for (const id of presetIds()) {
    const preset = getPreset(id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (id === presetId ? ' active' : '');
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      presetId = id;
      renderPresets();
    });
    wrap.appendChild(btn);
  }
}

function renderSamples() {
  const wrap = $('samplePrompts');
  wrap.innerHTML = '';
  for (const prompt of SAMPLE_PROMPTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sample';
    btn.textContent = prompt;
    btn.addEventListener('click', () => {
      $('promptInput').value = prompt;
      $('promptInput').focus();
    });
    wrap.appendChild(btn);
  }
}

function updateModelStatus() {
  const s = t();
  const status = $('modelStatus');
  const badge = $('modeBadge');
  if (modelState === 'ready') {
    status.textContent = `✓ ${s.ready} — ${MODEL_ID}`;
    badge.hidden = true;
  } else if (modelState === 'loading') {
    status.textContent = s.loading;
    badge.hidden = true;
  } else if (demoMode) {
    status.textContent = s.demoMode;
    badge.hidden = false;
    badge.textContent = 'DEMO';
  } else if (modelState === 'failed') {
    status.textContent = s.modelFailed;
    badge.hidden = false;
    badge.textContent = 'DEMO';
  } else {
    status.textContent = `SmolLM2-135M-Instruct · ~${MODEL_SIZE_MB} MB · ${MODEL_ID}`;
    badge.hidden = true;
  }
  $('loadModelBtn').disabled = modelState === 'loading' || modelState === 'ready';
  $('demoModeBtn').disabled = demoMode;
}

function addMessage(role, content) {
  const el = document.createElement('div');
  el.className = `msg ${role}`;
  const who = document.createElement('div');
  who.className = 'who';
  who.textContent = role === 'user' ? 'You' : role === 'assistant' ? 'SmolLM2' : 'System';
  const body = document.createElement('div');
  body.className = 'body';
  body.textContent = content;
  el.append(who, body);
  $('chatLog').appendChild(el);
  $('chatLog').scrollTop = $('chatLog').scrollHeight;
  return body;
}

function setProgress(percent, label) {
  $('loadProgress').hidden = percent == null;
  if (percent != null) {
    $('loadProgressBar').style.width = `${Math.round(percent)}%`;
    $('loadProgressLabel').textContent = label || `${Math.round(percent)}%`;
  }
}

async function loadModel() {
  if (modelState === 'loading' || modelState === 'ready') return;
  modelState = 'loading';
  demoMode = false;
  updateModelStatus();
  setProgress(0, '0%');
  try {
    const mod = await import(TRANSFORMERS_URL);
    const { pipeline, env } = mod;
    env.allowLocalModels = false;
    generator = await pipeline('text-generation', MODEL_ID, {
      progress_callback: (info) => {
        if (info.status === 'progress' && info.total) {
          setProgress((info.loaded / info.total) * 100, info.file || '');
        } else if (info.status === 'done') {
          setProgress(100, info.file || '');
        }
      },
    });
    modelState = 'ready';
    setProgress(null);
  } catch (err) {
    console.error('Model load failed:', err);
    modelState = 'failed';
    generator = null;
    demoMode = true;
    setProgress(null);
  }
  updateModelStatus();
}

function enableDemoMode() {
  demoMode = true;
  if (modelState === 'idle') modelState = 'failed';
  updateModelStatus();
}

function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function sendPrompt() {
  const input = $('promptInput');
  const text = sanitizeInput(input.value);
  if (!text) {
    $('chatStatus').textContent = t().emptyPrompt;
    return;
  }
  if (!generator && !demoMode) {
    $('chatStatus').textContent = t().modelNotReady;
    return;
  }
  if (generating) return;

  input.value = '';
  addMessage('user', text);
  history.push({ role: 'user', content: text });
  generating = true;
  stopRequested = false;
  $('sendBtn').disabled = true;
  $('stopBtn').disabled = false;
  $('chatStatus').textContent = t().generating;

  const bodyEl = addMessage('assistant', '');
  const started = performance.now();

  try {
    if (demoMode || !generator) {
      // Fallback path: Markov demo reply, streamed word-by-word so the
      // experience still feels live.
      const reply = demoReply(text);
      const words = reply.split(' ');
      let shown = '';
      for (const word of words) {
        if (stopRequested) break;
        shown += (shown ? ' ' : '') + word;
        bodyEl.textContent = shown;
        await new Promise((r) => setTimeout(r, 45));
      }
      const ms = performance.now() - started;
      history.push({ role: 'assistant', content: bodyEl.textContent });
      $('chatStatus').textContent =
        t().demoStats(words.length, ms) + (stopRequested ? ` ${t().stopped}` : '');
    } else {
      const mod = await import(TRANSFORMERS_URL);
      const { TextStreamer } = mod;
      const messages = buildMessages(presetId, history.slice(0, -1), text);
      const cfg = clampSettings(settings);
      let tokenCount = 0;
      let out = '';
      const streamer = new TextStreamer(generator.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (chunk) => {
          if (stopRequested) return;
          out += chunk;
          tokenCount = estimateTokens(out);
          bodyEl.textContent = out;
          $('chatLog').scrollTop = $('chatLog').scrollHeight;
        },
      });
      await generator(messages, {
        max_new_tokens: cfg.maxTokens,
        do_sample: cfg.temperature > 0,
        temperature: cfg.temperature,
        top_p: cfg.topP,
        streamer,
      });
      const ms = performance.now() - started;
      history.push({ role: 'assistant', content: out });
      $('chatStatus').textContent =
        t().stats(tokenCount, ms) + (stopRequested ? ` ${t().stopped}` : '');
    }
  } catch (err) {
    console.error('Generation failed:', err);
    bodyEl.textContent = demoReply(text);
    history.push({ role: 'assistant', content: bodyEl.textContent });
    $('chatStatus').textContent = t().modelFailed;
  } finally {
    generating = false;
    $('sendBtn').disabled = false;
    $('stopBtn').disabled = true;
  }
}

function init() {
  $('langToggle').addEventListener('click', () => {
    lang = lang === 'en' ? 'ja' : 'en';
    applyI18n();
  });
  $('loadModelBtn').addEventListener('click', loadModel);
  $('demoModeBtn').addEventListener('click', enableDemoMode);
  $('sendBtn').addEventListener('click', sendPrompt);
  $('stopBtn').addEventListener('click', () => {
    stopRequested = true;
  });
  $('promptInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt();
    }
  });
  $('clearBtn').addEventListener('click', () => {
    history = [];
    $('chatLog').innerHTML = '';
    addMessage('assistant', t().welcome);
    $('chatStatus').textContent = '';
  });
  $('exportMdBtn').addEventListener('click', () => {
    download('browser-ai-text-chat.md', buildMarkdownExport(history), 'text/markdown');
  });
  $('exportJsonBtn').addEventListener('click', () => {
    download('browser-ai-text-chat.json', buildJsonExport(history), 'application/json');
  });
  const bindSlider = (id, key, format) => {
    const el = $(id);
    const out = $(`${id}Value`);
    const sync = () => {
      settings[key] = Number(el.value);
      out.textContent = format(Number(el.value));
    };
    el.addEventListener('input', sync);
    sync();
  };
  bindSlider('temperatureInput', 'temperature', (v) => v.toFixed(2));
  bindSlider('topPInput', 'topP', (v) => v.toFixed(2));
  bindSlider('maxTokensInput', 'maxTokens', (v) => String(v));
  applyI18n();
  addMessage('assistant', t().welcome);
}

init();
