"""Rebuild four vocabulary cutouts from the audited source scenes.
Trace the visible silhouettes in crop-local pixels, filling false holes in the
foreground masks. Original scene pixels, placement, hitboxes, and removal
patches stay unchanged. Requires Pillow; run after any automatic scene cut.
"""
from pathlib import Path
import json
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[2]
PUB=ROOT/'public'

# Ulica and medaila outlines were traced at 2x zoom. The street sign's
# continuous post ends just above the occluding bicycle handlebar.
# The urban school includes the visible façade and entrance steps, excluding
# foreground roof, shrubs and isolated fragments. Chair has one genuine
# open region below the wooden seat, not a hole in the wood itself.
OUTLINES = {
    ('mesto-a-doprava','ulica'): (2, [
        (104,49),(137,46),(163,43),(174,45),(184,52),(188,64),
        (187,156),(185,169),(179,181),(170,185),(122,194),
        (123,416),(121,430),(105,428),(103,416),(103,195),
        (68,197),(56,195),(46,190),(41,182),(40,171),(40,77),
        (43,67),(52,59),(66,55),(103,50),
    ],[]),
    ('mesto-a-doprava','skola'): (1, [
        (68,110),(67,98),(75,96),(82,84),(87,79),
        (105,77),(115,64),(123,57),(130,43),(155,42),(177,30),(196,27),(229,26),(244,25),
        (268,46),(376,44),(411,87),(405,94),(402,174),(383,177),
        (382,184),(365,185),(359,184),(345,186),(334,174),(323,178),
        (320,189),(309,190),(322,207),(217,209),(217,202),(200,203),
        (198,187),(184,178),(170,188),(160,182),(149,177),(136,175),
        (129,164),(118,154),(110,149),(102,150),(89,141),(82,135),
        (74,132),(68,135),
    ],[]),
    ('skola','stolicka'): (1, [
        (22,86),(27,65),(37,48),(50,36),(70,29),(96,26),
        (166,26),(242,23),(305,23),(350,21),(413,20),(437,22),(456,31),
        (470,44),(481,64),(486,91),(485,122),(481,147),(479,165),
        (470,180),(456,191),(452,193),(455,204),(461,223),(467,248),
        (472,268),(470,290),(462,310),(453,319),(448,323),(457,351),
        (463,374),(429,374),(421,354),(417,342),(409,343),(405,355),
        (401,374),(381,374),(379,355),(389,329),(341,334),(262,339),
        (181,340),(114,336),(110,349),(106,374),(85,374),(90,348),
        (78,347),(70,374),(47,374),(54,351),(57,328),(46,322),(39,311),
        (35,296),(33,280),(35,253),(39,224),(45,204),(35,195),(29,184),
        (25,167),(22,144),(20,109),
    ],[]),
    ('sport-a-pohyb','medaila'): (2, [
        (58,56),(67,49),(88,50),(112,51),(119,58),(112,63),
        (111,81),(113,108),(119,132),(124,148),(139,110),(145,92),
        (154,75),(164,65),(178,59),(195,58),(212,61),(214,66),
        (200,66),(190,78),(178,101),(168,132),(157,163),(143,197),
        (127,227),(133,229),(133,241),(128,249),(119,253),(121,258),
        (137,267),(148,283),(154,301),(154,320),(147,339),(135,355),
        (119,366),(96,370),(75,367),(57,356),(46,341),(40,325),
        (40,305),(46,285),(55,270),(70,260),(77,253),(77,250),
        (77,242),(76,234),(79,224),(82,222),(75,201),(68,177),
        (62,153),(57,125),(54,98),(55,77),
    ], [[(113,64),(118,83),(120,107),(125,125),(134,103),(140,87),(148,70)]])
}

for (theme,name),(scale,points,holes) in OUTLINES.items():
    path=next((ROOT/'content/themes').glob('*-'+theme+'/scene.json'))
    scene=json.loads(path.read_text())
    obj=next(i for i in scene['items'] if i['id']==theme+'-'+name)
    cut=obj['cut']
    source=Image.open(PUB/scene['image']).convert('RGB')
    clip=source.crop(cut['rect']).convert('RGBA')
    # 4x supersampling prevents jagged mask edges at thumbnail scale.
    ss=4
    a=Image.new('L',(clip.width*ss,clip.height*ss),0)
    d=ImageDraw.Draw(a)
    def poly(pts): return [(round(x*ss/scale),round(y*ss/scale)) for x,y in pts]
    d.polygon(poly(points), fill=255)
    for h in holes: d.polygon(poly(h),fill=0)
    a=a.resize(clip.size,Image.Resampling.LANCZOS)
    clip.putalpha(a)
    clip.save(PUB/cut['src'],'WEBP',quality=86,method=6,exact=True)
    cut['alphaBox']=list(a.getbbox())+list(clip.size)
    path.write_text(json.dumps(scene,ensure_ascii=False,indent=1)+'\n')
    print(cut['src'],cut['alphaBox'])
