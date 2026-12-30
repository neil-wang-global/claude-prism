#!/usr/bin/env python3
import math
import os
import struct
import zlib

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "extension", "icons")

SVG_CONTENT = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <defs>
    <linearGradient id="bg" x1="16" y1="8" x2="112" y2="120" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1E1B2E"/>
      <stop offset="55%" stop-color="#2D2346"/>
      <stop offset="100%" stop-color="#152238"/>
    </linearGradient>
    <linearGradient id="prism" x1="28" y1="22" x2="100" y2="102" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F59E0B"/>
      <stop offset="50%" stop-color="#EC4899"/>
      <stop offset="100%" stop-color="#38BDF8"/>
    </linearGradient>
    <linearGradient id="facet" x1="64" y1="24" x2="98" y2="96" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.1"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>
  <line x1="10" y1="74" x2="46" y2="62" stroke="#FBBF24" stroke-width="5" stroke-linecap="round"/>
  <line x1="80" y1="54" x2="118" y2="42" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/>
  <line x1="84" y1="66" x2="118" y2="66" stroke="#34D399" stroke-width="4" stroke-linecap="round"/>
  <line x1="80" y1="78" x2="118" y2="90" stroke="#F472B6" stroke-width="4" stroke-linecap="round"/>
  <polygon points="64,20 102,96 26,96" fill="url(#prism)" fill-opacity="0.92" stroke="#FFFFFF" stroke-opacity="0.65" stroke-width="3" stroke-linejoin="round"/>
  <polygon points="64,20 102,96 64,84" fill="url(#facet)"/>
</svg>
"""


def write_png(path, size):
    pixels = bytearray(size * size * 4)
    cx = (size - 1) / 2.0
    cy = (size - 1) / 2.0
    radius = size * 0.22
    pad = size * 0.04
    ax, ay = size * 0.5, size * 0.16
    bx, by = size * 0.8, size * 0.77
    ccx, ccy = size * 0.2, size * 0.77

    def in_rounded_rect(x, y):
        rx = max(abs(x - cx) - (size / 2.0 - pad - radius), 0.0)
        ry = max(abs(y - cy) - (size / 2.0 - pad - radius), 0.0)
        return rx * rx + ry * ry <= radius * radius

    def point_in_triangle(px, py):
        def sign(x1, y1, x2, y2, x3, y3):
            return (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3)
        d1 = sign(px, py, ax, ay, bx, by)
        d2 = sign(px, py, bx, by, ccx, ccy)
        d3 = sign(px, py, ccx, ccy, ax, ay)
        has_neg = (d1 < 0) or (d2 < 0) or (d3 < 0)
        has_pos = (d1 > 0) or (d2 > 0) or (d3 > 0)
        return not (has_neg and has_pos)

    def dist_to_segment(px, py, x1, y1, x2, y2):
        dx, dy = x2 - x1, y2 - y1
        if dx == 0 and dy == 0:
            return math.hypot(px - x1, py - y1)
        t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
        return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))

    for y in range(size):
        for x in range(size):
            idx = (y * size + x) * 4
            if not in_rounded_rect(x + 0.5, y + 0.5):
                pixels[idx:idx + 4] = bytes((0, 0, 0, 0))
                continue
            t = (x + y) / (2.0 * size)
            r = int(28 + (24 - 28) * t)
            g = int(25 + (36 - 25) * t)
            b = int(48 + (66 - 48) * t)
            a = 255
            px, py = x + 0.5, y + 0.5
            lw = max(0.9, size * 0.032)
            if dist_to_segment(px, py, size * 0.08, size * 0.58, size * 0.36, size * 0.49) <= lw:
                r, g, b = 251, 191, 36
            elif dist_to_segment(px, py, size * 0.62, size * 0.43, size * 0.92, size * 0.33) <= lw * 0.85:
                r, g, b = 56, 189, 248
            elif dist_to_segment(px, py, size * 0.66, size * 0.52, size * 0.92, size * 0.52) <= lw * 0.85:
                r, g, b = 52, 211, 153
            elif dist_to_segment(px, py, size * 0.64, size * 0.61, size * 0.92, size * 0.71) <= lw * 0.85:
                r, g, b = 244, 114, 182
            if point_in_triangle(px, py):
                pt = max(0.0, min(1.0, (py - ay) / (by - ay)))
                pr = int(245 + (56 - 245) * pt)
                pg = int(158 + (189 - 158) * pt)
                pb = int(11 + (248 - 11) * pt)
                if px > ax and py > ay + (by - ay) * 0.15:
                    pr = min(255, int(pr * 0.85 + 255 * 0.15))
                    pg = min(255, int(pg * 0.85 + 255 * 0.15))
                    pb = min(255, int(pb * 0.85 + 255 * 0.15))
                r, g, b = pr, pg, pb
            edge = min(
                dist_to_segment(px, py, ax, ay, bx, by),
                dist_to_segment(px, py, bx, by, ccx, ccy),
                dist_to_segment(px, py, ccx, ccy, ax, ay),
            )
            if edge <= max(0.7, size * 0.02):
                r = min(255, int(r * 0.35 + 255 * 0.65))
                g = min(255, int(g * 0.35 + 255 * 0.65))
                b = min(255, int(b * 0.35 + 255 * 0.65))
            pixels[idx:idx + 4] = bytes((r, g, b, a))

    raw = bytearray()
    stride = size * 4
    for y in range(size):
        raw.append(0)
        raw.extend(pixels[y * stride:(y + 1) * stride])

    def chunk(ctype, data):
        body = ctype + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, "icon.svg"), "w", encoding="utf-8") as f:
        f.write(SVG_CONTENT)
    for size in (16, 32, 48, 128):
        write_png(os.path.join(OUT_DIR, f"icon-{size}.png"), size)
    print(f"Generated SVG and PNG icons in {OUT_DIR}")


if __name__ == "__main__":
    main()
