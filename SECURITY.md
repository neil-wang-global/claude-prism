# Security & Privacy Policy

## Data Flow

- **No developer proxy server**: All translation requests go directly from your browser extension to the provider you select (Google Translate, DeepSeek, OpenAI, Google Gemini, SiliconFlow, OpenRouter, or your custom OpenAI-compatible gateway).
- **Local storage only**: API keys and translation caches are stored strictly inside your local browser's `chrome.storage.local` scoped to this extension.
- **Zero telemetry**: Claude Prism contains no analytics, tracking scripts, or external logging endpoints.
- **Public repository safety**: `scripts/audit_public.py` runs in CI to ensure no API keys or private paths are ever committed.

## Reporting a Vulnerability

Please report security issues privately by opening a GitHub Security Advisory on this repository or contacting the maintainer directly. Do not include live API keys or private conversation content in public issues.
