"""Boucles moteur à partir de VRAIS enregistrements -> assets/son/r_*.mp3 et entrées « reels » de index.json.
Usage : python3 -I tools/sons_reels.py <dossier des sources>      (sources et licences : assets/son/SOURCES.md)
"""
import json, os, subprocess, sys
import numpy as np

SR, PAD = 44100, .25
ICI = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'son')
SRC = sys.argv[1]


def lire(nom):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SRC, nom), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(float)


def filtre(x, bas, haut):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= np.clip((f - bas * .6) / (bas * .4), 0, 1) * np.clip((haut * 1.2 - f) / (haut * .2), 0, 1)
    return np.fft.irfft(X, len(x))


def boucler(x, periode, fondu=.09):
    """coupe à un nombre entier de périodes et recouvre le début par la suite : la jointure ne s'entend pas"""
    n = int(fondu * SR)
    L = int(int((len(x) - n) / (periode * SR)) * periode * SR) if periode else len(x) - n
    y = x[:L].copy()
    r = np.linspace(0, 1, n)
    y[:n] = x[:n] * r + x[L:L + n] * (1 - r)
    return y


def niveau(x, rms=-13.0):
    x = x - x.mean()
    x *= 10 ** (rms / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-9)
    return .82 * np.tanh(x / .82)


def suivre(x, fmin, fmax):
    """fréquence d'allumage au fil du temps : raie la plus forte (avec ses harmoniques), suivie sans saut"""
    N, h = 16384, 1024
    w = np.hanning(N)
    p = np.pad(x, (N // 2, N // 2), 'reflect')
    res = SR / N
    cand = np.arange(fmin, fmax, res / 2)
    out, avant = [], None
    for i in range(0, len(x), h):
        S = np.abs(np.fft.rfft(p[i:i + N] * w))
        f = np.arange(len(S)) * res
        note = sum(np.interp(cand * k, f, S) / k ** .5 for k in (1, 2, 3, 4))
        if avant is not None:
            note = note * np.exp(-.5 * (np.log2(cand / avant) / .12) ** 2)
        avant = cand[int(np.argmax(note))]
        out.append(avant)
    return np.arange(len(out)) * h, np.array(out)


def stable(nom, debut, duree, fmin, fmax):
    """extrait dont la hauteur varie le moins, remis exactement à hauteur constante ; renvoie (boucle, fréquence)"""
    x = lire(nom)
    t, f = suivre(x, fmin, fmax)
    n = int(duree * SR)
    rms = np.sqrt(np.convolve(x ** 2, np.ones(2048) / 2048, 'same'))
    meilleur = None
    for a in range(int(debut[0] * SR), min(int(debut[1] * SR), len(x) - n), SR // 10):
        g = f[(t >= a) & (t < a + n)]
        e = rms[a:a + n:512]
        note = np.std(np.log2(g)) + .25 * np.std(e) / (e.mean() + 1e-9) + .03 * (e.mean() < rms.max() * .12)
        if meilleur is None or note < meilleur[0]:
            meilleur = (note, a, float(np.median(g)))
    _, a, but = meilleur
    fa = np.interp(np.arange(a, a + n), t, f)
    tau = np.concatenate([[0], np.cumsum(fa / but)])[:-1]  # temps « à hauteur constante »
    y = np.interp(np.arange(0, tau[-1]), tau, x[a:a + n])
    return y, but


def ecrire(nom, y, index, kbps=96):
    p = int(PAD * SR)
    z = np.concatenate([y[-p:], y, y[:p]])
    pcm = (np.clip(z, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '%dk' % kbps,
                    '-map_metadata', '-1', os.path.join(ICI, nom + '.mp3')], input=pcm, check=True)
    index['boucles'][nom] = [PAD, round(PAD + len(y) / SR, 6)]


def main():
    chemin = os.path.join(ICI, 'index.json')
    index = json.load(open(chemin))
    reels = {}

    def pose(famille, nom, y, regime, rms=-13.0):
        ecrire(nom, niveau(y, rms), index)
        reels.setdefault(famille, []).append([nom, int(round(regime))])
        print('%-14s %-9s %5d tr/min  %.2f s' % (nom, famille, regime, len(y) / SR))

    def tenu(fichier, regime, cyl):
        """boucle déjà tenue à un régime mesuré (voir CREDITS_mellow.md)"""
        x = lire(fichier)
        bord = int(.06 * SR)
        return boucler(x[bord:-bord], 2 / (regime / 60) if cyl else 0)

    pose('car', 'r_car1', tenu('i4s_idle.mp3', 877, 4), 877, -15)
    pose('car', 'r_car2', tenu('i4_rev.mp3', 2274, 4), 2274)
    pose('car', 'r_car3', tenu('f4_rev.mp3', 5472, 4), 5472)
    pose('sport', 'r_sport1', tenu('i6_idle.mp3', 757, 6), 757, -14)
    y, f = stable('supra-dyno.wav', (1, 60), 1.4, 45, 140)  # six cylindres : tr/min = 20 x fréquence
    pose('sport', 'r_sport2', boucler(y, 2 / f), f * 20)
    pose('sport', 'r_sport3', tenu('i6t_rev.mp3', 3530, 6), 3530)
    # Peugeot 3008 BlueHDi (diesel, quatre cylindres) : la raie dominante est l'ordre 4, tr/min = 15 x fréquence
    y, f = stable('3008-cycle.wav', (3, 13), 1.7, 40, 70)
    pose('heavy', 'r_heavy1', boucler(y, 2 / f), f * 15, -14)
    y, f = stable('3008-triple.wav', (3, 8), 1.1, 100, 200)
    pose('heavy', 'r_heavy2', boucler(y, 2 / f), f * 15)

    # motos et scooter : découpes par régime des fichiers (chaque boucle déborde de 0,1 s de chaque côté)
    for famille, fichier, plages in (
            ('moto', 'v-twin.mp3', ((850, .1, 2.4), (1700, 2.7, 2.4), (2750, 5.3, 2.4), (4080, 7.9, 1.5), (5600, 9.6, 1.5))),
            ('scooter', 'scooter-two-stroke.mp3', ((1200, .1, 1.7), (2200, 2, 1.2), (3500, 3.4, 1.2), (5150, 4.8, 1.2), (7000, 6.2, 1.2))),
            ('kart', 'sport-two-stroke.mp3', ((1600, .1, 1.8), (2850, 2.1, 1.2), (4800, 3.5, 1.2), (7200, 4.9, 1.2), (10000, 6.3, 1.2)))):
        x = lire(fichier)
        for k, (regime, a, d) in enumerate(plages):
            if famille != 'moto' and k == 1:
                continue
            i = int(round(a * SR))
            pose(famille, 'r_%s%d' % (famille, k + 1), x[i:i + int(round(d * SR))].copy(), regime, -15 if k == 0 else -13)

    y, f = stable('boat_engine.ogg', (3, 40), 3.0, 18, 60)
    pose('boat', 'r_boat1', boucler(y, 2 / f), 900)

    x = lire('tyre_squeal.mp3')
    ecrire('r_pneus', niveau(boucler(x[2000:-2000], 0), -17), index)
    index['reels'] = reels
    json.dump(index, open(chemin, 'w'), separators=(',', ':'))


main()
