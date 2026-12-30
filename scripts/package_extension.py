#!/usr/bin/env python3
import json
import os
import shutil
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXT_DIR = os.path.join(ROOT, "extension")
DIST_DIR = os.path.join(ROOT, "dist")


def check_file(rel):
    full = os.path.join(EXT_DIR, rel)
    if not os.path.isfile(full):
        raise FileNotFoundError(f"Missing file referenced by manifest.json: {rel}")


def validate_manifest():
    manifest_path = os.path.join(EXT_DIR, "manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    for icon in manifest.get("icons", {}).values():
        check_file(icon)
    for icon in manifest.get("action", {}).get("default_icon", {}).values():
        check_file(icon)
    if manifest.get("action", {}).get("default_popup"):
        check_file(manifest["action"]["default_popup"])
    if manifest.get("options_ui", {}).get("page"):
        check_file(manifest["options_ui"]["page"])
    if manifest.get("background", {}).get("service_worker"):
        check_file(manifest["background"]["service_worker"])
    seen_js = set()
    for cs in manifest.get("content_scripts", []):
        for item in cs.get("js", []):
            if item in seen_js:
                raise ValueError(f"Duplicate content_script JS across worlds/entries: {item}")
            seen_js.add(item)
            check_file(item)
        for item in cs.get("css", []):
            check_file(item)
    return manifest


def main():
    manifest = validate_manifest()
    version = manifest["version"]
    os.makedirs(DIST_DIR, exist_ok=True)
    out_zip = os.path.join(DIST_DIR, f"claude-prism-v{version}.zip")
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for dirpath, _, filenames in os.walk(EXT_DIR):
            for filename in sorted(filenames):
                if filename == ".DS_Store":
                    continue
                full = os.path.join(dirpath, filename)
                arc = os.path.relpath(full, EXT_DIR)
                zf.write(full, arc)
    print(f"Packaged {out_zip} ({os.path.getsize(out_zip)} bytes)")
    latest_zip = os.path.join(DIST_DIR, "claude-prism.zip")
    shutil.copyfile(out_zip, latest_zip)
    print(f"Copied latest alias {latest_zip} ({os.path.getsize(latest_zip)} bytes)")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Packaging FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
