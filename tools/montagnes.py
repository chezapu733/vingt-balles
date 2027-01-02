"""Les montagnes vues de Chambéry -> assets/mont.js, mont_alb.jpg, mont_nor.jpg, mont_omb.jpg
Usage : python -I tools/montagnes.py DOSSIER_TUILES [land_cover.parquet]
  DOSSIER_TUILES : cache des tuiles terrarium « Terrain Tiles » (AWS Open Data), téléchargées si absentes
  land_cover.parquet : extrait Overture Maps (thème base, type land_cover, d'après ESA WorldCover) de la zone
                       5.62,45.40,6.30,45.75 ; sans lui, la végétation est déduite de l'altitude et de la pente.
Dépendances : numpy, pillow (pyarrow, shapely et overturemaps pour land_cover).
Extrait : overturemaps.core.record_batch_reader('land_cover', (5.62,45.40,6.30,45.75), release='2026-12-16.0',
stac=False), écrit en parquet avec pyarrow (l'index STAC n'est pas toujours joignable).

Principe : depuis le centre de la ville, on lance un rayon par direction (azimut, hauteur au-dessus de l'horizon)
sur le relief réel (courbure de la Terre et réfraction comprises). Pour chaque direction on note la matière,
la normale, la distance, les ombres du matin et du soir et les lumières des villages. Le jeu habille de ces images
un maillage 3D dont chaque sommet est à sa vraie distance (montagnes.js). Exagération verticale : 1,15."""
import base64, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw

LAT, LON = 45.5667, 5.9205  # comme tools/chambery.py
KX, KZ = 111320 * math.cos(math.radians(LAT)), 111132
EX = 1.15            # exagération verticale
H_OBS = 270 + 28     # altitude de l'œil : un peu au-dessus des toits du centre
R_TERRE = 6371000 / .87
W, HT, SUR = 4096, 288, 2  # taille des images et sur-échantillonnage
EL0 = math.radians(-1.5)
D_MIN, D_MAX = 380, 62000
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TUILES = sys.argv[1]
LC = sys.argv[2] if len(sys.argv) > 2 else None


# ---------- relief : trois grilles locales (est, nord) en mètres, de plus en plus lâches ----------
def tuile(z, i, j):
    nom = os.path.join(TUILES, '%d_%d_%d.png' % (z, i, j))
    if not os.path.exists(nom):
        url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % (z, i, j)
        with urllib.request.urlopen(url, timeout=60) as r, open(nom + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(nom + '.part', nom)
    a = np.asarray(Image.open(nom).convert('RGB'), np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def grille(z, demi, pas):
    n = int(2 * demi / pas) + 1
    v = np.linspace(-demi, demi, n)
    e, nd = np.meshgrid(v, v)
    lat, lon, m = LAT + nd / KZ, LON + e / KX, 256 * 2 ** z
    fx = (lon + 180) / 360 * m - .5
    fy = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * m - .5
    i0, i1, j0, j1 = int(fx.min()) // 256, int(fx.max() + 1) // 256, int(fy.min()) // 256, int(fy.max() + 1) // 256
    mos = np.concatenate([np.concatenate([tuile(z, i, j) for i in range(i0, i1 + 1)], 1) for j in range(j0, j1 + 1)], 0)
    fx -= i0 * 256
    fy -= j0 * 256
    i, j = fx.astype(int), fy.astype(int)
    u, w = (fx - i).astype(np.float32), (fy - j).astype(np.float32)
    g = (mos[j, i] * (1 - u) + mos[j, i + 1] * u) * (1 - w) + (mos[j + 1, i] * (1 - u) + mos[j + 1, i + 1] * u) * w
    return {'g': g.astype(np.float32), 'demi': demi, 'pas': pas, 'n': n}


def lire(G, e, nd):
    """interpolation bilinéaire dans une grille (indices : ligne = nord, colonne = est)"""
    n = G['n']
    a = np.clip((e + G['demi']) / G['pas'], 0, n - 1.001)
    b = np.clip((nd + G['demi']) / G['pas'], 0, n - 1.001)
    i, j = a.astype(np.int32), b.astype(np.int32)
    u, v = a - i, b - j
    g = G['g'].ravel()
    k = j * n + i
    return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + n] * (1 - u) + g[k + n + 1] * u) * v


