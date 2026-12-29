"""Optional Pillow regression checks for the manually traced vocabulary art."""
import json
from pathlib import Path
import unittest
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CASES = [
    ('mesto-a-doprava', 'ulica', [233, 578, 305, 775], [213, 558, 325, 795],
     [(55, y) for y in range(105, 200, 5)], [(15, 125), (0, 0)]),
    ('mesto-a-doprava', 'skola', [140, 50, 530, 220], [120, 30, 550, 240],
     [(215, 100), (254, 75), (264, 170), (300, 70)], [(20, 150), (0, 0)]),
    ('skola', 'stolicka', [150, 1140, 615, 1495], [130, 1120, 635, 1495],
     [(250, 265), (220, 310), (120, 275)], [(250, 365), (0, 0)]),
    ('sport-a-pohyb', 'medaila', [388, 783, 472, 950], [368, 763, 492, 970],
     [(31, 60), (50, 69), (68, 79), (76, 46), (44, 155)], [(0, 150), (0, 0)]),
]


class AuditedArt(unittest.TestCase):
    def test_mask_repairs_and_placement(self):
        for theme, name, box, rect, opaque, transparent in CASES:
            with self.subTest(theme=theme, name=name):
                path = next((ROOT/'content/themes').glob('*-'+theme+'/scene.json'))
                scene = json.loads(path.read_text())
                item = next(i for i in scene['items'] if i['id'] == theme+'-'+name)
                self.assertEqual(item['box'], box)
                self.assertEqual(item['cut']['rect'], rect)
                with Image.open(ROOT/'public'/item['cut']['src']) as im:
                    a = im.getchannel('A')
                    self.assertEqual(im.size, (rect[2]-rect[0], rect[3]-rect[1]))
                    self.assertEqual(item['cut']['alphaBox'], list(a.getbbox())+list(im.size))
                    for point in opaque:
                        self.assertGreaterEqual(a.getpixel(point), 245, point)
                    for point in transparent:
                        self.assertLessEqual(a.getpixel(point), 10, point)
