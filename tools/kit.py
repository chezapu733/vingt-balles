"""Kit 3D de la ville, fabriqué dans Blender : modules de façade en relief, mobilier de rue, arbre.

  python tools/kit.py <dossier des modèles Poly Haven (gltf)> <dossier des textures 1k> <dossier assets> [fichier .blend]

- modules « f_<case> » : mur percé, tableaux, vitre en retrait, appuis, corniches, volets, balcons. Leurs UV projettent
  de face la case de facades_coul.jpg (même image, avec ombres cuites, que le mur plat vu de loin).
- mobilier « m_<nom> » : modèles scannés Poly Haven allégés, occlusion cuite dans l'atlas mobilier.jpg (4 x 4 cases).
- arbre « a_tronc », « a_feuilles » (cartes de feuilles.png).
Sortie : assets/kit.glb (sans matériaux), assets/mobilier.jpg, mobilier_nor.jpg (relief) et mobilier_rugo.jpg. Repère Blender : x largeur, z hauteur, -y vers la rue."""
import bpy, sys, os, math, random, glob, json
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
MOD, T1, OUT = args[:3]
BLEND = args[3] if len(args) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def objet(nom, verts, faces, uvs, lisse=False):
    me = bpy.data.meshes.new(nom); me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new(name='UVMap');
    for f, poly in enumerate(me.polygons):
        poly.use_smooth = lisse
        for k, li in enumerate(poly.loop_indices): uvl.data[li].uv = uvs[f][k]
    me.update()
    ob = bpy.data.objects.new(nom, me); scene.collection.objects.link(ob)
    return ob

