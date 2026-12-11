"""Zmenší grafiku z art/ do web/img/ pre informačný web (WebP)."""
from pathlib import Path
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


for s in SCENES:
    save(find("scenes", s), OUT / "scenes" / f"{s}.webp", 540)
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