def hauteur(niv, e, nd):
    """altitude au point le plus fin disponible"""
    r = np.maximum(np.abs(e), np.abs(nd))
    h = lire(niv[2], e, nd)
    for G in (niv[1], niv[0]):
        m = r < G['demi'] - G['pas']
        if m.any():
            h[m] = lire(G, e[m], nd[m])
    return h


def flou(a, s):
    r = int(3 * s + 1)
    k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2).astype(np.float32)
    k /= k.sum()
    p = np.pad(a, r, 'edge')
    for ax in (0, 1):
        acc = np.zeros_like(p)
        for d, w in zip(range(-r, r + 1), k):
            acc += w * np.roll(p, d, ax)
        p = acc
    return p[r:-r, r:-r]


# ---------- bruit ----------
def h2(i, j, g=0):
    n = (i.astype(np.uint32) * np.uint32(374761393) + j.astype(np.uint32) * np.uint32(668265263) + np.uint32(g * 2246822519 & 0xffffffff))
    n = (n ^ (n >> np.uint32(13))) * np.uint32(1274126177)
    return ((n ^ (n >> np.uint32(16))) & np.uint32(0xffffff)).astype(np.float32) / 16777216


def bruit(x, y, g=0):
    i, j = np.floor(x), np.floor(y)
    u, v = (x - i).astype(np.float32), (y - j).astype(np.float32)
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    i, j = i.astype(np.int64), j.astype(np.int64)
    a, b, c, d = h2(i, j, g), h2(i + 1, j, g), h2(i, j + 1, g), h2(i + 1, j + 1, g)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v


def fbm(x, y, g=0, n=4):
    s, a = 0, .5
    for k in range(n):
        s = s + a * bruit(x, y, g + k * 7)
        x, y, a = x * 2.07 + 13.1, y * 2.07 + 5.3, a * .5
    return s / (1 - .5 ** n)


def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


print('relief…', flush=True)
NIV = [grille(13, 6200, 14), grille(12, 17000, 30), grille(11, 50000, 90)]
# creux et crêtes (écart à la moyenne des 250 m environ) : ravins sombres, arêtes claires
for G in NIV:
    G['creux'] = {'g': G['g'] - flou(G['g'], max(1.2, 220 / G['pas'])), 'demi': G['demi'], 'pas': G['pas'], 'n': G['n']}
    G['large'] = {'g': G['g'] - flou(G['g'], max(2.5, 800 / G['pas'])) if G['pas'] < 60 else G['g'] * 0, 'demi': G['demi'], 'pas': G['pas'], 'n': G['n']}
CREUX = [G['creux'] for G in NIV]
LARGE = [G['large'] for G in NIV]

