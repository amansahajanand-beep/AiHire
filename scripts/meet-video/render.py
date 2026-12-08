"""Render the "Meet HireScop" image (the finished-analysis frame of demo.html) into
public/images/meet-hirescop-ai-recruitment-software.webp.

Needs Chrome or Edge and Pillow. Usage:  python scripts/meet-video/render.py
(demo.html is time-driven: ?t=<seconds>; t=8 is the fully analysed state.)
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
HTML = Path(__file__).with_name("demo.html")
OUT = ROOT / "public" / "images"
NAME = "meet-hirescop-ai-recruitment-software"
# 800x450 CSS px -> 1280x720 px (1x file) and 2560x1440 px (-2x file)
VARIANTS = ((1.6, ""), (3.2, "-2x"))
T = 8.0
BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def main() -> None:
    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        sys.exit("Chrome or Edge not found")
    tmp = Path(tempfile.mkdtemp(prefix="mv_"))
    try:
        OUT.mkdir(parents=True, exist_ok=True)
        for scale, suffix in VARIANTS:
            png = tmp / f"meet{suffix}.png"
            subprocess.run(
                [
                    browser, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--force-device-scale-factor={scale}",
                    "--window-size=800,450", f"--user-data-dir={tmp / ('profile' + suffix)}", "--virtual-time-budget=1500",
                    f"--screenshot={png}", f"{HTML.as_uri()}?t={T}",
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60,
            )
            dest = OUT / f"{NAME}{suffix}.webp"
            Image.open(png).convert("RGB").save(dest, "WEBP", quality=88 if suffix else 84, method=6)
            print(f"{dest.name}: {dest.stat().st_size // 1024} KB")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
