"""Fabrique assets/chambery.js à partir du vrai centre de Chambéry.

Données : Overture Maps (seau officiel s3://overturemaps-us-west-2), « © contributeurs OpenStreetMap,
Overture Maps Foundation », licence ODbL ; le fichier produit, qui en dérive, est lui aussi sous ODbL.
Relief : tuiles terrarium « Terrain Tiles » (AWS Open Data).

Usage : python -I tools/chambery.py DOSSIER_GEOJSON DOSSIER_TUILES_TERRARIUM
  DOSSIER_GEOJSON : building, segment, water, land_use, land, infrastructure .geojson
                    (bbox 5.908,45.556,5.934,45.574)
  DOSSIER_TUILES  : cache des tuiles {z}_{x}_{y}.png (téléchargées si absentes)
Dépendances : shapely, pillow.
"""
import io, json, math, os, random, sys, urllib.request
from collections import defaultdict
from shapely import make_valid, set_precision
from shapely.geometry import shape, box, Point, LineString, Polygon, MultiPolygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union, polygonize
from shapely import transform
from shapely.strtree import STRtree
from shapely.prepared import prep

LAT, LON, HALF, SIZE = 45.5667, 5.9205, 800, 1600
KX, KZ = 111320 * math.cos(math.radians(LAT)), 111132
SRC, TUILES = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'chambery.js')
rnd = random.Random(73000)


def projeter(g):
    return transform(g, lambda c: __import__('numpy').column_stack(((c[:, 0] - LON) * KX + HALF, HALF - (c[:, 1] - LAT) * KZ)))


def charger(nom):
    for f in json.load(open(os.path.join(SRC, nom + '.geojson')))['features']:
        yield projeter(shape(f['geometry'])), f['properties']


CARRE = box(2, 2, SIZE - 2, SIZE - 2)


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    return [p for h in getattr(g, 'geoms', []) for p in polys(h)]


def lignes(g):
    if g.is_empty:
        return []
    if g.geom_type in ('LineString', 'LinearRing'):
        return [g]
    return [p for h in getattr(g, 'geoms', []) for p in lignes(h)]


# ---------- routes et rails ----------
# 0 primaire 1 secondaire 2 tertiaire 3 résidentielle 4 desserte 5 zone de rencontre 6 piétonne 7 sentier 8 escalier
CLASSE = {'motorway': 0, 'trunk': 0, 'primary': 0, 'secondary': 1, 'tertiary': 2, 'residential': 3,
          'unclassified': 3, 'service': 4, 'unknown': 4, 'living_street': 5, 'pedestrian': 6,
          'footway': 7, 'path': 7, 'cycleway': 7, 'track': 7, 'steps': 8}
LARGEUR = [11, 9.5, 8, 6.5, 4, 5.5, 6, 2.2, 2.6]
routes, rails = [], []
for g, p in charger('segment'):
    if p.get('subtype') == 'rail':
        rails += lignes(g.intersection(CARRE))
        continue
    c = CLASSE.get(p.get('class'))
    if c is None or p.get('subclass') in ('sidewalk', 'crosswalk'):
        continue
    for l in lignes(g.intersection(CARRE)):
        routes.append((l, c, p.get('name') or ''))

batis_bruts = []
for g, p in charger('building'):
    if p.get('class') == 'roof':
        continue
    for q in polys(make_valid(g).intersection(CARRE)):
        if q.area > 16:
            batis_bruts.append((q, p))
arbre_bat = STRtree([b for b, _ in batis_bruts])


def place_libre(l):
    """distance médiane d'un axe de rue aux façades"""
    ds = []
    for k in range(1, 8):
        pt = l.interpolate(k / 8, normalized=True)
        i = arbre_bat.query_nearest(pt, max_distance=14, all_matches=False)
        ds.append(pt.distance(batis_bruts[i[0]][0]) if len(i) else 14)
    ds.sort()
    return ds[2]


# nœuds : sommets partagés entre tronçons
noeuds, ni = [], {}


def noeud(x, z):
    k = (round(x * 4), round(z * 4))
    if k not in ni:
        ni[k] = len(noeuds)
        noeuds.append((x, z))
    return ni[k]


brut = []
for l, c, nom in routes:
    w = LARGEUR[c]
    if c <= 5:
        w = max(min(w, 3.6 if c == 4 else 5.6), min(w, 2 * place_libre(l) - 1.2))
    elif c == 6:
        w = max(3.2, min(w, 2 * place_libre(l)))
    ids = [noeud(x, z) for x, z in l.coords]
    for a, b in zip(ids, ids[1:]):
        if a != b:
            brut.append((a, b, c, round(w, 1), nom))