# ---------- occupation du sol ----------
# 0 prairie 1 champ 2 lande/buissons 3 rocher nu 4 forêt 5 ville et villages 6 marais
LC_DEMI, LC_PAS = 24000, 24
LC_N = int(2 * LC_DEMI / LC_PAS)
occ = np.zeros((LC_N, LC_N), np.uint8)
if LC:
    import pyarrow.parquet as pq, shapely
    t = pq.read_table(LC)
    sub = t.column('subtype').to_pylist()
    geo = shapely.from_wkb(t.column('geometry').to_pylist())
    car = t.column('cartography').to_pylist()
    zone = shapely.box(LON - LC_DEMI / KX, LAT - LC_DEMI / KZ, LON + LC_DEMI / KX, LAT + LC_DEMI / KZ)
    im = Image.new('L', (LC_N, LC_N), 0)
    for nom, code in (('crop', 1), ('shrub', 2), ('barren', 3), ('forest', 4), ('urban', 5), ('wetland', 6)):
        mq = Image.new('L', (LC_N, LC_N), 0)
        d = ImageDraw.Draw(mq)
        for s, g, c in zip(sub, geo, car):
            if s != nom or (c or {}).get('min_zoom', 8) < 8:
                continue
            g = shapely.make_valid(g).intersection(zone)
            for p in getattr(g, 'geoms', [g]):
                if p.geom_type != 'Polygon' or p.is_empty:
                    continue
                def pix(r):
                    a = np.asarray(r.coords)
                    x = ((a[:, 0] - LON) * KX + LC_DEMI) / LC_PAS
                    y = ((a[:, 1] - LAT) * KZ + LC_DEMI) / LC_PAS
                    return list(zip(x.tolist(), y.tolist()))
                d.polygon(pix(p.exterior), fill=255)
                for trou in p.interiors:
                    d.polygon(pix(trou), fill=0)
        im.paste(code, mask=mq)
        print(' ', nom, round(np.asarray(mq).mean() / 255 * 100, 1), '%', flush=True)
    occ = np.asarray(im).copy()


def occupation(e, nd):
    i = ((e + LC_DEMI) / LC_PAS).astype(np.int32)
    j = ((nd + LC_DEMI) / LC_PAS).astype(np.int32)
    dehors = (i < 0) | (j < 0) | (i >= LC_N) | (j >= LC_N)
    r = occ[np.clip(j, 0, LC_N - 1), np.clip(i, 0, LC_N - 1)]
    r = np.where(dehors, 255, r)
    return r


# ---------- lancer de rayons ----------
d = [D_MIN]
while d[-1] < D_MAX:
    d.append(d[-1] + max(9, d[-1] * .0036))
d = np.array(d, np.float64)
Wn, Hn = W * SUR, HT * SUR
az = (np.arange(Wn) + .5) / Wn * 2 * math.pi  # 0 = nord, sens horaire


def classe(E, N):
    """occupation du sol, contours brouillés pour qu'ils ne se lisent pas comme des polygones"""
    return occupation(E + (fbm(E / 180, N / 180, 11) - .5) * 190, N + (fbm(E / 180, N / 180, 23) - .5) * 190)


MAILLE_MAISON = 13


def dessus(E, N, dist):
    """ce qui dépasse du sol : houppiers des bois, toits des villages (de près seulement)"""
    h = np.zeros(E.shape, np.float32)
    pres = dist < 9000
    x, y = E[pres], N[pres]
    cl = classe(x, y)
    k = (1 - lisse(5000, 9000, dist[pres])).astype(np.float32)
    bosquet = (cl == 4) | ((cl == 2) & (bruit(x / 55, y / 55, 131) > .62)) | ((cl <= 1) & (bruit(x / 70, y / 70, 133) > .78))
    arbre = (6 + 13 * bruit(x / 12, y / 12, 135) + 7 * bruit(x / 47, y / 47, 137)) * bosquet
    i, j = np.floor(x / MAILLE_MAISON), np.floor(y / MAILLE_MAISON)
    maison = ((cl == 5) & (h2(i.astype(np.int64), j.astype(np.int64), 91) < .26)) * 8.
    h[pres] = np.maximum(arbre, maison) * k
    return h


def angles(a):
    """hauteur apparente (radians) de chaque échantillon le long des azimuts a"""
    e = np.sin(a)[:, None] * d[None, :]
    nd = np.cos(a)[:, None] * d[None, :]
    e, nd = e.astype(np.float32), nd.astype(np.float32)
    h = (hauteur(NIV, e, nd) + dessus(e, nd, np.broadcast_to(d.astype(np.float32), e.shape))).astype(np.float64)
    app = (h - H_OBS) * EX - d * d / (2 * R_TERRE)
    return np.arctan2(app, d)


