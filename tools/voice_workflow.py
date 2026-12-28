#!/usr/bin/env python3
"""Validates manual voice-workflow IDs without evaluating shell code or using API keys."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
LOCALES = ("sk", "en", "de", "es", "fr")
VOICES = ("dievca", "chlapec")
ID = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)+")


def selected_ids(raw, root=ROOT):
    ids = raw.split()
    if not ids or any(not ID.fullmatch(i) for i in ids):
        raise ValueError("Zadaj platné ID slov oddelené medzerou.")
    ids = list(dict.fromkeys(ids))
    catalog = {}
    for path in sorted((root / "content/themes").glob("*/theme.json")):
        for item in json.loads(path.read_text(encoding="utf-8"))["predmety"]:
            if item["id"] in catalog:
                raise ValueError("Duplicitné ID v katalógu.")
            catalog[item["id"]] = item
    if any(i not in catalog for i in ids):
        raise ValueError("Neznáme ID slova; používa sa iba katalóg hry.")
    # The artifact is restricted to the requested 5 languages × 2 voices.
    paths = []
    for i in ids:
        for lang in LOCALES:
            for voice in VOICES:
                configured = catalog[i]["zvuk"][lang].replace("{hlas}", voice)
                relative = Path(configured)
                # Some legacy filenames use accents or differ from the item ID.
                if (relative.parent != Path("audio", voice, lang) or relative.as_posix() != configured
                        or not relative.name.endswith(".mp3") or not re.fullmatch(r"[\w-]+\.mp3", relative.name)):
                    raise ValueError("Nesúhlasí cesta nahrávky v katalógu.")
                paths.append(relative)
    return ids, paths


def generate(raw, root=ROOT, dry_run=False, stage=None):
    ids, paths = selected_ids(raw, root)
    args = [arg for i in ids for arg in ("--id", i)]
    for voice in VOICES:
        cmd = [sys.executable, str(root / "tools/generate_audio.py"), "--force", "--hlas", voice, *args]
        if dry_run:
            cmd.append("--dry-run")
        subprocess.run(cmd, check=True, cwd=root)
    if stage is not None:
        stage = Path(stage)
        for relative in paths:
            source = root / relative
            if not source.is_file() or source.stat().st_size == 0:
                raise ValueError("Nahrávka nebola úspešne vytvorená.")
            target = stage / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
    return len(paths)


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--validate", action="store_true")
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--stage", type=Path)
    options = parser.parse_args()
    raw = os.environ.get("IDS", "")
    try:
        if options.validate:
            ids, paths = selected_ids(raw)
            print(f"Overené: {len(ids)} slov, {len(paths)} nahrávok.")
        else:
            print(f"Nahrávok: {generate(raw, dry_run=options.dry_run, stage=options.stage)}")
    except (ValueError, KeyError) as error:
        sys.exit(str(error))


if __name__ == "__main__":
    main()
