"""Kit d'architecture de centre ancien (Chambéry) et de ville haussmannienne, modélisé dans Blender.

  python tools/bati.py <dossier assets> [tex Poly Haven]      (module bpy, ou blender -b -P tools/bati.py -- assets tex)

Sorties : bati.bin (géométrie de chaque module, deux niveaux de détail), bati_ao.jpg (occlusion cuite),
bati_nor.jpg (normales cuites : arêtes chanfreinées et grain), bati_fer.png (ferronnerie, dessinée ici),
bati_enduit.jpg (grain de crépi, d'après « painted_plaster_wall » de Poly Haven, CC0).

Repère des modules (celui du jeu) : x le long du mur (0 à 3 m), y en hauteur, z vers la rue (mur à z = 0).
Chaque sommet porte un numéro de matière (voir MAT dans bati.js)."""
import bpy, sys, os, math, random, json, struct
from mathutils import Vector, Matrix
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = args[0]
TEX = args[1] if len(args) > 1 else None

ENDUIT, PIERRE, BOIS_BLANC, PEINT, VITRE, VITRINE, ZINC, ARDOISE, FER, TOILE, TERRE, BOIS, RIDEAU, BETON = range(14)
LAMPE, FEU_R, FEU_V = 20, 21, 22
FERRON, FEUILLE = 30, 31          # cartes détourées : UV propres, hors atlas
W, H, HR = 3.0, 3.1, 4.2
TAU = math.tau

MODULES = {}


class M:
    """un module : liste de faces (points en repère du jeu, matière, détail, UV de carte)"""
    def __init__(s, nom, cuire=True, sol=False):
        s.F = []; s.nom = nom; s.cuire = cuire; s.sol = sol
        MODULES[nom] = s

    def poly(s, pts, mat, d=0, uv=None, lisse=False):
        s.F.append(([tuple(p) for p in pts], mat, d, uv, lisse))

    def face(s, x0, y0, x1, y1, z, mat, d=0):
        if x1 - x0 > 1e-4 and y1 - y0 > 1e-4:
            s.poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat, d)

    def box(s, x0, y0, z0, x1, y1, z1, mat, d=0, sans=''):
        """sans : faces omises parmi « +x -x +y -y +z -z » (par défaut le dos, -z)"""
        if '+z' not in sans: s.poly([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], mat, d)
        if '-z' not in sans: s.poly([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], mat, d)
        if '+x' not in sans: s.poly([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], mat, d)
        if '-x' not in sans: s.poly([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], mat, d)
        if '+y' not in sans: s.poly([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], mat, d)
        if '-y' not in sans: s.poly([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], mat, d)

    def mouler(s, x0, x1, profil, mat, d=0, bouts=True):
        """profil mouluré (liste de (y, z) de bas en haut) filé le long de x"""
        for (ya, za), (yb, zb) in zip(profil, profil[1:]):
            s.poly([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], mat, d)
        if bouts:
            s.poly([(x1, y, z) for y, z in profil][::-1], mat, d)
            s.poly([(x0, y, z) for y, z in profil], mat, d)

    def mur(s, trous, h, mat=ENDUIT, larg=W, z=0.0):
        """mur percé d'ouvertures (x0,y0,x1,y1,retrait) avec tableaux"""
        xs = sorted({0, larg, *[v for t in trous for v in (t[0], t[2])]})
        ys = sorted({0, h, *[v for t in trous for v in (t[1], t[3])]})
        for i in range(len(xs) - 1):
            for j in range(len(ys) - 1):
                cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
                if not any(t[0] < cx < t[2] and t[1] < cy < t[3] for t in trous):
                    s.face(xs[i], ys[j], xs[i + 1], ys[j + 1], z, mat)
        for x0, y0, x1, y1, r in trous:
            b = z - r
            s.poly([(x0, y0, z), (x0, y0, b), (x0, y1, b), (x0, y1, z)], mat)
            s.poly([(x1, y0, b), (x1, y0, z), (x1, y1, z), (x1, y1, b)], mat)
            if y0 > 0: s.poly([(x0, y0, z), (x1, y0, z), (x1, y0, b), (x0, y0, b)], mat)
            s.poly([(x0, y1, b), (x1, y1, b), (x1, y1, z), (x0, y1, z)], mat)

    def fenetre(s, x0, y0, x1, y1, z, bois=BOIS_BLANC, traverse=True):
        """vitre et menuiserie : cadre, meneau, petits bois"""
        s.face(x0, y0, x1, y1, z, VITRE)
        e = .065; m = (x0 + x1) / 2
        for a, b, c, d_ in ((x0, y0, x0 + e, y1), (x1 - e, y0, x1, y1), (x0 + e, y0, x1 - e, y0 + e), (x0 + e, y1 - e, x1 - e, y1), (m - .035, y0 + e, m + .035, y1 - e)):
            s.box(a, b, z, c, d_, z + .045, bois, 1, sans='-z')
        if traverse:
            for k in (.33, .66):
                y = y0 + (y1 - y0) * k
                s.box(x0 + e, y - .018, z, x1 - e, y + .018, z + .03, bois, 1, sans='-z -x +x')

    def ferronnerie(s, x0, x1, y0, h, z, d=0, motif=1.0):
        """carte détourée : u = mètres le long du garde-corps"""
        s.poly([(x0, y0, z), (x1, y0, z), (x1, y0 + h, z), (x0, y0 + h, z)], FERRON, d, uv=[(x0 * motif, 0), (x1 * motif, 0), (x1 * motif, 1), (x0 * motif, 1)])

    def cyl(s, cx, cz, y0, y1, r0, r1, mat, n=10, d=0, a0=0.0, a1=TAU, bas=False, haut=True):
        P = lambda a, y, r: (cx + math.sin(a) * r, y, cz + math.cos(a) * r)
        for i in range(n):
            a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
            if r1 > 1e-4: s.poly([P(a, y0, r0), P(b, y0, r0), P(b, y1, r1), P(a, y1, r1)], mat, d, lisse=True)
            else: s.poly([P(a, y0, r0), P(b, y0, r0), (cx, y1, cz)], mat, d, lisse=True)
        if haut and r1 > 1e-4: s.poly([P(a0 + (a1 - a0) * i / n, y1, r1) for i in range(n)], mat, d)
        if bas: s.poly([P(a0 + (a1 - a0) * i / n, y0, r0) for i in range(n)][::-1], mat, d)


