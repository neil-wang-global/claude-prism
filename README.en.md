<p align="center">
  <img src="docs/media/hero.svg" alt="Claude Prism" width="100%">
</p>

<p align="center">
  <a href="https://github.com/neil-wang-global/claude-prism/releases/latest/download/claude-prism.zip">
    <img src="https://img.shields.io/badge/⬇️_Download_Latest-claude--prism.zip-047857?style=for-the-badge" alt="Download Latest">
  </a>
</p>

<p align="center">
  <a href="https://github.com/neil-wang-global/claude-prism/releases/latest"><img src="https://img.shields.io/github/v/release/neil-wang-global/claude-prism?style=flat-square&color=18181b&label=Release" alt="Latest Release"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest_V3-18181b?style=flat-square" alt="Chrome Manifest V3">
  <img src="https://img.shields.io/badge/License-MIT-047857?style=flat-square" alt="MIT License">
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <a href="#quick-install">Quick Install</a> · <a href="#features">Features</a> · <a href="#faq">FAQ</a> · <a href="#development">Development</a> · <a href="SECURITY.md">Security</a>
</p>

**Claude Prism** is an open-source Chrome Manifest V3 extension for `claude.ai` built around one rule:

> **100% native pure English interactions underneath. 100% controllable Chinese / bilingual reading on top.**

Free Google Translate works out of the box with no API key required. You can also configure DeepSeek, OpenAI, Google Gemini, SiliconFlow, OpenRouter, or any custom OpenAI-compatible gateway.

---

## Quick Install

### Option 1: Direct Download (Recommended · 30 seconds, no CLI required)

1. Download [claude-prism.zip](https://github.com/neil-wang-global/claude-prism/releases/latest/download/claude-prism.zip) (or visit [Releases](https://github.com/neil-wang-global/claude-prism/releases/latest)).
2. Extract it to a **permanent folder** (do not move or delete it while using the extension).
3. Open `chrome://extensions` in Chrome and enable **Developer mode**.
4. Click **Load unpacked** and select the extracted folder (the one containing `manifest.json` directly).
5. Open or refresh `https://claude.ai` and start chatting!

### Option 2: Install from Source

```bash
git clone https://github.com/neil-wang-global/claude-prism.git
```

Enable **Developer mode** in `chrome://extensions` → **Load unpacked** → select the `extension` subfolder.

---

## Features

- **Always-visible `[ 中 | EN | 双语 ]` switcher**: Minimal segmented pill aligned under user bubbles and above assistant replies (plus a floating global toggle pill) for instant 0ms switching between Chinese, native English, and bilingual view.
- **Native Reply / Quote selection remapping**: Selecting translated Chinese text and clicking Claude's native `Reply` button synchronously remaps `window.getSelection()` to the underlying native English DOM node so quotes stay pure English.
- **Non-destructive twin prose rendering**: Code blocks (`<pre>`), copy buttons, Artifact cards, tool calls, formulas, and images remain untouched in their original React DOM nodes.
- **Strict zero-Chinese & zero-CJK-punctuation send gate**: Uses `⟦CP0⟧` placeholders to keep mixed code-and-prose sentences intact, deterministically normalizes fullwidth/CJK punctuation (`，。！？；：（）【】《》、…—`), and performs a final live-DOM `verifyPureEnglish()` check before allowing submission.
- **Inline Edit compatibility**: Detects saved Chinese originals when editing previous prompts, offers a one-click restore button, and gates `Save & submit` through the same zero-Chinese pipeline.
- **In-place loading spinners**: Clean spinning indicators appear at the composer, message, quote preview, and sidebar title positions during active translation, with zero loop flicker after completion.
- **Persistent multi-provider settings**: Stores independent configs for **Google Translate (free, no key)**, **DeepSeek**, **OpenAI**, **Google Gemini (native API)**, **SiliconFlow**, **OpenRouter**, and **Custom OpenAI-compatible gateways** in `chrome.storage.local` with masked badges, plaintext 👁 toggle, and live connectivity + punctuation-gate probing.

## FAQ

- **Can I use it without an API key?** Yes. Google Translate (free) is enabled by default and also acts as an optional fallback.
- **Where are my API keys stored?** Strictly in local `chrome.storage.local` scoped to this extension. Switching providers never overwrites other keys, and you can toggle plaintext view anytime with `👁`.
- **How do I update?** Download the latest `claude-prism.zip`, overwrite the files in your extracted folder, and click reload `↻` on `chrome://extensions`.

## Development

```bash
npm install
npm test
python3 scripts/audit_public.py
npm run package
```

## License

[MIT License](LICENSE). Independent community project, not affiliated with Anthropic, Google, DeepSeek, or OpenAI.
