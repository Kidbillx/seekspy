"""Prenesie dáta a grafiku z HTML prototypu do skutočnej hry.

Použitie: python3 tools/import-prototype.py <priečinok-prototypu>
Vytvorí content/themes/<téma>/scene.json, content/catalog/*.json a public/img/ (WebP).
Stačí spustiť raz; ďalej sa upravujú už súbory v repe.
"""
import json, re, subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PROTO = Path(sys.argv[1])
PUB = ROOT / "public" / "img"
GK = {"vianoce": "vianoce", "halloween": "halloween", "dovolenka-pri-mori": "more", "zvierata-a-farma": "farma",
      "skola": "skola", "domov": "domov", "zahrada-a-park": "zahrada", "jedlo-a-napoje": "jedlo",
      "mesto-a-doprava": "mesto", "sport-a-pohyb": "sport"}
PETS = ["tinko", "flip", "kiko", "pipi", "lia", "mimi", "seeky", "nibs", "rolo", "dash"]
PET_NAMES = ["Tinko", "Flip", "Kiko", "Pipi", "Lia", "Mimi", "Seeky", "Nibs", "Rolo", "Dash"]
SPECIAL_PETS = [("rexo", "Rexo"), ("lumi", "Lumi"), ("zip", "Zip")]

html = (PROTO / "index.html").read_text()
a = html.index("const T={"); b = html.index("]]}};", a) + 5
js = html[a:b] + "\nconsole.log(JSON.stringify(T))"
T = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)

def webp(src, dst, quality=82, maxw=None, lossless=False):
    im = Image.open(src)
    if maxw and im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, "WEBP", quality=quality, method=6, lossless=lossless)
    return im

themes = []
for folder in sorted((ROOT / "content" / "themes").iterdir()):
    th = json.loads((folder / "theme.json").read_text())
    tid, k = th["id"], GK[th["id"]]
    t = T[k]
    W, H = t.get("W", 811), t.get("H", 1322)
    nb = "W" in t
    webp(PROTO / "img" / f"{k}.webp", PUB / "scenes" / f"{tid}.webp", 85)
    items = []
    for it in t["items"]:
        pid, (x0, y0, x1, y1) = it[0], it[1]
        big = bool(len(it) > 3 and it[3])
        cut = [max(0, x0 - 20), max(0, y0 - 20), min(W, x1 + 20), min(H, y1 + 20)]
        e = {"id": f"{tid}-{pid}", "box": [x0, y0, x1, y1], "big": big,
             "cut": {"src": f"img/items/{tid}/{pid}.webp", "rect": cut}}
        im = webp(PROTO / "img" / f"{k}-{pid}-cut.png", PUB / "items" / tid / f"{pid}.webp", 85)
        bb = im.getchannel("A").getbbox() if im.mode == "RGBA" else None
        if bb: e["cut"]["alphaBox"] = list(bb) + [im.width, im.height]
        if not big:
            q = 30 if nb else 20
            pr = [max(0, x0 - q), max(0, y0 - q), min(W, x1 + q), min(H, y1 + (36 if nb else 20))]
            webp(PROTO / "img" / f"{k}-{pid}-bg.png", PUB / "patches" / tid / f"{pid}.webp", 88)
            e["patch"] = {"src": f"img/patches/{tid}/{pid}.webp", "rect": pr}
        items.append(e)
    scene = {"id": tid, "image": f"img/scenes/{tid}.webp", "w": W, "h": H, "items": items}
    (folder / "scene.json").write_text(json.dumps(scene, ensure_ascii=False, indent=1) + "\n")
    i = th["poradie"] - 1
    themes.append({"id": tid, "name": th["nazov"], "order": th["poradie"], "folder": folder.name, "status": "published",
                   "music": f"music/{k}.mp3", "pet": f"pet-{PETS[i]}", "avatar": f"av-{i + 1}"})
    print(tid, len(items), "items")

cat = ROOT / "content" / "catalog"; cat.mkdir(exist_ok=True)
themes.append({"id": "special", "name": {"sk": "Veľká výzva", "en": "Grand challenge", "de": "Große Herausforderung", "es": "Gran desafío", "fr": "Grand défi"}, "order": 99, "folder": None, "status": "published", "music": "music/special.mp3",
               "special": True, "unlock": {"completedThemes": 3}, "pets": [f"pet-{p}" for p, _ in SPECIAL_PETS]})
(cat / "themes.json").write_text(json.dumps({"version": 1, "themes": themes}, ensure_ascii=False, indent=1) + "\n")

pets = [{"id": f"pet-{p}", "name": n, "theme": themes[i]["id"], "image": f"img/pets/{p}.webp",
         "unlock": {"theme": themes[i]["id"], "level": 10, "stars": 3}} for i, (p, n) in enumerate(zip(PETS, PET_NAMES))]
pets += [{"id": f"pet-{p}", "name": n, "theme": "special", "image": f"img/pets/{p}.webp", "secret": True,
          "unlock": {"theme": "special", "level": 10, "stars": 3, "wins": j + 1}} for j, (p, n) in enumerate(SPECIAL_PETS)]
for p in PETS + [s for s, _ in SPECIAL_PETS]:
    webp(PROTO / "img" / "pets" / f"{p}.webp", PUB / "pets" / f"{p}.webp", 88)
(cat / "pets.json").write_text(json.dumps({"version": 1, "pets": pets}, ensure_ascii=False, indent=1) + "\n")

AV = ["christmas-girl", "halloween-boy", "seaside-girl", "farm-boy", "school-girl", "home-boy", "garden-girl", "food-boy", "city-girl", "sports-boy"]
avs = []
for i, name in enumerate(AV):
    src = next((PROTO / "img" / "av").glob(f"*{i + 1}*")) if not (PROTO / "img" / "av" / f"{name}.webp").exists() else PROTO / "img" / "av" / f"{name}.webp"
    webp(src, PUB / "avatars" / f"{name}.webp", 88)
    avs.append({"id": f"av-{i + 1}", "name": name, "theme": themes[i]["id"], "voice": "dievca" if name.endswith("girl") else "chlapec",
                "image": f"img/avatars/{name}.webp", "unlock": "start"})
(cat / "avatars.json").write_text(json.dumps({"version": 1, "avatars": avs}, ensure_ascii=False, indent=1) + "\n")

for f in (PROTO / "img" / "ui").glob("*"):
    if f.suffix in (".webp", ".png"): webp(f, PUB / "ui" / (f.stem + ".webp"), 90)
for f in (PROTO / "img").glob("tab-*.webp"):
    webp(f, PUB / "board" / f.name, 85)
print("hotovo")
