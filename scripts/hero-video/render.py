"""Render scripts/hero-video/demo.html into public/hero.mp4 (+ hero-poster.jpg).

Needs Chrome or Edge and `pip install imageio-ffmpeg`. Usage:  python scripts/hero-video/render.py [--test]
Every frame is a headless-browser screenshot of demo.html?t=<seconds>, so the animation is deterministic.
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[2]
HTML = Path(__file__).with_name("demo.html")
OUT = ROOT / "public"
FPS, DURATION = 30, 12.8
SCALE = 1.5  # demo.html is laid out at 1280x720 CSS px; 1.5x gives 1920x1080 frames
BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def browser() -> str:
    for b in BROWSERS:
        if Path(b).exists():
            return b
    sys.exit("Chrome or Edge not found")


def shot(args: tuple[int, float, Path]) -> None:
    for attempt in range(3):  # a headless launch occasionally hangs; just retry the frame
        try:
            return _shot(args)
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError):
            if attempt == 2:
                raise


def _shot(args: tuple[int, float, Path]) -> None:
    i, t, frames = args
    profile = Path(tempfile.mkdtemp(prefix="hv_"))
    try:
        subprocess.run(
            [
                browser(), "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--force-device-scale-factor={SCALE}",
                "--window-size=1280,720", f"--user-data-dir={profile}", "--virtual-time-budget=300",
                f"--screenshot={frames / f'f{i:04d}.png'}", f"{HTML.as_uri()}?t={t:.3f}",
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120,
        )
    finally:
        shutil.rmtree(profile, ignore_errors=True)


def main() -> None:
    test = "--test" in sys.argv
    frames = Path(tempfile.mkdtemp(prefix="hv_frames_"))
    n = int(DURATION * FPS)
    times = [(i, i / FPS, frames) for i in range(n)]
    if test:
        times = [(k, t, frames) for k, t in enumerate([1.0, 2.2, 3.3, 4.2, 5.1, 9.5, 11.6])]
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(shot, times))
    if test:
        print("test frames in", frames)
        return
    OUT.mkdir(exist_ok=True)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    subprocess.run(
        [
            ffmpeg, "-y", "-framerate", str(FPS), "-i", str(frames / "f%04d.png"),
            "-vf", "scale=1920:1080,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "25",
            "-movflags", "+faststart", "-an", str(OUT / "hero.mp4"),
        ],
        check=True,
    )
    shutil.copy(frames / f"f{int(9.75 * FPS):04d}.png", frames / "poster.png")
    subprocess.run(
        [ffmpeg, "-y", "-i", str(frames / "poster.png"), "-q:v", "2", str(OUT / "hero-poster.jpg")],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    shutil.rmtree(frames, ignore_errors=True)
    print("wrote", OUT / "hero.mp4", round((OUT / "hero.mp4").stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