print('horizon…', flush=True)
maxi = np.concatenate([np.maximum.accumulate(angles(az[i:i + 256]), 1) for i in range(0, Wn, 256)])
ligne = maxi[:, -1]
EL1 = float(ligne.max()) + math.radians(.35)
print('hauteur maximale de l\'horizon %.1f°' % math.degrees(ligne.max()))
els = EL0 + (np.arange(Hn) + .5) / Hn * (EL1 - EL0)  # ligne 0 = en bas

dist = np.zeros((Hn, Wn), np.float32)
ciel = np.zeros((Hn, Wn), bool)
for c in range(Wn):
    m = maxi[c]
    k = np.searchsorted(m, els)
    ciel[:, c] = k >= len(d)
    k = np.clip(k, 1, len(d) - 1)
    m0, m1 = m[k - 1], m[k]
    t = np.clip((els - m0) / np.maximum(m1 - m0, 1e-9), 0, 1)
    dist[:, c] = d[k - 1] + (d[k] - d[k - 1]) * t
del maxi

# ---------- matières ----------
sel = ~ciel
rr, cc = np.nonzero(sel)
dd = dist[rr, cc].astype(np.float32)
aa = az[cc].astype(np.float32)
E, N = np.sin(aa) * dd, np.cos(aa) * dd
print('matières : %d points' % len(dd), flush=True)


def par_paquets(f, *a, pas=1 << 20):
    n = len(a[0])
    morceaux = [f(*[x[i:i + pas] for x in a]) for i in range(0, n, pas)]
    return [np.concatenate(m) for m in zip(*morceaux)] if isinstance(morceaux[0], tuple) else np.concatenate(morceaux)


def terrain(E, N, dd):
    h = hauteur(NIV, E, N)
    e = np.clip(dd * .0016, 16, 110)  # pas du gradient selon la taille d'un pixel à cette distance
    ge = (hauteur(NIV, E + e, N) - hauteur(NIV, E - e, N)) / (2 * e)
    gn = (hauteur(NIV, E, N + e) - hauteur(NIV, E, N - e)) / (2 * e)
    return h, ge, gn, hauteur(CREUX, E, N), hauteur(LARGE, E, N)


h, ge, gn, creux, large = par_paquets(terrain, E, N, dd)
pente = np.degrees(np.arctan(np.hypot(ge, gn)))
pix = dd * (2 * math.pi / W)  # largeur au sol d'un pixel de l'image finale


def grain(taille, g=0, x=None, y=None):
    """bruit centré (-1..1) à l'échelle donnée en mètres ; s'efface quand l'échelle passe sous le pixel"""
    x = E if x is None else x
    y = N if y is None else y
    k = np.clip(taille / (pix * 1.4) - .35, 0, 1)
    return (bruit(x / taille, y / taille, g) * 2 - 1) * k


cl = classe(E, N)
nord = np.clip(gn * 1.4, -1, 1)  # >0 : le terrain monte vers le nord, le versant regarde le sud
versant_nord = lisse(0, .8, -nord)
sans = cl == 255
cl = np.where(sans, np.where((h > 360) & (pente > 9) & (h < 1650), 4, 0), cl)


def C(r, g, b):
    return np.array([r, g, b], np.float32)


def meler(a, b, t):
    return a + (b - a) * t[:, None]


def teinte(c, n=None):
    return np.broadcast_to(c, (len(h), 3)).copy() if n is None else n


