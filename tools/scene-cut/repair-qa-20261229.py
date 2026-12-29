"""Focused repair of the 15 manually audited scene cutouts (29.12.2026).

Coordinates are native scene pixels. No translation, item ID or sound files are changed. Gameplay data changes
are the indicated hitboxes/region flags and the formerly ambiguous gift alternate.
The original images in art/scenes remain the source and Git preserves the
previous version. Run this after changing a scene or re-cutting it.

Requires Pillow and NumPy; uses only local artwork. The teacher and plain box sprites are stored in art/scene-fixes; sign and
pictograms are composed from existing art at scene scale.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
PUB = ROOT / 'public'
ART = ROOT / 'art'
WEB = ROOT / 'web/img/scenes'

def read_scene(id):
    path = next((ROOT/'content/themes').glob('*-'+id+'/scene.json'))
    return path, json.loads(path.read_text())
def load(id):
    return Image.open(PUB/'img/scenes'/f'{id}.webp').convert('RGB')
def save_scene(id, scene):
    scene.convert('RGB').save(PUB/'img/scenes'/f'{id}.webp', quality=85, method=6)
    card = scene.convert('RGB')
    card.thumbnail((640,10000), Image.Resampling.LANCZOS)
    card.save(PUB/'img/cards'/f'{id}.webp',quality=74,method=6)

def place_picture(scene, rect, picture, border=3):
    """Flat miniature illustration on existing poster/door plaque."""
    x0,y0,x1,y1=rect; w,h=x1-x0,y1-y0
    pane=Image.new('RGB',(w,h),(229,203,159))
    inside=ImageOps.fit(picture,(w-2*border,h-2*border),Image.Resampling.LANCZOS)
    pane.paste(inside,(border,border))
    scene.paste(pane,(x0,y0))

def poly_mask(size, points, holes=()):
    # Supersample the edges. A polygon traced from the source avoids model
    # foreground heuristics treating the object around a region as its subject.
    m=Image.new('L',(size[0]*2,size[1]*2),0)
    d=ImageDraw.Draw(m)
    d.polygon([(x*2,y*2) for x,y in points],fill=255)
    for hole in holes:d.polygon([(x*2,y*2) for x,y in hole],fill=0)
    return m.resize(size,Image.Resampling.LANCZOS)

def clean_occlusion(scene, sc, names):
    # Reuse the game's own inpainted patches only for a thumbnail; do not
    # change the actual scene or erase the other playable objects.
    result=scene.convert('RGBA')
    for n in names:
        it=next(i for i in sc['items'] if i['id']==sc['id']+'-'+n)
        patch=it.get('patch')
        if patch:
            result.alpha_composite(Image.open(PUB/patch['src']).convert('RGBA'),tuple(patch['rect'][:2]))
    return result

def cut(scene, sc, name, rect, points=None, holes=(), *, big=None, box=None):
    it=next(i for i in sc['items'] if i['id']==sc['id']+'-'+name)
    x0,y0,x1,y1=rect
    clip=scene.crop(rect).convert('RGBA')
    if points is None: m=Image.new('L',clip.size,255)
    else:
        def local(poly): return [(x-x0,y-y0) for x,y in poly]
        m=poly_mask(clip.size,local(points),[local(h) for h in holes])
    clip.putalpha(m)
    # Lossless preserves alpha/colour at the new hard edges. WebP still
    # compresses the photographic pixels and no extra network file is added.
    clip.save(PUB/it['cut']['src'],'WEBP',quality=82,method=6,exact=True)
    it['cut']['rect']=list(rect);it['cut']['alphaBox']=list(m.getbbox())+list(clip.size)
    if big is not None:
        it['big']=big
        if big:
            # Structural/background regions must not remove neighbouring items.
            it.pop('patch',None)
    if box is not None:it['box']=list(box)
    return it

# Beach: use recognizable waves (no signs/boat); trace the towel silhouette
# and explicitly exclude the three occluding foreground items.
p,sc=read_scene('dovolenka-pri-mori'); scene=load(sc['id'])
cut(scene,sc,'more',(245,315,495,480),[(245,315),(495,315),(495,480),(245,457)])
towel=clean_occlusion(scene,sc,['klobuk','okuliare','opalovaci-krem'])
# Rectify the source cloth to repair a residual hat brim in the inpainted
# texture, repeating a clean strip from the same existing towel. Project it
# back to the original quadrilateral and preserve its visible outer hem.
def project(out, source):
    mat=[]; rhs=[]
    for (x,y),(u,v) in zip(out,source):
        mat.extend([[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]])
        rhs.extend([u,v])
    return np.linalg.solve(mat,rhs)

quad=[(12,806),(490,748),(674,884),(65,972)]
flat=[(0,0),(620,0),(620,190),(0,190)]
cloth=towel.convert('RGB').transform((620,190),Image.Transform.PERSPECTIVE,project(flat,quad),Image.Resampling.BICUBIC)
# Preserve the original hem and the clean right side; only the centre
# containing the occlusions receives repeated fibres from the right.
pattern=cloth.crop((520,0,618,190))
tile=Image.new('RGB',cloth.size)
for x in range(-68,620,98):tile.paste(pattern,(x,0))
interior=Image.new('L',cloth.size)
ImageDraw.Draw(interior).rectangle((7,4,535,186),fill=255)
interior=interior.filter(ImageFilter.GaussianBlur(6))
cloth=Image.composite(tile,cloth,interior)
warp=cloth.transform(towel.size,Image.Transform.PERSPECTIVE,project(quad,flat),Image.Resampling.BICUBIC).convert('RGBA')
warp.putalpha(poly_mask(towel.size,quad));towel.alpha_composite(warp)
cut(towel,sc,'uterak',(7,743,680,979),
    [(8,805),(490,744),(527,758),(538,798),(678,883),(678,891),(63,979),(55,969),(27,897)])
p.write_text(json.dumps(sc,ensure_ascii=False,indent=1)+'\n')

# A real male teacher, consistent with male nouns in the existing five audio
# languages. New figure sits on the existing desk, as the pupil is already a
# figurine. The classroom poster now depicts a classroom rather than shapes.
p,sc=read_scene('skola')
# Start from master to make repeated runs idempotent.
scene=Image.open(ART/'scenes/skola.png').convert('RGBA')
teacher=Image.open(ART/'scene-fixes/ucitel.png').convert('RGBA')
teacher=teacher.crop(teacher.getchannel('A').getbbox())
teacher.thumbnail((400,590),Image.Resampling.LANCZOS)
# Stand behind the teacher's desk: only the visible upper body is used in
# the scene and cutout, so its placement doesn't resemble a desktop toy.
pos=(746-teacher.width//2,106)
teacher=teacher.crop((0,0,teacher.width,425-pos[1]))
# Trim transparent side margins (avoid a hit target over empty chalkboard).
tb=teacher.getchannel('A').point(lambda a: 255 if a>35 else 0).getbbox()
pos=(pos[0]+tb[0],pos[1]+tb[1]);teacher=teacher.crop(tb)
# No duplicate teacher on the poster: the picture shows the actual board
# and student desks from the source classroom, before figure insertion.
classroom=scene.crop((435,25,1052,1118)).convert('RGB')
place_picture(scene,(466,91,606,285),classroom,5)
scene.alpha_composite(teacher,pos)
teacher_rect=(pos[0],pos[1],pos[0]+teacher.width,pos[1]+teacher.height)
save_scene(sc['id'],scene)
scene=load(sc['id'])
# Exact alpha for figure rather than blackboard.
it=cut(scene,sc,'ucitel',teacher_rect,big=True,box=teacher_rect)
clip=scene.crop(teacher_rect).convert('RGBA')
clip.putalpha(teacher.getchannel('A'))
clip.save(PUB/it['cut']['src'],'WEBP',quality=86,method=6,exact=True)
it['cut']['alphaBox']=list(teacher.getchannel('A').getbbox())+list(clip.size)
cut(scene,sc,'trieda',(455,78,615,295),[(458,80),(610,79),(613,294),(457,294)],big=True)
# Desk as furniture, not just the things on it: include full tabletop,
# front board and unobscured legs. Keep foreground chair separate.
cut(scene,sc,'lavica',(4,634,979,1430),
    [(186,635),(806,635),(838,663),(974,1054),(978,1090),(958,1114),(733,1118),(713,1402),(696,1426),(675,1423),(659,1408),(675,1118),(102,1118),(105,1419),(83,1429),(67,1410),(53,1115),(18,1108),(4,1083),(15,1035)],
    [[(151,1186),(206,1150),(549,1140),(602,1163),(617,1243),(615,1430),(151,1430)]])
p.write_text(json.dumps(sc,ensure_ascii=False,indent=1)+'\n')

# Room plaque: depicts the interior represented by that doorway. Window cut
# uses the unobscured upper half and frame (the lamp is not the window).
p,sc=read_scene('domov');scene=Image.open(ART/'scenes/domov.png').convert('RGBA')
# Keep the hanging plaque's frame and make its subject an interior.
# Room is the interior pictured on the door, not the door itself.
place_picture(scene,(414,271,482,326),scene.crop((8,180,704,983)).convert('RGB'),3)
save_scene(sc['id'],scene);scene=load(sc['id'])
cut(scene,sc,'izba',(412,267,485,329),[(414,269),(479,269),(483,275),(483,322),(478,328),(417,328),(412,322),(412,275)],big=True)
cut(scene,sc,'okno',(184,106,335,333),[(185,107),(322,122),(329,333),(195,333)],big=True)
p.write_text(json.dumps(sc,ensure_ascii=False,indent=1)+'\n')

# City: draw a real transit-stop sign on the existing pole; the previous
# no-entry sign was not a station/stop. The geometric icon is deliberately
# language-neutral and is legible even at the phone's smallest size.
p,sc=read_scene('mesto-a-doprava');scene=Image.open(ART/'scenes/mesto-a-doprava.png').convert('RGBA')
# Rounded rectangular panel covers the old octagon precisely.
sx,sy,ex,ey=910,780,1011,884
w,h=ex-sx,ey-sy
m=Image.new('RGBA',(w*3,h*3))
d=ImageDraw.Draw(m)
def rr(x0,y0,x1,y1,r,fill,outline=None,width=1):
    d.rounded_rectangle((x0*3,y0*3,x1*3,y1*3),radius=r*3,fill=fill,outline=outline,width=width*3)
rr(0,0,w-1,h-1,15,(173,188,199,255),(223,232,237,255),2)
rr(3,3,w-4,h-4,12,(0,104,181,255),(250,252,251,255),3)
# White front bus silhouette, navy windshield and tyres.
rr(19,22,82,80,10,(248,251,252,255))
rr(26,29,75,53,4,(18,66,100,255))
rr(25,57,38,64,3,(18,66,100,255));rr(63,57,76,64,3,(18,66,100,255))
rr(22,72,37,86,3,(248,251,252,255));rr(64,72,79,86,3,(248,251,252,255))
m=m.resize((w,h),Image.Resampling.LANCZOS);scene.alpha_composite(m,(sx,sy))
save_scene(sc['id'],scene);scene=load(sc['id'])
cut(scene,sc,'zastavka',(909,777,1013,1014),[(910,780),(1011,780),(1011,884),(968,884),(968,1006),(979,1010),(949,1013),(949,1006),(955,884),(910,884)],big=True,box=(909,777,1013,1014))
# Roads and pavement are regions, not removable objects. Focus on the lanes
# and walkway themselves, away from cars and the bicycle.
cut(scene,sc,'cesta',(480,795,899,1050),
    [(660,797),(895,927),(805,1006),(627,1049),(481,909)])
cut(scene,sc,'chodnik',(302,765,441,892),
    [(302,765),(371,779),(405,794),(434,826),(441,842),(426,861),(390,876),(303,891)],
    big=True,box=(302,765,441,901))
cut(scene,sc,'park',(0,899,425,1313))
# House: ground floor and roof, without foreground shop. Manual silhouette,
# including the pot/shrubs that sit immediately against the house.
cut(scene,sc,'dom',(0,184,294,463),
    [(0,279),(62,200),(84,200),(84,185),(122,184),(122,200),(208,201),(294,288),(274,301),(273,386),(270,449),(242,458),(210,449),(200,403),(161,400),(118,382),(79,398),(18,378),(0,379)],big=True)
p.write_text(json.dumps(sc,ensure_ascii=False,indent=1)+'\n')

# Visible mesh, not a racquet. Its left portion is hidden by the racquet.
p,sc=read_scene('sport-a-pohyb');scene=load(sc['id'])
cut(scene,sc,'siet',(790,473,941,629),[(790,490),(941,473),(941,603),(796,629),(791,615)])
p.write_text(json.dumps(sc,ensure_ascii=False,indent=1)+'\n')

# Tree with visible trunk, crown/branches; bush with contiguous leaves and
# no holes created by a foreground-segmentation model.
p,sc=read_scene('zahrada-a-park');scene=load(sc['id'])
tree=clean_occlusion(scene,sc,['vtak'])
cut(tree,sc,'strom',(0,0,780,664),
    [(0,0),(779,0),(754,37),(715,60),(699,100),(643,116),(664,135),(642,159),(594,174),(546,193),(495,194),(460,217),(398,227),(331,254),(263,273),(224,324),(203,421),(197,482),(209,542),(238,584),(286,611),(313,637),(265,663),(230,661),(212,609),(173,572),(122,571),(91,537),(42,527),(0,520)],
    )
cut(scene,sc,'krik',(0,521,231,767),
    [(0,567),(18,550),(37,558),(49,530),(66,521),(81,546),(105,535),(125,555),(150,552),(165,572),(187,582),(199,599),(205,623),(225,645),(223,673),(216,696),(201,716),(193,741),(154,759),(110,763),(86,751),(60,763),(32,753),(16,739),(0,735)])
p.write_text(json.dumps(sc,ensure_ascii=False,indent=1)+'\n')

# Christmas: the second wrapped present used to be both a gift and a box.
# Reuse the game's removal patch to recover the floor behind it, then insert
# a plain, unwrapped cardboard box in the same original hit area. Build the
# new removal patch from that clean background so finding either one cannot
# leave a ribbon, ghost shape, or artificial texture.
p,sc=read_scene('vianoce')
scene=Image.open(ART/'scenes/vianoce.png').convert('RGBA')
gift=next(i for i in sc['items'] if i['id']=='vianoce-darcek')
gift.pop('alts',None)
item=next(i for i in sc['items'] if i['id']=='vianoce-krabica')
patch=item['patch']
x0,y0,x1,y1=patch['rect']
# Use the untouched game-source removal patch on first execution, and keep a
# small archived copy as reusable input for deterministic rebuilds.
original=ART/'scene-fixes/krabica-povodne-pozadie.webp'
scene.alpha_composite(Image.open(original).convert('RGBA'),(x0,y0))
background=scene.copy()
box=Image.open(ART/'scene-fixes/krabica.png').convert('RGBA')
box=box.crop(box.getchannel('A').getbbox())
box.thumbnail((165,155),Image.Resampling.LANCZOS)
pos=(766,1058-box.height)
scene.alpha_composite(box,pos)
rect=(pos[0],pos[1],pos[0]+box.width,pos[1]+box.height)
save_scene(sc['id'],scene)
scene=load(sc['id'])
item=cut(scene,sc,'krabica',rect,box=tuple(item['box']))
clip=scene.crop(rect).convert('RGBA');clip.putalpha(box.getchannel('A'))
clip.save(PUB/item['cut']['src'],'WEBP',quality=84,method=6,exact=True)
item['cut']['alphaBox']=list(box.getchannel('A').getbbox())+list(clip.size)
mask=Image.new('L',(x1-x0,y1-y0))
mask.paste(box.getchannel('A'),(pos[0]-x0,pos[1]-y0))
mask=mask.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.5))
bg=background.crop((x0,y0,x1,y1)).convert('RGBA');bg.putalpha(mask)
bg.save(PUB/patch['src'],'WEBP',quality=86,method=6,exact=True)
p.write_text(json.dumps(sc,ensure_ascii=False,indent=1)+'\n')