# ================= rez-de-chaussée =================
def devanture(nom, porte):
    m = M(nom, sol=True)
    wx0, wx1 = .22, W - .22
    if porte:
        m.mur([(wx0, .5, 1.78, 3.05, .26), (1.9, 0, wx1, 3.05, .34)], HR, PIERRE)
        m.fenetre(wx0, .5, 1.78, 3.05, -.26, PEINT, False)
        m.face(1.9, 0, wx1, 3.05, -.34, VITRINE)
        for a, b, c, d_ in ((1.9, 0, 1.98, 3.05), (wx1 - .08, 0, wx1, 3.05), (1.98, 0, wx1 - .08, .35), (1.98, 2.35, wx1 - .08, 2.45)):
            m.box(a, b, -.34, c, d_, -.28, PEINT, 1, sans='-z')
        m.box(2.05, 1.0, -.28, 2.09, 1.35, -.22, FER, 1)
    else:
        m.mur([(wx0, .5, wx1, 3.05, .26)], HR, PIERRE)
        m.face(wx0, .5, wx1, 3.05, -.26, VITRINE)
        for a, b, c, d_ in ((wx0, .5, wx0 + .07, 3.05), (wx1 - .07, .5, wx1, 3.05), (wx0, .5, wx1, .58), (wx0, 2.97, wx1, 3.05), (wx0, 2.45, wx1, 2.51), (1.47, .58, 1.53, 2.45)):
            m.box(a, b, -.26, c, d_, -.2, PEINT, 1, sans='-z')
    # soubassement et coffrage de bois peint
    m.box(wx0, .0, -.02, wx1 if not porte else 1.78, .5, .06, PEINT, sans='-z -y')
    for k in range(2 if not porte else 1):
        a = wx0 + .1 + k * 1.3
        m.box(a, .1, .06, a + 1.1, .4, .085, PEINT, 1, sans='-z')
    m.box(0, 3.12, -.02, W, 3.72, .1, PEINT, sans='-z -x +x')           # bandeau d'enseigne
    m.mouler(0, W, [(3.72, 0), (3.72, .12), (3.8, .14), (3.9, .22), (3.98, .22), (4.02, .06), (4.2, .04), (4.2, 0)], PIERRE, bouts=False)
    m.mouler(0, W, [(3.06, .0), (3.08, .13), (3.12, .14), (3.12, 0)], PEINT, 1, bouts=False)
    for x in (0, W - .2):                                                 # trumeaux à refends
        for j in range(7):
            m.box(x, .06 + j * .44, 0, x + .2, .46 + j * .44, .075, PIERRE, 1, sans='-z')
    return m

devanture('rdc_boutique', False)
devanture('rdc_porte_vitree', True)

def porte_cochere():
    m = M('rdc_porte', sol=True)
    x0, x1, spring = .62, 2.38, 2.55
    r = (x1 - x0) / 2; cx = (x0 + x1) / 2
    arc = [(cx - math.cos(math.pi * i / 12) * r, spring + math.sin(math.pi * i / 12) * r) for i in range(13)]
    m.face(0, 0, x0, HR, 0, PIERRE); m.face(x1, 0, W, HR, 0, PIERRE)
    for (ax, ay), (bx, by) in zip(arc, arc[1:]):
        m.poly([(ax, ay, 0), (bx, by, 0), (bx, HR, 0), (ax, HR, 0)], PIERRE)
        m.poly([(ax, ay, -.35), (bx, by, -.35), (bx, by, 0), (ax, ay, 0)], PIERRE)
        m.poly([(cx, spring, -.35), (bx, by, -.35), (ax, ay, -.35)][::-1], VITRE, 0)
        k = 1.2
        m.poly([(ax, ay, .07), (cx + (ax - cx) * k, spring + (ay - spring) * k, .07), (cx + (bx - cx) * k, spring + (by - spring) * k, .07), (bx, by, .07)], PIERRE, 1)
    m.poly([(x0, 0, -.35), (x0, 0, 0), (x0, spring, 0), (x0, spring, -.35)], PIERRE)
    m.poly([(x1, 0, 0), (x1, 0, -.35), (x1, spring, -.35), (x1, spring, 0)], PIERRE)
    m.face(x0, 0, x1, spring, -.35, PEINT)
    for a in (x0 + .08, cx + .05):
        for y0_, y1_ in ((.15, .85), (.97, 1.75), (1.87, 2.45)):
            m.box(a, y0_, -.35, a + .75, y1_, -.31, PEINT, 1, sans='-z')
    m.box(cx - .02, 0, -.35, cx + .02, spring, -.32, FER, 1)
    m.box(cx - .13, spring + r - .06, 0, cx + .13, spring + r + .3, .12, PIERRE, 1, sans='-z')
    for x, l in ((0, x0 - .22), (x1 + .22, W - x1 - .22)):
        for j in range(8):
            m.box(x, .05 + j * .46, 0, x + l, .47 + j * .46, .05, PIERRE, 1, sans='-z')
    m.mouler(0, W, [(3.9, 0), (3.9, .14), (4.02, .16), (4.2, .04), (4.2, 0)], PIERRE, bouts=False)
porte_cochere()

def rideau():
    m = M('rdc_rideau', sol=True)
    m.mur([(.22, 0, W - .22, 3.0, .18)], HR, PIERRE)
    m.face(.22, 0, W - .22, 3.0, -.18, RIDEAU)
    y = .06
    while y < 2.7:
        m.box(.22, y, -.18, W - .22, y + .07, -.14, RIDEAU, 1, sans='-z -x +x'); y += .13
    m.box(.16, 2.72, -.05, W - .16, 3.02, .08, RIDEAU, sans='-z')
    m.mouler(0, W, [(3.72, 0), (3.72, .1), (3.9, .2), (3.98, .2), (4.02, .05), (4.2, .03), (4.2, 0)], PIERRE, bouts=False)
rideau()

def rdc_logement():
    m = M('rdc_fenetre', sol=True)
    m.mur([(.85, 1.25, 2.15, 3.15, .24)], HR, ENDUIT)
    m.fenetre(.85, 1.25, 2.15, 3.15, -.24)
    m.box(0, 0, 0, W, .9, .09, PIERRE, sans='-z -x +x -y')
    m.box(.72, 1.14, 0, 2.28, 1.25, .14, PIERRE, sans='-z')
    m.box(.74, 3.15, 0, 2.26, 3.36, .07, PIERRE, 1, sans='-z')
    for x in (.95, 1.22, 1.5, 1.78, 2.05):
        m.box(x - .012, 1.25, -.04, x + .012, 2.1, -.015, FER, 1, sans='-z -y')
    m.mouler(0, W, [(3.9, 0), (3.9, .09), (4.05, .13), (4.2, .03), (4.2, 0)], PIERRE, bouts=False)
rdc_logement()

