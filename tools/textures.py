"""Prépare assets/ à partir des ressources Poly Haven (CC0) et des cases rendues par facades.py.

  python -I tools/textures.py <tex 2k> <tex 1k et ciels> <hdri> <photos d'intérieur> <dossier de facades.py> <assets>
"""
import sys, os, glob
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
Image.MAX_IMAGE_PIXELS = None

T2, T1, HDRI, INTER, FAC, OUT = sys.argv[1:7]
os.makedirs(OUT, exist_ok=True)

def tex(name, kind):
    for d in (T2, T1):
        p = os.path.join(d, f'{name}_{kind}.jpg')
        if os.path.exists(p): return Image.open(p)
    return None

# ---------- façades : grilles de 4 cases de large ----------
def facades():
    N = 19
    haut = (N + 3) // 4
    coul, nor, mas = (Image.new('RGB', (2048, 512 * haut), c) for c in ((128, 128, 128), (128, 128, 255), (0, 0, 230)))
    for i in range(N):
        p = lambda m: os.path.join(FAC, '_tmp_facades', f'{i:02d}_{m}.png')
        xy = ((i % 4) * 512, (i // 4) * 512)
        c = np.asarray(Image.open(p('coul')).convert('RGB'), np.float32)
        o = np.asarray(Image.open(p('omb')).convert('L').filter(ImageFilter.GaussianBlur(.8)), np.float32) / 255
        # ombres portées cuites (appuis, corniches, balcons)
        c *= (.5 + .5 * np.clip(o * 1.04, 0, 1))[..., None]
        coul.paste(Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)), xy)
        nor.paste(Image.open(p('nor')).convert('RGB'), xy); mas.paste(Image.open(p('mas')).convert('RGB'), xy)
    coul.save(os.path.join(OUT, 'facades_coul.jpg'), quality=84)
    nor.save(os.path.join(OUT, 'facades_nor.jpg'), quality=85)
    mas.resize((1024, 256 * haut), Image.LANCZOS).save(os.path.join(OUT, 'facades_mas.png'), optimize=True)

# ---------- sol : 6 cases de 1024 (2 colonnes, 3 lignes) ----------
SOL = [('asphalt_02', .9, 1.0), ('large_square_pattern_01', 1.0, 1.05), ('leafy_grass', .95, 1.0),
       ('coast_sand_01', .9, 1.1), ('concrete_floor_02', .6, 1.05), ('old_wooden_floor_02', .9, 1.3)]