# ---------- modules de façade ----------
class Module:
    def __init__(self, W, H): self.W, self.H, self.v, self.f, self.u = W, H, [], [], []
    def quad(self, pts, uv=None):
        n = len(self.v); self.v += pts; self.f.append((n, n + 1, n + 2, n + 3))
        self.u.append(uv or [(p[0] / self.W, p[2] / self.H) for p in pts])
    def face(self, x0, z0, x1, z1, y):          # face tournée vers la rue
        if x1 - x0 < 1e-3 or z1 - z0 < 1e-3: return
        self.quad([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)])
    def cote(self, x, z0, z1, ya, yb, sens):    # face verticale de côté, sens = +1 regarde +x
        W, H = self.W, self.H
        p = [(x, ya, z0), (x, yb, z0), (x, yb, z1), (x, ya, z1)] if sens > 0 else [(x, yb, z0), (x, ya, z0), (x, ya, z1), (x, yb, z1)]
        self.quad(p, [((q[0] - sens * q[1]) / W, q[2] / H) for q in p])
    def plat(self, x0, x1, z, ya, yb, sens):    # face horizontale, sens = +1 regarde le ciel
        W, H = self.W, self.H
        p = [(x0, ya, z), (x1, ya, z), (x1, yb, z), (x0, yb, z)] if sens > 0 else [(x0, yb, z), (x1, yb, z), (x1, ya, z), (x0, ya, z)]
        self.quad(p, [(q[0] / W, (q[2] + sens * q[1]) / H) for q in p])
    def bloc(self, x0, z0, x1, z1, y0):         # saillie de profondeur -y0, sans face arrière
        self.face(x0, z0, x1, z1, y0)
        self.cote(x0, z0, z1, y0, 0, -1); self.cote(x1, z0, z1, y0, 0, 1)
        self.plat(x0, x1, z1, y0, 0, 1); self.plat(x0, x1, z0, y0, 0, -1)
    def percer(self, trous, haut=None):
        """mur à y=0 percé d'ouvertures (x0,z0,x1,z1,retrait)"""
        W, H = self.W, haut or self.H
        xs = sorted({0, W, *[v for t in trous for v in (t[0], t[2])]}); zs = sorted({0, H, *[v for t in trous for v in (t[1], t[3])]})
        for i in range(len(xs) - 1):
            for j in range(len(zs) - 1):
                cx, cz = (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
                if not any(t[0] < cx < t[2] and t[1] < cz < t[3] for t in trous): self.face(xs[i], zs[j], xs[i + 1], zs[j + 1], 0)
        for x0, z0, x1, z1, r in trous:
            self.face(x0, z0, x1, z1, r)
            self.cote(x0, z0, z1, 0, r, 1); self.cote(x1, z0, z1, 0, r, -1)
            self.plat(x0, x1, z0, 0, r, 1); self.plat(x0, x1, z1, 0, r, -1)
    def fin(self, nom): return objet(nom, self.v, self.f, self.u)

def m_home():
    m = Module(3, 2.8); h = (.95, .72, 2.05, 2.22)
    m.percer([(*h, .2)])
    m.bloc(h[0] - .12, h[1] - .09, h[2] + .12, h[1], -.11); m.bloc(h[0] - .09, h[3], h[2] + .09, h[3] + .135, -.05)
    for x in (h[0] - .59, h[2] + .04): m.bloc(x, h[1], x + .55, h[3], -.07)
    m.bloc(0, 0, 3, .12, -.045)
    return m.fin('f_home')

def m_stone():
    m = Module(3.1, 3.1); h = (.95, .2, 2.15, 2.5)
    m.percer([(*h, .24)])
    m.bloc(h[0] - .14, h[3], h[2] + .14, h[3] + .21, -.08); m.bloc(h[0] - .22, h[3] + .21, h[2] + .22, h[3] + .3, -.15)
    m.bloc(h[0] - .16, h[1] - .09, h[2] + .16, h[1] + .02, -.3)
    m.bloc(h[0] - .16, h[1] + .95, h[2] + .16, h[1] + 1.0, -.27)
    x = h[0] - .12
    while x < h[2] + .14:
        m.face(x, h[1] + .02, x + .022, h[1] + .95, -.25); x += .13
    m.bloc(0, 0, 3.1, .11, -.09)
    return m.fin('f_stone')

def m_brick():
    m = Module(3.1, 3.1); h = (.85, .75, 2.25, 2.35)
    m.percer([(*h, .19)])
    m.bloc(h[0] - .12, h[1] - .09, h[2] + .12, h[1], -.11); m.bloc(h[0] - .1, h[3], h[2] + .1, h[3] + .24, -.035)
    m.bloc(1.46, h[3] - .02, 1.64, h[3] + .28, -.07)
    return m.fin('f_brick')

def m_office():
    m = Module(3.1, 3.1); h = (.06, .95, 3.04, 2.65)
    m.percer([(*h, .26)])
    m.bloc(0, h[3], 3.1, h[3] + .09, -.16); m.bloc(0, h[1] - .08, 3.1, h[1], -.09)
    return m.fin('f_office')

def m_home2():
    m = Module(3, 2.8); h = (.8, .7, 2.2, 2.25)
    m.percer([(*h, .2)])
    m.bloc(h[0] - .12, h[1] - .09, h[2] + .12, h[1], -.11); m.bloc(h[0] - .07, h[3], h[2] + .07, h[3] + .1, -.04)
    m.bloc(2.42, .75, 2.9, 1.13, -.24); m.bloc(.28, 0, .36, 2.8, -.1)
    return m.fin('f_home2')

def devanture(nom, win, door):
    W, H = 4.2, 3.6; m = Module(W, H)
    m.percer([(win[0], .48, win[1], 2.9, .17), (door[0], 0, door[1], 2.9, .3)])
    m.bloc(0, 2.95, W, H - .1, -.06); m.bloc(0, H - .1, W, H, -.16); m.bloc(0, 2.9, W, 2.98, -.12)
    for x in (0, W - .18): m.bloc(x, 0, x + .18, 2.9, -.09)
    m.bloc(win[0], .38, win[1], .48, -.08)
    return m.fin(nom)

def m_shutter():
    W, H = 4.2, 3.6; m = Module(W, H)
    m.percer([(.4, 0, 3.8, 2.6, .12)])
    m.bloc(.34, 2.45, 3.86, 2.72, -.1); m.bloc(0, 2.95, W, H - .1, -.06); m.bloc(0, H - .1, W, H, -.16)
    return m.fin('f_shutter')

def m_lobby():
    W, H = 3.4, 4.6; m = Module(W, H)
    m.percer([(.3, .12, 3.1, 4.1, .3)])
    m.bloc(0, 4.3, W, 4.55, -.22)
    for x in (0, W - .26): m.bloc(x, 0, x + .26, 4.3, -.1)
    return m.fin('f_lobby')

def m_glass():
    W, H = 3, 3.4; m = Module(W, H)
    m.face(0, 0, W, H, 0)
    for x in (0, W / 2): m.bloc(max(0, x - .03), 0, x + .03, H, -.07)
    for z in (0, .72): m.bloc(0, z, W, z + .05, -.05)
    return m.fin('f_glass')

for fn in (m_home, m_stone, m_brick, m_office, m_home2, m_shutter, m_lobby, m_glass): fn()
devanture('f_shop', (.18, 2.85), (3.0, 4.02))
devanture('f_shop2', (1.45, 4.02), (.18, 1.28))

# ---------- mobilier scanné ----------
TUILE = 512
atlas = np.zeros((TUILE * 4, TUILE * 4, 4), np.float32); atlas[..., 3] = 1
normales = np.zeros((TUILE * 4, TUILE * 4, 4), np.float32); normales[..., :] = (.5, .5, 1, 1)
rugos = np.ones((TUILE * 4, TUILE * 4, 4), np.float32)
prochaine = [0]

def pixels(path, size):
    im = bpy.data.images.load(path, check_existing=False); im.scale(size, size)
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(size, size, 4)

def tuile(diff, arm=None, teinte=1.0, nor=None, rough=None):
    k = prochaine[0]; prochaine[0] += 1
    a = pixels(diff, TUILE)
    if arm and os.path.exists(arm):
        ao = pixels(arm, TUILE)[..., 0]
        a[..., :3] *= (.25 + .75 * ao)[..., None]          # occlusion cuite
    x, y = (k % 4) * TUILE, (3 - k // 4) * TUILE            # lignes Blender : 0 en bas
    atlas[y:y + TUILE, x:x + TUILE, :3] = np.clip(a[..., :3] * teinte, 0, 1)
    if nor and os.path.exists(nor): normales[y:y + TUILE, x:x + TUILE, :3] = pixels(nor, TUILE)[..., :3]
    if rough and os.path.exists(rough): rugos[y:y + TUILE, x:x + TUILE, :3] = pixels(rough, TUILE)[..., 0:1]
    elif arm and os.path.exists(arm): rugos[y:y + TUILE, x:x + TUILE, :3] = pixels(arm, TUILE)[..., 1:2]      # rugosité = canal vert
    return k

def uv_tuile(k, u, v):
    u = min(max(u, .004), .996); v = min(max(v, .004), .996)
    return ((k % 4 + u) / 4, (3 - k // 4 + v) / 4)

def image_base(mat):
    if not mat or not mat.use_nodes: return None
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf: return None
    l = bsdf.inputs['Base Color'].links
    while l:
        n = l[0].from_node
        if n.type == 'TEX_IMAGE': return bpy.path.abspath(n.image.filepath)
        l = next((i.links for i in n.inputs if i.links), None)
    return None

def importer(nom, cible, hauteur=None, teinte=1.0):
    g = os.path.join(MOD, nom, nom + '.gltf')
    if not os.path.exists(g): print('absent', nom); return None
    avant = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=g)
    nouv = [o for o in bpy.data.objects if o not in avant]
    meshes = [o for o in nouv if o.type == 'MESH']
    autres = [o.name for o in nouv if o.type != 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw; o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(meshes) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    for n in autres:
        if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
    me = ob.data
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0005, use_sharp_edge_from_normals=True); bpy.ops.object.mode_set(mode='OBJECT')
    me.calc_loop_triangles(); tri = len(me.loop_triangles)
    if tri > cible:
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = cible / tri; d.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=d.name)
    me = ob.data
    cases = {}
    for i, mat in enumerate(me.materials):
        diff = image_base(mat)
        if not diff or not os.path.exists(diff):
            trouve = glob.glob(os.path.join(MOD, nom, 'textures', '*_diff_1k.jpg')); diff = trouve[0]
        arm = diff.replace('_diff_', '_arm_')
        cases[i] = tuile(diff, arm, teinte, diff.replace('_diff_', '_nor_gl_'))
    uvl = me.uv_layers.active.data
    for poly in me.polygons:
        k = cases[poly.material_index]
        us = [Vector(uvl[li].uv) for li in poly.loop_indices]
        base = Vector((math.floor(min(u.x for u in us) + 1e-4), math.floor(min(u.y for u in us) + 1e-4)))
        for li, u in zip(poly.loop_indices, us): uvl[li].uv = uv_tuile(k, u.x - base.x, u.y - base.y)
    me.materials.clear()
    if nom == 'fire_hydrant':          # le modèle contient deux bornes côte à côte : on n'en garde qu'une
        import bmesh
        xs = [v.co.x for v in me.vertices]; milieu = (min(xs) + max(xs)) / 2
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x > milieu], context='VERTS'); bm.to_mesh(me); bm.free()
    # pieds au sol, centré, à la bonne taille
    co = np.array([v.co[:] for v in me.vertices])
    mn, mx = co.min(0), co.max(0); s = (hauteur / (mx[2] - mn[2])) if hauteur else 1.0
    for v in me.vertices: v.co = ((v.co.x - (mn[0] + mx[0]) / 2) * s, (v.co.y - (mn[1] + mx[1]) / 2) * s, (v.co.z - mn[2]) * s)
    ob.name = 'm_' + nom; me.calc_loop_triangles()
    print('mobilier', nom, tri, '->', len(me.loop_triangles), [round(float(x), 2) for x in (mx - mn) * s])
    return ob