# simplification des chaînes entre carrefours (Douglas-Peucker)
adj = defaultdict(list)
for k, (a, b, c, w, nom) in enumerate(brut):
    adj[a].append(k)
    adj[b].append(k)


def autre(k, n):
    return brut[k][1] if brut[k][0] == n else brut[k][0]


def passage(n):
    return len(adj[n]) == 2 and brut[adj[n][0]][2:4] == brut[adj[n][1]][2:4]


vus, aretes = set(), []
for depart in list(adj):
    if passage(depart):
        continue
    for k in adj[depart]:
        if k in vus:
            continue
        chaine, n = [depart], depart
        while True:
            vus.add(k)
            n = autre(k, n)
            chaine.append(n)
            if not passage(n):
                break
            k2 = [q for q in adj[n] if q != k][0]
            if k2 in vus:
                break
            k = k2
        simple = list(LineString([noeuds[i] for i in chaine]).simplify(.8).coords)
        ids = [noeud(x, z) for x, z in simple]
        _, _, c, w, nom = brut[k]
        for a, b in zip(ids, ids[1:]):
            if a != b:
                aretes.append([a, b, c, w, 0, nom])

# ronds-points : petites boucles presque circulaires, à sens unique (on tourne à gauche du centre, comme en France)
autos = [LineString([noeuds[a], noeuds[b]]) for a, b, c, *_ in aretes if c <= 3]
for face in polygonize(unary_union(autos)):
    if 80 < face.area < 3500 and 4 * math.pi * face.area / face.length ** 2 > .86:
        cx, cz = face.centroid.coords[0]
        bord = face.exterior.buffer(1)
        pb = prep(bord)
        for e in aretes:
            (ax, az), (bx, bz) = noeuds[e[0]], noeuds[e[1]]
            if e[2] <= 3 and pb.contains(LineString([(ax, az), (bx, bz)])):
                # z vers le sud : sens antihoraire vu du dessus = angle atan2(z,x) décroissant
                s = (ax - cx) * (bz - cz) - (az - cz) * (bx - cx)
                e[4] = 1
                if s > 0:
                    e[0], e[1] = e[1], e[0]

seg = lambda e: LineString([noeuds[e[0]], noeuds[e[1]]])


def bande(filtre, marge, mini=0.0):
    return unary_union([seg(e).buffer(max(mini, e[3] / 2 + marge), quad_segs=3) for e in aretes if filtre(e)])


chaussee = bande(lambda e: e[2] <= 5, 0).intersection(CARRE)
esplanades = unary_union([make_valid(g) for g, p in charger('land_use') if p.get('subtype') == 'pedestrian'])
pietonnes = unary_union([bande(lambda e: e[2] == 6, 0), esplanades]).intersection(CARRE)
trottoirs = bande(lambda e: e[2] <= 3 or e[2] == 5, 2.6).intersection(CARRE)
sentiers = bande(lambda e: e[2] >= 7, 0).intersection(CARRE)
emprise_rail = unary_union([l.buffer(2.4, quad_segs=2) for l in rails]).intersection(CARRE)

eaux = []
for g, p in charger('water'):
    sc, nom = p.get('subtype'), p.get('name') or ''
    if p.get('class') in ('swimming_pool',) or sc == 'human_made':
        continue
    if g.geom_type.endswith('Polygon'):
        eaux.append(make_valid(g))
    elif g.geom_type == 'LineString' and sc in ('river', 'stream'):
        eaux.append(g.buffer(9.5 if 'Leysse' in nom else 2.4 if sc == 'stream' else 4, quad_segs=3))
eau = unary_union(eaux).intersection(CARRE).buffer(.01)

# ---------- repères ----------
BOIGNE = unary_union([seg(e) for e in aretes if e[5] == 'Rue de Boigne'])
ELEPHANTS = (987, 812)
CHATEAU = Polygon([(525, 930), (665, 930), (690, 1010), (690, 1115), (600, 1125), (525, 1060)])

# ---------- bâtiments ----------
couloirs = unary_union([
    bande(lambda e: e[2] <= 5, -.1, 2.0), bande(lambda e: e[2] == 6, 0, 1.8), bande(lambda e: e[2] >= 7, -.1, 1.0),
    unary_union([l.buffer(2.2, quad_segs=1) for l in rails]), eau.buffer(.6),
    Point(ELEPHANTS).buffer(15)])
pc = prep(couloirs)

SPECIAUX = [('Cathédrale', 4, 21), ('Sainte-Chapelle', 5, 24), ('Tour Trésorerie', 11, 27), ('Tour demi-ronde', 11, 24),
            ('Tour des Archives', 11, 22), ('Porterie', 5, 15), ('Aile du Midi', 5, 17), ('Préfecture de la Savoie', 5, 16),
            ('Conseil départemental', 5, 16), ('Les Halles', 6, 9), ('Théâtre Charles Dullin', 7, 16),
            ('Gare ferroviaire', 8, 11), ('Carré Curial', 9, 14), ('Hôtel de ville', 12, 15), ('Palais de justice', 12, 15),
            ('Église', 4, 15), ('Chapelle', 4, 11), ('Musée', 12, 14)]