def arcade():
    """une travée des portiques de la rue de Boigne : piliers, arc en plein cintre, galerie de 3 m, boutique au fond"""
    m = M('arcade', sol=True)
    px, spring, prof, epais = .3, 2.55, 3.0, .6
    r = (W - 2 * px) / 2; cx = W / 2; n = 14
    arc = [(cx - math.cos(math.pi * i / n) * r, spring + math.sin(math.pi * i / n) * r) for i in range(n + 1)]
    for x0, x1 in ((0, px), (W - px, W)):
        m.face(x0, 0, x1, HR, 0, ENDUIT)
        m.face(x0, 0, x1, HR, -epais, ENDUIT) if False else None
        m.box(x0, 0, -epais, x1, .55, .06, PIERRE, sans=('-x' if x0 == 0 else '+x') + ' -y')
        m.box(x0, spring - .14, -epais, x1 + .0, spring, .07, PIERRE, 1, sans=('-x' if x0 == 0 else '+x'))
    m.poly([(px, 0, -epais), (px, 0, 0), (px, spring, 0), (px, spring, -epais)][::-1], ENDUIT)
    m.poly([(W - px, 0, 0), (W - px, 0, -epais), (W - px, spring, -epais), (W - px, spring, 0)][::-1], ENDUIT)
    m.poly([(px, 0, -epais), (0, 0, -epais), (0, HR, -epais), (px, HR, -epais)], ENDUIT)
    m.poly([(W, 0, -epais), (W - px, 0, -epais), (W - px, HR, -epais), (W, HR, -epais)], ENDUIT)
    for (ax, ay), (bx, by) in zip(arc, arc[1:]):
        m.poly([(ax, ay, 0), (bx, by, 0), (bx, HR, 0), (ax, HR, 0)], ENDUIT)
        m.poly([(bx, by, -epais), (ax, ay, -epais), (ax, HR, -epais), (bx, HR, -epais)], ENDUIT)
        m.poly([(ax, ay, -epais), (bx, by, -epais), (bx, by, 0), (ax, ay, 0)], ENDUIT, lisse=True)
        k = 1.14
        m.poly([(ax, ay, .045), (cx + (ax - cx) * k, spring + (ay - spring) * k, .045), (cx + (bx - cx) * k, spring + (by - spring) * k, .045), (bx, by, .045)], PIERRE, 1)
        m.poly([(ax, ay, .0), (ax, ay, .045), (bx, by, .045), (bx, by, .0)][::-1], PIERRE, 1)
    m.box(cx - .11, spring + r - .05, 0, cx + .11, spring + r + .3, .09, PIERRE, 1, sans='-z')
    # plafond de la galerie et fond
    m.poly([(0, 3.9, -prof), (W, 3.9, -prof), (W, 3.9, -epais), (0, 3.9, -epais)], ENDUIT)
    m.face(0, 3.9, W, HR, -epais, ENDUIT)
    m.face(0, 0, .2, 3.9, -prof, PIERRE); m.face(W - .2, 0, W, 3.9, -prof, PIERRE)
    m.face(.2, 0, W - .2, .45, -prof, PEINT); m.face(.2, 3.0, W - .2, 3.9, -prof, PEINT)
    m.face(.2, .45, W - .2, 3.0, -prof - .08, VITRINE)
    for a, b, c, d_ in ((.2, .45, .28, 3.0), (W - .28, .45, W - .2, 3.0), (.2, .45, W - .2, .53), (.2, 2.45, W - .2, 2.52), (1.47, .53, 1.53, 2.45)):
        m.box(a, b, -prof - .08, c, d_, -prof + .03, PEINT, 1, sans='-z')
    m.box(cx - .09, 3.62, -1.75, cx + .09, 3.9, -1.57, LAMPE, 1)
    m.mouler(0, W, [(3.92, 0), (3.92, .08), (4.04, .1), (4.12, .18), (4.2, .18), (4.2, 0)], PIERRE, bouts=False)
arcade()

# ================= étages =================
def encadrement(m, x0, y0, x1, y1, ep, saillie, mat=PIERRE, d=1):
    m.box(x0 - ep, y0, 0, x0, y1, saillie, mat, d, sans='-z')
    m.box(x1, y0, 0, x1 + ep, y1, saillie, mat, d, sans='-z')
    m.box(x0 - ep, y1, 0, x1 + ep, y1 + ep, saillie, mat, d, sans='-z')

def bandeau(m):
    m.mouler(0, W, [(0, 0), (0, .05), (.07, .085), (.13, .085), (.16, 0)], PIERRE, 1, bouts=False)

def et_hauss(nom, fronton, garde):
    m = M(nom)
    x0, x1, y0, y1 = .9, 2.1, .2, 2.56
    m.mur([(x0, y0, x1, y1, .25)], H, ENDUIT)
    m.fenetre(x0, y0, x1, y1, -.25)
    encadrement(m, x0, y0, x1, y1, .13, .055)
    if fronton == 1:        # fronton triangulaire sur consoles
        m.mouler(x0 - .24, x1 + .24, [(y1 + .2, 0), (y1 + .2, .1), (y1 + .27, .17), (y1 + .31, .17), (y1 + .31, 0)], PIERRE, 1)
        m.poly([(x0 - .2, y1 + .31, .08), (x1 + .2, y1 + .31, .08), (1.5, y1 + .52, .08)], PIERRE, 1)
        m.poly([(x0 - .2, y1 + .31, .14), (1.5, y1 + .52, .14), (1.5, y1 + .52, 0), (x0 - .2, y1 + .31, 0)][::-1], PIERRE, 1)
        m.poly([(1.5, y1 + .52, .14), (x1 + .2, y1 + .31, .14), (x1 + .2, y1 + .31, 0), (1.5, y1 + .52, 0)][::-1], PIERRE, 1)
    elif fronton == 2:      # corniche droite
        m.mouler(x0 - .22, x1 + .22, [(y1 + .24, 0), (y1 + .24, .09), (y1 + .34, .16), (y1 + .4, .16), (y1 + .4, 0)], PIERRE, 1)
        m.box(1.38, y1 + .02, 0, 1.62, y1 + .24, .1, PIERRE, 1, sans='-z')
    for x in (x0 - .12, x1 + .02):
        m.box(x, y1 + .02, 0, x + .1, y1 + .22, .09, PIERRE, 1, sans='-z')
    bandeau(m)
    if garde:
        m.box(x0 - .1, y0 - .09, 0, x1 + .1, y0 + .02, .17, PIERRE, sans='-z')
        m.ferronnerie(x0 - .06, x1 + .06, y0 + .02, .95, .13)
        m.box(x0 - .08, y0 + .96, .1, x1 + .08, y0 + 1.0, .16, FER, 1)
    return m

