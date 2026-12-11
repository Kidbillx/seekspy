"""Vystrihne veci zo scény témy a dokreslí pozadie za nimi.

Použitie: python3 tools/scene-cut/cut.py   (polohy vecí sú v boxes.json, [x0,y0,x1,y1] v px obrázka)
Potrebuje rembg (isnet-general-use, u2net), simple-lama-inpainting, opencv.
Výrezy: public/img/items/<téma>/, záplaty s alfou len na mieste veci: public/img/patches/<téma>/.
Stromček a svetielka vo Vianociach (veľké veci) sme potom dorobili ručnou maskou (mnohouholník).
"""
import json, sys, numpy as np, cv2
from pathlib import Path
from PIL import Image, ImageFilter
from rembg import remove, new_session
from simple_lama_inpainting import SimpleLama
B = json.load(open(Path(__file__).with_name("boxes.json")))
ROOT = Path(__file__).resolve().parents[2]; PUB = ROOT/'public/img'
sess = new_session('isnet-general-use'); sess2 = new_session('u2net'); lama = SimpleLama()
OPT = {'stromcek': {'mask': 'garland'}, 'cukrovinka': {'model': 'u2net'}, 'sal': {'model': 'u2net'}, 'medaila': {'model': 'u2net'},
       'vlocka': {'mask': 'white'}, 'svetielko': {'mask': 'garland'},
       'bicykel': {'minus': ['prilba']}, 'palka': {'minus': ['flasa']}}
