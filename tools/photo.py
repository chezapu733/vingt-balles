"""Texture de façade tirée d'une image de face fournie par l'utilisateur (générée, docs/prompts_images.md).
Usage : python tools/photo.py chemin/vers/facade.webp  ->  assets/photo_facade.jpg et assets/photo_masque.jpg
(masque = enduit, que le jeu reteinte à la couleur de chaque immeuble). Les découpes sont en pixels d'une
image de 1344 x 756 : 4 travées, 3 étages, arcades en bas. bati.js reprend les mêmes cotes."""
import sys
from PIL import Image, ImageFilter

im = Image.open(sys.argv[1]).convert('RGB')
if im.size != (1344, 756):
    im = im.resize((1344, 756), Image.LANCZOS)
atlas = Image.new('RGB', (1024, 608), (128, 124, 116))
for boite, taille, ou in (((364, 262, 672, 430), (512, 280), (0, 0)),        # étage, travée A
                          ((672, 262, 980, 430), (512, 280), (512, 0)),      # étage, travée B
                          ((368, 558, 676, 752), (512, 322), (0, 280)),      # arcade
                          ((364, 0, 672, 72), (512, 120), (512, 280))):      # corniche
    atlas.paste(im.crop(boite).resize(taille, Image.LANCZOS), ou)
atlas = atlas.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))

h, s, v = (list(c.getdata()) for c in atlas.convert('HSV').split())
masque = Image.new('L', atlas.size)
masque.putdata([255 if 19 <= a <= 40 and b > 68 and c > 70 else 0 for a, b, c in zip(h, s, v)])
masque = masque.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(.7))

lin = lambda x: (x / 255 / 12.92) if x <= 10 else ((x / 255 + .055) / 1.055) ** 2.4
som, n = [0, 0, 0], 0
for p, m in zip(atlas.getdata(), masque.getdata()):
    if m > 200:
        som = [a + lin(c) for a, c in zip(som, p)]
        n += 1
moy = [a / n for a in som]
print('enduit moyen (linéaire)', ['%.3f' % a for a in moy], 'luminance %.3f' % (.2126 * moy[0] + .7152 * moy[1] + .0722 * moy[2]), 'part', round(n / len(h), 2))
atlas.save('assets/photo_facade.jpg', quality=88)
masque.save('assets/photo_masque.jpg', quality=85)