gros = fbm(E / 900, N / 900, 3)
moyen = fbm(E / 260, N / 260, 5)
# prairies et alpages
alb = meler(teinte(C(102, 112, 66)), teinte(C(128, 128, 82)), lisse(.35, .75, moyen))
alb = meler(alb, teinte(C(132, 128, 86)), lisse(1350, 1900, h + gros * 250))
# champs : parcelles
ce, cn = np.floor((E + N * .35 + fbm(E / 500, N / 500, 41) * 130) / 170), np.floor((N - E * .35) / 120)
p = h2(ce.astype(np.int64), cn.astype(np.int64), 77)
parc = np.where(p[:, None] < .3, C(150, 142, 82), np.where(p[:, None] < .55, C(92, 118, 52), np.where(p[:, None] < .8, C(122, 134, 66), C(134, 108, 76))))
alb = np.where((cl == 1)[:, None], parc, alb)
# landes, buissons, éboulis végétalisés
lande = meler(teinte(C(92, 102, 58)), teinte(C(124, 118, 82)), lisse(.4, .7, fbm(E / 90, N / 90, 9)))
alb = np.where((cl == 2)[:, None], lande, alb)
alb = np.where((cl == 6)[:, None], C(96, 108, 70), alb)
alb = np.where((cl == 3)[:, None], C(146, 140, 128), alb)
# forêts : feuillus en bas, résineux plus haut et sur les versants nord ; houppiers en grain
foret = (cl == 4) | ((cl == 2) & (moyen > .56) & (h < 1750)) | ((cl <= 1) & (bruit(E / 70, N / 70, 133) > .78))
resineux = lisse(.42, .62, fbm(E / 420, N / 420, 15) + (h - 950) / 1300 + versant_nord * .22 - .1)
feuillu = meler(teinte(C(52, 68, 38)), teinte(C(76, 88, 48)), lisse(.4, .68, fbm(E / 150, N / 150, 17)))
bois = meler(feuillu, teinte(C(28, 48, 36)), resineux)
houppier = grain(9, 29) * .5 + grain(17, 31) * .6 + grain(42, 37) * .55
bois = bois * (1 + houppier * .36)[:, None]
alb = np.where(foret[:, None], bois, alb)
# haute altitude : l'herbe cède au rocher et aux éboulis
mineral = lisse(1900, 2450, h + gros * 320 + (pente - 30) * 14)
alb = meler(alb, teinte(C(134, 128, 118)), mineral)
# villages et faubourgs : toits et murs en pointillé, jardins entre
urbain = cl == 5
ui, uj = np.floor(E / MAILLE_MAISON), np.floor(N / MAILLE_MAISON)
q = h2(ui.astype(np.int64), uj.astype(np.int64), 91)
kp = np.clip(MAILLE_MAISON / (pix * 1.2) - .3, 0, 1)
jardin = meler(teinte(C(80, 90, 56)), teinte(C(118, 114, 94)), lisse(.4, .72, fbm(E / 70, N / 70, 93)))
toit = np.where(q[:, None] < .14, C(136, 92, 76), np.where(q[:, None] < .19, C(164, 156, 142), C(100, 100, 108)))
village = np.where((q < .26)[:, None], toit, jardin)
village = village * kp[:, None] + meler(jardin, teinte(C(142, 124, 108)), lisse(.5, .8, bruit(E / 60, N / 60, 94))) * (1 - kp)[:, None]
alb = np.where(urbain[:, None], village, alb)
# falaises calcaires : forte pente, bancs horizontaux, coulures verticales, vires boisées
le = E + grain(60, 51) * 30
roc = lisse(41, 47, pente + grain(75, 53) * 3 + grain(240, 57) * 2.5 + (h > 1100) * 3) * lisse(520, 820, h + gros * 200)
roc = np.maximum(roc, lisse(47, 55, pente))  # les escarpements bas aussi
strate = bruit((h + fbm(E / 700, N / 700, 61) * 120) / 27, E / 2600, 63)
coul = bruit(le / 34 + N / 61, h / 260, 65)
calc = meler(teinte(C(132, 126, 115)), teinte(C(170, 162, 148)), lisse(.5, .85, strate))
calc = meler(calc, teinte(C(86, 84, 82)), lisse(.52, .88, coul) * .8)
calc = meler(calc, teinte(C(164, 140, 110)), lisse(.6, .9, fbm(E / 210, h / 130, 67)) * .55)
calc = calc * (1 - .26 * lisse(.62, .9, bruit(h / 11, E / 900, 69)))[:, None]
# fissures et piliers : des verticales serrées, à l'échelle du pixel
calc = calc * (1 + grain(23, 70, le + N * .6, h * .18) * .2 + grain(9, 72, le + N * .6, h * .3) * .1)[:, None]
vire = lisse(.68, .84, bruit((h + grain(130, 71) * 25) / 46, (E + N) / 500, 73)) * lisse(60, 50, pente) * (h < 1800)
calc = meler(calc, teinte(C(74, 88, 48)), vire)
alb = meler(alb, calc, roc)
# éboulis au pied des falaises
ebouli = lisse(33, 38, pente) * (1 - roc) * lisse(1000, 1500, h) * lisse(.5, .72, fbm(E / 120, N / 300, 75))
alb = meler(alb, teinte(C(158, 150, 132)), ebouli)
# le lac du Bourget (231,5 m)
lac = (np.abs(h - 231.6) < 1.6) & (pente < .6) & (N > 4500)
alb = np.where(lac[:, None], C(74, 112, 132), alb)
# neige : Belledonne et les sommets au-dessus de 2 100 m, plus tôt dans les creux et sur les versants nord
seuil = 2120 + (fbm(E / 600, N / 600, 81) - .5) * 420 - versant_nord * 160 + np.clip(creux, -60, 60) * 3.2
neige = lisse(-60, 90, h - seuil) * lisse(57, 44, pente + grain(110, 83) * 8)
neige = np.maximum(neige, lisse(2550, 2800, h) * .8 * lisse(68, 55, pente))
alb = meler(alb, teinte(C(232, 238, 246)), neige)
# modelé : ravins sombres, arêtes claires, grandes taches
modele = np.clip(creux / 38, -1, 1) * .17 + np.clip(large / 220, -1, 1) * .13 + (gros - .5) * .16 * (1 - neige) + grain(34, 85) * .06
alb = np.clip(alb * (1 + modele)[:, None], 0, 255)
# ce qui dépasse du sol est vu de côté : murs clairs sous les toits, ombre sous les houppiers
sur = par_paquets(lambda a, b, c: dessus(a, b, c), E, N, dd)
haut_rayon = H_OBS + (np.tan(els[rr].astype(np.float32)) * dd + dd * dd / (2 * R_TERRE)) / EX
flanc = np.clip((h + sur - haut_rayon) / np.maximum(sur, 1), 0, 1) * (sur > 1) * np.clip(9 / (pix * 1.5), 0, 1)
murs = (urbain & (q < .26))
mur = meler(teinte(C(188, 176, 156)), teinte(C(150, 132, 110)), (h2(ui.astype(np.int64), uj.astype(np.int64), 93) > .6) * 1.)
fenetre = ((np.floor((E + N) / 2.6) % 2 == 0) & (flanc > .3) & (flanc < .75))
mur = np.where(fenetre[:, None], mur * .55, mur)
alb = np.where((murs & (flanc > .12))[:, None], mur, alb)
alb = np.where((~murs)[:, None], alb * (1 - .34 * lisse(.25, .9, flanc))[:, None], alb)
# normale (est, haut, sud), avec le grain du rocher et des houppiers
amp = roc * .75 + foret * (1 - roc) * .32 + .08
ge2 = ge * EX + (grain(46, 101) * .9 + grain(19, 103) * .6) * amp
gn2 = gn * EX + (grain(46, 105) * .9 + grain(19, 107) * .6) * amp
nl = np.sqrt(ge2 * ge2 + gn2 * gn2 + 1)
nx, nz = -ge2 / nl, gn2 / nl
# lumières des villages, la nuit : de près, quelques fenêtres et des réverbères ; de loin, un semis de points
def point(maille, graine, proba, rayon):
    a, b = np.floor(E / maille), np.floor(N / maille)
    ai, bi = a.astype(np.int64), b.astype(np.int64)
    x = E / maille - a - .2 - .6 * h2(ai, bi, graine + 1)
    y = N / maille - b - .2 - .6 * h2(ai, bi, graine + 2)
    return (h2(ai, bi, graine) < proba) & (np.hypot(x, y) * maille < np.maximum(rayon, pix * .8))


