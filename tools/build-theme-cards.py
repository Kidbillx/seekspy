"""Generate compact WebP menu cards from existing unmodified game scenes.

Run when a theme's art changes. Requires Pillow. The game scene keeps its
original path, dimensions and item coordinates; the catalog points to the
smaller menu-only copy. Non-scene cards (such as the special challenge) remain
unchanged.
"""
from pathlib import Path
import json
from PIL import Image

root = Path(__file__).resolve().parent.parent
catalog = root / "content/catalog/themes.json"
data = json.loads(catalog.read_text())
for theme in data["themes"]:
    card = theme.get("card", "")
    if not theme.get("folder") or not card.startswith(("img/scenes/", "img/cards/")):
        continue
    source = root / "public/img/scenes" / Path(card).name
    if not source.is_file():
        continue
    target = root / "public/img/cards" / source.name
    target.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(source) as image:
        image = image.convert("RGB")
        image.thumbnail((640, 10000), Image.Resampling.LANCZOS)
        image.save(target, "WEBP", quality=74, method=6)
    theme["card"] = target.relative_to(root / "public").as_posix()
    print(theme["id"], source.stat().st_size, "->", target.stat().st_size)
catalog.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