et_hauss('et_hauss', 2, True)
et_hauss('et_hauss_fronton', 1, True)
et_hauss('et_hauss_simple', 0, False)

def et_balcon():
    m = M('et_balcon')
    x0, x1, y0, y1 = .9, 2.1, .12, 2.6
    m.mur([(x0, y0, x1, y1, .25)], H, ENDUIT)
    m.fenetre(x0, y0, x1, y1, -.25)
    encadrement(m, x0, y0, x1, y1, .13, .055)
    m.mouler(x0 - .24, x1 + .24, [(y1 + .18, 0), (y1 + .18, .08), (y1 + .3, .15), (y1 + .36, .15), (y1 + .36, 0)], PIERRE, 1)
    m.mouler(0, W, [(-.14, 0), (-.1, .58), (-.03, .68), (.1, .7), (.12, .66), (.12, 0)], PIERRE, bouts=False)
    for x in (.16, .72, 2.12, 2.68):
        m.poly([(x, -.55, 0), (x + .16, -.55, 0), (x + .16, -.12, .5), (x, -.12, .5)], PIERRE, 1)
        m.poly([(x, -.55, 0), (x, -.12, .5), (x, -.12, 0)], PIERRE, 1)
        m.poly([(x + .16, -.55, 0), (x + .16, -.12, 0), (x + .16, -.12, .5)], PIERRE, 1)
    m.ferronnerie(0, W, .12, .98, .62)
    m.box(0, 1.1, .59, W, 1.15, .66, FER, sans='-x +x')
et_balcon()

def volet(m, x0, y0, x1, y1, z0, z1):
    m.box(x0, y0, z0, x1, y1, z1, PEINT, sans='-z')
    y = y0 + .12
    while y < y1 - .12:
        m.box(x0 + .06, y, z1, x1 - .06, y + .055, z1 + .018, PEINT, 1, sans='-z -x +x'); y += .11
    for yy in (y0 + .02, (y0 + y1) / 2 - .04, y1 - .1):
        m.box(x0, yy, z1, x1, yy + .08, z1 + .028, PEINT, 1, sans='-z')

def et_italien(nom, mode):
    m = M(nom)
    x0, x1, y0, y1 = .98, 2.02, .72, 2.42
    if mode == 'balcon': y0 = .14
    m.mur([(x0, y0, x1, y1, .22)], H, ENDUIT)
    m.fenetre(x0, y0, x1, y1, -.22, BOIS_BLANC, mode != 'ferme')
    encadrement(m, x0, y0, x1, y1, .11, .035, PIERRE, 0)
    m.box(x0 - .17, y1 + .11, 0, x1 + .17, y1 + .2, .11, PIERRE, 1, sans='-z')
    w = (x1 - x0) / 2
    if mode == 'ferme':
        volet(m, x0 + .02, y0 + .02, x0 + w - .005, y1 - .02, -.09, -.05)
        volet(m, x1 - w + .005, y0 + .02, x1 - .02, y1 - .02, -.09, -.05)
    elif mode == 'mi':
        volet(m, x0 - w - .12, y0, x0 - .12, y1, .03, .06)
        volet(m, x1 - w + .005, y0 + .02, x1 - .02, y1 - .02, -.09, -.05)
    else:
        volet(m, x0 - w - .12, y0, x0 - .12, y1, .03, .06)
        volet(m, x1 + .12, y0, x1 + w + .12, y1, .03, .06)
    if mode == 'balcon':
        m.mouler(.45, 2.55, [(-.08, 0), (-.04, .5), (.06, .58), (.14, .55), (.14, 0)], PIERRE)
        m.ferronnerie(.5, 2.5, .14, .96, .52)
        for x in (.5, 2.5):
            m.poly([(x, .14, .0), (x, .14, .52), (x, 1.1, .52), (x, 1.1, 0)], FERRON, uv=[(0, 0), (.52, 0), (.52, 1), (0, 1)])
        m.box(.49, 1.08, .49, 2.51, 1.13, .55, FER)
        for x in (.62, 2.22):
            m.poly([(x, -.45, 0), (x + .14, -.45, 0), (x + .14, -.06, .42), (x, -.06, .42)], PIERRE, 1)
    else:
        m.box(x0 - .16, y0 - .1, 0, x1 + .16, y0, .14, PIERRE, sans='-z')
        m.ferronnerie(x0 - .04, x1 + .04, y0, .42, .06)

et_italien('et_italien', 'ouvert')
et_italien('et_italien_mi', 'mi')
et_italien('et_italien_ferme', 'ferme')
et_italien('et_italien_balcon', 'balcon')

# ================= couronnements et toitures =================
def corniche():
    m = M('corniche')          # hauteur 0,5 m
    m.mouler(0, W, [(0, 0), (.02, .1), (.12, .13), (.2, .34), (.3, .36), (.34, .5), (.46, .52), (.5, .44), (.5, -.2)], PIERRE, bouts=False)
    x = .06
    while x < W:
        m.box(x, .05, 0, x + .14, .2, .3, PIERRE, 1, sans='-z +y'); x += .375
corniche()

def avant_toit():
    m = M('avant_toit')        # débord de toit savoyard : chevrons et voliges, hauteur 0,35 m
    m.face(0, 0, W, .2, 0, ENDUIT)
    m.poly([(0, .2, 0), (W, .2, 0), (W, .2, .75), (0, .2, .75)], BOIS)
    m.box(0, .2, .72, W, .35, .8, ZINC, sans='-z -x +x')
    x = .1
    while x < W:
        m.box(x, .08, 0, x + .11, .2, .68, BOIS, 1, sans='-z +y'); x += .56
avant_toit()

def lucarne(m, y0, zf, larg, haut, ardoise):
    cx = W / 2; a, b = cx - larg / 2, cx + larg / 2; y1 = y0 + haut; zb = -1.6
    m.mur_ = None
    for x in (a, b):
        m.poly([(x, y0, zf), (x, y0, zb), (x, y1, zb), (x, y1, zf)] if x == a else [(x, y0, zb), (x, y0, zf), (x, y1, zf), (x, y1, zb)], ZINC)
    m.face(a, y0, a + .14, y1, zf, PIERRE); m.face(b - .14, y0, b, y1, zf, PIERRE)
    m.face(a + .14, y0, b - .14, y0 + .1, zf, PIERRE); m.face(a + .14, y1 - .12, b - .14, y1, zf, PIERRE)
    m.fenetre(a + .14, y0 + .1, b - .14, y1 - .12, zf - .1, BOIS_BLANC, False)
    m.box(a - .06, y0 - .08, zf - .1, b + .06, y0, zf + .12, PIERRE, 1)
    mat = ardoise
    if ardoise == ZINC:        # chapeau cintré
        n = 6
        arc = [(a - .1 + (larg + .2) * i / n, y1 + math.sin(math.pi * i / n) * .3) for i in range(n + 1)]
        for (ax, ay), (bx, by) in zip(arc, arc[1:]):
            m.poly([(ax, ay, zf + .12), (bx, by, zf + .12), (bx, by, zb), (ax, ay, zb)], mat, lisse=True)
            m.poly([(ax, y1 - .02, zf + .1), (bx, y1 - .02, zf + .1), (bx, by, zf + .1), (ax, ay, zf + .1)], PIERRE)
    else:                      # petit toit à deux pans
        m.poly([(a - .14, y1 - .04, zf + .18), (cx, y1 + .45, zf + .18), (cx, y1 + .45, zb), (a - .14, y1 - .04, zb)], mat)
        m.poly([(cx, y1 + .45, zf + .18), (b + .14, y1 - .04, zf + .18), (b + .14, y1 - .04, zb), (cx, y1 + .45, zb)], mat)
        m.poly([(a, y1, zf), (b, y1, zf), (cx, y1 + .4, zf)], BOIS)

