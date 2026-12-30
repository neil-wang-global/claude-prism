<p align="center">
  <img src="docs/media/hero.svg" alt="Claude Prism" width="100%">
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <a href="#features">Features</a> · <a href="#installation">Installation</a> · <a href="#development">Development</a> · <a href="SECURITY.md">Security</a>
</p>

**Claude Prism** is an open-source Chrome Manifest V3 extension for `claude.ai` built around one rule:

> **100% native pure English interactions underneath. 100% controllable Chinese / bilingual reading on top.**

## Features

- **Always-visible `[ 中 | EN | 双语 ]` switcher**: Every translated message renders a clean in-flow segmented pill (plus a floating global toggle pill) for instant 0ms switching between Chinese, native English, and paragraph-level bilingual view.
- **Native Reply / Quote selection remapping**: Selecting translated Chinese text and clicking Claude's native `Reply` button synchronously remaps `window.getSelection()` to the underlying native English DOM node so quotes are always pure English.
- **Non-destructive twin prose rendering**: Code blocks (`<pre>`), copy buttons, Artifact cards, tool calls, formulas, and images remain untouched in their original React DOM nodes.
- **Strict zero-Chinese & zero-CJK-punctuation send gate**: Uses `⟦CP0⟧` placeholders to keep mixed code-and-prose sentences intact, deterministically normalizes fullwidth/CJK punctuation (`，。！？；：（）【】《》、…—`), and performs a final live-DOM `verifyPureEnglish()` check before allowing submission.
- **Inline Edit compatibility**: Detects saved Chinese originals when editing previous prompts, offers a one-click restore button, and gates `Save & submit` through the same zero-Chinese pipeline.
- **Persistent multi-provider settings**: Stores independent configs for **Google Translate (free, no key)**, **DeepSeek**, **OpenAI**, **Google Gemini (native API)**, **SiliconFlow**, **OpenRouter**, and **Custom OpenAI-compatible gateways** in `chrome.storage.local` with masked badges, plaintext 👁 toggle, and live connectivity + punctuation-gate probing.
- **Fast & poison-free cache**: Only persists successful translations (never locks failed items), uses a `0ms` fast lane for prompt translation, `300ms` settle debounce after streaming, `60ms` micro-batching, and optional Google fallback.

## Installation

1. Clone this repository or download the latest release zip from [Releases](https://github.com/neil-wang-global/claude-prism/releases).
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the `extension` folder.
4. Open or refresh `https://claude.ai`.

## Development

```bash
npm install
npm test
python3 scripts/audit_public.py
npm run package
```

## License

[MIT License](LICENSE). Independent community project, not affiliated with Anthropic, Google, DeepSeek, or OpenAI.
