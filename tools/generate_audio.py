#!/usr/bin/env python3
"""Vyrobí výslovnosť všetkých predmetov cez Google Cloud Text-to-Speech.

Použitie:
  export GOOGLE_TTS_API_KEY=...        # kľúč obmedzený len na Text-to-Speech API
  python3 tools/generate_audio.py --dry-run     # len spočíta slová a znaky
  python3 tools/generate_audio.py               # vyrobí chýbajúce MP3
  python3 tools/generate_audio.py --force --only vianoce
  python3 tools/generate_audio.py --force --hlas chlapec --id vianoce-cukrovinka

Súbory sa uložia presne tam, kam ukazuje pole "zvuk" v theme.json (audio/<jazyk>/<id>.mp3).
Hlas sa vyberie automaticky: Chirp 3 HD, potom Neural2, potom WaveNet, potom Standard.
Detský hlas: --hlas dievca (ženský hlas, tón +3 poltóny) alebo --hlas chlapec (mužský hlas, +6 poltónov),
tón sa zvýši cez ffmpeg. Súbory idú do audio/<hlas>/<jazyk>/<id>.mp3 (v theme.json je {hlas} v ceste).
"""
import argparse, base64, glob, json, os, subprocess, sys, tempfile, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCALE = {"sk": "sk-SK", "en": "en-GB", "de": "de-DE", "es": "es-ES", "fr": "fr-FR"}
API = "https://texttospeech.googleapis.com/v1"
RANK = ["Chirp3-HD", "Chirp-HD", "Neural2", "Wavenet", "Standard"]
HLASY = {"dievca": ("FEMALE", 3), "chlapec": ("MALE", 6)}


def call(path, key, body=None):
    # kľúč ide v hlavičke, nie v adrese, aby sa nedostal do záznamov
    req = urllib.request.Request(f"{API}/{path}",
                                 data=json.dumps(body).encode() if body else None,
                                 headers={"Content-Type": "application/json", "X-Goog-Api-Key": key})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Chyba Google API {e.code}: {e.read().decode()[:400]}")


def pick_voice(key, locale, override=None, gender="FEMALE"):
    if override:
        return override
    voices = call(f"voices?languageCode={locale}", key).get("voices", [])
    voices = [v for v in voices if locale in v["languageCodes"]]
    if not voices:
        sys.exit(f"Pre {locale} Google nenašiel žiadny hlas.")
    def score(v):
        tier = next((i for i, t in enumerate(RANK) if t in v["name"]), len(RANK))
        return (0 if v.get("ssmlGender") == gender else 1, tier, v["name"])
    return sorted(voices, key=score)[0]["name"]


def pitch(src, out, semis):
    """Zvýši tón o daný počet poltónov a zachová dĺžku, aby hlas znel detsky."""
    k = 2 ** (semis / 12)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af",
                    f"asetrate=24000*{k:.4f},aresample=24000,atempo={1/k:.4f}",
                    "-b:a", "64k", out], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true", help="prepísať existujúce MP3")
    ap.add_argument("--only", help="len témy, ktorých priečinok obsahuje tento text")
    ap.add_argument("--id", action="append", help="len tieto predmety (id, napr. vianoce-cukrovinka); dá sa zopakovať")
    ap.add_argument("--hlas", choices=list(HLASY), default="dievca", help="detský hlas")
    ap.add_argument("--rate", type=float, default=0.9, help="rýchlosť reči, 0.9 = o niečo pomalšie pre deti")
    for l in LOCALE:
        ap.add_argument(f"--voice-{l}", help=f"konkrétny hlas pre {l}, napr. {LOCALE[l]}-Wavenet-A")
    a = ap.parse_args()

    jobs = []
    for f in sorted(glob.glob(os.path.join(ROOT, "content/themes/*/theme.json"))):
        if a.only and a.only not in f:
            continue
        for p in json.load(open(f, encoding="utf-8"))["predmety"]:
            if a.id and p["id"] not in a.id:
                continue
            for l in LOCALE:
                out = os.path.join(ROOT, p["zvuk"][l].replace("{hlas}", a.hlas))
                if a.force or not os.path.exists(out):
                    jobs.append((l, p["nazov"][l], out))
    chars = sum(len(t) for _, t, _ in jobs)
    print(f"Na vyrobenie: {len(jobs)} nahrávok, {chars} znakov.")
    if a.dry_run or not jobs:
        return
    key = os.environ.get("GOOGLE_TTS_API_KEY") or sys.exit("Chýba premenná GOOGLE_TTS_API_KEY.")
    gender, semis = HLASY[a.hlas]
    voices = {l: pick_voice(key, LOCALE[l], getattr(a, f"voice_{l}"), gender) for l in {j[0] for j in jobs}}
    for l, v in sorted(voices.items()):
        print(f"  {l}: {v}")
    for i, (l, text, out) in enumerate(jobs, 1):
        body = {"input": {"text": text},
                "voice": {"languageCode": LOCALE[l], "name": voices[l]},
                "audioConfig": {"audioEncoding": "MP3", "speakingRate": a.rate, "sampleRateHertz": 24000}}
        if "Chirp" in voices[l]:
            body["audioConfig"].pop("speakingRate")  # Chirp hlasy rýchlosť nepodporujú
        res = call("text:synthesize", key, body)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as t:
            t.write(base64.b64decode(res["audioContent"]))
        pitch(t.name, out, semis)
        os.unlink(t.name)
        print(f"[{i}/{len(jobs)}] {l} {text}")


if __name__ == "__main__":
    main()
