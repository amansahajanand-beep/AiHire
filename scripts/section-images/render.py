"""Render the landscape (16:10) section images used on the home page into public/images/*.webp.

Needs Chrome or Edge and Pillow. Usage:  python scripts/section-images/render.py
Edit scenes.html (one function per image), then re-run this script.
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
HTML = Path(__file__).with_name("scenes.html")
OUT = ROOT / "public" / "images"
# 720x450 CSS px -> 1152x720 px (1x file) and 2304x1440 px (-2x file, for high-density and large screens)
VARIANTS = ((1.6, ""), (3.2, "-2x"))
# scene name -> output file name
SCENES = {
    "struggle": "struggling-candidates",
    "step1": "step-1-add-job-and-resumes",
    "step2": "step-2-ai-analyses-resumes",
    "step3": "step-3-candidate-match-score",
    "step4": "step-4-ranked-candidate-list",
    "step5": "step-5-you-decide",
    "control": "accountable-recruitment-process",
}
BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def main() -> None:
    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        sys.exit("Chrome or Edge not found")
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="si_"))
    try:
        for scene, name in SCENES.items():
            for scale, suffix in VARIANTS:
                png = tmp / f"{scene}{suffix}.png"
                profile = tmp / f"profile_{scene}{suffix}"
                subprocess.run(
                    [
                        browser, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--force-device-scale-factor={scale}",
                        "--window-size=720,450", f"--user-data-dir={profile}", "--virtual-time-budget=1500",
                        f"--screenshot={png}", f"{HTML.as_uri()}?scene={scene}",
                    ],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60,
                )
                dest = OUT / f"{name}{suffix}.webp"
                Image.open(png).convert("RGB").save(dest, "WEBP", quality=88 if suffix else 84, method=6)
                print(f"{dest.name}: {dest.stat().st_size // 1024} KB")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