for tid, v in B.items():
    im = Image.open(ROOT / v['src']).convert('RGB'); W, H = im.size
    arr = np.array(im)
    (PUB/'scenes').mkdir(parents=True, exist_ok=True)
    im.save(PUB/'scenes'/f'{tid}.webp', 'WEBP', quality=85, method=6)
    old = json.load(open(ROOT/'content/themes'/v['folder']/'scene.json'))
    for d in ['items','patches']:
        p = PUB/d/tid; p.mkdir(parents=True, exist_ok=True)
        for f in p.glob('*.webp'): f.unlink()
    items = []; ALPHA = {}
    for pid, e in v['items'].items():
        box = e[0]; big = len(e) > 1 and bool(e[1]); alts = e[2] if len(e) > 2 else []
        x0,y0,x1,y1 = box; P = 20
        cr = [max(0,x0-P), max(0,y0-P), min(W,x1+P), min(H,y1+P)]
        crop = im.crop(cr)
        o = OPT.get(pid, {})
        if o.get('mask'):
            hsv = cv2.cvtColor(np.array(crop), cv2.COLOR_RGB2HSV); r_, g_, b_ = [np.array(crop)[..., i].astype(int) for i in range(3)]
            if o['mask'] == 'white': a = ((hsv[..., 1] < 70) & (hsv[..., 2] > 200)).astype(np.uint8) * 255
            else: a = (((hsv[..., 0] > 30) & (hsv[..., 0] < 95) & (hsv[..., 1] > 80)) | ((r_ > 180) & (g_ < 90)) | ((hsv[..., 2] > 235) & (hsv[..., 1] > 60))).astype(np.uint8) * 255
            a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
            a = np.array(Image.fromarray(a).filter(ImageFilter.GaussianBlur(1.2)))
            cut = crop.convert('RGBA')
        else:
            cut = remove(crop, session=sess2 if o.get('model') == 'u2net' else sess)
            a = np.array(cut.getchannel('A'))
        for other in o.get('minus', []):
            ob = v['items'][other][0]
            a[max(0, ob[1]-cr[1]):max(0, ob[3]-cr[1]), max(0, ob[0]-cr[0]):max(0, ob[2]-cr[0])] = 0
        # obmedz na box (+ malý okraj), nech nezoberie susedov
        m = np.zeros_like(a); m[max(0,y0-cr[1]-6):y1-cr[1]+6, max(0,x0-cr[0]-6):x1-cr[0]+6] = 255
        a = np.minimum(a, m)
        # nechaj len najväčšiu súvislú časť (+ väčšie kusy)
        n, lab, st, _ = cv2.connectedComponentsWithStats((a > 60).astype(np.uint8))
        if n > 1 and not o.get('mask'):
            keep = np.zeros_like(a)
            mx = st[1:, cv2.CC_STAT_AREA].max()
            for i in range(1, n):
                if st[i, cv2.CC_STAT_AREA] >= 0.08 * mx: keep[lab == i] = 255
            keep = cv2.dilate(keep, np.ones((5,5),np.uint8))
            a = np.minimum(a, keep)
        cut.putalpha(Image.fromarray(a))
        dst = PUB/'items'/tid/f'{pid}.webp'
        cut.save(dst, 'WEBP', quality=85, method=6)
        bb = Image.fromarray(a).getbbox()
        e2 = {"id": f"{tid}-{pid}", "box": box, "big": big,
              "cut": {"src": f"img/items/{tid}/{pid}.webp", "rect": cr, "alphaBox": list(bb) + [cut.width, cut.height]}}
        if alts: e2["alts"] = alts
        full = np.zeros((H, W), np.uint8); full[cr[1]:cr[3], cr[0]:cr[2]] = a
        ALPHA[pid] = (full, big, box, cr, e2)
        if False:
            # záplata: LaMa v okolí, uložená s alfou len na mieste predmetu
            C = 200
            ctx = [max(0,cr[0]-C), max(0,cr[1]-C), min(W,cr[2]+C), min(H,cr[3]+C)]
            mask = np.zeros((H, W), np.uint8)
            mask[cr[1]:cr[3], cr[0]:cr[2]] = (a > 10).astype(np.uint8) * 255
            mask = cv2.dilate(mask, np.ones((25,25),np.uint8))
            mc = mask[ctx[1]:ctx[3], ctx[0]:ctx[2]]
            out = lama(Image.fromarray(arr[ctx[1]:ctx[3], ctx[0]:ctx[2]]), Image.fromarray(mc))
            out = out.crop((0,0,ctx[2]-ctx[0],ctx[3]-ctx[1]))
            pr = [max(0,x0-30), max(0,y0-30), min(W,x1+30), min(H,y1+30)]
            pc = out.crop((pr[0]-ctx[0], pr[1]-ctx[1], pr[2]-ctx[0], pr[3]-ctx[1])).convert('RGBA')
            pm = cv2.dilate(mask[pr[1]:pr[3], pr[0]:pr[2]], np.ones((9,9),np.uint8))
            pm = np.array(Image.fromarray(pm).filter(ImageFilter.GaussianBlur(4)))
            pc.putalpha(Image.fromarray(pm))
            pc.save(PUB/'patches'/tid/f'{pid}.webp', 'WEBP', quality=88, method=6)
            e2["patch"] = {"src": f"img/patches/{tid}/{pid}.webp", "rect": pr}
        items.append(e2); print(tid, pid, flush=True)
    for pid, (full, big, box, cr, e2) in ALPHA.items():
        if big: continue
        x0,y0,x1,y1 = box
        others = np.zeros((H, W), np.uint8)
        for q, (f2, b2, *_r) in ALPHA.items():
            if q != pid and not b2: others = np.maximum(others, (f2 > 10).astype(np.uint8))
        others = cv2.dilate(others, np.ones((5,5),np.uint8))
        mask = cv2.dilate((full > 10).astype(np.uint8) * 255, np.ones((25,25),np.uint8))
        C = 200
        ctx = [max(0,cr[0]-C), max(0,cr[1]-C), min(W,cr[2]+C), min(H,cr[3]+C)]
        out = lama(Image.fromarray(arr[ctx[1]:ctx[3], ctx[0]:ctx[2]]), Image.fromarray(mask[ctx[1]:ctx[3], ctx[0]:ctx[2]]))
        out = out.crop((0,0,ctx[2]-ctx[0],ctx[3]-ctx[1]))
        pr = [max(0,x0-30), max(0,y0-30), min(W,x1+30), min(H,y1+30)]
        pc = out.crop((pr[0]-ctx[0], pr[1]-ctx[1], pr[2]-ctx[0], pr[3]-ctx[1])).convert('RGBA')
        pm = mask[pr[1]:pr[3], pr[0]:pr[2]].copy()
        own = (full[pr[1]:pr[3], pr[0]:pr[2]] > 10)
        pm[(others[pr[1]:pr[3], pr[0]:pr[2]] > 0) & ~own] = 0
        pm = np.array(Image.fromarray(pm).filter(ImageFilter.GaussianBlur(2.5)))
        pc.putalpha(Image.fromarray(pm))
        pc.save(PUB/'patches'/tid/f'{pid}.webp', 'WEBP', quality=88, method=6)
        e2["patch"] = {"src": f"img/patches/{tid}/{pid}.webp", "rect": pr}
        print('patch', pid, flush=True)
    sc = {"id": old["id"], "image": f"img/scenes/{tid}.webp", "w": W, "h": H, "items": items}
    (ROOT/'content/themes'/v['folder']/'scene.json').write_text(json.dumps(sc, ensure_ascii=False, indent=1) + "\n")