fen = murs & (h2(ui.astype(np.int64), uj.astype(np.int64), 95) < .4) & (flanc > .3) & (flanc < .7) & (np.floor((E + N) / 3.1) % 2 == 0)
proche = np.clip((26 - pix) / 20, 0, 1)
lum = (urbain * point(30, 201, .45, 1.6) + fen * .75) * proche
lum += urbain * (bruit(E / 90, N / 90, 97) > .74) * np.clip(bruit(E / 31, N / 31, 98) * 2.2 - .8, 0, 1) * (1 - proche)
# quelques fermes isolées dans les champs et les prairies basses
lum += ((cl <= 1) & (h < 900)) * point(140, 211, .045, 2.2)

# ---------- ombres portées du matin et du soir (soleils du jeu, render.js) ----------
print('ombres…', flush=True)
pas_o = np.concatenate([np.arange(45, 700, 55), 700 * 1.17 ** np.arange(0, 17)]).astype(np.float32)


def ombre(sx, sy, sz):
    l = math.hypot(sx, sz)
    ue, un, tg = sx / l, -sz / l, sy / l

    def f(E, N, h):
        exces = np.full(len(E), -1e9, np.float32)
        for t in pas_o:
            x = hauteur(NIV, E + ue * t, N + un * t)
            exces = np.maximum(exces, ((x - h) * EX - t * tg - 14) / (25 + t * .012))
        return np.clip(1 - exces, 0, 1).astype(np.float32)
    return par_paquets(f, E, N, h)