MOBILIER = [('street_lamp_01', 900, 5.6), ('fire_hydrant', 600, .8), ('metal_trash_can', 500, 1.0), ('painted_wooden_bench', 640, .9),
            ('utility_box_02', 420, 1.15), ('planter_box_01', 420, .6), ('concrete_road_barrier', 260, .83), ('water_manhole_cover', 90, None)]
for nom, cible, h in MOBILIER: importer(nom, cible, h)

# ---------- arbre ----------
ecorce = tuile(os.path.join(T1, 'bark_brown_02_diff.jpg'), teinte=.95, nor=os.path.join(T1, 'bark_brown_02_nor.jpg'), rough=os.path.join(T1, 'bark_brown_02_rough.jpg'))
R = random.Random(7)

def branche(v, f, u, a, b, r0, r1, n=6):
    d = (b - a).normalized(); x = d.orthogonal().normalized(); y = d.cross(x)
    base = len(v)
    for k, (p, r) in enumerate(((a, r0), (b, r1))):
        for i in range(n): v.append(p + (x * math.cos(i / n * 6.2832) + y * math.sin(i / n * 6.2832)) * r)
    for i in range(n):
        j = (i + 1) % n; f.append((base + i, base + j, base + n + j, base + n + i))
        u.append([uv_tuile(ecorce, i / n, .02), uv_tuile(ecorce, (i + 1) / n, .02), uv_tuile(ecorce, (i + 1) / n, .98), uv_tuile(ecorce, i / n, .98)])

