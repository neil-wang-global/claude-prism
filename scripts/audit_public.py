#!/usr/bin/env python3
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_DIRS = {".git", "node_modules", "dist", "__pycache__"}
SKIP_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".zip", ".ico", ".woff2"}

PATTERNS = [
    ("OpenAI/DeepSeek API key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b")),
    ("Google API key", re.compile(r"\bAIza[0-9A-Za-z_-]{30,}\b")),
    ("Local macOS user path", re.compile(r"/Users/[A-Za-z0-9._-]+/")),
    ("Private key block", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
]


def scan_file(path):
    rel = os.path.relpath(path, ROOT)
    _, ext = os.path.splitext(path)
    if ext.lower() in SKIP_EXTS:
        return []
    try:
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()
    except OSError:
        return []
    findings = []
    for label, pattern in PATTERNS:
        for match in pattern.finditer(content):
            findings.append((rel, label, match.group(0)[:24]))
    return findings


def main():
    all_findings = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for filename in filenames:
            if filename == "audit_public.py":
                continue
            all_findings.extend(scan_file(os.path.join(dirpath, filename)))

    if all_findings:
        print("Public audit FAILED:")
        for rel, label, sample in all_findings:
            print(f"  - {rel}: {label} ({sample}...)")
        sys.exit(1)

    print("Public audit PASSED: no secrets or local private paths detected.")


if __name__ == "__main__":
    main()