oam = ombre(1.1, .25, .65)
opm = ombre(-.7, .25, .65)

# ---------- images ----------


def image(vals):
    """valeurs des points visibles -> image finale ; le ciel reprend le haut du terrain de sa colonne"""
    k = vals.shape[1]
    a = np.zeros((Hn, Wn, k), np.float32)
    a[rr, cc] = vals
    haut = np.where(ciel.any(0), np.argmax(ciel, 0), Hn)  # première ligne de ciel de chaque colonne
    for c in range(Wn):
        t = haut[c]
        if 0 < t < Hn:
            a[t:, c] = a[max(0, t - 2):t, c].mean(0)
        elif t == 0:
            a[:, c] = a[:, c - 1]
    # réduction : moyenne des sous-pixels qui voient du terrain
    m = sel.astype(np.float32)
    m = m.reshape(HT, SUR, W, SUR).sum((1, 3))
    b = (a * sel[..., None]).reshape(HT, SUR, W, SUR, k).sum((1, 3)) / np.maximum(m, 1)[..., None]
    tout = a.reshape(HT, SUR, W, SUR, k).mean((1, 3))
    b = np.where(m[..., None] > 0, b, tout)
    return b[::-1]  # ligne 0 de l'image = en haut


def enregistrer(nom, a, q):
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(os.path.join(ICI, 'assets', nom), quality=q, subsampling=0, optimize=True)
    print(nom, os.path.getsize(os.path.join(ICI, 'assets', nom)) // 1024, 'Ko')


print('images…', flush=True)
enregistrer('mont_alb.jpg', image(alb.astype(np.float32)), 84)
enregistrer('mont_nor.jpg', image(np.stack([nx * 127.5 + 127.5, nz * 127.5 + 127.5, np.sqrt(np.clip(dd / D_MAX, 0, 1)) * 255], 1).astype(np.float32)), 88)
enregistrer('mont_omb.jpg', image(np.stack([oam * 255, opm * 255, np.clip(lum, 0, 1).astype(np.float32) * 255], 1).astype(np.float32)), 82)

# ---------- maillage : par colonne, du bas jusqu'à la ligne d'horizon, chaque sommet à sa distance ----------
NC = 1440
PARTS = [0, .2, .4, .56, .7, .82, .91, 1.]
sky = ligne.reshape(NC, -1) if Wn % NC == 0 else None
a2 = np.arange(NC) / NC * 2 * math.pi
m2 = np.maximum.accumulate(angles(a2), 1)
# horizon d'une colonne : le plus haut des azimuts voisins de l'image (aucun sommet rogné)
hz = np.empty(NC)
for i in range(NC):
    c0, c1 = int(math.floor((i - .5) * Wn / NC)), int(math.ceil((i + .5) * Wn / NC))
    v = ligne[np.arange(c0, c1) % Wn]
    hz[i] = max(m2[i, -1], v.mean())
elm, dm = np.zeros(NC), np.zeros((NC, len(PARTS)))
for i in range(NC):
    haut = max(hz[i], EL0 + .002)
    elm[i] = haut
    for k, f in enumerate(PARTS):
        el = min(EL0 + (haut - EL0) * f, m2[i, -1]) - 1e-4  # au sommet : la distance de la crête elle-même
        dm[i, k] = d[int(np.searchsorted(m2[i], el))]


def b64(a):
    return base64.b64encode(np.asarray(a, '<u2').tobytes()).decode()


# la Croix du Nivolet : sur le rebord sud du plateau, au-dessus de la falaise vue de la ville
def croix():
    v = np.linspace(-1, 1, 61)
    la, lo = 45.6134, 5.9668  # la croix, au bord du plateau
    ee = (lo - LON) * KX + v[None, :] * 280 + 0 * v[:, None]
    nn = (la - LAT) * KZ + v[:, None] * 280 + 0 * v[None, :]
    h = hauteur(NIV, ee.astype(np.float32), nn.astype(np.float32))
    rr_ = np.hypot(ee, nn)
    el = np.arctan(((h - H_OBS) * EX - rr_ * rr_ / (2 * R_TERRE)) / rr_)
    # le point le plus haut à l'œil dans cette fenêtre
    j, i = np.unravel_index(np.argmax(el), el.shape)
    a = math.atan2(ee[j, i], nn[j, i]) % (2 * math.pi)
    c = int(a / (2 * math.pi) * Wn)
    v = float(ligne[c])
    print('croix : azimut %.1f°, distance %d m, altitude %d m, hauteur apparente %.2f° (horizon %.2f°)' % (math.degrees(a), rr_[j, i], h[j, i], math.degrees(el[j, i]), math.degrees(v)))
    return [round(a, 5), round(v, 5), int(rr_[j, i])]


meta = {'el0': round(EL0, 6), 'el1': round(EL1, 6), 'dmax': D_MAX, 'nc': NC, 'parts': PARTS, 'croix': croix(),
        'h': b64(np.round((elm - EL0) / (EL1 - EL0) * 65535)), 'd': b64(np.round(dm.ravel() / D_MAX * 65535))}
with open(os.path.join(ICI, 'assets', 'mont.js'), 'w') as f:
    f.write('/* Les montagnes vues de Chambéry, produites par tools/montagnes.py : ne pas modifier à la main.\n'
            '   Relief : Terrain Tiles (AWS Open Data, Mapzen). Occupation du sol : Overture Maps Foundation, d\'après\n'
            '   ESA WorldCover (© ESA WorldCover project, contient des données Copernicus Sentinel modifiées), CC BY 4.0. */\n')
    f.write('G.MONT=' + json.dumps(meta, separators=(',', ':')) + ';\n')
print('écrit')