def mansarde(nom, luc):
    m = M(nom)                 # brisis en zinc puis terrasson, hauteur 2,9 m
    m.poly([(0, 0, .12), (W, 0, .12), (W, 2.15, -.72), (0, 2.15, -.72)], ZINC)
    m.mouler(0, W, [(2.1, -.72), (2.16, -.64), (2.26, -.66), (2.28, -.8)], ZINC, 1, bouts=False)
    m.poly([(0, 2.26, -.74), (W, 2.26, -.74), (W, 2.9, -3.2), (0, 2.9, -3.2)], ZINC)
    for x in (0.02, 1.0, 2.0, 2.98):
        m.poly([(x - .018, .02, .135), (x + .018, .02, .135), (x + .018, 2.15, -.7), (x - .018, 2.15, -.7)], ZINC, 1)
    if luc: lucarne(m, .42, .02, 1.24, 1.38, ZINC)

mansarde('mansarde', True)
mansarde('mansarde_plein', False)

def toit_ardoise(nom, luc):
    m = M(nom)                 # grand pan d'ardoise, depuis la gouttière (z = 0,8) jusqu'au faîte
    m.poly([(0, 0, .8), (W, 0, .8), (W, .5, .05), (0, .5, .05)], ARDOISE)
    m.poly([(0, .5, .05), (W, .5, .05), (W, 3.2, -2.9), (0, 3.2, -2.9)], ARDOISE)
    if luc: lucarne(m, .72, -.02, 1.0, 1.05, ARDOISE)

toit_ardoise('toit_ardoise', False)
toit_ardoise('toit_lucarne', True)

def cheminee():
    m = M('cheminee')
    m.box(-.55, 0, -.24, .55, 1.8, .24, ENDUIT, sans='-y')
    m.box(-.64, 1.8, -.32, .64, 1.94, .32, PIERRE, sans='-y')
    for x in (-.34, 0, .34):
        m.cyl(x, 0, 1.94, 2.42, .11, .085, TERRE, 8)
cheminee()

def chaine(nom, droite):
    m = M(nom)                 # chaîne d'angle en pierre, hauteur d'un étage
    for j in range(7):
        l = .5 if j % 2 else .32
        a, b = (W - l, W) if droite else (0, l)
        m.box(a, j * H / 7 + .012, 0, b, (j + 1) * H / 7 - .012, .05, PIERRE, sans='-z')

chaine('chaine_g', False)
chaine('chaine_d', True)

def tour():
    R = 1.75
    for nom, h, y0, y1 in (('tour_etage', H, .55, 2.45), ('tour_rdc', HR, .5, 3.1)):
        m = M(nom)
        n = 16
        for i in range(n):
            a, b = TAU * i / n, TAU * (i + 1) / n
            P = lambda an, y, r=R: (math.sin(an) * r, y, math.cos(an) * r)
            if i % 4 in (0, 3) or nom == 'tour_etage' and i % 4 == 1 and False:
                q = lambda t: a + (b - a) * t
                m.poly([P(a, 0), P(b, 0), P(b, y0), P(a, y0)], ENDUIT)
                m.poly([P(a, y1), P(b, y1), P(b, h), P(a, h)], ENDUIT)
                vit = VITRE if nom == 'tour_etage' else VITRINE
                m.poly([P(q(.1), y0, R - .12), P(q(.9), y0, R - .12), P(q(.9), y1, R - .12), P(q(.1), y1, R - .12)], vit)
                for t0, t1 in ((0, .1), (.9, 1)):
                    m.poly([P(q(t0), y0), P(q(t1), y0), P(q(t1), y1), P(q(t0), y1)], PIERRE)
                m.poly([P(q(.48), y0, R - .09), P(q(.53), y0, R - .09), P(q(.53), y1, R - .09), P(q(.48), y1, R - .09)], BOIS_BLANC, 1)
                m.poly([P(q(.1), y0, R - .12), P(q(.1), y0), P(q(.9), y0), P(q(.9), y0, R - .12)][::-1], PIERRE)
            else:
                m.poly([P(a, 0), P(b, 0), P(b, h), P(a, h)], ENDUIT, lisse=True)
        m.cyl(0, 0, h - .14, h + .02, R + .14, R + .18, PIERRE, 16, haut=True, bas=True)
    m = M('tour_toit')
    m.cyl(0, 0, 0, .45, 1.8, 2.05, PIERRE, 16, bas=True)
    m.cyl(0, 0, .45, 1.1, 2.1, 1.45, ARDOISE, 16, haut=False)
    m.cyl(0, 0, 1.1, 4.9, 1.45, .08, ARDOISE, 16)
    m.cyl(0, 0, 4.85, 5.1, .16, .1, ZINC, 8)
    m.cyl(0, 0, 5.1, 6.0, .035, .01, FER, 5)
    m.cyl(0, 0, 5.3, 5.48, .1, .1, ZINC, 8, 1)
tour()

def store():
    m = M('store', cuire=False)
    a, b = .06, W - .06
    m.poly([(a, 2.62, 1.45), (b, 2.62, 1.45), (b, 3.22, .1), (a, 3.22, .1)], TOILE)
    m.poly([(a, 3.2, .1), (b, 3.2, .1), (b, 2.6, 1.45), (a, 2.6, 1.45)], TOILE)
    n = 8
    for i in range(n):
        x0, x1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        m.poly([(x0, 2.42, 1.45), ((x0 + x1) / 2, 2.34, 1.45), (x1, 2.42, 1.45), (x1, 2.62, 1.45), (x0, 2.62, 1.45)], TOILE)
    for x in (a, b):
        m.poly([(x, 2.62, 1.45), (x, 3.22, .1), (x, 2.62, .1)], TOILE, 1)
        m.box(x - .015, 2.6, .1, x + .015, 2.64, 1.45, FER, 1)
