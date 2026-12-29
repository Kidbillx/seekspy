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


# Refresh existing landing image references, keeping the CSS/JS and gallery
# controls untouched. A versioned URL also bypasses yesterday's browser cache.
html_file = ROOT / "web/index.html"
html = html_file.read_text()
for s in SCENES:
    dst = OUT / "scenes" / f"{s}.webp"
    save(ROOT / "public/img/scenes" / f"{s}.webp", dst, 540)
    with Image.open(dst) as im:
        w, h = im.size
    version = sha256(dst.read_bytes()).hexdigest()[:12]
    def update_tag(match):
        tag = match[0]
        tag = re.sub(r'(src="img/scenes/[^"?]+)(?:\?rev=[a-f0-9]+)?"',
                     lambda m: f'{m[1]}?rev={version}"', tag)
        tag = re.sub(r'width="\d+"', f'width="{w}"', tag)
        tag = re.sub(r'height="\d+"', f'height="{h}"', tag)
        return tag
    html, updated = re.subn(rf'<img\b[^>]*src="img/scenes/{re.escape(s)}\.webp(?:\?rev=[a-f0-9]+)?"[^>]*>', update_tag, html)
    if updated != 1:
        raise ValueError(f"Očakávaný presne jeden obrázok galérie: {s} ({updated})")
html_file.write_text(html)
for p in PETS:
    im = Image.open(find("pets", p))
    im = im.crop(im.getbbox())
    tmp = OUT / "pets" / f"{p}.webp"
    tmp.parent.mkdir(parents=True, exist_ok=True)
    im.thumbnail((320, 320), Image.LANCZOS)
    im.save(tmp, "WEBP", quality=82, method=6)
    print(tmp.relative_to(ROOT), im.size, tmp.stat().st_size // 1024, "kB")
save(ROOT / "art/ui/logo.webp", OUT / "logo.webp", 256, 90)
Image.open(ROOT / "art/promo/ultraseek-og-1200x630.jpg").save(OUT / "og.jpg", quality=85)
Image.open(ROOT / "art/ui/favicon.png").save(OUT / "favicon.png")
im = Image.open(ROOT / "art/ui/logo.webp").convert("RGBA").resize((180, 180), Image.LANCZOS)
im.save(OUT / "apple-touch-icon.png")
