# Browser AI Text

[![CI](https://github.com/shunichi19990314-oss/browser-ai-text/actions/workflows/ci.yml/badge.svg)](https://github.com/shunichi19990314-oss/browser-ai-text/actions/workflows/ci.yml)

**On-device text generation — a real 135M-parameter LLM chatting in your browser.**
No server, no upload, no API key. Your prompts never leave your device.

**Live demo:** https://shunichi19990314-oss.github.io/browser-ai-text/

## What's new

Most "AI chat" demos send your text to a cloud API. This one runs a real
instruction-tuned language model — **SmolLM2-135M-Instruct** (HuggingFaceTB,
Apache-2.0) — entirely inside the page with
[Transformers.js](https://github.com/xenova/transformers.js) and
ONNX Runtime Web (WebAssembly). The weights (~140 MB, quantized) download
once, are cached by the browser, and every prompt after that is generated
locally, token by token, with a live `TextStreamer`.

If the model cannot be downloaded (offline, slow network, blocked CDN), the
page does **not** go blank: it switches to a clearly labelled **demo mode**
powered by a built-in Markov-chain generator, so the chat, settings and
exports keep working.

## Features

- Streaming chat with a real LLM (SmolLM2-135M-Instruct, ChatML template)
- 6 assistant styles: General chat, Haiku poet, Storyteller, Code helper, English tutor, Summarizer
- Sampling controls: temperature (0–1.5), top-p (0.05–1), max new tokens (16–512)
- Live generation stats: tokens, duration, tokens/second
- Stop button, clear chat, export chat as `.md` or `.json`
- Sample prompts to try in one click
- English UI with a 日本語 toggle
- Zero dependencies in the page itself — only the model runtime is loaded from a CDN

## How it works

1. Click **Load model**. The quantized weights (~140 MB) download once from
   Hugging Face and are cached by the browser.
2. Your prompt is formatted with SmolLM2's ChatML template and generated
   token-by-token with a `TextStreamer`, so the answer appears live.
3. If the download fails, demo mode takes over automatically (or via the
   **Use demo mode** button): a built-in Markov-chain generator answers
   instead, clearly labelled `DEMO`.
4. Sampling settings are applied to every generation. Chat history lives in
   memory only and can be exported as `.md` or `.json`.

## Development

```sh
npm test   # node:test, 17 tests for the pure helpers in text.js
```

`text.js` holds all testable logic (presets, message building, settings
clamping, export formatting, the Markov fallback generator).
`app.js` wires the DOM to the Transformers.js pipeline.

## License

MIT. The SmolLM2 model weights are Apache-2.0 (HuggingFaceTB).

---

## 日本語での説明

ブラウザだけで動くオンデバイス文章生成チャットです。HuggingFace の
**SmolLM2-135M-Instruct**（1億3500万パラメータの指示チューニング済み言語モデル）
を Transformers.js + ONNX Runtime Web（WebAssembly）でページ内で実行します。
サーバ不要・アップロード不要・APIキー不要で、プロンプトが端末の外に出ることはありません。

- 本物のLLMによるストリーミングチャット（ChatMLテンプレート対応）
- 6つのアシスタントスタイル（一般チャット、俳句、物語、コード、英文法講師、要約）
- 生成設定（temperature / top-p / 最大トークン数）
- 生成速度（tok/s）やトークン数の表示、停止・消去、.md / .json エクスポート
- モデルが読み込めない場合は、内蔵のマルコフ連鎖ジェネレータによる**デモモード**に切り替わり、画面が真っ白になることはありません
- UIは英語が基本で、日本語への切り替えができます