store()

def enseigne():
    m = M('enseigne', cuire=False)
    m.poly([(0, 3.16, .112), (W, 3.16, .112), (W, 3.68, .112), (0, 3.68, .112)], 32, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
enseigne()

# ================= mobilier =================
def lampadaire():
    m = M('lampadaire', sol=True)
    m.cyl(0, 0, 0, .12, .24, .22, FER, 8); m.cyl(0, 0, .12, .55, .15, .11, FER, 8); m.cyl(0, 0, .55, .66, .14, .13, FER, 8, 1)
    m.cyl(0, 0, .55, 3.35, .085, .055, FER, 8); m.cyl(0, 0, 2.05, 2.13, .1, .1, FER, 8, 1); m.cyl(0, 0, 3.3, 3.42, .09, .12, FER, 8, 1)
    m.cyl(0, 0, 3.42, 3.5, .06, .17, FER, 6)
    m.cyl(0, 0, 3.5, 4.02, .16, .25, LAMPE, 6)
    for i in range(6):
        a = TAU * i / 6
        p = lambda y, r: (math.sin(a) * r, y, math.cos(a) * r)
        m.poly([p(3.5, .175), p(4.02, .265), (math.sin(a + .1) * .265, 4.02, math.cos(a + .1) * .265), (math.sin(a + .1) * .175, 3.5, math.cos(a + .1) * .175)], FER, 1)
    m.cyl(0, 0, 4.02, 4.09, .31, .3, FER, 6); m.cyl(0, 0, 4.09, 4.32, .29, .07, FER, 6); m.cyl(0, 0, 4.32, 4.52, .06, .012, FER, 6, 1)
    m.box(-.3, 3.04, -.015, .3, 3.07, .015, FER, 1)
lampadaire()

def applique():
    m = M('applique')
    m.box(-.03, 2.9, 0, .03, 3.2, .04, FER); m.box(-.015, 3.14, 0, .015, 3.17, .4, FER)
    m.cyl(0, .4, 2.72, 3.08, .08, .14, LAMPE, 6); m.cyl(0, .4, 3.08, 3.2, .18, .04, FER, 6)
applique()

def potelet():
    m = M('potelet', sol=True)
    m.cyl(0, 0, 0, .9, .055, .045, FER, 8); m.cyl(0, 0, .9, .95, .065, .065, FER, 8); m.cyl(0, 0, .95, 1.03, .06, .012, FER, 8, 1)
potelet()

def barriere():
    m = M('barriere', sol=True)        # séparateur en béton, 2 m le long de x
    prof = [(0, .3), (.08, .3), (.26, .16), (.8, .1), (.84, .07), (.84, -.07), (.8, -.1), (.26, -.16), (.08, -.3), (0, -.3)]
    for (ya, za), (yb, zb) in zip(prof, prof[1:]):
        m.poly([(0, ya, za), (2, ya, za), (2, yb, zb), (0, yb, zb)], BETON)
    m.poly([(0, y, z) for y, z in prof], BETON); m.poly([(2, y, z) for y, z in prof][::-1], BETON)
barriere()

def table():
    m = M('table', sol=True)
    m.cyl(0, 0, .72, .75, .34, .34, PIERRE, 12, bas=True); m.cyl(0, 0, .7, .72, .35, .35, FER, 12)
    m.cyl(0, 0, .02, .72, .03, .03, FER, 6); m.cyl(0, 0, 0, .04, .24, .2, FER, 10)
table()

def chaise():
    m = M('chaise', sol=True)          # chaise de terrasse en rotin, dos vers -z
    m.cyl(0, 0, .44, .48, .22, .22, BOIS, 10, bas=True)
    for x, z in ((-.17, -.16), (.17, -.16), (-.17, .17), (.17, .17)):
        m.box(x - .018, 0, z - .018, x + .018, .46, z + .018, BOIS, sans='-y +y')
    n = 8
    for i in range(n):
        a0, a1 = math.pi * .55 + math.pi * .9 * i / n, math.pi * .55 + math.pi * .9 * (i + 1) / n
        P = lambda a, y, r: (math.sin(a) * r, y, math.cos(a) * r)
        for y0, y1 in ((.66, .73), (.8, .9)):
            m.poly([P(a0, y0, .22), P(a1, y0, .22), P(a1, y1, .24), P(a0, y1, .24)], BOIS, lisse=True)
            m.poly([P(a1, y0, .22), P(a0, y0, .22), P(a0, y1, .24), P(a1, y1, .24)], BOIS, 1, lisse=True)
    for a in (math.pi * .62, math.pi, math.pi * 1.38):
        x, z = math.sin(a) * .225, math.cos(a) * .225
        m.box(x - .014, .46, z - .014, x + .014, .88, z + .014, BOIS, sans='-y')
chaise()

def feu():
    m = M('feu', sol=True)
    m.cyl(0, 0, 0, 2.5, .075, .06, FER, 8)
    m.box(-.15, 2.45, -.12, .15, 3.35, .13, FER)
    for y, mat in ((3.16, FEU_R), (2.9, FER), (2.64, FEU_V)):
        m.cyl(0, .1, y - .09, y + .09, .02, .02, FER, 6, 1)
        n = 10
        m.poly([(math.cos(TAU * i / n) * .09, y + math.sin(TAU * i / n) * .09, .14) for i in range(n)], mat)
        m.box(-.11, y + .09, .13, .11, y + .12, .23, FER, 1)
feu()

def platane():
    m = M('platane', cuire=False)
    rnd = random.Random(12)
    m.cyl(0, 0, 0, 1.4, .2, .14, BOIS, 9, haut=False); m.cyl(0, 0, 1.4, 3.3, .14, .11, BOIS, 9, haut=False)

    def branche(a, b, r0, r1, d=0):
        a, b = Vector(a), Vector(b); u = (b - a).normalized(); v = u.orthogonal().normalized(); w = u.cross(v)
        n = 5
        for i in range(n):
            p, q = TAU * i / n, TAU * (i + 1) / n
            P = lambda c, t, r: tuple(c + (v * math.cos(t) + w * math.sin(t)) * r)
            m.poly([P(a, p, r0), P(a, q, r0), P(b, q, r1), P(b, p, r1)], BOIS, d, lisse=True)
    for k in range(6):
        an = TAU * k / 6 + rnd.random() * .5
        b = (math.sin(an) * (1.0 + rnd.random() * .5), 4.3 + rnd.random() * 1.1, math.cos(an) * (1.0 + rnd.random() * .5))
        branche((0, 2.9 + rnd.random() * .5, 0), b, .08, .04)
        branche(b, (b[0] * 1.5, b[1] + .7, b[2] * 1.5), .04, .012, 1)

    def carte(c, t, d):
        u = Vector((rnd.uniform(-1, 1), rnd.uniform(-.6, .9), rnd.uniform(-1, 1))).normalized()
        v = u.orthogonal().normalized() * t / 2; w = u.cross(v.normalized()) * t / 2
        c = Vector(c)
        m.poly([tuple(c - v - w), tuple(c + v - w), tuple(c + v + w), tuple(c - v + w)], FEUILLE, d, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    cen = Vector((0, 5.0, 0))
    amas = []
    for i in range(34):
        u = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        amas.append(cen + Vector((u.x * 2.0, u.y * 1.75, u.z * 2.0)) * (.35 + .65 * rnd.random() ** .5))
    for c in amas:
        for i in range(7):
            carte(tuple(c + Vector((rnd.uniform(-.5, .5), rnd.uniform(-.4, .4), rnd.uniform(-.5, .5)))), .75 + rnd.random() * .35, 1)
    for c in amas[:26]:          # niveau lointain : peu de grandes cartes
        carte(tuple(c), 1.5 + rnd.random() * .4, -1)
platane()

# ================= Blender : objets, UV, cuisson =================
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
atlas_noms = [n for n, m in MODULES.items() if m.cuire]
COL = math.ceil(math.sqrt(len(atlas_noms)))
ATLAS = 2048
objets = {}


def bl(p): return (p[0], -p[2], p[1])


for idx, (nom, mod) in enumerate(MODULES.items()):
    verts, faces, lisses, infos = [], [], [], []
    cache = {}
    for pts, mat, d, uv, lisse in mod.F:
        f = []
        for p in pts:
            if lisse:
                k = (round(p[0], 4), round(p[1], 4), round(p[2], 4), mat, d)
                if k not in cache: cache[k] = len(verts); verts.append(bl(p))
                f.append(cache[k])
            else:
                f.append(len(verts)); verts.append(bl(p))
        if len(set(f)) != len(f): continue
        faces.append(f); lisses.append(lisse); infos.append((mat, d, uv))
    me = bpy.data.meshes.new(nom); me.from_pydata(verts, [], faces)
    for p, l in zip(me.polygons, lisses): p.use_smooth = l
    me.uv_layers.new(name='UVMap')
    me.update()
    assert len(me.polygons) == len(faces), nom
    ob = bpy.data.objects.new(nom, me); scene.collection.objects.link(ob)
    ob.location = ((idx % 8) * 12, (idx // 8) * 14, 0)
    objets[nom] = (ob, infos)


def deplier(ob, infos, case):
    """UV automatiques des faces opaques, rangées dans la case « case » de l'atlas"""
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.object.mode_set(mode='OBJECT')
    for p, (mat, d, uv) in zip(ob.data.polygons, infos):
        p.select = uv is None and d >= 0
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.006, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    uvl = ob.data.uv_layers.active.data
    idx = [li for p, (mat, d, uv) in zip(ob.data.polygons, infos) if uv is None and d >= 0 for li in p.loop_indices]
    if not idx: return
    a = np.array([uvl[i].uv[:] for i in idx])
    lo, hi = a.min(0), a.max(0); e = max((hi - lo).max(), 1e-6)
    cx, cy = case % COL, case // COL
    marge = 4 / ATLAS
    for i, v in zip(idx, a):
        q = (v - lo) / e * (1 / COL - 2 * marge)
        uvl[i].uv = (cx / COL + marge + q[0], cy / COL + marge + q[1])


for case, nom in enumerate(atlas_noms):
    deplier(*objets[nom], case)
# UV des cartes (ferronnerie, feuilles, enseigne)
for nom, (ob, infos) in objets.items():
    uvl = ob.data.uv_layers.active.data
    for p, (mat, d, uv) in zip(ob.data.polygons, infos):
        if uv is not None:
            for k, li in enumerate(p.loop_indices): uvl[li].uv = uv[k]
        elif d < 0 or not MODULES[nom].cuire:
            for li in p.loop_indices: uvl[li].uv = (.999, .999)

img_ao = bpy.data.images.new('ao', ATLAS, ATLAS, alpha=False); img_nor = bpy.data.images.new('nor', ATLAS, ATLAS, alpha=False)
img_nor.colorspace_settings.name = 'Non-Color'
mat = bpy.data.materials.new('cuisson'); mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get('Principled BSDF')
noeud = nt.nodes.new('ShaderNodeTexImage')
bev = nt.nodes.new('ShaderNodeBevel'); bev.inputs['Radius'].default_value = .018; bev.samples = 6
tc = nt.nodes.new('ShaderNodeNewGeometry')
bruit = nt.nodes.new('ShaderNodeTexNoise'); bruit.inputs['Scale'].default_value = 26; bruit.inputs['Detail'].default_value = 4
nt.links.new(tc.outputs['Position'], bruit.inputs['Vector'])
bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .25; bump.inputs['Distance'].default_value = .02
nt.links.new(bruit.outputs['Fac'], bump.inputs['Height'])
nt.links.new(bev.outputs['Normal'], bump.inputs['Normal'])
nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.render.bake.margin = 6
scene.world = bpy.data.worlds.new('w'); scene.world.light_settings.distance = .9

# les faces de carte et de niveau lointain ne doivent ni occulter ni être cuites : on cuit une copie sans elles
import bmesh
cibles = []
for nom in atlas_noms:
    ob, infos = objets[nom]
    c = ob.copy(); c.data = ob.data.copy(); scene.collection.objects.link(c)
    bm = bmesh.new(); bm.from_mesh(c.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f, (m_, d, uv) in zip(bm.faces, infos) if uv is not None or d < 0], context='FACES')
    bm.to_mesh(c.data); bm.free()
    c.data.materials.clear(); c.data.materials.append(mat)
    cibles.append(c)
    if MODULES[nom].sol:
        pl = bpy.data.meshes.new('sol'); x, y = c.location.x, c.location.y
        pl.from_pydata([(x - 2, y - 5, -.01), (x + 5, y - 5, -.01), (x + 5, y + 4, -.01), (x - 2, y + 4, -.01)], [], [(0, 1, 2, 3)])
        scene.collection.objects.link(bpy.data.objects.new('sol', pl))
for nom, (ob, infos) in objets.items(): ob.hide_render = True
scene.view_layers[0].update()


def cuire(img, type_, samples):
    noeud.image = img; nt.nodes.active = noeud; noeud.select = True
    scene.cycles.samples = samples
    bpy.ops.object.select_all(action='DESELECT')
    for c in cibles: c.select_set(True)
    bpy.context.view_layer.objects.active = cibles[0]
    bpy.ops.object.bake(type=type_, use_clear=True, margin=6)


# BATI_CACHE=<dossier> garde les cuissons : on peut retoucher l'export sans recuire
CACHE = os.environ.get('BATI_CACHE')
if CACHE and os.path.exists(os.path.join(CACHE, 'ao.npy')):
    img_ao.pixels.foreach_set(np.load(os.path.join(CACHE, 'ao.npy'))); img_nor.pixels.foreach_set(np.load(os.path.join(CACHE, 'nor.npy')))
else:
    img_ao.generated_color = (1, 1, 1, 1)
    cuire(img_ao, 'AO', 40); print('AO cuite', flush=True)
    cuire(img_nor, 'NORMAL', 6); print('normales cuites', flush=True)
    if CACHE:
        for nom_, im_ in (('ao', img_ao), ('nor', img_nor)):
            a_ = np.empty(ATLAS * ATLAS * 4, np.float32); im_.pixels.foreach_get(a_); np.save(os.path.join(CACHE, nom_ + '.npy'), a_)

from PIL import Image, ImageDraw


def en_pil(img):
    a = np.empty(ATLAS * ATLAS * 4, np.float32); img.pixels.foreach_get(a)
    return (np.clip(a.reshape(ATLAS, ATLAS, 4)[::-1, :, :3], 0, 1) * 255 + .5).astype(np.uint8)


ao = en_pil(img_ao).astype(np.float32)
# fond (hors îlots) en blanc pour ne pas assombrir les arêtes dans les petites mips
vide = ao.sum(2) < 2
ao[vide] = 255
Image.fromarray(ao[..., 0].astype(np.uint8), 'L').save(os.path.join(OUT, 'bati_ao.jpg'), quality=86)
nor = en_pil(img_nor)
nor[nor.sum(2) < 2] = (128, 128, 255)
Image.fromarray(nor).save(os.path.join(OUT, 'bati_nor.jpg'), quality=84)

# ---------- ferronnerie dessinée : 1 m de large, 1 m de haut ----------
S = 4; T = 256
im = Image.new('L', (T * S, T * S), 0); g = ImageDraw.Draw(im)
L = lambda pts, w: g.line([(x * S, y * S) for x, y in pts], fill=255, width=int(w * S), joint='curve')
L([(0, 8), (T, 8)], 13); L([(0, 38), (T, 38)], 6); L([(0, 238), (T, 238)], 10); L([(0, 212), (T, 212)], 6)
for x in (8, 72, 136, 200):
    L([(x, 8), (x, 256)], 7)


def volute(cx, cy, r, sens, a0):
    pts = []
    for i in range(30):
        t = i / 29; a = a0 + sens * t * 4.6; rr = r * (1 - .72 * t)
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    L(pts, 5)


for x0 in (40, 104, 168, 232):
    for x in (x0, x0 - 256):
        L([(x, 38), (x, 212)], 4.5)
        volute(x - 15, 90, 15, 1, 0); volute(x + 15, 90, 15, -1, math.pi); volute(x - 15, 165, 15, -1, 0); volute(x + 15, 165, 15, 1, math.pi)
        g.ellipse([(x - 8) * S, 119 * S, (x + 8) * S, 135 * S], outline=255, width=5 * S)
        g.ellipse([(x - 10) * S, 216 * S, (x + 10) * S, 236 * S], outline=255, width=4 * S)
al = im.resize((T, T), Image.LANCZOS)
rgba = Image.new('RGBA', (T, T), (20, 21, 24, 0)); rgba.putalpha(al)
rgba.save(os.path.join(OUT, 'bati_fer.png'), optimize=True)
if TEX:
    e = Image.open(os.path.join(TEX, 'painted_plaster_wall_diff.jpg')).convert('L').resize((512, 512), Image.LANCZOS)
    a = np.asarray(e, np.float32); a = 190 + (a - a.mean()) / (a.std() + 1e-5) * 16
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'L').save(os.path.join(OUT, 'bati_enduit.jpg'), quality=82)

# ---------- export ----------
entete = {}; blocs = []; total = [0]


def ajoute(b):
    off = total[0]
    pad = (-len(b)) % 4
    blocs.append(b + b'\0' * pad); total[0] += len(b) + pad
    return off


stats = []
for nom, (ob, infos) in objets.items():
    me = ob.data
    uvl = me.uv_layers.active.data
    nloop = me.corner_normals
    lod = []
    for niveau in (0, 1):
        P, N, U, Mt, I = [], [], [], [], []
        cache = {}
        for p, (mat_, d, uv) in zip(me.polygons, infos):
            if niveau == 0 and d < 0: continue
            if niveau == 1 and d > 0: continue
            ids = []
            for li in p.loop_indices:
                v = me.vertices[me.loops[li].vertex_index].co
                n = nloop[li].vector
                pos = (v.x, v.z, -v.y); nn = (n.x, n.z, -n.y); t = uvl[li].uv
                k = (round(pos[0], 3), round(pos[1], 3), round(pos[2], 3), round(nn[0], 2), round(nn[1], 2), round(nn[2], 2), round(t[0], 4), round(t[1], 4), mat_)
                j = cache.get(k)
                if j is None:
                    j = cache[k] = len(P); P.append(pos); N.append(nn); U.append((t[0], t[1])); Mt.append(mat_)
                ids.append(j)
            for a in range(1, len(ids) - 1): I += [ids[0], ids[a], ids[a + 1]]
        nv = len(P)
        assert nv < 65536, nom
        lod.append({'nv': nv, 'ni': len(I),
                    'p': ajoute(np.round(np.array(P, np.float64).reshape(-1) * 1000).astype(np.int16).tobytes()),
                    'n': ajoute(np.round(np.array([(*n, 0) for n in N], np.float64).reshape(-1) * 127).astype(np.int8).tobytes()),
                    'u': ajoute(np.array(U, np.float32).reshape(-1).tobytes()),
                    'm': ajoute(np.array(Mt, np.uint8).tobytes()),
                    'i': ajoute(np.array(I, np.uint16).tobytes())})
    entete[nom] = lod
    stats.append(f'{nom} {lod[0]["ni"] // 3}/{lod[1]["ni"] // 3}')
js = json.dumps(entete, separators=(',', ':')).encode()
js += b' ' * ((-len(js)) % 4)
with open(os.path.join(OUT, 'bati.bin'), 'wb') as f:
    f.write(struct.pack('<I', len(js))); f.write(js)
    for b in blocs: f.write(b)
print('triangles (près/loin) :', ', '.join(stats))
