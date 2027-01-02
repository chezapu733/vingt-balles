"""Relief réel du centre de Chambéry -> assets/relief.js
Usage : python tools/relief.py <dossier où garder les tuiles>
Altitudes : tuiles terrarium « Terrain Tiles » (AWS Open Data), zoom 15. Grille de 10 m, lissée (écart type 15 m),
la Leysse et ses abords lissés davantage pour que l'eau reste dans son lit. Aucune exagération verticale."""
import json, math, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw

LAT, LON = 45.5667, 5.9205  # comme tools/chambery.py
KX, KZ = 111320 * math.cos(math.radians(LAT)), 111132
Z, PAS, N, REF = 15, 10, 161, 270.0
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TUILES = sys.argv[1]
cache = {}


def tuile(i, j):
    if (i, j) not in cache:
        nom = os.path.join(TUILES, '%d_%d_%d.png' % (Z, i, j))
        if not os.path.exists(nom):
            url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % (Z, i, j)
            with urllib.request.urlopen(url, timeout=60) as r, open(nom, 'wb') as f:
                f.write(r.read())
        a = np.asarray(Image.open(nom).convert('RGB'), float)
        cache[(i, j)] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return cache[(i, j)]


def pixel(i, j):
    return tuile(i // 256, j // 256)[j % 256, i % 256]


def altitude(x, z):
    lat, lon, n = LAT - (z - 800) / KZ, LON + (x - 800) / KX, 256 * 2 ** Z
    fx = (lon + 180) / 360 * n - .5
    fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - .5
    i, j = int(fx), int(fy)
    u, v = fx - i, fy - j
    return (pixel(i, j) * (1 - u) + pixel(i + 1, j) * u) * (1 - v) + (pixel(i, j + 1) * (1 - u) + pixel(i + 1, j + 1) * u) * v


def lisser(g, s):
    r = int(3 * s + 1)
    k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2)
    k /= k.sum()
    p = np.pad(g, r, 'edge')
    p = np.apply_along_axis(lambda l: np.convolve(l, k, 'valid'), 0, p)
    return np.apply_along_axis(lambda l: np.convolve(l, k, 'valid'), 1, p)


brut = np.array([[altitude(i * PAS, j * PAS) for i in range(N)] for j in range(N)])
g = lisser(brut, 1.5)
# la Leysse : profil en travers plat (lissage large dans un couloir d'une vingtaine de mètres autour de l'eau)
carte = open(os.path.join(ICI, 'assets', 'chambery.js'), encoding='utf-8').read()
carte = json.loads(carte[carte.index('G.CARTE=') + 8:].strip().rstrip(';'))
E = 1  # pixels par mètre du masque
masque = Image.new('L', (1601, 1601), 0)
d = ImageDraw.Draw(masque)
for riv in carte['riviere']:
    for anneau in riv[:1]:
        pts = [(anneau[i] / 10, anneau[i + 1] / 10) for i in range(0, len(anneau), 2)]
        d.polygon(pts, fill=255)
m = np.asarray(masque, float) / 255
eau = np.array([[m[max(0, j * PAS - 15):j * PAS + 16, max(0, i * PAS - 15):i * PAS + 16].max() for i in range(N)] for j in range(N)])
poids = np.clip(lisser(eau, 1.) * 1.6, 0, 1)
large = lisser(g, 4)
g = g * (1 - poids) + large * poids

dm = np.round((g - REF) * 10).astype(int)
# un caractère par point : écart en décimètres avec le voisin de gauche (ou du dessus en début de ligne)
ALPHA = ''.join(chr(c) for c in range(33, 127) if chr(c) not in '"\\\'')
M = len(ALPHA) // 2
texte, sat = [], 0
for j in range(N):
    for i in range(N):
        if i == 0 and j == 0:
            continue
        e = dm[j, i] - (dm[j, i - 1] if i else dm[j - 1, i])
        if abs(e) > M:
            sat += 1
            e = max(-M, min(M, e))
            dm[j, i] = (dm[j, i - 1] if i else dm[j - 1, i]) + e
        texte.append(ALPHA[e + M])
with open(os.path.join(ICI, 'assets', 'relief.js'), 'w') as f:
    f.write('/* Relief réel du centre de Chambéry, produit par tools/relief.py : ne pas modifier à la main.\n'
            '   Altitudes : Terrain Tiles (AWS Open Data, Mapzen), tuiles terrarium zoom 15. 0 = %d m. */\n' % REF)
    f.write("G.RELIEF={pas:%d,n:%d,h0:%d,alpha:'%s',d:'%s'};\n" % (PAS, N, dm[0, 0], ALPHA, ''.join(texte)))
pente = np.hypot(*np.gradient(g, PAS))
print('altitudes %.1f..%.1f m, écart max avec les tuiles %.1f m, pente médiane %.1f %%, 99e centile %.0f %%, écarts écrêtés %d'
      % (g.min(), g.max(), np.abs(g - brut).max(), np.median(pente) * 100, np.percentile(pente, 99) * 100, sat))
