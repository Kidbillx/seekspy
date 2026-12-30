"""Zmenší aktuálne herné scény a grafiku z art/ do web/img/ (WebP)."""
from pathlib import Path
from hashlib import sha256
import re
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "img"

SCENES = ["vianoce", "halloween", "dovolenka-pri-mori", "zvierata-a-farma", "skola",
          "domov", "zahrada-a-park", "jedlo-a-napoje", "mesto-a-doprava", "sport-a-pohyb"]
PETS = ["tinko-reindeer", "flip-bat", "kiko-crab", "pipi-chick", "lia-owl",
        "mimi-kitten", "seeky-chameleon", "nibs-hamster", "rolo-pigeon", "dash-dog"]


def save(src, dst, width, quality=80):
    im = Image.open(src)
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, "WEBP", quality=quality, method=6)
    print(dst.relative_to(ROOT), im.size, dst.stat().st_size // 1024, "kB")


def find(folder, name):
    return next((ROOT / "art" / folder).glob(name + ".*"))


# Ilustrácie úvodnej stránky: zmenšené kópie existujúcich herných súborov.
HOME = {"mapa-more": ("maps/dovolenka-pri-mori", 480, 80), "jablko": ("items/jedlo-a-napoje/jablko", 200, 85),
        "musla": ("items/dovolenka-pri-mori/musla", 200, 85), "krab": ("items/dovolenka-pri-mori/krab", 120, 85)}

for s in SCENES:
    save(ROOT / "public/img/scenes" / f"{s}.webp", OUT / "scenes" / f"{s}.webp", 540)
for name, (src, width, quality) in HOME.items():
    save(ROOT / "public/img" / f"{src}.webp", OUT / "home" / f"{name}.webp", width, quality)
for p in PETS:
    im = Image.open(find("pets", p))
    im = im.crop(im.getbbox())
    tmp = OUT / "pets" / f"{p}.webp"
    tmp.parent.mkdir(parents=True, exist_ok=True)
    im.thumbnail((320, 320), Image.LANCZOS)
    im.save(tmp, "WEBP", quality=82, method=6)
    print(tmp.relative_to(ROOT), im.size, tmp.stat().st_size // 1024, "kB")

# Každý odkaz na obrázok v úvodnej stránke dostane aktuálnu verziu (?rev=) a rozmery.
# Verzia v adrese obíde starú cache prehliadača. Ten istý obrázok môže byť použitý viackrát.
html_file = ROOT / "web/index.html"
html = html_file.read_text(encoding="utf-8")


def update_tag(match):
    tag = match[0]
    path = ROOT / "web" / match[1]
    with Image.open(path) as im:
        w, h = im.size
    version = sha256(path.read_bytes()).hexdigest()[:12]
    tag = re.sub(r'(data-src="[^"?]+)(?:\?rev=[a-f0-9]+)?"', lambda m: f'{m[1]}?rev={version}"', tag)
    tag = re.sub(r'width="\d+"', f'width="{w}"', tag)
    return re.sub(r'height="\d+"', f'height="{h}"', tag)


html, updated = re.subn(r'<img\b[^>]*data-src="(img/(?:scenes|pets|home)/[^"?]+)[^>]*>', update_tag, html)
missing = [s for s in SCENES if f"img/scenes/{s}.webp?rev=" not in html]
if missing:
    raise ValueError(f"V úvodnej stránke chýbajú scény: {missing}")
script = sha256((ROOT / "web/js/home.js").read_bytes()).hexdigest()[:12]
html = re.sub(r'src="js/home\.js(?:\?rev=[a-f0-9]+)?"', f'src="js/home.js?rev={script}"', html)
html_file.write_text(html, encoding="utf-8")
print("web/index.html:", updated, "obrázkov")
save(ROOT / "art/ui/logo.webp", OUT / "logo.webp", 256, 90)
Image.open(ROOT / "art/promo/ultraseek-og-1200x630.jpg").save(OUT / "og.jpg", quality=85)
Image.open(ROOT / "art/ui/favicon.png").save(OUT / "favicon.png")
im = Image.open(ROOT / "art/ui/logo.webp").convert("RGBA").resize((180, 180), Image.LANCZOS)
im.save(OUT / "apple-touch-icon.png")