def sol():
    coul = Image.new('RGB', (2048, 3072)); nor = Image.new('RGB', (2048, 3072), (128, 128, 220))
    for i, (n, sat, gain) in enumerate(SOL):
        xy = ((i % 2) * 1024, (i // 2) * 1024)
        d = tex(n, 'diff').convert('RGB').resize((1024, 1024), Image.LANCZOS)
        d = ImageEnhance.Brightness(ImageEnhance.Color(d).enhance(sat)).enhance(gain)
        coul.paste(d, xy)
        g = tex(n, 'nor').convert('RGB').resize((1024, 1024), Image.LANCZOS)
        r = tex(n, 'rough'); r = r.convert('L').resize((1024, 1024), Image.LANCZOS) if r else Image.new('L', (1024, 1024), 200)
        nor.paste(Image.merge('RGB', (g.getchannel(0), g.getchannel(1), r)), xy)
    coul.save(os.path.join(OUT, 'sol_coul.jpg'), quality=82)
    nor.save(os.path.join(OUT, 'sol_nor.jpg'), quality=80)

# ---------- intérieurs derrière les vitres : 4 x 4 cases de 384 ----------
# 0-7 : commerces (rez-de-chaussée) ; 8-15 : logements et bureaux
INT = ['decor_shop_0', 'comfy_cafe_2', 'decor_shop_3', 'artist_workshop_2', 'comfy_cafe_1', 'decor_shop_1', 'wooden_lounge_2', 'aft_lounge_1',
       'wooden_lounge_0', 'kiara_interior_0', 'kiara_interior_2', 'large_corridor_0', 'artist_workshop_0', 'wooden_lounge_3', 'kiara_interior_3', 'comfy_cafe_3']
def interieurs():
    o = Image.new('RGB', (1536, 1536))
    for i, n in enumerate(INT):
        im = Image.open(os.path.join(INTER, n + '.jpg')).convert('RGB'); w, h = im.size; s = min(w, h)
        im = im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2)).resize((384, 384), Image.LANCZOS)
        o.paste(ImageEnhance.Contrast(im).enhance(1.08), ((i % 4) * 384, (i // 4) * 384))
    o.save(os.path.join(OUT, 'interieurs.jpg'), quality=82)

# ---------- ciels : moitié haute des panoramas « puresky » ----------
def ciels():
    for n in ('jour', 'soir', 'nuit', 'gris'):
        im = Image.open(os.path.join(T1, f'sky_{n}.jpg')); im.draft('RGB', (4096, 2048)); im = im.convert('RGB')
        w, h = im.size
        im = im.crop((0, 0, w, h // 2)).resize((2048, 512), Image.LANCZOS)
        if n == 'nuit':
            # ciel de ville : bleu profond, étoiles rares, halo orangé à l'horizon
            a = np.asarray(im, np.float32) / 255
            bl = np.asarray(im.filter(ImageFilter.GaussianBlur(9)), np.float32) / 255
            y = np.linspace(0, 1, 512)[:, None, None]          # 1 = horizon
            det = np.clip(a - bl, 0, 1).mean(axis=2, keepdims=True)
            base = np.array([8, 13, 32], np.float32) / 255 * (1 - y ** 3) + np.array([66, 46, 58], np.float32) / 255 * y ** 3
            lum = bl.mean(axis=2, keepdims=True)
            a = base + np.clip(lum - .42, 0, .25) * .16 * (1 - y ** 2) + det * 1.6 * (1 - y ** 1.5)
            im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
        im.save(os.path.join(OUT, f'ciel_{n}.jpg'), quality=86)

# ---------- éclairage d'ambiance : HDR réduit, rangé en RGBE dans un PNG sans alpha ----------
def lire_hdr(path):
    f = open(path, 'rb')
    while f.readline().strip(): pass
    _, h, _, w = f.readline().split(); h, w = int(h), int(w)
    data = f.read(); p = 0; out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = data[p]; p += 1
                if n > 128:
                    n -= 128; out[y, x:x + n, c] = data[p]; p += 1
                else:
                    out[y, x:x + n, c] = np.frombuffer(data, np.uint8, n, p); p += n
                x += n
    e = out[..., 3].astype(np.int32)
    return out[..., :3].astype(np.float32) * np.where(e > 0, np.ldexp(1.0, e - 136), 0)[..., None].astype(np.float32)

def env():
    for n, src, clip in (('jour', 'urban_street_04', 6.0), ('nuit', 'vignaioli_night', 8.0), ('gris', 'urban_street_01', 4.0), ('soir', 'soir', 10.0)):
        a = np.minimum(lire_hdr(os.path.join(HDRI if src != 'soir' else FAC, src + '.hdr')), clip * 3)   # soir.hdr : qwantani_sunset_puresky 1k
        h, w, _ = a.shape
        a = a[:h // 128 * 128, :w // 256 * 256].reshape(128, h // 128, 256, w // 256, 3).mean(axis=(1, 3))
        a = np.minimum(a, clip)
        m = np.maximum(a.max(axis=2), 1e-9)
        ex = np.floor(np.log2(m)).astype(np.int32) + 1
        rgb = np.clip(a * np.ldexp(1.0, 8 - ex)[..., None], 0, 255).astype(np.uint8)
        e = np.repeat((ex + 128).astype(np.uint8)[..., None], 3, axis=2)
        Image.fromarray(np.concatenate([rgb, e], axis=0)).save(os.path.join(OUT, f'env_{n}.png'), optimize=True)

# ---------- arbres : détourage du rendu d'un arbre Poly Haven + une touffe de feuilles ----------
def arbres():
    src = os.path.join(FAC, 'arbre.png')
    if not os.path.exists(src): return
    im = Image.open(src).convert('RGBA'); a = np.asarray(im, np.float32)
    al = a[..., 3] / 255
    def fond(rgb, al):   # on étale la couleur du feuillage sous le transparent (pas de liseré noir)
        moy = (rgb * al[..., None]).sum((0, 1)) / max(al.sum(), 1)
        return np.where(al[..., None] > .05, rgb, moy)
    def sortie(rgb, al, size, nom, gain):
        x = np.dstack([np.clip(fond(rgb, al) * gain, 0, 255), np.clip(al * 255 * 1.25, 0, 255)]).astype(np.uint8)
        Image.fromarray(x, 'RGBA').resize(size, Image.LANCZOS).save(os.path.join(OUT, nom), optimize=True)
    sortie(a[40:980, 180:800, :3], al[40:980, 180:800], (340, 512), 'arbre.png', 1.12)
    crop = a[70:430, 420:780, :3]; ca = al[70:430, 420:780]
    yy, xx = np.mgrid[0:360, 0:360]; r = np.hypot(xx - 180, yy - 180) / 180
    sortie(crop, ca * np.clip((1.0 - r) * 3.2, 0, 1), (256, 256), 'feuilles.png', 1.2)

for fn in (facades, sol, interieurs, ciels, env, arbres):
    if len(sys.argv) > 7 and fn.__name__ not in sys.argv[7:]: continue
    fn(); print(fn.__name__, 'ok', flush=True)