v, f, u = [], [], []
P0, P1, P2 = Vector((0, 0, 0)), Vector((.05, 0, 1.4)), Vector((0, .04, 2.6))
branche(v, f, u, P0, P1, .2, .15); branche(v, f, u, P1, P2, .15, .11)
bouts = []
for k in range(5):
    a = k / 5 * 6.2832 + .4
    b = Vector((math.cos(a) * 1.15, math.sin(a) * 1.15, 3.6 + R.random() * .5))
    branche(v, f, u, P1.lerp(P2, .55 + R.random() * .45), b, .08, .025, 5); bouts.append(b)
branche(v, f, u, P2, Vector((.1, -.1, 4.5)), .1, .02, 5); bouts.append(Vector((.1, -.1, 4.4)))
objet('a_tronc', [tuple(p) for p in v], f, u, True)

v, f, u = [], [], []
C = Vector((0, 0, 3.9))
centres = list(bouts)
while len(centres) < 34:
    p = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1)))
    if .45 < p.length < 1: centres.append(C + Vector((p.x * 1.9, p.y * 1.9, p.z * 1.35)))
for c in centres:
    d = (c - C).normalized() if (c - C).length > .1 else Vector((0, 0, 1))
    n = (d + Vector((R.uniform(-.6, .6), R.uniform(-.6, .6), R.uniform(.1, .9)))).normalized()
    x = n.orthogonal().normalized(); y = n.cross(x); ang = R.uniform(0, 6.28)
    x, y = x * math.cos(ang) + y * math.sin(ang), y * math.cos(ang) - x * math.sin(ang)
    s = R.uniform(.62, .95); base = len(v)
    v += [c - x * s - y * s, c + x * s - y * s, c + x * s + y * s, c - x * s + y * s]
    f.append((base, base + 1, base + 2, base + 3)); u.append([(0, 0), (1, 0), (1, 1), (0, 1)])
objet('a_feuilles', [tuple(p) for p in v], f, u)

# ---------- sorties ----------
im = bpy.data.images.new('atlas', TUILE * 4, TUILE * 4, alpha=True)
im.pixels.foreach_set(atlas.ravel())
scene.render.image_settings.file_format = 'JPEG'; scene.render.image_settings.quality = 84; scene.view_settings.view_transform = 'Standard'
im.filepath_raw = os.path.join(OUT, 'mobilier.jpg'); im.file_format = 'JPEG'; im.save(quality=84)
for nom, donnees, taille, q in (('mobilier_nor.jpg', normales, TUILE * 2, 86), ('mobilier_rugo.jpg', rugos, TUILE, 80)):
    im = bpy.data.images.new(nom, TUILE * 4, TUILE * 4, alpha=True); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(donnees.ravel()); im.scale(taille, taille)
    im.filepath_raw = os.path.join(OUT, nom); im.file_format = 'JPEG'; im.save(quality=q)
if BLEND: bpy.ops.wm.save_as_mainfile(filepath=BLEND)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'kit.glb'), export_format='GLB', export_materials='NONE', export_normals=True, export_texcoords=True, export_yup=True, export_attributes=False)
tri = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in scene.objects if o.type == 'MESH'}
print(json.dumps(tri)); print('fini')
