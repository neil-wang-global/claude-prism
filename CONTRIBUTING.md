# Contributing to Claude Prism

Thank you for contributing to Claude Prism!

## Local Setup

```bash
npm install
npm test
python3 scripts/audit_public.py
npm run package
```

## Pull Request Guidelines

- Keep changes focused and covered by automated tests in `tests/`.
- Never commit API keys, personal chat histories, or local machine paths.
- Ensure `npm test`, `python3 scripts/audit_public.py`, and `npm run package` all pass before opening a PR.
- Follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