VIEUX = Polygon([(520, 700), (880, 620), (1200, 800), (1230, 1010), (1050, 1150), (760, 1150), (520, 1000)])

batis = []  # [poly, hauteur, style, nom]
for g, p in batis_bruts:
    nom = p.get('name') or ''
    if pc.intersects(g):
        g = make_valid(g.difference(couloirs))
    for q in polys(g):
        q = q.simplify(.7)
        if q.area < 24 or not isinstance(q, Polygon):
            continue
        # les lamelles laissées par le découpage des rues sont jetées
        if q.buffer(-1.3).is_empty:
            continue
        q = Polygon(q.exterior, [r for r in q.interiors if Polygon(r).area > 30])
        c = q.representative_point()
        h, nf, cl, sub = p.get('height'), p.get('num_floors'), p.get('class'), p.get('subtype')
        style = 1
        if VIEUX.contains(c):
            style = 0
        if cl in ('detached', 'house') or (not h and not nf and q.area < 160 and not VIEUX.contains(c)):
            style = 2
        if cl in ('industrial', 'warehouse', 'retail', 'hangar') or (sub == 'commercial' and q.area > 1500):
            style = 3 if style != 0 else 0
        if cl in ('garage', 'garages', 'shed', 'carport', 'service', 'hut'):
            style = 10
        if cl in ('church', 'chapel', 'cathedral'):
            style = 4
        if not h:
            if nf:
                h = nf * 3.1 + .8
            elif style == 10:
                h = 3
            elif style == 2:
                h = rnd.choice((5.8, 6.4, 7.2))
            elif style == 0:
                h = rnd.choice((10.4, 12.6, 13.4, 15.2))
            elif style == 3:
                h = 7.5
            else:
                h = rnd.choice((9.4, 9.4, 12.4, 15.4)) if q.area > 250 else 7.6
        for cle, s, hh in SPECIAUX:
            if cle in nom:
                style, h = s, hh
                break
        if CHATEAU.contains(c) and style in (0, 1, 2, 3):
            style, h = 5, max(14, min(h, 18))
        batis.append([q, min(float(h), 34), style, nom])

arbre2 = STRtree([b[0] for b in batis])


def bati_en(x, z, r=0.0):
    pt = Point(x, z)
    return any(batis[i][0].distance(pt) <= r for i in arbre2.query(pt.buffer(r + .01)))


# ---------- lieux du jeu ----------
LIBRES = []  # rectangles à dégager


