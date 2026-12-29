"""Atlas des façades : chaque case (une travée x un étage) est modélisée en relief dans Blender,
puis rendue de face en trois passes (couleur avec ombres de contact, normales, masque).

  python tools/facades.py <dossier des textures Poly Haven 2k> <dossier des textures 1k> <dossier de sortie>

Sorties : <sortie>/_tmp_facades/NN_{coul,nor,mas,omb}.png, assemblées ensuite en grilles 4 x 4 par textures.py.
Masque : R = part du mur teintée par la couleur du bâtiment, V = vitrage, B = rugosité."""
import bpy, sys, os, math, random
import numpy as np

SRC, SRC2, OUT = sys.argv[-3:]
CELL = 512
TMP = os.path.join(OUT, '_tmp_facades')
os.makedirs(TMP, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 40
scene.cycles.use_denoising = False
scene.cycles.filter_width = 1.2
scene.render.resolution_x = scene.render.resolution_y = CELL
scene.render.film_transparent = False
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
world = bpy.data.worlds.new('w'); scene.world = world

# soleil venant d'en haut : sert à la passe des ombres portées (appuis, corniches, balcons)
sun_data = bpy.data.lights.new('s', 'SUN'); sun_data.angle = math.radians(28)
sun = bpy.data.objects.new('s', sun_data); scene.collection.objects.link(sun)
from mathutils import Vector
TO_SUN = Vector((-.22, -.62, .72)).normalized()
sun.rotation_euler = TO_SUN.to_track_quat('Z', 'Y').to_euler()
sun_data.energy = math.pi * .96 / (-TO_SUN.y)
cam_data = bpy.data.cameras.new('c'); cam_data.type = 'ORTHO'
cam = bpy.data.objects.new('c', cam_data); scene.collection.objects.link(cam); scene.camera = cam

IMG = {}
def image(path, data=False):
    k = (path, data)
    if k not in IMG:
        im = bpy.data.images.load(path, check_existing=False)
        if data: im.colorspace_settings.name = 'Non-Color'
        IMG[k] = im
    return IMG[k]

def tex_path(name, kind):
    for d in (SRC, SRC2):
        p = os.path.join(d, f'{name}_{kind}.jpg')
        if os.path.exists(p): return p
    return None

def lin(c):
    return tuple(((v / 12.92) if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c)

def hexc(h):
    return lin(tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))

# ---------- matériaux : une définition = (texture, couleur, saturation, gain, teinte, vitre, rugosité, scale) ----------
MATS = {}
def mat(key, tex=None, color='#ffffff', sat=1.0, gain=1.0, tint=0.0, glass=0.0, rough=.9, nstr=1.0, ao=.85):
    MATS[key] = dict(tex=tex, color=hexc(color), sat=sat, gain=gain, tint=tint, glass=glass, rough=rough, nstr=nstr, ao=ao)

mat('plaster', 'painted_plaster_wall', sat=.0, gain=1.0, tint=1, rough=.92)
mat('plaster2', 'grey_plaster', sat=.05, gain=1.5, tint=1, rough=.92)
mat('stone', 'grey_plaster', color='#efe6d2', sat=.25, gain=1.45, tint=.45, rough=.85, nstr=.8)
mat('joint', None, color='#6f685c', rough=.95, tint=.4)
mat('brick', 'red_brick_03', sat=.85, gain=1.25, tint=.3, rough=.93)
mat('conc', 'concrete_wall_007', sat=.1, gain=1.35, tint=.55, rough=.88)
mat('factory', 'factory_wall', sat=.6, gain=1.3, tint=.7, rough=.85)
mat('trim', 'concrete_floor_02', color='#e8e2d4', sat=.1, gain=1.9, rough=.8, nstr=.6)
mat('frame', None, color='#e9e6df', rough=.45)
mat('framed', None, color='#2c2f33', rough=.4)
mat('dark', None, color='#17181b', rough=.35)
mat('metal', None, color='#8d9298', rough=.3)
mat('glass', None, color='#141a20', glass=1, rough=.04, ao=.45)
mat('glassb', None, color='#16283a', glass=1, rough=.03, ao=.35)
mat('curtain', None, color='#b9b0a0', rough=.95)
mat('shutg', 'painted_metal_shutter', color='#53705c', sat=0, gain=1.5, rough=.6, nstr=.8)
mat('shutb', 'painted_metal_shutter', color='#5d7186', sat=0, gain=1.5, rough=.6, nstr=.8)
mat('shutw', 'painted_metal_shutter', color='#c9c4b8', sat=0, gain=1.5, rough=.6, nstr=.8)
mat('shutm', 'painted_metal_shutter', color='#9b9d9f', sat=0, gain=1.4, rough=.45, nstr=1.2)
mat('shopwood', None, color='#203a31', tint=0, rough=.45)
mat('shopwood2', None, color='#4a1f24', rough=.45)
mat('fascia', None, color='#22242a', rough=.55)
mat('plinth', 'concrete_wall_007', color='#8d8a84', sat=0, gain=1.0, rough=.8)
mat('door', 'old_wooden_floor_02', color='#8a6a50', sat=.8, gain=1.3, rough=.5)
mat('wood', 'old_wooden_floor_02', sat=.9, gain=1.5, tint=.6, rough=.8)
mat('gravel', 'concrete_floor_02', color='#9a958c', sat=.1, gain=1.1, tint=.6, rough=.95, nstr=1.5)
mat('pebble', 'concrete_floor_02', color='#c9c2b4', sat=.1, gain=1.4, tint=.5, rough=.95)
mat('roof', 'clay_roof_tiles_02', sat=.85, gain=1.25, tint=.5, rough=.8, nstr=1.4)
mat('cont', 'painted_metal_shutter', color='#e6e6e6', sat=0, gain=1.6, tint=1, rough=.55, nstr=.5)
mat('contd', None, color='#c4c4c4', tint=1, rough=.55)
mat('rust', None, color='#6a4632', rough=.8)
mat('stain', None, color='#8f877a', tint=.7, rough=.95)

mat('talu', None, color='#c3c8cd', tint=.75, rough=.32)          # aluminium teinté des tours
mat('tsombre', None, color='#4a4f55', tint=.4, rough=.4)
mat('tpier', 'concrete_wall_007', color='#e3dccd', sat=.08, gain=1.5, tint=.7, rough=.8, nstr=.9)
mat('tblanc', 'grey_plaster', color='#f1ede4', sat=.05, gain=1.85, tint=.25, rough=.7, nstr=.4)

def make_nodes(key, mode):
    d = MATS[key]
    m = bpy.data.materials.new(f'{key}_{mode}'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    N = nt.nodes.new; L = nt.links.new
    out = N('ShaderNodeOutputMaterial'); em = N('ShaderNodeEmission'); L(em.outputs[0], out.inputs[0])
    if mode == 'coul':
        src = N('ShaderNodeRGB'); src.outputs[0].default_value = (*d['color'], 1); col = src.outputs[0]
        p = tex_path(d['tex'], 'diff') if d['tex'] else None
        if p:
            t = N('ShaderNodeTexImage'); t.image = image(p)
            hs = N('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = d['sat']; hs.inputs['Value'].default_value = d['gain']
            L(t.outputs[0], hs.inputs['Color'])
            mx = N('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs['Fac'].default_value = 1
            L(hs.outputs[0], mx.inputs['Color1']); mx.inputs['Color2'].default_value = (*d['color'], 1); col = mx.outputs[0]
        ao = N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .45; ao.samples = 8
        mr = N('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - d['ao']; mr.inputs['To Max'].default_value = 1.0
        L(ao.outputs['AO'], mr.inputs['Value'])
        mx2 = N('ShaderNodeMixRGB'); mx2.blend_type = 'MULTIPLY'; mx2.inputs['Fac'].default_value = 1
        L(col, mx2.inputs['Color1']); L(mr.outputs[0], mx2.inputs['Color2']); L(mx2.outputs[0], em.inputs['Color'])
    elif mode == 'nor':
        geo = N('ShaderNodeNewGeometry'); nor = geo.outputs['Normal']
        p = tex_path(d['tex'], 'nor') if d['tex'] else None
        if p:
            t = N('ShaderNodeTexImage'); t.image = image(p, True)
            nm = N('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = d['nstr']; nm.uv_map = 'UVMap'
            L(t.outputs[0], nm.inputs['Color']); nor = nm.outputs[0]
        bev = N('ShaderNodeBevel'); bev.inputs['Radius'].default_value = .025; bev.samples = 8; L(nor, bev.inputs['Normal']); nor = bev.outputs[0]
        sep = N('ShaderNodeSeparateXYZ'); L(nor, sep.inputs[0])
        def enc(sock, k):
            a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; L(sock, a.inputs[0]); a.inputs[1].default_value = .5 * k; a.inputs[2].default_value = .5
            return a.outputs[0]
        cmb = N('ShaderNodeCombineXYZ')
        L(enc(sep.outputs['X'], 1), cmb.inputs[0]); L(enc(sep.outputs['Z'], 1), cmb.inputs[1]); L(enc(sep.outputs['Y'], -1), cmb.inputs[2])
        L(cmb.outputs[0], em.inputs['Color'])
    elif mode == 'omb':
        nt.nodes.remove(em); bs = N('ShaderNodeBsdfDiffuse'); bs.inputs['Color'].default_value = (1, 1, 1, 1); L(bs.outputs[0], out.inputs[0])
    else:
        src = N('ShaderNodeRGB'); src.outputs[0].default_value = (d['tint'], d['glass'], d['rough'], 1); L(src.outputs[0], em.inputs['Color'])
    return m

# ---------- géométrie ----------
OBJS = []
SW = SH = 1.0   # taille de la case en cours
UVS = (3.0, 3.0)

def mesh(verts, faces, key, uvs):
    me = bpy.data.meshes.new('m'); me.from_pydata(verts, [], faces); me.update()
    uvl = me.uv_layers.new(name='UVMap')
    i = 0
    for f, poly in enumerate(me.polygons):
        for k, li in enumerate(poly.loop_indices):
            uvl.data[li].uv = uvs[f][k]
    ob = bpy.data.objects.new('o', me); scene.collection.objects.link(ob)
    me.materials.append(None); ob['mat'] = key; OBJS.append(ob)
    return ob

def box(x0, z0, x1, z1, y0, y1, key, uvoff=None):
    """boîte : x largeur, z hauteur, y profondeur (négatif = vers la rue)"""
    V = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]
    F = [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7), (3, 2, 6, 7), (4, 5, 1, 0), (5, 4, 7, 6)]
    su, sv = UVS
    ox, oz = uvoff or (0, 0)
    def uv(f, v):
        x, y, z = V[v]
        if f in (0, 5): return (x / su + ox, z / sv + oz)
        if f in (1, 2): return (y / su + ox + .31, z / sv + oz)
        return (x / su + ox, y / sv + oz + .17)
    mesh(V, F, key, [[uv(i, v) for v in f] for i, f in enumerate(F)])

def wall(holes, key, depth=.32, x0=0, z0=0, x1=None, z1=None, y=0):
    """mur percé : on découpe en grille et on omet les cases des ouvertures"""
    x1 = SW if x1 is None else x1; z1 = SH if z1 is None else z1
    xs = sorted({x0, x1, *[v for h in holes for v in (h[0], h[2]) if x0 < v < x1]})
    zs = sorted({z0, z1, *[v for h in holes for v in (h[1], h[3]) if z0 < v < z1]})
    for i in range(len(xs) - 1):
        for j in range(len(zs) - 1):
            cx, cz = (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
            if any(h[0] < cx < h[2] and h[1] < cz < h[3] for h in holes): continue
            box(xs[i], zs[j], xs[i + 1], zs[j + 1], y, y + depth, key)

def window(x0, z0, x1, z1, frame='frame', cols=2, rows=1, recess=.2, fw=.06, glass='glass', curtain=0, blind=0, seed=0):
    R = random.Random(seed)
    box(x0, z0, x1, z1, recess + .05, recess + .1, glass)
    for a, b, c, d in ((x0, z0, x1, z0 + fw), (x0, z1 - fw, x1, z1), (x0, z0, x0 + fw, z1), (x1 - fw, z0, x1, z1)):
        box(a, b, c, d, recess - .04, recess + .06, frame)
    for i in range(1, cols):
        x = x0 + (x1 - x0) * i / cols
        box(x - fw * .5, z0, x + fw * .5, z1, recess - .02, recess + .06, frame)
    for j in range(1, rows):
        z = z0 + (z1 - z0) * (j / rows if rows > 2 else .68)
        box(x0, z - fw * .4, x1, z + fw * .4, recess - .01, recess + .06, frame)
    if curtain:
        w = (x1 - x0) * curtain
        for side in (0, 1):
            cx = x0 + fw if side == 0 else x1 - fw - w
            n = 5
            for k in range(n):
                box(cx + w * k / n, z0 + fw, cx + w * (k + 1) / n, z1 - fw, recess + .02 + (k % 2) * .025, recess + .045 + (k % 2) * .025, 'curtain')
    if blind:
        z = z1 - (z1 - z0) * blind
        k = z1 - fw
        while k > z:
            box(x0 + fw, k - .045, x1 - fw, k, recess - .0, recess + .03, 'shutw'); k -= .055

def surround(x0, z0, x1, z1, w=.11, key='trim', d=.05):
    box(x0 - w, z1, x1 + w, z1 + w * 1.5, -d, .05, key)
    box(x0 - w, z0, x0, z1, -d * .7, .05, key); box(x1, z0, x1 + w, z1, -d * .7, .05, key)

def sill(x0, z0, x1, key='trim'):
    box(x0 - .12, z0 - .09, x1 + .12, z0, -.11, .25, key)
    box(x0 - .02, z0 - .16, x0 + .07, z0 - .09, -.05, .02, key); box(x1 - .07, z0 - .16, x1 + .02, z0 - .09, -.05, .02, key)

def shutters(x0, z0, x1, z1, key):
    w = (x1 - x0) / 2
    for a in (x0 - w - .04, x1 + .04):
        box(a, z0, a + w, z1, -.06, -.02, key)
        box(a, z0, a + .05, z1, -.085, -.05, key); box(a + w - .05, z0, a + w, z1, -.085, -.05, key)
        for z in (z0, (z0 + z1) / 2 - .03, z1 - .07): box(a, z, a + w, z + .07, -.085, -.05, key)

def rail(x0, x1, z, h=.95, y=-.22, step=.11):
    box(x0, z + h - .05, x1, z + h, y - .03, y + .02, 'dark'); box(x0, z + .08, x1, z + .11, y - .01, y + .01, 'dark')
    x = x0 + .02
    while x < x1:
        box(x, z + .03, x + .018, z + h - .04, y - .008, y + .008, 'dark'); x += step
    box(x0, z - .09, x1, z + .02, y - .05, .02, 'trim')

def stain(x, z0, w, h):
    box(x, z0 - h, x + w, z0, -.0015, .01, 'stain')

# ---------- les 16 cases ----------
def c_plain(o, q):
    box(o, q, o + SW, q + SH, 0, .3, 'plaster2')

def c_home(o, q):
    h = (o + .95, q + .72, o + 2.05, q + 2.22)
    wall([h], 'plaster', x0=o, z0=q, x1=o + SW, z1=q + SH)
    window(*h, cols=2, rows=2, curtain=.17, seed=3); surround(*h, w=.09); sill(h[0], h[1], h[2]); shutters(*h, 'shutg')
    box(o, q, o + SW, q + .12, -.045, .02, 'trim')

def c_stone(o, q):
    h = (o + .95, q + .2, o + 2.15, q + 2.5)
    wall([h], 'joint', y=.025, x0=o, z0=q, x1=o + SW, z1=q + SH)
    bh = SH / 8
    for j in range(8):
        off = (j % 2) * .5
        for i in range(-1, 3):
            a, b = o + (i + off) * SW / 2, o + (i + off + 1) * SW / 2
            a, b = max(a, o), min(b, o + SW)
            if b - a < .05: continue
            za, zb = q + j * bh, q + (j + 1) * bh
            parts = [(a + .012, za + .012, b - .012, zb - .012)]
            out = []
            for p in parts:
                x0, z0, x1, z1 = p
                if x1 <= h[0] or x0 >= h[2] or z1 <= h[1] or z0 >= h[3]: out.append(p); continue
                if x0 < h[0]: out.append((x0, z0, h[0], z1))
                if x1 > h[2]: out.append((h[2], z0, x1, z1))
                if z0 < h[1]: out.append((max(x0, h[0]), z0, min(x1, h[2]), h[1]))
                if z1 > h[3]: out.append((max(x0, h[0]), h[3], min(x1, h[2]), z1))
            for x0, z0, x1, z1 in out: box(x0, z0, x1, z1, -.004, .1, 'stone', uvoff=(j * .37 + i * .21, j * .13))
    window(*h, cols=2, rows=2, curtain=.14, recess=.24, seed=5); surround(*h, w=.14, d=.08)
    box(h[0] - .22, h[3] + .21, h[2] + .22, h[3] + .3, -.14, .02, 'trim')
    rail(h[0] - .16, h[2] + .16, h[1], h=1.0)
    box(o, q, o + SW, q + .11, -.09, .02, 'trim'); box(o, q + .11, o + SW, q + .16, -.05, .02, 'trim')

def c_brick(o, q):
    h = (o + .85, q + .75, o + 2.25, q + 2.35)
    wall([h], 'brick', x0=o, z0=q, x1=o + SW, z1=q + SH)
    window(*h, cols=3, rows=2, recess=.19, blind=.22, seed=7); sill(h[0], h[1], h[2])
    box(h[0] - .1, h[3], h[2] + .1, h[3] + .24, -.03, .3, 'trim')
    box((h[0] + h[2]) / 2 - .09, h[3] - .02, (h[0] + h[2]) / 2 + .09, h[3] + .28, -.06, .02, 'trim')
    stain(h[0] + .1, h[1] - .1, .18, .4)

def c_glass(o, q):
    box(o, q, o + SW, q + SH, .12, .2, 'glassb')
    box(o, q, o + SW, q + .72, .085, .13, 'framed')
    box(o + .06, q + .08, o + SW - .06, q + .66, .06, .1, 'glassb')
    for x in (0, SW / 2, SW):
        box(o + x - .028, q, o + x + .028, q + SH, 0, .14, 'metal')
    for z in (0, .72, SH):
        box(o, q + z - .032, o + SW, q + z + .032, .025, .14, 'metal')

def c_office(o, q):
    h = (o + .06, q + .95, o + SW - .06, q + 2.65)
    wall([h], 'conc', x0=o, z0=q, x1=o + SW, z1=q + SH)
    window(*h, frame='framed', cols=3, rows=1, recess=.26, fw=.055, blind=.0, seed=9)
    box(o, h[3], o + SW, h[3] + .09, -.16, .1, 'conc'); box(o, h[1] - .08, o + SW, h[1], -.09, .1, 'trim')
    box(o + 1.02, q + .05, o + 1.045, q + .87, -.004, .02, 'joint'); box(o + 2.06, q + .05, o + 2.085, q + .87, -.004, .02, 'joint')

def c_indus(o, q):
    h = (o + .9, q + 3.9, o + 5.1, q + 5.1)
    wall([h], 'factory', x0=o, z0=q, x1=o + SW, z1=q + SH)
    x = o
    while x < o + SW - .01:
        box(x, q + 1.0, x + .16, q + 3.6, -.035, .02, 'factory'); box(x, q + 5.35, x + .16, q + SH, -.035, .02, 'factory'); x += .4
    window(*h, frame='framed', cols=6, rows=2, recess=.16, fw=.05)
    box(o, q, o + SW, q + .95, -.07, .02, 'plinth'); box(o + .28, q, o + .4, q + SH, -.13, -.04, 'rust')
    box(o + 3.0, q + 1.4, o + 3.55, q + 2.1, -.09, .02, 'shutm')
    for i, x in enumerate((1.3, 2.4, 4.6)): stain(o + x, q + 3.85, .15 + i * .1, 1.1 + i * .2)

def shopfront(o, q, key, style):
    W, H = SW, SH
    box(o, q + 2.95, o + W, q + H, -.05, .3, 'fascia')
    box(o, q + H - .1, o + W, q + H, -.14, .02, 'trim'); box(o, q + 2.9, o + W, q + 2.98, -.11, .02, key)
    for x in (0, W - .18):
        box(o + x, q, o + x + .18, q + 2.95, -.08, .3, key)
        box(o + x + .03, q + .2, o + x + .15, q + 2.7, -.1, -.06, key)
    if style == 0:
        win = (o + .18, q + .48, o + 2.85, q + 2.6); door = (o + 3.0, q + 0, o + 4.02, q + 2.55)
        box(o + 2.85, q, o + 3.0, q + 2.9, -.04, .3, key)
    else:
        win = (o + 1.45, q + .48, o + 4.02, q + 2.6); door = (o + .18, q + 0, o + 1.28, q + 2.55)
        box(o + 1.28, q, o + 1.45, q + 2.9, -.04, .3, key)
    box(win[0], q, win[2], win[1], -.02, .3, key); box(win[0] + .12, q + .1, win[2] - .12, win[1] - .12, -.05, 0, key)
    box(win[0], win[3], win[2], q + 2.9, .06, .3, 'framed')
    window(*win, frame=key, cols=2 if style == 0 else 3, rows=1, recess=.16, fw=.055)
    window(win[0], win[3], win[2], q + 2.9, frame=key, cols=6, rows=1, recess=.14, fw=.04)
    window(door[0], door[1] + .06, door[2], door[3], frame=key, cols=1, rows=1, recess=.22, fw=.11)
    box(door[0], door[1] + .06, door[2], door[1] + .55, .15, .24, key)
    box(door[0] + .15, q + 1.0, door[0] + .19, q + 1.4, .1, .17, 'metal')
    window(door[0], door[3], door[2], q + 2.9, frame=key, cols=1, rows=1, recess=.2, fw=.05)
    box(o, q, o + W, q + .08, -.1, .05, 'plinth')

def c_shop(o, q): shopfront(o, q, 'shopwood', 0)
def c_shop2(o, q): shopfront(o, q, 'shopwood2', 1)

def c_shutter(o, q):
    h = (o + .4, q + 0, o + 3.8, q + 2.6)
    wall([h], 'plaster', x0=o, z0=q, x1=o + SW, z1=q + 2.95)
    z = 0
    while z < 2.55:
        box(h[0], q + z, h[2], q + z + .115, .1 + (.012 if int(z / .12) % 2 else 0), .2, 'shutm'); z += .12
    box(h[0] - .06, q + 2.45, h[2] + .06, q + 2.72, -.04, .15, 'framed')
    for x in (h[0] - .06, h[2]): box(x, q, x + .06, q + 2.5, .02, .2, 'framed')
    box(o, q + 2.95, o + SW, q + SH, -.05, .3, 'fascia'); box(o, q + SH - .1, o + SW, q + SH, -.14, .02, 'trim')
    box(o, q, o + .38, q + .6, -.05, .02, 'plinth')
    R = random.Random(41)
    for k in range(5):
        x, z = .6 + R.random() * 2.6, .2 + R.random() * 1.6
        box(o + x, q + z, o + x + .25 + R.random() * .3, q + z + .32 + R.random() * .2, .085, .11, R.choice(['frame', 'curtain', 'fascia']))

def c_lobby(o, q):
    h = (o + .3, q + .12, o + 3.1, q + 4.1)
    wall([h], 'conc', x0=o, z0=q, x1=o + SW, z1=q + SH)
    window(*h, frame='metal', cols=3, rows=2, recess=.28, fw=.06, glass='glassb')
    box(o, q + 4.3, o + SW, q + 4.55, -.22, .02, 'trim'); box(o, q, o + SW, q + .12, -.12, .3, 'plinth')
    for x in (0, SW - .26): box(o + x, q, o + x + .26, q + 4.3, -.09, .02, 'stone')

def c_home2(o, q):
    h = (o + .8, q + .7, o + 2.2, q + 2.25)
    wall([h], 'plaster', x0=o, z0=q, x1=o + SW, z1=q + SH)
    window(*h, cols=2, rows=1, blind=.42, curtain=.12, seed=11); sill(h[0], h[1], h[2]); surround(*h, w=.07, d=.03)
    box(o + 2.42, q + .75, o + 2.9, q + 1.13, -.24, .02, 'frame'); box(o + 2.47, q + .8, o + 2.75, q + 1.08, -.25, -.23, 'metal')
    box(o + .28, q, o + .36, q + SH, -.1, -.03, 'metal')
    for z in (.4, 2.0): box(o + .25, q + z, o + .39, q + z + .05, -.11, 0, 'framed')
    stain(o + 2.45, q + .72, .4, .55)

def c_gravel(o, q):
    box(o, q, o + SW, q + SH, .05, .2, 'gravel')
    R = random.Random(21)
    for k in range(420):
        x, z, s = R.random() * SW, R.random() * SH, .02 + R.random() * .05
        box(o + x, q + z, o + x + s, q + z + s * (0.6 + R.random()), .05 - s * .5, .06, 'pebble' if R.random() < .5 else 'gravel', uvoff=(R.random(), R.random()))

def c_tiles(o, q):
    box(o, q, o + SW, q + SH, .1, .2, 'roof')

def c_container(o, q):
    box(o, q, o + SW, q + SH, .08, .2, 'cont')
    n = 34
    for i in range(n):
        x = .25 + i * (SW - .5) / n
        box(o + x, q + .2, o + x + .16, q + SH - .2, 0, .09, 'cont', uvoff=(i * .1, 0))
    for a, b, c, d in ((0, 0, SW, .18), (0, SH - .16, SW, SH), (0, 0, .2, SH), (SW - .2, 0, SW, SH)):
        box(o + a, q + b, o + c, q + d, -.04, .1, 'contd')
    for x in (.7, 1.25, SW - 1.3, SW - .75):
        box(o + x, q + .1, o + x + .05, q + SH - .1, -.07, -.03, 'metal')
        box(o + x - .06, q + 1.0, o + x + .11, q + 1.1, -.09, -.03, 'metal')
    R = random.Random(8)
    for k in range(14):
        x = R.random() * (SW - 1) + .4
        box(o + x, q + .18, o + x + .05 + R.random() * .2, q + .2 + R.random() * .35, -.042 if x < .4 else -.001, .02, 'rust')

def c_planks(o, q):
    n = 5
    for i in range(n):
        box(o + .012, q + i * SH / n + .008, o + SW - .012, q + (i + 1) * SH / n - .008, 0, .06, 'wood', uvoff=(i * .31, i * .17))
    box(o, q, o + SW, q + SH, .05, .1, 'dark')
    for a, b, c, d in ((0, 0, SW, .11), (0, SH - .11, SW, SH), (0, 0, .11, SH), (SW - .11, 0, SW, SH)):
        box(o + a, q + b, o + c, q + d, -.03, .02, 'wood', uvoff=(.5, .5))

def c_tverre(o, q):
    """mur-rideau : allège métal, brise-soleil, deux vitrages, lame verticale en saillie"""
    box(o, q, o + SW, q + SH, .12, .2, 'glassb')
    box(o, q, o + SW, q + .82, .02, .14, 'talu'); box(o, q + .34, o + SW, q + .37, .012, .05, 'tsombre')
    box(o, q + .82, o + SW, q + .9, -.14, .14, 'talu')
    box(o + SW / 2 - .025, q + .9, o + SW / 2 + .025, q + SH, .06, .14, 'tsombre')
    box(o, q + 2.72, o + SW, q + 2.76, .08, .14, 'tsombre')
    box(o, q, o + .08, q + SH, -.2, .14, 'talu'); box(o + SW - .08, q, o + SW, q + SH, -.2, .14, 'talu')     # deux demi-lames : pas de faces confondues

def c_tpierre(o, q):
    """tour en pierre : trumeaux saillants, hautes fenêtres en retrait, bandeau mouluré"""
    h = (o + .62, q + .62, o + SW - .62, q + 3.08)
    wall([h], 'tpier', x0=o, z0=q, x1=o + SW, z1=q + SH)
    window(*h, frame='framed', cols=2, rows=2, recess=.3, fw=.07)
    box(o, q, o + .2, q + SH, -.17, .05, 'tpier'); box(o + SW - .2, q, o + SW, q + SH, -.17, .05, 'tpier')
    box(o + .2, q + .46, o + SW - .2, q + .6, -.09, .05, 'tblanc'); box(o + .2, q + 3.08, o + SW - .2, q + 3.2, -.06, .05, 'tpier')
    box(o + .66, q + .06, o + SW - .66, q + .4, -.02, .05, 'tpier')

def c_tbande(o, q):
    """bandeaux blancs filants et fenêtres en longueur"""
    box(o, q, o + SW, q + SH, .1, .2, 'glass')
    box(o, q, o + SW, q + 1.12, -.2, .14, 'tblanc'); box(o, q + 1.12, o + SW, q + 1.2, -.05, .1, 'talu')
    box(o, q + SH - .08, o + SW, q + SH, .02, .12, 'tsombre')
    for x in (0, SW / 3, 2 * SW / 3, SW):
        box(o + x - .028, q + 1.2, o + x + .028, q + SH, .04, .14, 'talu')

# nom, largeur, hauteur, échelle UV, fonction
CELLS = [('plain', 3, 3, (3, 3), c_plain), ('home', 3, 2.8, (3, 2.8), c_home), ('stone', 3.1, 3.1, (3.1, 3.1), c_stone),
         ('brick', 3.1, 3.1, (3.1 / 2, 3.1 / 2), c_brick), ('glass', 3, 3.4, (3, 3.4), c_glass), ('office', 3.1, 3.1, (3.1, 3.1), c_office),
         ('indus', 6, 6, (3, 3), c_indus), ('shop', 4.2, 3.6, (2.1, 1.8), c_shop), ('gravel', 6, 6, (3, 3), c_gravel),
         ('tiles', 3, 3, (3, 3), c_tiles), ('container', 11, 2.6, (2.75, 2.6), c_container), ('planks', 1.3, 1.3, (1.3, 1.3), c_planks),
         ('lobby', 3.4, 4.6, (3.4, 2.3), c_lobby), ('shop2', 4.2, 3.6, (2.1, 1.8), c_shop2), ('shutter', 4.2, 3.6, (2.1, 1.8), c_shutter),
         ('home2', 3, 2.8, (3, 2.8), c_home2),
         ('tverre', 3.1, 3.4, (3.1, 3.4), c_tverre), ('tpierre', 3.1, 3.4, (3.1, 3.4), c_tpierre), ('tbande', 3.1, 3.4, (3.1, 3.4), c_tbande)]

def render(path, raw):
    scene.view_settings.view_transform = 'Raw' if raw else 'Standard'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

only = os.environ.get('CASES')
for idx, (name, W, H, uvs, fn) in enumerate(CELLS):
    if only and name not in only.split(','): continue
    for ob in OBJS: bpy.data.objects.remove(ob, do_unlink=True)
    OBJS.clear()
    SW, SH, UVS = float(W), float(H), uvs
    for dx in (-1, 0, 1):
        for dz in (-1, 0, 1): fn(dx * SW, dz * SH)
    cam.location = (SW / 2, -12, SH / 2); cam.rotation_euler = (math.pi / 2, 0, 0)
    cam_data.ortho_scale = SW; cam_data.sensor_fit = 'HORIZONTAL'
    r = SH / SW
    scene.render.pixel_aspect_x, scene.render.pixel_aspect_y = (1.0, r) if r >= 1 else (1 / r, 1.0)
    for mode in ('coul', 'nor', 'mas', 'omb'):
        sun.hide_render = mode != 'omb'
        cache = {}
        for ob in OBJS:
            k = ob['mat']
            if k not in cache: cache[k] = make_nodes(k, mode)
            ob.data.materials[0] = cache[k]
        scene.cycles.samples = {'coul': 40, 'omb': 64}.get(mode, 14)
        scene.cycles.max_bounces = 0 if mode == 'omb' else 4
        p = os.path.join(TMP, f'{idx:02d}_{mode}.png'); render(p, mode != 'coul')
        for m in cache.values(): bpy.data.materials.remove(m)
    print('case', idx, name, flush=True)

print('fini')
