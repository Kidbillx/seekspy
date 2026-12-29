#!/usr/bin/env python3
"""Check all speech files for successful decoding, minimal duration and audible PCM.

Requires ffmpeg, Python 3, no network or voice API. The conservative thresholds
are intentionally below even the shortest/quietest healthy reference recordings.
"""
from argparse import ArgumentParser
from array import array
from concurrent.futures import ThreadPoolExecutor
from math import log10, sqrt
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
RATE = 24000
MIN_DURATION = 0.30
MIN_PEAK_DB = -18.0
MIN_RMS_DB = -36.0


def db(fs):
    return 20 * log10(max(fs, 1e-6))


def measure(path):
    result = subprocess.run(
        ["ffmpeg", "-hide_banner", "-v", "error", "-xerror", "-threads", "1",
         "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30,
    )
    if result.returncode or not result.stdout or len(result.stdout) % 2:
        raise ValueError(f"MP3 decode error: {result.stderr.decode(errors='replace')[:180]}")
    samples = array("h", result.stdout)
    if sys.byteorder != "little":
        samples.byteswap()
    peak = db(max(abs(i) for i in samples) / 32768)
    rms = db(sqrt(sum(i * i for i in samples) / len(samples)) / 32768)
    return len(samples) / RATE, peak, rms


def check(path):
    try:
        duration, peak, rms = measure(path)
        message = ""
        if duration < MIN_DURATION or peak < MIN_PEAK_DB or rms < MIN_RMS_DB:
            message = "podozrivo krátka/tichá nahrávka"
        return path, duration, peak, rms, message
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        return path, 0, -120, -120, str(error)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("paths", nargs="*", type=Path, help="voliteľné jednotlivé MP3; inak všetky audio/**/*.mp3")
    args = parser.parse_args()
    if not shutil.which("ffmpeg"):
        sys.exit("Chýba ffmpeg. Inštaluj ho pred kontrolou hlasov.")
    files = sorted(args.paths or (ROOT / "audio").rglob("*.mp3"))
    if not files:
        sys.exit("Žiadne nahrávky na kontrolu.")
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(check, files))
    failures = [r for r in results if r[4]]
    for path, duration, peak, rms, error in failures:
        print(f"{path}: {error}; {duration:.3f} s, peak {peak:.1f} dBFS, RMS {rms:.1f} dBFS")
    print(f"Dekódované {len(results)} MP3; chybné: {len(failures)}; "
          f"min. dĺžka {min(r[1] for r in results):.3f} s, "
          f"min. peak {min(r[2] for r in results):.1f} dBFS, min. RMS {min(r[3] for r in results):.1f} dBFS")
    if failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