def rect_libre(cx, cz, w, d, rue=True):
    """cherche, en spirale autour d'un point, un rectangle sans bâtiment ni chaussée"""
    for r in range(0, 200, 4):
        for k in range(max(1, r // 2)):
            a = k / max(1, r // 2) * 2 * math.pi
            x, z = cx + r * math.cos(a), cz + r * math.sin(a)
            rc = box(x - w / 2, z - d / 2, x + w / 2, z + d / 2)
            if rc.intersects(chaussee) or rc.intersects(eau) or rc.intersects(emprise_rail) or any(rc.intersects(o) for o in LIBRES):
                continue
            if rue and len(arbre2.query(rc, predicate='intersects')):
                continue
            LIBRES.append(rc)
            return x, z
    raise SystemExit('pas de place libre vers %d,%d' % (cx, cz))


ouverts = {
    'basket': rect_libre(1180, 1360, 24, 18), 'kart': rect_libre(330, 1010, 56, 40),
    'lot': rect_libre(1330, 420, 22, 18), 'belvedere': rect_libre(1085, 400, 14, 14),
}

# façades utilisables comme portes : (milieu, normale, longueur, indice du bâtiment)
facades = []
marchable = None
for i, (q, h, style, nom) in enumerate(batis):
    if style not in (0, 1, 2, 3) or h < 4.5:
        continue
    q = orient(q, 1.0)
    batis[i][0] = q
    pts = list(q.exterior.coords)
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        l = math.hypot(bx - ax, bz - az)
        if l < 6:
            continue
        # orient(+1) dans le plan (x,z) : la normale sortante est (dz,-dx)
        nx, nz = (bz - az) / l, -(bx - ax) / l
        mx, mz = (ax + bx) / 2, (az + bz) / 2
        if any(bati_en(mx + nx * d + t * -nz, mz + nz * d + t * nx) for d in (1.2, 3, 5) for t in (-2, 0, 2)):
            continue
        devant = Point(mx + nx * 4, mz + nz * 4)
        if eau.distance(devant) < 3 or emprise_rail.distance(devant) < 3:
            continue
        rue = min(chaussee.distance(devant), pietonnes.distance(devant), trottoirs.distance(devant))
        if rue > 4:
            continue
        facades.append((mx, mz, nx, nz, l, i))

CIBLES = {  # identifiant -> point visé sur le plan (mètres, nord en haut)
    'chezzo': (905, 880), 'studio': (665, 965), 'epicerie': (905, 990), 'armurerie': (560, 790), 'dart': (975, 1095),
    'pizza': (860, 940), 'banque': (1010, 770), 'kross': (600, 330), 'bijou': (835, 975), 'musee': (975, 920),
    'loft': (720, 700), 'penthouse': (1010, 690), 'arcade': (770, 885), 'club': (1125, 735), 'police': (640, 610),
    'hopital': (210, 1150), 'taxi': (700, 420), 'zip': (380, 440), 'concess': (270, 560), 'kebab': (1110, 690),
    'qg': (1190, 1010), 'entrepot': (240, 200), 'marina': (1370, 700), 'contrebande': (1500, 780), 'villa': (1380, 1180),
    # commerces sans marque de l'habillage
    'momo': (1040, 1070),
}
prises, lieux = [], {}
boutiques = {}
for ident, (tx, tz) in CIBLES.items():
    def note(f):
        d = math.hypot(f[0] - tx, f[1] - tz)
        return d + (30 if f[4] < 9 else 0)
    for f in sorted(facades, key=note):
        if f[5] in prises:
            continue
        x, z = f[0] + f[2] * 2.3, f[1] + f[3] * 2.3
        if any(math.hypot(x - o['x'], z - o['z']) < 22 for o in lieux.values()):
            continue
        prises.append(f[5])
        lieux[ident] = dict(x=x, z=z, nx=f[2], nz=f[3], mx=f[0], mz=f[1], l=min(f[4], 14))
        boutiques[ident] = f[5]
        break
for ident, hh in (('kross', 46), ('penthouse', 24), ('banque', 17)):
    b = batis[boutiques[ident]]
    b[1] = max(b[1], hh)
    if ident == 'kross':
        b[2] = 13
for ident, (x, z) in ouverts.items():
    lieux[ident] = dict(x=x, z=z, nx=0, nz=1, mx=x, mz=z - 4, l=12)

# espace libre et graphe des rues : points de mission
solide = unary_union([b[0] for b in batis])
psol = prep(solide.buffer(.7))
peau = prep(eau.difference(unary_union([chaussee, trottoirs, pietonnes, sentiers])).buffer(.7))

# plus grande composante du réseau (rues + piétonnes)
voisins = defaultdict(set)
for a, b, c, *_ in aretes:
    if c <= 6:
        voisins[a].add(b)
        voisins[b].add(a)
comps, vu = [], set()
for n in voisins:
    if n in vu:
        continue
    pile, comp = [n], []
    vu.add(n)
    while pile:
        u = pile.pop()
        comp.append(u)
        for v in voisins[u]:
            if v not in vu:
                vu.add(v)
                pile.append(v)
    comps.append(comp)
principale = set(max(comps, key=len))


def liste_axes(classes):
    return [(e, seg(e)) for e in aretes if e[2] in classes and e[0] in principale and e[1] in principale]


AUTOS = liste_axes({0, 1, 2, 3, 4, 5, 6})


def rue(x, z):
    """point de la chaussée le plus proche"""
    pt = Point(x, z)
    e, l = min(AUTOS, key=lambda t: t[1].distance(pt))
    p = l.interpolate(l.project(pt))
    return [round(p.x, 1), round(p.y, 1)]


def libre(x, z):
    return 8 < x < SIZE - 8 and 8 < z < SIZE - 8 and not psol.intersects(Point(x, z)) and not peau.intersects(Point(x, z))


def pied(x, z):
    """point libre le plus proche, à pied, d'une rue"""
    for r in range(0, 60):
        for k in range(max(1, r * 3)):
            a = k / max(1, r * 3) * 2 * math.pi
            px, pz = x + r * math.cos(a), z + r * math.sin(a)
            if libre(px, pz):
                return [round(px, 1), round(pz, 1)]
    raise SystemExit('pas de point libre vers %d,%d' % (x, z))


def le_long(nom_ou_pts, n, pas=14):
    """n points espacés le long d'un trajet de rue, côté trottoir"""
    l = LineString(nom_ou_pts)
    return [pied(*rue(*l.interpolate(min(l.length, i * pas)).coords[0])) for i in range(n)]


def quai(x, z):
    """point d'eau navigable près d'un lieu, et point de quai"""
    large = eau.buffer(-5)
    pt = Point(x, z)
    q = large.boundary.interpolate(large.boundary.project(pt)) if not large.contains(pt) else pt
    c = large.buffer(-1.5)
    q = c.boundary.interpolate(c.boundary.project(q)) if not c.is_empty and not c.contains(q) else q
    return [round(q.x, 1), round(q.y, 1)]


leysse = lambda x, z: quai(x, z)
gare = pied(762, 410)
lieux['gare'] = dict(x=gare[0], z=gare[1], nx=0, nz=1, mx=gare[0], mz=gare[1] - 3, l=8)
pos = lambda i: (lieux[i]['x'], lieux[i]['z'])

PT = {
    'depart': gare,
    'yaourts': le_long([pos('epicerie'), (880, 955), (940, 905), (990, 850)], 11, 13),
    'huissier': rue(pos('qg')[0] - 60, pos('qg')[1] - 90),
    'varga_de': rue(pos('banque')[0], pos('banque')[1] + 6), 'sami_vers': rue(1160, 1250),
    'momo': pied(*pos('momo')),
    'camionnette_de': rue(700, 640), 'camionnette_vers': rue(1180, 930),
    'scorpions': pied(330, 250),
    'caisses': [leysse(1520, 750), leysse(1270, 735), leysse(1000, 660)],
    'benali': rue(1010, 1085), 'cartons': le_long([(995, 1085), (1050, 1070)], 6, 8),
    'perruques': le_long([(pos('musee')[0] - 25, pos('musee')[1]), (pos('musee')[0] + 30, pos('musee')[1])], 3, 24),
    'fuite': rue(pos('bijou')[0] + 90, pos('bijou')[1] - 20),
    'malik_de': rue(*pos('qg')), 'malik_vers': rue(pos('banque')[0] - 20, pos('banque')[1]),
    'varga_fuit': rue(700, 560), 'varga_vers': rue(1480, 780),
    'lampions': le_long([(pos('basket')[0] - 60, pos('basket')[1] - 30), (pos('basket')[0] + 10, pos('basket')[1] - 20)], 6, 12),
    'peche': [leysse(x, z) for x, z in ((1560, 750), (1400, 742), (1180, 712), (980, 648), (860, 590), (700, 440))],
    'filatures': [rue(560, 700), rue(1180, 930), rue(1250, 620), rue(420, 1150)],
    'bagarres': [pied(330, 250), pied(1420, 690), pied(200, 620), pied(1330, 1230), pied(520, 450)],
    # secrets : 12 puces dorées, canard, soucoupe, bouteille
    'puces': [pied(*p) for p in ((1085, 405), (1275, 190), (330, 1300), (1480, 1010), (1000, 1420), (560, 1500),
                                 (1500, 1450), (500, 430), (640, 1045), (1075, 1185), (990, 830), (150, 300))],
    'canard': leysse(1585, 752), 'ovni': pied(1085, 392), 'bouteille': leysse(880, 600),
    # missions propres à Chambéry
    'allees': le_long([(830, 975), (905, 925), (870, 870), (795, 905), (760, 970), (850, 1040)], 9, 38),
    'elephants': pied(987, 832), 'halles': pied(*rue(690, 850)), 'primeur': rue(420, 560),
    'chateau': pied(633, 1040), 'saintleger': rue(905, 975), 'boigne': pied(880, 905),
    'curial': pied(*rue(1060, 1130)), 'verney': pied(590, 455),
    'notable_de': rue(1000, 800), 'notable_vers': rue(650, 1100),
    'quais': [leysse(1400, 742), leysse(1100, 690), leysse(880, 600), leysse(640, 330), leysse(1550, 750)],
}
PT['garage'] = {
    'zig': rue(pos('chezzo')[0] + 5, pos('chezzo')[1] + 5), 'puce': rue(gare[0] - 20, gare[1] + 12),
    'tanto': rue(pos('qg')[0] + 8, pos('qg')[1] + 6),
    'bateaux': [leysse(1500, 752), leysse(1300, 737), leysse(1360, 741), leysse(890, 605), leysse(700, 440)],
}
for k in ('marina', 'contrebande'):
    lieux[k]['eau'] = leysse(lieux[k]['x'], lieux[k]['z'])

# ---------- arcades de la rue de Boigne ----------
arcades = {}  # indice bâtiment -> (rez-de-chaussée en retrait, piliers)
if not BOIGNE.is_empty:
    for i, (q, h, style, nom) in enumerate(batis):
        if q.distance(BOIGNE) > 9 or h < 7 or i in boutiques.values():
            continue
        q = orient(q, 1.0)
        batis[i][0] = q
        d = q.distance(BOIGNE)
        retrait = polys(q.difference(BOIGNE.buffer(d + 2.8, quad_segs=2)))
        if not retrait or sum(r.area for r in retrait) < q.area * .35:
            continue
        piliers = []
        pts = list(q.exterior.coords)
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            l = math.hypot(bx - ax, bz - az)
            if l < 2.5 or BOIGNE.distance(Point((ax + bx) / 2, (az + bz) / 2)) > d + 1.2:
                continue
            nx, nz = (bz - az) / l, -(bx - ax) / l
            n = max(1, round(l / 3.6))
            for k in range(n + 1):
                t = k / n
                piliers.append((ax + (bx - ax) * t - nx * .35, az + (bz - az) * t - nz * .35, math.atan2(nx, nz)))
        if piliers:
            arcades[i] = ([r.simplify(.3) for r in retrait if r.area > 8], piliers)

# ---------- sols par tuiles ----------
parcs = unary_union(
    [make_valid(g) for g, p in charger('land_use') if p.get('subtype') in ('park', 'horticulture', 'managed', 'agriculture')
     or p.get('class') in ('grass', 'playground', 'recreation_ground')] +
    [make_valid(g) for g, p in charger('land') if g.geom_type.endswith('Polygon') and p.get('subtype') in ('forest', 'shrub', 'grass', 'tree')]
).intersection(CARRE)

route_u = chaussee
pieton_u = pietonnes.difference(route_u)
trott_u = trottoirs.difference(unary_union([route_u, pieton_u]))
pris = unary_union([route_u, pieton_u, trott_u])
ouvert = unary_union([box(x - w / 2, z - d / 2, x + w / 2, z + d / 2) for (x, z), w, d in
                      ((ouverts['basket'], 24, 18), (ouverts['kart'], 56, 40))])
sentier_u = sentiers.difference(pris)
pris = unary_union([pris, sentier_u])
eau_u = eau.difference(pris)
rail_u = emprise_rail.difference(unary_union([pris, eau_u]))
herbe_u = parcs.difference(unary_union([pris, eau_u, rail_u, solide, ouvert]))
COUCHES = {2: route_u, 3: trott_u, 4: pieton_u, 5: sentier_u, 6: herbe_u, 7: rail_u, 8: eau_u}
tout = unary_union(list(COUCHES.values()))
COUCHES[1] = box(0, 0, SIZE, SIZE).difference(tout)

dm = lambda pts: [v for x, z in pts for v in (round(x * 10), round(z * 10))]


def anneaux(q):
    q = orient(q, 1.0)
    return [dm(q.exterior.coords[:-1])] + [dm(r.coords[:-1]) for r in q.interiors]


T = 200
sols = []
for j in range(SIZE // T):
    for i in range(SIZE // T):
        tuile = box(i * T, j * T, (i + 1) * T, (j + 1) * T)
        lot = []
        for code, g in COUCHES.items():
            for q in polys(set_precision(g.intersection(tuile), .1)):
                q = q.simplify(.45)
                for r in polys(q):
                    if r.area > 1.5:
                        lot.append([code] + anneaux(r))
        sols.append(lot)

# ---------- mobilier ----------
pchaussee, pbat = prep(chaussee.buffer(.5)), prep(solide.buffer(.8))


def degage(x, z, m=0):
    pt = Point(x, z)
    return 4 < x < SIZE - 4 and 4 < z < SIZE - 4 and not pbat.intersects(pt) and not pchaussee.intersects(pt) and not peau.intersects(pt) \
        and all(math.hypot(x - o['x'], z - o['z']) > 3 + m for o in lieux.values()) and not any(r.intersects(pt) for r in LIBRES)


arbres = []
for g, p in charger('land'):
    if g.geom_type == 'Point' and p.get('subtype') == 'tree' and degage(g.x, g.y):
        arbres.append((g.x, g.y))
rnd.shuffle(arbres)
arbres = arbres[:1100]
pherbe = prep(herbe_u)
occupe = defaultdict(list)
for x, z in arbres:
    occupe[(int(x // 12), int(z // 12))].append((x, z))
essais = 0
while len(arbres) < 1900 and essais < 60000:
    essais += 1
    x, z = rnd.uniform(4, SIZE - 4), rnd.uniform(4, SIZE - 4)
    if not pherbe.contains(Point(x, z)) or not degage(x, z):
        continue
    if any(math.hypot(x - a, z - b) < 7 for di in (-1, 0, 1) for dj in (-1, 0, 1) for a, b in occupe[(int(x // 12) + di, int(z // 12) + dj)]):
        continue
    occupe[(int(x // 12), int(z // 12))].append((x, z))
    arbres.append((x, z))

lampes = []
for e, l in AUTOS:
    if e[2] == 4:
        continue
    (ax, az), (bx, bz) = noeuds[e[0]], noeuds[e[1]]
    L = l.length
    if L < 5:
        continue
    ux, uz = (bx - ax) / L, (bz - az) / L
    s, cote = rnd.uniform(4, 16), rnd.choice((-1, 1))
    while s < L:
        off = e[3] / 2 + .9 if e[2] != 6 else e[3] / 2 - .4
        x, z = ax + ux * s - uz * off * cote, az + uz * s + ux * off * cote
        if (e[2] == 6 or degage(x, z)) and libre(x, z) and all(math.hypot(x - q[0], z - q[1]) > 16 for q in lampes[-60:]):
            lampes.append((x, z, math.atan2(uz * cote, -ux * cote)))
        s += 30
        cote = -cote


def cap_route(x, z, classes=(0, 1, 2, 3, 5)):
    pt = Point(x, z)
    e, l = min(((e, l) for e, l in AUTOS if e[2] in classes), key=lambda t: t[1].distance(pt))
    (ax, az), (bx, bz) = noeuds[e[0]], noeuds[e[1]]
    p = l.interpolate(l.project(pt))
    return math.atan2(bx - ax, bz - az), p, e, l.distance(pt)


passages, bancs, garees = [], [], []
for g, p in charger('infrastructure'):
    if g.geom_type == 'Point' and p.get('class') == 'crossing' and CARRE.contains(g):
        a, q, e, d = cap_route(g.x, g.y)
        if d < 4 and all(math.hypot(q.x - u, q.y - v) > 6 for u, v, *_ in passages):
            passages.append((q.x, q.y, a, e[3]))
    elif g.geom_type == 'Point' and p.get('class') == 'bench' and CARRE.contains(g) and degage(g.x, g.y, -2) and libre(g.x, g.y):
        a = cap_route(g.x, g.y, (0, 1, 2, 3, 4, 5, 6))[0]
        bancs.append((g.x, g.y, a + math.pi / 2))
    elif p.get('class') == 'parking' and g.geom_type == 'Polygon' and g.area > 120 and CARRE.contains(g):
        c = g.minimum_rotated_rectangle
        pts = list(c.exterior.coords)
        cotes = sorted((math.hypot(b[0] - a[0], b[1] - a[1]), math.atan2(b[0] - a[0], b[1] - a[1])) for a, b in zip(pts[:2], pts[1:3]))
        long_, angle = cotes[1]
        ux, uz = math.sin(angle), math.cos(angle)
        cx, cz = g.representative_point().coords[0]
        for k in range(-2, 3):
            x, z = cx + ux * k * 2.9, cz + uz * k * 2.9
            if rnd.random() < .45 and all(degage(x + dx, z + dz, 3) for dx, dz in ((0, 0), (2.4, 0), (-2.4, 0), (0, 2.4), (0, -2.4))):
                garees.append((x, z, angle + math.pi / 2))
rnd.shuffle(garees)
garees = garees[:150]

# ---------- montagnes : relief réel vu du centre ----------
from PIL import Image

TZ = 11
cache = {}


def altitude(lat, lon):
    n = 2 ** TZ
    fx = (lon + 180) / 360 * n
    fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    k = (int(fx), int(fy))
    if k not in cache:
        nom = os.path.join(TUILES, '%d_%d_%d.png' % (TZ, *k))
        if not os.path.exists(nom):
            url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % (TZ, *k)
            with urllib.request.urlopen(url, timeout=60) as r, open(nom, 'wb') as f:
                f.write(r.read())
        cache[k] = Image.open(nom).convert('RGB').load()
    r, v, b = cache[k][int((fx - k[0]) * 256), int((fy - k[1]) * 256)]
    return r * 256 + v + b / 256 - 32768


alt0 = altitude(LAT, LON)
AZ = 240
DIST = [1100, 1700, 2500, 3400, 4300, 5200, 6100, 7000, 7900, 8500, 9200, 10200, 11200, 12500, 14500, 17000, 20000, 24000, 28000, 33000]  # les trois derniers : Belledonne
monts = []
for d in DIST:
    anneau = []
    for k in range(AZ):
        a = k / AZ * 2 * math.pi  # cap : sin = est, cos = sud
        ex, sud = math.sin(a) * d, math.cos(a) * d
        anneau.append(round(altitude(LAT - sud / KZ, LON + ex / KX) - alt0))
    monts.append(anneau)


def sommet(lat, lon, rayon=900):
    """point le plus haut autour d'une position connue"""
    best = max(((altitude(lat + i * rayon / 8 / KZ, lon + j * rayon / 8 / KX), lat + i * rayon / 8 / KZ, lon + j * rayon / 8 / KX)
                for i in range(-8, 9) for j in range(-8, 9)))
    ex, sud = (best[2] - LON) * KX, (LAT - best[1]) * KZ
    return [round(ex), round(sud), round(best[0] - alt0)]


# la Croix du Nivolet : le rebord sud du plateau, au plus près de la ville
_rebord = [(math.hypot((lo - LON) * KX, (la - LAT) * KZ), la, lo) for la in [45.60 + i * .0012 for i in range(50)]
           for lo in [5.93 + j * .0016 for j in range(50)] if altitude(la, lo) > 1480]
_, _la, _lo = min(_rebord)
CROIX = [round((_lo - LON) * KX), round((LAT - _la) * KZ), round(altitude(_la, _lo) - alt0)]
GRANIER = sommet(45.4660, 5.9280, 1500)

# ---------- repères des monuments ----------
def repere(cle, style, pres=None):
    cand = [q for q, h, s, nom in batis if cle in nom and (style is None or s == style)]
    if not cand:
        return None
    q = max(cand, key=lambda g: g.area) if not pres else min(cand, key=lambda g: g.distance(Point(pres)))
    c = q.representative_point()
    return [round(c.x, 1), round(c.y, 1)]


monu = {'elephants': list(ELEPHANTS), 'cathedrale': repere('Cathédrale', 4), 'chapelle': repere('Sainte-Chapelle', 5, (623, 989)),
        'halles': repere('Les Halles', 6), 'theatre': repere('Théâtre Charles Dullin', 7), 'gare': repere('Gare ferroviaire', 8),
        'curial': repere('Carré Curial', 9), 'saintleger': [round(v, 1) for v in rue(905, 975)],
        'verney': [500, 500]}

# ---------- écriture ----------
util = sorted({e[0] for e in aretes} | {e[1] for e in aretes})
rang = {n: k for k, n in enumerate(util)}
arr = lambda v: round(v * 10)
noms_bat = {4: 'eglise', 5: 'chateau', 6: 'halles', 7: 'theatre', 8: 'gare', 9: 'curial'}
carte = {
    'v': 1,
    'n': [v for n in util for v in (arr(noeuds[n][0]), arr(noeuds[n][1]))],
    'e': [[rang[a], rang[b], c, arr(w), s] for a, b, c, w, s, nom in aretes],
    'b': [],
    'sols': sols,
    'riviere': [anneaux(r) for q in polys(set_precision(eau, .1)) for r in polys(q.simplify(.45))],
    'monu': monu,
    'rails': [dm(l.simplify(.6).coords) for l in rails if l.length > 4],
    'arbres': [[arr(x), arr(z)] for x, z in arbres],
    'lampes': [[arr(x), arr(z), round(a, 2)] for x, z, a in lampes],
    'bancs': [[arr(x), arr(z), round(a, 2)] for x, z, a in bancs],
    'passages': [[arr(x), arr(z), round(a, 2), arr(w)] for x, z, a, w in passages],
    'garees': [[arr(x), arr(z), round(a, 2)] for x, z, a in garees],
    'lieux': {k: {a: (round(b, 2) if isinstance(b, float) else b) for a, b in v.items()} for k, v in lieux.items()},
    'pts': PT,
    'mont': {'d': DIST, 'h': monts, 'croix': CROIX, 'granier': GRANIER},
}
for i, (q, h, style, nom) in enumerate(batis):
    o = [arr(h), style, anneaux(q)]
    if i in arcades:
        retrait, piliers = arcades[i]
        o.append([anneaux(r) for r in retrait])
        o.append([[arr(x), arr(z), round(a, 2)] for x, z, a in piliers])
    carte['b'].append(o)
texte = ('/* Carte tirée du centre de Chambéry. Fichier produit par tools/chambery.py : ne pas modifier à la main.\n'
         '   Données © contributeurs OpenStreetMap, Overture Maps Foundation. Ce fichier dérivé est sous licence ODbL\n'
         '   (https://opendatacommons.org/licenses/odbl/1-0/). Relief : Terrain Tiles (AWS Open Data). */\n'
         'G.CARTE=' + json.dumps(carte, separators=(',', ':')) + ';\n')
open(OUT, 'w').write(texte)
print('écrit', OUT, len(texte) // 1024, 'Ko ;', len(batis), 'bâtiments,', len(arcades), 'à arcades,', len(util), 'nœuds,',
      len(aretes), 'arêtes,', len(arbres), 'arbres,', len(lampes), 'lampadaires,', len(passages), 'passages,', len(garees), 'voitures garées')
print('lieux', {k: (round(v['x']), round(v['z'])) for k, v in lieux.items()})
print('croix', CROIX, 'granier', GRANIER, 'altitude centre', round(alt0))
