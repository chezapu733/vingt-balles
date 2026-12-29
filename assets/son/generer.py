#!/usr/bin/env python3
"""Fabrique tous les fichiers sonores de « 20 Balles » par synthèse (numpy + ffmpeg). Aucune source externe.
Usage : python3 generer.py            (tout)
        python3 generer.py musique    (musique | bruitages | ambiances | moteurs)
Compositions, instruments et bruitages sont originaux. Les boucles sont périodiques par construction
(placement modulo la longueur, filtres et réverbération circulaires)."""
import json, os, subprocess, sys
import numpy as np

SR = 44100
ICI = os.path.dirname(os.path.abspath(__file__))
RNG = np.random.default_rng(20)
TAU = 2 * np.pi

# ---------------------------------------------------------------- outils
def t_(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def noise(n): return RNG.uniform(-1, 1, n)

def filt(x, lo=None, hi=None, order=4, peak=None, q=4):
    """filtre fréquentiel (circulaire) : lo = passe-haut, hi = passe-bas, peak = résonance"""
    n = x.shape[-1]
    X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); f[0] = 1e-3
    H = np.ones_like(f)
    if hi: H /= np.sqrt(1 + (f / hi) ** (2 * order))
    if lo: H /= np.sqrt(1 + (lo / f) ** (2 * order))
    if peak: H *= 1 / np.sqrt(1 + (q * (f / peak - peak / f)) ** 2)
    return np.fft.irfft(X * H, n)

def env(n, a=.005, d=None, r=.02):
    """attaque linéaire, décroissance exponentielle (constante d), relâchement final"""
    e = np.ones(n); t = np.arange(n) / SR
    if d: e = np.exp(-t / d)
    na = min(n, max(1, int(a * SR))); e[:na] *= np.linspace(0, 1, na)
    nr = min(n, max(1, int(r * SR))); e[-nr:] *= np.linspace(1, 0, nr)
    return e

def add(buf, sig, at, gain=1.0, pan=0.0):
    """mélange dans un tampon stéréo (2, L) en bouclant : la queue revient au début"""
    L = buf.shape[1]; i = int(at * SR) % L; n = len(sig)
    gl = gain * np.cos((pan + 1) * np.pi / 4) * 1.414; gr = gain * np.sin((pan + 1) * np.pi / 4) * 1.414
    p = 0
    while p < n:
        k = min(n - p, L - i)
        buf[0, i:i + k] += sig[p:p + k] * gl; buf[1, i:i + k] += sig[p:p + k] * gr
        p += k; i = 0

def reverb(x, rt=1.6, lp=5000, pre=.018, seed=3):
    """réverbération par convolution circulaire avec une réponse de salle synthétique"""
    r = np.random.default_rng(seed); n = int(rt * SR); L = x.shape[1]; out = np.zeros_like(x)
    for c in range(2):
        ir = r.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n)
        ir = filt(ir, lo=180, hi=lp, order=1)
        for k in range(9):  # premières réflexions
            ir[int(r.uniform(.003, .06) * SR)] += r.uniform(-6, 6) * (1 - k / 12)
        ir = np.concatenate([np.zeros(int(pre * SR)), ir]); ir /= np.sqrt(np.sum(ir ** 2))
        h = np.zeros(L)
        for s in range(0, len(ir), L):
            seg = ir[s:s + L]; h[:len(seg)] += seg
        out[c] = np.fft.irfft(np.fft.rfft(x[c]) * np.fft.rfft(h), L)
    return out

def echo(x, delay, fb=.4, n=4, lp=3500):
    out = np.zeros_like(x); y = x.copy()
    for k in range(n):
        y = np.roll(filt(y, hi=lp, order=1), int(delay * SR), axis=1)[::-1] * fb  # ping-pong
        out += y
    return out

# ---------------------------------------------------------------- instruments
def additive(f, d, amps, cutoff=None, vib=0, vrate=5.5, detune=0.0, phase0=None):
    """somme d'harmoniques ; cutoff (Hz ou tableau) imite un filtre passe-bas qui bouge"""
    t = t_(d); ff = f * 2 ** (detune / 1200)
    ph = TAU * ff * t
    if vib: ph += vib * ff / vrate * np.sin(TAU * vrate * t) * np.clip((t - .18) * 3, 0, 1)
    ph += RNG.uniform(0, TAU) if phase0 is None else phase0
    out = np.zeros_like(t)
    for k, a in enumerate(amps, 1):
        if k * ff > 14000: break
        if a == 0: continue
        g = a
        if cutoff is not None: g = a / np.sqrt(1 + (k * ff / cutoff) ** 4)
        out += g * np.sin(k * ph)
    return out

SAW = [1 / k for k in range(1, 40)]
SQR = [(1 / k if k % 2 else 0) for k in range(1, 40)]

def ep(f, d, v=1.0):
    """piano électrique (modulation de fréquence + lame)"""
    d2 = d + .25; t = t_(d2)
    idx = v * 1.5 * np.exp(-t * 4) + .25
    s = np.sin(TAU * f * t + idx * np.sin(TAU * f * t)) + .18 * np.sin(TAU * f * 2.001 * t) * np.exp(-t * 3)
    s += .10 * np.sin(TAU * f * 7.02 * t) * np.exp(-t * 28)
    return s * env(len(t), .006, 1.6, .2) * v

def bass(f, d, v=1.0, bright=900):
    t = t_(d); fc = 160 + bright * np.exp(-t * 14)
    s = additive(f, d, SAW, cutoff=fc, phase0=0) * .7 + np.sin(TAU * f * t) * .8
    return np.tanh(s * 1.2) * env(len(t), .006, 1.4, .04) * v

def pad(f, d, v=1.0, cut=1500, a=.5, r=.7):
    """nappe stéréo : renvoie (gauche, droite)"""
    dd = d + r
    ch = []
    for det in (( -9, 3), (8, -4)):
        s = additive(f, dd, SAW[:24], cutoff=cut, detune=det[0]) + additive(f, dd, SAW[:24], cutoff=cut, detune=det[1])
        n = len(s); e = np.ones(n); na = int(a * SR); nr = int(r * SR)
        e[:na] *= np.linspace(0, 1, na) ** 1.5; e[-nr:] *= np.linspace(1, 0, nr) ** 1.5
        ch.append(s * e * v * .5)
    return ch

def pluck(f, d, v=1.0, bright=4500, dec=.22):
    t = t_(d); fc = 350 + bright * np.exp(-t * 16)
    s = additive(f, d, SAW[:30], cutoff=fc, detune=-6) + additive(f, d, SQR[:30], cutoff=fc, detune=6) * .6
    return s * env(len(t), .003, dec, .03) * v * .6

def guitar(f, d, v=1.0, soft=.5):
    """corde pincée (Karplus-Strong par périodes)"""
    P = max(2, int(round(SR / f - .5))); n = int(d * SR) + P
    seed = filt(noise(P * 8), hi=1500 + 5000 * (1 - soft), order=1)[:P]; seed -= seed.mean()
    y = np.zeros(n + P); y[:P] = seed; loss = .996 if f < 300 else .992
    prev = seed
    for s in range(P, n, P):
        cur = loss * .5 * (prev + np.roll(prev, 1)); cur[0] = loss * .5 * (prev[0] + prev[-1])
        y[s:s + P] = cur; prev = cur
    y = y[:int(d * SR)]; y = filt(y, lo=90, order=1)
    return y / (np.max(np.abs(y)) + 1e-9) * env(len(y), .002, None, .05) * v

def flute(f, d, v=1.0):
    t = t_(d)
    s = additive(f, d, [1, .22, .09, .04], vib=.006)
    breath = filt(noise(len(t)), peak=min(f * 2, 6000), q=3) * .35
    e = env(len(t), .06, None, .12)
    return (s + breath * (np.exp(-t * 12) + .25)) * e * v * .7

def vibes(f, d, v=1.0):
    dd = d + .9; t = t_(dd)
    s = np.sin(TAU * f * t) * np.exp(-t * 1.8) + .28 * np.sin(TAU * f * 3.99 * t) * np.exp(-t * 7) + .08 * np.sin(TAU * f * 10.1 * t) * np.exp(-t * 20)
    s *= 1 + .22 * np.sin(TAU * 5.2 * t)
    return s * env(len(t), .003, None, .4) * v

def lead(f, d, v=1.0, cut=2600):
    s = additive(f, d, SQR, cutoff=cut, vib=.008, detune=-5) + additive(f, d, SAW, cutoff=cut, vib=.008, detune=7) * .7
    return s * env(len(s), .02, None, .09) * v * .5

def brass(f, d, v=1.0):
    t = t_(d); fc = 500 + 3200 * np.minimum(1, t / .05) * np.exp(-t * 4)
    s = additive(f, d, SAW, cutoff=fc, detune=-8) + additive(f, d, SAW, cutoff=fc, detune=8)
    return np.tanh(s * .9) * env(len(t), .015, .5, .05) * v * .7

def bell(f, d, v=1.0):
    t = t_(d)
    s = np.sin(TAU * f * t + 2.2 * np.exp(-t * 3) * np.sin(TAU * f * 3.51 * t))
    return s * env(len(t), .002, d / 3, .1) * v

# batterie ------------------------------------------------------------
def kick(v=1.0, f0=130, f1=46, d=.35):
    t = t_(d); f = f1 + (f0 - f1) * np.exp(-t * 32)
    s = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * 9)
    s[:220] += noise(220) * np.linspace(.5, 0, 220)
    return np.tanh(s * 1.8) * env(len(t), .001, None, .03) * v

def snare(v=1.0, d=.26, tone=185, bright=1.0):
    t = t_(d)
    n = filt(noise(len(t)), lo=1200, hi=9000 * bright, order=2) * np.exp(-t * 17)
    b = np.sin(TAU * tone * t * (1 + .3 * np.exp(-t * 50))) * np.exp(-t * 28)
    return (n * 1.1 + b * .7) * env(len(t), .001, None, .03) * v

def clap(v=1.0):
    t = t_(.3); n = filt(noise(len(t)), lo=800, hi=4500, order=2)
    e = np.exp(-t * 18) * .6
    for o in (0, .011, .023):
        i = int(o * SR); e[i:] += np.exp(-(t[:len(t) - i]) * 90)
    return n * e * v * .8

def hat(v=1.0, d=.06):
    t = t_(d * 3)
    s = filt(noise(len(t)), lo=7000, order=4) + .3 * filt(noise(len(t)), peak=10500, q=8)
    return s * np.exp(-t / (d * .45)) * env(len(t), .001, None, .01) * v

def shaker(v=1.0):
    t = t_(.11); s = filt(noise(len(t)), lo=4500, hi=11000, order=2)
    return s * np.sin(np.pi * np.minimum(1, t / .11)) ** 2 * v

def rim(v=1.0):
    t = t_(.09)
    return (np.sin(TAU * 1750 * t) + .6 * np.sin(TAU * 480 * t) + noise(len(t)) * .4) * np.exp(-t * 90) * v

def tom(f, v=1.0):
    t = t_(.45); ff = f * (1 + .5 * np.exp(-t * 20))
    return (np.sin(TAU * np.cumsum(ff) / SR) * np.exp(-t * 8) + filt(noise(len(t)), hi=2000) * np.exp(-t * 30) * .3) * env(len(t), .001, None, .05) * v

def crash(v=1.0, d=2.2):
    t = t_(d); s = filt(noise(len(t)), lo=3500, order=2)
    return s * np.exp(-t * 2.2) * env(len(t), .002, None, .2) * v

# ---------------------------------------------------------------- export
def mp3(x, nom, kbps, sub=""):
    x = np.atleast_2d(x); ch = x.shape[0]
    pcm = (np.clip(x, -1, 1).T * 32767).astype("<i2").tobytes()
    path = os.path.join(ICI, nom + ".mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", str(ch), "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-map_metadata", "-1", path], input=pcm, check=True)

PAD = .25  # marge autour des boucles : le retard de l'encodeur MP3 n'a plus d'effet
INDEX = {"boucles": {}, "sprites": {}}
def boucle(x, nom, kbps):
    x = np.atleast_2d(x); L = x.shape[1]; p = int(PAD * SR)
    y = np.concatenate([x[:, -p:], x, x[:, :p]], axis=1)
    mp3(y, nom, kbps); INDEX["boucles"][nom] = [PAD, round(PAD + L / SR, 6)]

def master(x, rms=-17.0, peak=-2.0, drive=1.0):
    x = np.stack([filt(c, lo=32, hi=15500, order=2) for c in np.atleast_2d(x)])
    x *= 10 ** (rms / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-9)
    lim = 10 ** (peak / 20)
    return lim * np.tanh(x * drive / lim)  # écrêtage doux : jamais au-dessus de la crête visée

# ---------------------------------------------------------------- musique
class Morceau:
    def __init__(self, bpm, mesures):
        self.beat = 60 / bpm; self.bars = mesures
        self.L = int(round(mesures * 4 * self.beat * SR))
        self.b = {k: np.zeros((2, self.L)) for k in ("sec", "batt", "nappe", "send", "echo")}
        self.kicks = []
    def pos(self, bar, beat, swing=0.0, hum=.004):
        if swing and abs((beat * 2) % 2 - 1) < .01: beat += swing
        return (bar * 4 + beat) * self.beat + RNG.uniform(-hum, hum)
    def n(self, sig, bar, beat, gain, pan=0, bus="sec", rev=0, ech=0, swing=0, hum=.004):
        at = self.pos(bar, beat, swing, hum)
        g = gain * RNG.uniform(.92, 1.06)
        add(self.b[bus], sig, at, g, pan)
        if rev: add(self.b["send"], sig, at, g * rev, pan)
        if ech: add(self.b["echo"], sig, at, g * ech, pan)
    def kick(self, bar, beat, sig, gain):
        self.kicks.append((bar * 4 + beat) * self.beat)
        self.n(sig, bar, beat, gain, bus="batt", hum=.002)
    def pad(self, notes, bar, beats, gain, rev=.3, **kw):
        for i, m in enumerate(notes):
            l, r = pad(hz(m), beats * self.beat, **kw)
            at = bar * 4 * self.beat - .12
            for buf, g in ((self.b["nappe"], gain), (self.b["send"], gain * rev)):
                add(buf, l, at, g, -.7); add(buf, r, at, g, .7)
    def mix(self, rt=1.8, duck=0.0, echo_beats=.75, rev=1.0, rms=-17, drive=1.0, extra=None):
        d = np.ones(self.L)
        if duck:
            t = t_(.3); dip = 1 - duck * np.exp(-t * 14) * np.minimum(1, t / .008)
            for k in self.kicks:
                i = int(k * SR) % self.L; idx = (i + np.arange(len(dip))) % self.L
                d[idx] = np.minimum(d[idx], dip)
        x = self.b["sec"] * (1 - (1 - d) * .5) + self.b["nappe"] * d + self.b["batt"]
        e = self.b["echo"]
        if np.any(e): x += echo(e, self.beat * echo_beats)
        x += reverb(self.b["send"], rt) * rev * d
        if extra is not None: x += extra
        return master(x, rms=rms, drive=drive)

def seq(m, inst, notes, bar, gain, **kw):
    """notes : (temps, midi, durée en temps)"""
    for beat, midi, dur in notes:
        m.n(inst(hz(midi), dur * m.beat), bar, beat, gain, **kw)

def craquements(L, v=.012):
    x = np.zeros((2, L))
    for c in range(2):
        x[c] = filt(noise(L), lo=2500, hi=9000, order=1) * v * .22
        for _ in range(int(L / SR * 7)):
            i = RNG.integers(0, L - 40); x[c, i:i + 24] += noise(24) * v * RNG.uniform(.5, 3) * np.linspace(1, 0, 24)
    return x

def m_menu():
    """Vingt balles en poche : ré mineur, 82, piano électrique et vibraphone"""
    m = Morceau(82, 16); sw = .07
    acc = [(38, [53, 57, 60, 64]), (34, [53, 57, 58, 62]), (31, [53, 57, 58, 62]), (33, [55, 61, 65, 69])]
    for bar in range(16):
        root, ch = acc[bar % 4]
        for i, n in enumerate(ch):
            m.n(ep(hz(n), 2.4 * m.beat, .8), bar, 0 + i * .025, .13, pan=-.35 + i * .23, rev=.45)
            m.n(ep(hz(n), .9 * m.beat, .55), bar, 2.5 + i * .012, .09, pan=-.35 + i * .23, rev=.45, swing=sw)
        m.pad([ch[0] + 12, ch[2] + 12], bar, 4, .022, cut=1300, a=.9, r=1.2)
        m.n(bass(hz(root), 1.4 * m.beat, bright=300), bar, 0, .30)
        m.n(bass(hz(root), .45 * m.beat, bright=300), bar, 1.75, .18)
        m.n(bass(hz(root + (7 if bar % 4 != 3 else 4)), 1.1 * m.beat, bright=300), bar, 2.5, .24, swing=sw)
        if bar >= 2:
            m.kick(bar, 0, kick(f0=110, f1=44), .50)
            m.kick(bar, 2.5 if bar % 2 == 0 else 2.75, kick(.8, 110, 44), .34)
            for b in (1, 3): m.n(snare(.6, bright=.6), bar, b + .015, .26, bus="batt", rev=.35)
            for k in range(8): m.n(hat(1, .035 if k % 2 else .05), bar, k * .5, .055 if k % 2 == 0 else .03, pan=.3, bus="batt", swing=sw)
    air = {4: [(0, 81, .7), (1.5, 76, .5), (2, 77, 1.8)], 5: [(.5, 74, .5), (1, 77, .5), (1.5, 81, 1), (2.5, 84, 1.4)],
           6: [(0, 82, .7), (1.5, 81, .5), (2, 77, 1.8)], 7: [(.5, 73, .5), (1, 76, .5), (2, 77, .5), (2.5, 76, 1.4)],
           8: [(0, 81, .5), (.75, 84, .7), (1.5, 88, 1), (3, 86, .9)], 9: [(0, 84, 1), (1.5, 81, .5), (2, 82, 1.8)],
           10: [(.5, 81, .5), (1, 82, .5), (1.5, 86, 1), (2.5, 81, 1.4)], 11: [(0, 79, .7), (1, 77, .5), (1.5, 76, .5), (2, 73, 1.8)],
           12: [(0, 77, .7), (1.5, 76, .5), (2, 74, 1.8)], 13: [(2, 69, .5), (2.5, 74, .5), (3, 76, .9)],
           14: [(0, 77, 1.5), (2, 79, 1.8)], 15: [(0, 76, 2.5)]}
    for bar, ns in air.items():
        seq(m, vibes, ns, bar, .14, pan=.15, rev=.55, ech=.3, swing=sw)
    return m.mix(rt=2.2, duck=.22, rms=-18, extra=craquements(m.L))

def m_jour():
    """Rue Basse : sol majeur, 94, guitare, basse, flûte"""
    m = Morceau(94, 24); sw = .09
    A = [(43, [59, 62, 66, 69]), (40, [59, 62, 66, 67]), (45, [60, 64, 67, 71]), (38, [60, 64, 66, 71])]
    B = [(48, [59, 64, 67, 71]), (47, [57, 62, 66, 69]), (45, [55, 60, 64, 71]), (38, [60, 64, 66, 69])]
    for bar in range(24):
        root, ch = (B if 8 <= bar < 16 else A)[bar % 4]
        if root > 44: root -= 12
        # guitare : arpège puis contretemps
        for beat, idx in ((0, (0, 1, 2)), (.75, (2,)), (1.5, (1, 2, 3)), (2.5, (3,)), (2.75, (2,)), (3.5, (1, 2, 3))):
            for j, i in enumerate(idx):
                m.n(guitar(hz(ch[i]), .9 if len(idx) == 1 else .45, soft=.55), bar, beat + j * .03, .13 if len(idx) == 1 else .085, pan=-.45, rev=.25, swing=sw)
        for beat, nn in ((1, ch), (3, ch)):  # piano électrique discret
            for n in nn[1:]: m.n(ep(hz(n), .35 * m.beat, .5), bar, beat + .5, .045, pan=.45, rev=.35, swing=sw)
        for beat, n, d in ((0, root, .7), (.75, root, .2), (1.5, root + 12, .4), (2, root + 7, .5), (2.75, root + 10, .25), (3.25, root, .4), (3.75, root + 6, .22)):
            m.n(bass(hz(n + 0), d * m.beat, bright=700), bar, beat, .27, swing=sw)
        for b in (0, 1.75, 2.5): m.kick(bar, b, kick(f0=120, f1=50, d=.25), .48 if b == 0 else .34)
        for b in (1, 3): m.n(snare(.7, tone=200), bar, b, .27, bus="batt", rev=.22)
        if bar % 4 == 3: m.n(snare(.35), bar, 3.75, .2, bus="batt", swing=sw)
        for k in range(8): m.n(hat(1, .03), bar, k * .5, .06 if k % 2 else .035, pan=.35, bus="batt", swing=sw)
        if bar >= 4:
            for k in range(16): m.n(shaker(1 if k % 4 == 2 else .55), bar, k * .25, .05, pan=-.55, bus="batt")
        if 8 <= bar < 16: m.pad([ch[1], ch[3]], bar, 4, .02, cut=1800)
    th = [[(0, 74, .5), (.5, 78, .5), (1, 81, 1.2), (2.5, 78, .5), (3, 74, .8)], [(0, 76, .5), (.5, 79, 1), (2, 78, .5), (2.5, 74, 1.2)],
          [(.5, 72, .5), (1, 76, .5), (1.5, 79, 1), (2.75, 81, .25), (3, 79, .9)], [(0, 78, 1.4), (2, 76, .5), (2.5, 74, .5), (3, 71, .8)]]
    for bar in range(4, 8): seq(m, flute, th[bar - 4], bar, .15, pan=.1, rev=.4, ech=.18, swing=sw)
    br = [[(0, 79, 1.5), (2, 76, 1.5)], [(0, 74, 2.5), (3, 78, .8)], [(0, 76, 1), (1.5, 72, 1), (3, 76, .8)], [(0, 78, 1), (1, 81, 2.5)]]
    for bar in range(12, 16): seq(m, vibes, br[bar - 12], bar, .12, pan=.2, rev=.5, ech=.2, swing=sw)
    for bar in range(16, 24): seq(m, flute, th[bar % 4], bar, .15 if bar < 20 else .12, pan=.1, rev=.4, ech=.2, swing=sw)
    for bar in range(20, 24): seq(m, vibes, [(b, n + 12, d) for b, n, d in th[bar % 4][::2]], bar, .05, pan=-.2, rev=.5, swing=sw)
    return m.mix(rt=1.3, duck=.15, rms=-17.5)

def m_nuit():
    """Néons sur le canal : do dièse mineur, 100, synthés"""
    m = Morceau(100, 24)
    acc = [(37, [61, 64, 68, 71]), (33, [61, 64, 69, 71]), (40, [59, 64, 68, 71]), (35, [59, 63, 66, 71])]
    for bar in range(24):
        root, ch = acc[bar % 4]
        m.pad(ch[:3], bar, 4, .033, cut=1500 if bar < 8 else 2100, a=.35, r=.8, rev=.5)
        pat = [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 1, 0, 2, 3, 1]
        for k in range(16):
            n = ch[pat[k]] + (12 if 8 <= bar < 16 or k in (6, 14) else 0)
            m.n(pluck(hz(n), .24, bright=1500 + 3500 * (.5 + .5 * np.sin((bar * 16 + k) / 61)), dec=.11), bar, k * .25, .085 if k % 4 == 0 else .06,
                pan=.55 * np.sin(k * .8 + bar), rev=.25, ech=.22, hum=.001)
        for k in range(8):
            m.n(bass(hz(root + (12 if k % 4 == 3 else 0)), .45 * m.beat, bright=800), bar, k * .5, .25 if k % 2 == 0 else .2, bus="nappe", hum=.001)
        if bar >= 4:
            for b in range(4): m.kick(bar, b, kick(f0=140, f1=48, d=.32), .5)
            for b in (1, 3):
                s = snare(.9, d=.34, tone=170)
                m.n(s, bar, b, .26, bus="batt", rev=.7)
            for k in range(4): m.n(hat(1, .12), bar, k + .5, .06, pan=-.3, bus="batt")
            for k in range(16): m.n(hat(1, .02), bar, k * .25, .025, pan=.4, bus="batt")
        if bar in (3, 15):
            for k in range(8): m.n(tom(220 - k * 17), bar, 2 + k * .25, .22, pan=.6 - k * .17, bus="batt", rev=.4)
        if bar in (4, 8, 16): m.n(crash(), bar, 0, .11, bus="batt", rev=.4)
    air = [[(0, 73, 1.5), (1.5, 76, .5), (2, 80, 1.9)], [(0, 81, 1), (1, 80, .5), (1.5, 76, 2.3)],
           [(0, 71, 1), (1, 76, .5), (1.5, 80, 1), (2.5, 83, 1.4)], [(0, 78, 2), (2, 75, .5), (2.5, 78, 1.4)],
           [(0, 85, 1.5), (1.5, 83, .5), (2, 80, 1), (3, 76, .9)], [(0, 81, 2.5), (3, 83, .9)],
           [(0, 80, 1), (1, 76, 1), (2, 71, 1.9)], [(0, 75, 1.5), (1.5, 71, .5), (2, 66, 1.9)]]
    for bar in range(8, 16): seq(m, lead, air[bar - 8], bar, .085, rev=.45, ech=.35)
    for bar in range(16, 24): seq(m, vibes, air[bar - 16], bar, .09, rev=.6, ech=.4)
    return m.mix(rt=2.6, duck=.45, rms=-17)

def m_poursuite():
    """Pin-pon : mi phrygien, 144"""
    m = Morceau(144, 24)
    roots = [28, 28, 29, 26]
    for bar in range(24):
        r = roots[(bar // 2) % 4] if bar >= 8 else (29 if bar % 4 == 3 else 28)
        for k in range(16):
            n = r + 12 + (12 if k in (3, 11, 14) else 0) + (1 if k == 15 and bar % 2 else 0)
            m.n(bass(hz(n - 0), .22 * m.beat * 1.6, bright=1500), bar, k * .25, .24 if k % 4 == 0 else .17, bus="nappe", hum=.001)
        ost = [64, 64, 65, 64, 67, 64, 65, 62]
        for k in range(8):
            for det, pan in ((0, -.5), (12, .5)):
                m.n(pluck(hz(ost[k] + det + (r - 28)), .2, bright=3800, dec=.09), bar, k * .5, .10 if det == 0 else .055, pan=pan, rev=.25, hum=.001)
        for b in range(4): m.kick(bar, b, kick(f0=150, f1=52, d=.24), .55)
        m.kick(bar, 2.75, kick(.7, 150, 52, .2), .3)
        for b in (1, 3): m.n(snare(1, tone=210), bar, b, .34, bus="batt", rev=.3)
        if bar % 2: m.n(snare(.5), bar, 3.75, .2, bus="batt")
        for k in range(16): m.n(hat(1, .022), bar, k * .25, .07 if k % 2 == 0 else .035, pan=.3, bus="batt", hum=.001)
        if bar >= 4 and bar % 4 in (0, 2):
            for b, d in ((0, .35), (.75, .35), (1.5, .8)):
                for n in (52 + r - 28, 59 + r - 28, 64 + r - 28):
                    m.n(brass(hz(n), d * m.beat * 1.3), bar, b, .10, rev=.35)
        if bar % 8 == 7:
            for k in range(16): m.n(tom([200, 160, 125, 95][k // 4]), bar, k * .25, .14 + k * .012, pan=.5 - k / 16, bus="batt", rev=.3)
        if bar % 8 == 0: m.n(crash(), bar, 0, .14, bus="batt", rev=.3)
        if 16 <= bar:
            seq(m, lead, [[(0, 76, 1.5), (1.5, 77, .5), (2, 79, 2)], [(0, 77, 1), (1, 76, 3)], [(0, 76, 1.5), (1.5, 79, .5), (2, 83, 2)], [(0, 82, 1), (1, 81, 1), (2, 77, 2)]][bar % 4], bar, .075, rev=.4, ech=.2)
        m.pad([52 + r - 28, 59 + r - 28], bar, 4, .022, cut=900 + bar * 60, a=.2, r=.3)
    return m.mix(rt=1.4, duck=.35, rms=-16.5, drive=1.15)

def m_mission():
    """Le plan : la mineur, 108, tension feutrée"""
    m = Morceau(108, 16)
    acc = [(33, [57, 60, 64, 69]), (33, [57, 60, 64, 71]), (29, [57, 60, 65, 69]), (28, [56, 59, 64, 68])]
    for bar in range(16):
        root, ch = acc[bar % 4]
        m.pad([ch[0] - 12, ch[2] - 12], bar, 4, .045, cut=600 + bar * 55, a=.8, r=1.0)
        for i, k in enumerate((0, 3, 6, 8, 11, 14)):
            n = ch[[0, 2, 1, 0, 3, 2][i]]
            m.n(pluck(hz(n), .3, bright=900 + bar * 130, dec=.13), bar, k * .25, .14, pan=-.3 if i % 2 else .3, rev=.3, ech=.3, hum=.002)
        m.n(bass(hz(root + 12), .7 * m.beat, bright=250), bar, 0, .32)
        m.n(bass(hz(root + 12), .3 * m.beat, bright=250), bar, 1.5, .22)
        m.n(bass(hz(root + 12), .7 * m.beat, bright=250), bar, 2.5, .25)
        m.kick(bar, 0, kick(f0=100, f1=42, d=.4), .46)
        m.kick(bar, 2.5, kick(.6, 100, 42, .3), .3)
        if bar >= 4:
            for b in (1, 3): m.n(rim(), bar, b, .12, pan=.25, bus="batt", rev=.5)
            for k in range(8): m.n(hat(1, .02), bar, k * .5 + .25, .035, pan=-.35, bus="batt")
        if bar >= 8:
            for k in range(16): m.n(shaker(), bar, k * .25, .02 + .025 * (k % 4 == 0), pan=.5, bus="batt")
    for bar, ns in {3: [(2, 80, 1.5)], 7: [(2, 83, 1), (3, 80, .9)], 8: [(0, 81, 3)], 10: [(0, 84, 3)], 11: [(1, 83, 1), (2, 80, 1.8)],
                    12: [(0, 76, 1.5), (2, 81, 1.8)], 13: [(2, 83, 1.8)], 14: [(0, 84, 1.5), (2, 88, 1.8)], 15: [(0, 86, 1), (1, 83, 1), (2, 80, 1.8)]}.items():
        seq(m, bell, ns, bar, .06, pan=.2, rev=.7, ech=.35)
    return m.mix(rt=2.4, duck=.25, rms=-18.5)

def m_boum():
    """Boum 20 (autoradio) : fa mineur, 122, house"""
    m = Morceau(122, 16)
    acc = [(29, [56, 60, 63, 67]), (29, [56, 60, 63, 67]), (25, [56, 60, 61, 65]), (27, [55, 58, 62, 65])]
    for bar in range(16):
        root, ch = acc[bar % 4]
        for b in range(4): m.kick(bar, b, kick(f0=150, f1=50, d=.3), .58)
        for b in (1, 3): m.n(clap(), bar, b, .24, bus="batt", rev=.3)
        for b in range(4): m.n(hat(1, .14), bar, b + .5, .09, pan=.25, bus="batt")
        for k in range(16):
            if k % 4 != 2: m.n(hat(1, .018), bar, k * .25, .035, pan=-.4, bus="batt")
        for b in (.5, 1.5, 2.5, 3.5): m.n(bass(hz(root + 12), .4 * m.beat, bright=1100), bar, b, .33, bus="nappe")
        m.n(bass(hz(root + 24), .2 * m.beat, bright=1100), bar, 3.75, .18, bus="nappe")
        for b in (0, .75, 2, 2.75):
            for n in ch: m.n(brass(hz(n), .22), bar, b, .05, pan=(n % 5 - 2) * .2, rev=.4, ech=.15)
        if bar >= 8: seq(m, lead, [[(0, 72, .4), (.5, 75, .4), (1.5, 72, .8), (3, 68, .5)], [(0, 70, .4), (.5, 72, 1.2), (2.5, 68, .4), (3, 65, .8)]][bar % 2], bar, .09, rev=.35, ech=.3)
        if bar % 8 == 0: m.n(crash(), bar, 0, .10, bus="batt", rev=.3)
    return m.mix(rt=1.3, duck=.5, rms=-16.5, drive=1.1)

def musique():
    for nom, f in (("m_menu", m_menu), ("m_jour", m_jour), ("m_nuit", m_nuit), ("m_poursuite", m_poursuite), ("m_mission", m_mission), ("m_boum", m_boum)):
        x = f(); boucle(x, nom, 96); print(nom, round(x.shape[1] / SR, 1), "s")

# ---------------------------------------------------------------- bruitages
def m(*parts, d=None):
    """mélange mono de (signal, départ, gain)"""
    n = max(int(a * SR) + len(s) for s, a, g in parts)
    out = np.zeros(max(n, int((d or 0) * SR)))
    for s, a, g in parts:
        i = int(a * SR); out[i:i + len(s)] += s * g
    return out

def nb(d, lo=None, hi=None, dec=None, a=.001, order=2, peak=None, q=4):
    x = filt(noise(int(d * SR) + 64), lo=lo, hi=hi, order=order, peak=peak, q=q)[:int(d * SR)]
    x /= np.max(np.abs(x)) + 1e-9
    return x * env(len(x), a, dec, min(.02, d / 4))

def sw(f0, f1, d, dec=None, a=.002, harm=(1,)):
    t = t_(d); f = f0 * (f1 / f0) ** (t / d); ph = TAU * np.cumsum(f) / SR
    x = sum(h * np.sin(k * ph) for k, h in enumerate(harm, 1))
    return x * env(len(t), a, dec, min(.03, d / 3))

def modal(freqs, decs, d, amps=None, jit=0):
    t = t_(d); x = np.zeros_like(t)
    for i, (f, k) in enumerate(zip(freqs, decs)):
        x += (amps[i] if amps else 1 / (1 + i * .4)) * np.sin(TAU * f * (1 + RNG.uniform(-jit, jit)) * t + RNG.uniform(0, TAU)) * np.exp(-t / k)
    return x * env(len(t), .001, None, .02)

def petite_salle(x, rt=.35, wet=.18):
    n = len(x) + int(rt * SR); y = np.zeros((2, n)); y[:, :len(x)] = x
    return x if wet == 0 else (y[0] + reverb(y, rt, 6000, .006, 11)[0] * wet)

def glou(f, d=.06):
    return sw(f, f * 2.2, d, dec=d / 2)

def pas(sol):
    r = RNG.uniform(.9, 1.1)
    if sol == "bitume":
        return m((nb(.07, 90, 900, .015), 0, .8), (nb(.05, 1800, 7000, .008), 0, .35), (nb(.09, 1200, 5000, .022), .035, .22), (sw(120 * r, 60, .05, .015), 0, .5))
    if sol == "beton":
        return m((nb(.06, 200, 2200, .01), 0, .8), (modal([950 * r, 2300 * r], [.008, .005], .05), 0, .25), (nb(.07, 2500, 8000, .015), .045, .2), (sw(150 * r, 70, .05, .012), 0, .4))
    if sol == "sable":
        return m((nb(.2, 700, 5000, .06, .025), 0, .6), (nb(.14, 150, 700, .04, .01), 0, .6), *[(nb(.012, 3000, 9000, .003), RNG.uniform(.01, .14), .25) for _ in range(12)])
    if sol == "herbe":
        return m((nb(.16, 1800, 8000, .045, .02), 0, .45), (nb(.1, 80, 500, .025, .008), 0, .7), *[(nb(.01, 4000, 10000, .003), RNG.uniform(0, .12), .2) for _ in range(9)])
    if sol == "bois":
        return m((modal([140 * r, 330 * r, 610 * r, 1150 * r], [.05, .03, .02, .01], .2), 0, .6), (nb(.03, 800, 5000, .006), 0, .4))
    if sol == "metal":
        return m((modal([410 * r, 1070 * r, 1890 * r, 3120 * r], [.12, .09, .06, .04], .35), 0, .4), (nb(.04, 1000, 7000, .008), 0, .5), (sw(130, 60, .06, .02), 0, .5))
    return m((nb(.22, 700, 4500, .06, .008), 0, .6), (nb(.1, 100, 800, .03), 0, .5), *[(glou(RNG.uniform(350, 900), .05), RNG.uniform(.02, .16), .2) for _ in range(5)])

def voix(f0, d, formants, amp=1.0, glide=1.0):
    """syllabe synthétique : harmoniques pondérées par des formants"""
    t = t_(d); f = f0 * glide ** (t / d); ph = TAU * np.cumsum(f) / SR; x = np.zeros_like(t)
    for k in range(1, int(4200 / f0)):
        fk = k * f0
        g = sum(a / (1 + ((fk - F) / bw) ** 2) for F, bw, a in formants) / k ** .5
        x += g * np.sin(k * ph + RNG.uniform(0, TAU))
    x /= np.max(np.abs(x)) + 1e-9
    return x * env(len(t), min(.04, d / 4), None, min(.08, d / 3)) * amp

VOY = [[(700, 110, 1), (1150, 130, .6), (2600, 200, .2)], [(400, 90, 1), (2000, 150, .5), (2600, 200, .25)], [(300, 80, 1), (2300, 180, .35)],
       [(500, 100, 1), (900, 110, .7), (2500, 200, .12)], [(350, 80, 1), (750, 100, .5)], [(550, 100, 1), (1600, 140, .5), (2500, 200, .2)]]

def fx():
    s = {}
    # interface
    s["hover"] = petite_salle(m((modal([1568, 3136], [.02, .012], .07, [1, .25]), 0, .5), (nb(.012, 4000, 10000, .003), 0, .15)), .25, .2) * .35
    s["click"] = petite_salle(m((modal([880, 1760, 2640], [.035, .02, .012], .12, [1, .35, .15]), 0, .6), (nb(.015, 2000, 9000, .003), 0, .5), (sw(240, 110, .05, .015), 0, .5)), .3, .15) * .8
    s["tick"] = petite_salle(m((modal([1245, 2490], [.025, .012], .08, [1, .3]), 0, .6), (nb(.01, 3000, 9000, .002), 0, .4)), .25, .15) * .6
    s["select"] = petite_salle(m((modal([988, 1976, 2964], [.09, .05, .03], .28, [1, .3, .12]), 0, .5), (nb(.01, 3000, 9000, .002), 0, .3)), .5, .25) * .7
    s["confirm"] = petite_salle(m((modal([659, 1318, 1977], [.14, .07, .04], .4, [1, .3, .1]), 0, .5), (modal([988, 1976, 2964], [.22, .1, .05], .6, [1, .3, .1]), .08, .55), (sw(180, 90, .1, .03), 0, .6), (nb(.3, 3000, 9000, .09, .1), .05, .08)), .9, .3)
    s["back"] = petite_salle(m((modal([740, 1480], [.07, .04], .2, [1, .25]), 0, .5), (modal([494, 988], [.1, .05], .26, [1, .25]), .065, .5)), .4, .2) * .7
    s["open"] = petite_salle(m((nb(.22, 600, 6000, .08, .09), 0, .25), (sw(300, 900, .14, .09, .02), 0, .2), (modal([1318, 2637], [.1, .05], .25, [1, .3]), .1, .3)), .5, .25)
    s["close"] = petite_salle(m((nb(.18, 500, 4000, .06, .02), 0, .25), (sw(700, 260, .14, .07, .01), 0, .25)), .4, .2)
    s["dice"] = petite_salle(m(*[(modal([RNG.uniform(1400, 2600), RNG.uniform(3000, 4500)], [.018, .01], .06), i * .045 + RNG.uniform(0, .015), .35 - i * .025) for i in range(8)], (modal([1175, 2350], [.15, .08], .4), .4, .4)), .6, .25)
    s["start"] = petite_salle(m((sw(55, 40, .9, .35), 0, .9), (nb(.7, 200, 3000, .2, .25), 0, .3), *[(ep(hz(n), .9, .8), .18 + i * .055, .25) for i, n in enumerate((62, 69, 74, 76, 81))], (crash(.5, 1.2), .2, .2)), 1.6, .4)
    s["text"] = m((modal([620, 1240], [.012, .008], .04, [1, .2]), 0, .5)) * .3
    s["phone"] = petite_salle(m((modal([1046, 2093], [.08, .04], .18), 0, .5), (modal([1568, 3136], [.12, .06], .3), .09, .5)), .4, .2)
    s["buzz"] = m(*[(filt(sw(155, 150, .22, harm=(1, .6, .5, .35, .25)), hi=900) * (1 + .5 * np.sin(TAU * 27 * t_(.22))), a, .4) for a in (0, .34)])
    s["ring"] = petite_salle(m(*[(modal([1319, 2637, 3955], [.12, .07, .04], .25, [1, .3, .15]) if i % 2 == 0 else modal([1760, 3520], [.12, .06], .25), a, .5) for i, a in enumerate((0, .1, .2, .5, .6, .7))]), .6, .2)
    s["pop"] = petite_salle(m((sw(380, 1150, .07, .04), 0, .6), (nb(.012, 2000, 8000, .003), 0, .25)), .3, .2)
    s["equip"] = m((nb(.05, 1200, 7000, .012), 0, .6), (modal([1900, 3400], [.02, .012], .07), .0, .3), (nb(.06, 800, 5000, .015), .09, .7), (modal([760, 1520], [.04, .02], .12), .09, .4), (sw(130, 80, .06, .02), .09, .5))
    # argent, réussite, échec
    piece = lambda f: modal([f, f * 1.51, f * 2.24, f * 2.97], [.09, .07, .05, .03], .3, [.6, .5, .3, .2], .004)
    s["cash"] = petite_salle(m((nb(.05, 1500, 8000, .012), 0, .5), (piece(2350), .03, .4), (piece(2900), .1, .45), (piece(3300), .16, .3), (modal([1568, 3136, 4704], [.25, .12, .07], .6), .12, .35), (nb(.12, 3000, 10000, .03, .03), .02, .2)), .5, .22)
    s["coin"] = petite_salle(m((piece(2600), 0, .5), (piece(3450), .05, .4)), .35, .2)
    s["win"] = petite_salle(m(*[(brass(hz(n), d), a, g) for n, a, d, g in ((62, 0, .18, .35), (66, .1, .18, .35), (69, .2, .18, .35), (74, .32, .8, .4), (66, .32, .8, .25), (69, .32, .8, .25))], (kick(), 0, .6), (kick(), .32, .7), (crash(.6, 1.3), .32, .18), *[(vibes(hz(n), .2), .32 + i * .07, .18) for i, n in enumerate((86, 90, 93, 98))]), 1.2, .3)
    s["lose"] = petite_salle(m(*[(brass(hz(n), d), a, .35) for n, a, d in ((58, 0, .28), (57, .26, .28), (55, .52, .28), (52, .8, .9))], (bass(hz(28), .9), .8, .5), (kick(.8, 90, 35, .6), .8, .7)), 1.2, .3)
    # corps, combat
    for i in (1, 2, 3):
        r = 1 + (i - 2) * .1
        s[f"punch{i}"] = petite_salle(m((nb(.07, 300, 2500, .012), 0, .8), (sw(170 * r, 55, .11, .035), 0, .9), (nb(.02, 2000, 8000, .004), 0, .4), (nb(.08, 100, 600, .025), .008, .5)), .25, .15)
        s[f"kick{i}"] = petite_salle(m((sw(120 * r, 36, .22, .06), 0, 1), (nb(.12, 200, 1400, .025), 0, .8), (nb(.03, 1500, 7000, .006), 0, .35), (nb(.1, 80, 400, .03), .012, .6)), .3, .18)
        s[f"whoosh{i}"] = m((nb(.2, 500 * r, 2600 * r, None, .11, peak=1300 * r, q=1.5) * np.sin(np.pi * np.linspace(0, 1, int(.2 * SR))) ** 1.5, 0, .5))
        s[f"oof{i}"] = petite_salle(m((voix(135 * r, .19, VOY[0 if i < 3 else 3], 1, .72), 0, .6), (nb(.1, 300, 1500, .03, .01), 0, .15)), .25, .12)
    s["ko"] = petite_salle(m((sw(150, 32, .5, .14), 0, 1), (nb(.2, 100, 1500, .05), 0, .8), (voix(120, .45, VOY[3], .8, .55), .08, .35), (sw(90, 35, .2, .05), .46, .8), (nb(.18, 80, 700, .05), .46, .6)), .7, .25)
    s["hitmetal"] = petite_salle(m((modal([310, 780, 1420, 2650], [.18, .1, .07, .04], .5, jit=.01), 0, .5), (nb(.05, 500, 6000, .01), 0, .7), (sw(140, 50, .1, .03), 0, .7)), .4, .2)
    s["jump"] = m((nb(.13, 300, 2500, .05, .03), 0, .35), (voix(160, .1, VOY[0], .5, 1.25), .0, .18), (nb(.05, 80, 500, .012), 0, .5))
    s["land"] = m((sw(110, 40, .16, .045), 0, .8), (nb(.12, 100, 1600, .03), 0, .7), (nb(.1, 1500, 6000, .025), .03, .2))
    for sol in ("bitume", "beton", "sable", "herbe", "bois", "metal", "eau"):
        for i in (1, 2, 3, 4): s[f"pas_{sol}{i}"] = pas(sol) * .8
    for i in (1, 2): s[f"nage{i}"] = petite_salle(m((nb(.45, 250, 2600, .16, .12), 0, .5), *[(glou(RNG.uniform(250, 700), .07), RNG.uniform(.05, .35), .18) for _ in range(8)]), .3, .15)
    s["splash"] = petite_salle(m((nb(.6, 500, 9000, .16, .006), 0, .7), (nb(.4, 60, 700, .1), 0, .9), (sw(130, 45, .3, .08), 0, .6), *[(glou(RNG.uniform(250, 900), .07), RNG.uniform(.12, .8), .22) for _ in range(22)]), .5, .2)
    # armes
    s["shot"] = petite_salle(m((nb(.018, 800, 12000, .006, .0003), 0, 1.6), (nb(.22, 120, 4500, .045), 0, .9), (sw(190, 45, .18, .05), 0, 1), (nb(.4, 200, 1800, .12, .02), .03, .3)), .9, .35)
    s["pump"] = petite_salle(m((nb(.02, 600, 12000, .008, .0003), 0, 1.8), (nb(.4, 70, 3000, .09), 0, 1), (sw(120, 30, .4, .11), 0, 1.2), (nb(.04, 1500, 7000, .01), .55, .5), (modal([900, 2100], [.02, .01], .06), .55, .3), (nb(.05, 1000, 6000, .012), .68, .6), (modal([620, 1500], [.025, .012], .07), .68, .35)), 1.1, .35)
    t = t_(.34)
    s["taser"] = petite_salle(m((filt(noise(len(t)), lo=1800, hi=9000) * (np.sin(TAU * 62 * t) > .3) * env(len(t), .002, None, .03), 0, .7), (sw(1500, 1350, .34, harm=(1, .5, .4)) * (np.sin(TAU * 62 * t) > 0), 0, .18)), .3, .15)
    # véhicules
    s["door"] = petite_salle(m((nb(.03, 1200, 6000, .007), 0, .4), (sw(130, 55, .18, .045), .11, .9), (nb(.14, 90, 900, .03), .11, .8), (modal([520, 1180, 2240], [.04, .02, .012], .14), .11, .25)), .3, .18)
    s["porte"] = petite_salle(m((modal([1700, 2900], [.015, .01], .05), 0, .3), (sw(330, 280, .25, a=.08, harm=(1, .7, .5, .4, .3)) * .12 * (1 + noise(int(.25 * SR)) * .6), .05, 1), (sw(100, 50, .15, .04), .36, .8), (nb(.1, 100, 1200, .025), .36, .6)), .6, .3)
    s["crash"] = petite_salle(m((sw(95, 28, .5, .14), 0, 1.2), (nb(.35, 100, 3500, .08), 0, 1), (modal([220, 517, 933, 1470, 2310], [.2, .16, .1, .08, .05], .7, jit=.02), 0, .35),
                                 *[(modal([RNG.uniform(2500, 6500), RNG.uniform(5000, 9000)], [.05, .03], .16), RNG.uniform(.02, .55), .14) for _ in range(16)], (nb(.6, 1500, 7000, .18, .02), .03, .3)), .7, .25)
    s["bump"] = petite_salle(m((sw(110, 45, .16, .04), 0, 1), (nb(.09, 120, 1500, .022), 0, .8), (modal([340, 790], [.05, .03], .15), 0, .2)), .3, .15)
    s["glass"] = petite_salle(m((nb(.08, 2000, 11000, .02), 0, .8), *[(modal([RNG.uniform(2200, 7000), RNG.uniform(4000, 10000)], [.08, .05], .25), RNG.uniform(.01, .5), .18) for _ in range(30)]), .5, .2)
    s["shift"] = m((nb(.06, 300, 2500, .012), 0, .5), (modal([640, 1300], [.012, .008], .04), .02, .3), (nb(.12, 200, 1200, .03, .02), .03, .25))
    horn = lambda f, d: filt(np.tanh(2.2 * (additive(f, d, SAW[:20]) + additive(f * 1.26, d, SAW[:16]) * .8)), lo=250, hi=4200) * env(int(d * SR), .015, None, .05)
    s["horn"] = petite_salle(m((horn(415, .42), 0, .55)), .35, .15)
    s["horn_far"] = filt(petite_salle(m((horn(350, .2), 0, .4), (horn(350, .25), .28, .4)), .8, .5), hi=1800)
    s["freins"] = m((nb(.5, 2200, 7000, .2, .06, peak=3300, q=9), 0, .35), (sw(2900, 2600, .45, .2, .08), 0, .08))
    # monde
    def radio_voix():
        x = m(*[(voix(RNG.uniform(120, 190), RNG.uniform(.08, .16), VOY[RNG.integers(0, len(VOY))], 1, RNG.uniform(.85, 1.15)), .14 + i * .15, .8) for i in range(7)])
        x = np.tanh(filt(x, lo=500, hi=2600) * 3) * .5
        return m((nb(.1, 900, 4000, .04, .003), 0, .5), (x, 0, .7), (filt(noise(int(1.3 * SR)), lo=900, hi=3500) * env(int(1.3 * SR), .01, None, .03), 0, .06), (modal([1500], [.04], .1), 1.3, .5), (nb(.08, 900, 4000, .03), 1.34, .35))
    s["radio1"] = radio_voix(); s["radio2"] = radio_voix()
    for i, d in ((1, 3.6), (2, 4.4)):
        t = t_(d)
        rumble = filt(noise(len(t)), hi=220, order=2); rumble /= np.max(np.abs(rumble))
        bosses = sum(a * np.exp(-((t - c) / w) ** 2) for c, w, a in ((.15, .12, 1), (.7, .35, .7), (1.6 + i * .3, .5, .55), (2.6, .8, .3)))
        s[f"tonnerre{i}"] = petite_salle(m((rumble * bosses * env(len(t), .01, None, .5), 0, 1), (nb(.35, 400, 7000, .07, .002), .05 if i == 1 else .4, .6 if i == 1 else .25)), 1.8, .4)
    cri = lambda f, d: filt(voix(f, d, [(1300, 300, 1), (2900, 500, .8)], 1, .7), lo=600)
    s["mouette"] = petite_salle(m((cri(900, .38), 0, .4), (cri(820, .25), .45, .35), (cri(780, .22), .75, .28)), .8, .3)
    s["chien"] = petite_salle(m(*[(np.tanh(voix(330, .13, VOY[3], 1, .65) * 2.5) * .6, a, g) for a, g in ((0, .6), (.24, .5))]), .9, .45)
    s["vapeur"] = m((nb(.8, 2500, 11000, .3, .05), 0, .4))
    s["clunk"] = petite_salle(m((modal([180, 420, 960], [.08, .05, .03], .25), 0, .6), (nb(.05, 300, 3000, .012), 0, .5)), .7, .3)
    s["bulle"] = petite_salle(m(*[(glou(RNG.uniform(300, 800), .06), i * .09 + RNG.uniform(0, .04), .35) for i in range(6)]), .5, .25)
    # assemblage en une seule bande
    gap = int(.16 * SR); bande = [np.zeros(gap)]; pos = gap
    for nom, x in s.items():
        x = x - np.mean(x); x = filt(x, lo=40, order=2) if len(x) > 4000 else x
        x /= np.max(np.abs(x)) + 1e-9
        niveau = {"hover": .22, "text": .16, "tick": .4, "click": .5, "select": .5, "back": .5, "open": .45, "close": .4, "pop": .6}.get(nom, .62 if nom.startswith("pas_") else .84)
        x *= niveau * env(len(x), .0008, None, .006)
        INDEX["sprites"][nom] = [round(pos / SR, 4), round(len(x) / SR, 4)]
        bande += [x, np.zeros(gap)]; pos += len(x) + gap
    b = np.concatenate(bande); mp3(b, "fx", 80)
    print("fx", len(s), "sons", round(len(b) / SR, 1), "s")

# ---------------------------------------------------------------- ambiances
def mono_loop(d): return np.zeros((2, int(d * SR)))
def brun(L, lo, hi):
    x = filt(noise(L), lo=lo, hi=hi, order=2); return x / (np.std(x) + 1e-9)
def lent(L, cycles, prof=.5):
    """modulation lente périodique (nombre entier de cycles sur la boucle)"""
    t = np.arange(L) / L; x = sum(np.sin(TAU * c * t + RNG.uniform(0, TAU)) for c in cycles) / len(cycles)
    return 1 + prof * x
def passage(d, f0):
    """voiture qui passe : roulement + moteur avec effet Doppler"""
    t = t_(d); c = (t - d / 2) / (d / 5); e = 1 / (1 + c ** 2) * np.sin(np.pi * t / d)
    f = f0 * (1 - .09 * np.tanh(c))
    mot = sum(np.sin(k * TAU * np.cumsum(f) / SR) / k for k in range(1, 7))
    road = filt(noise(len(t)), lo=200, hi=1600); road /= np.std(road)
    return (road * .5 + filt(mot, hi=700) * .5) * e

def amb_out(x, nom, rms, rev=0, rt=1.6):
    y = x[0]
    if rev: y = y + reverb(x, rt, 4500, .02, 5)[0] * rev
    y = filt(y, lo=50, order=2); y *= 10 ** (rms / 20) / (np.std(y) + 1e-9); y = .8 * np.tanh(y / .8)
    boucle(y, nom, 56); print(nom, round(len(y) / SR, 1), "s")

def ambiances():
    # rue : ville au loin
    x = mono_loop(18); L = x.shape[1]
    add(x, brun(L, 40, 260) * lent(L, (2, 3), .3), 0, .35); add(x, brun(L, 300, 1800) * lent(L, (1, 4), .5), 0, .07)
    for a in (1.5, 7, 12.5): add(x, passage(5, RNG.uniform(60, 90)), a, .16)
    for a, f in ((4.2, 370), (13.8, 440)):
        h = additive(f, .28, SAW[:8]) + additive(f * 1.25, .28, SAW[:8]); add(x, filt(h, hi=1200) * env(len(h), .02, None, .08), a, .025)
    for a in (3, 3.25, 9.6, 15.8): add(x, modal([RNG.uniform(1800, 3000)], [.05], .15), a, .03)
    amb_out(x, "a_rue", -24, .5)
    # foule : brouhaha de voix (aucun mot)
    x = mono_loop(16); L = x.shape[1]
    for v in range(16):
        f0 = RNG.uniform(100, 150) if v % 2 else RNG.uniform(180, 260); a = RNG.uniform(0, 16); g = RNG.uniform(.05, .16)
        fin = a + 16
        while a < fin:
            for _ in range(RNG.integers(3, 9)):
                d = RNG.uniform(.09, .2)
                add(x, voix(f0 * RNG.uniform(.85, 1.25), d, VOY[RNG.integers(0, len(VOY))], 1, RNG.uniform(.9, 1.1)), a, g); a += d * .9
                if a >= fin: break
            a += RNG.uniform(.3, 2.0)
    add(x, brun(L, 200, 2000), 0, .012)
    amb_out(x, "a_foule", -23, .7, 1.1)
    # circulation proche
    x = mono_loop(16); L = x.shape[1]
    add(x, brun(L, 50, 400) * lent(L, (3, 5), .25), 0, .2)
    for a, d in ((0, 3.5), (2.2, 4), (5, 3), (7.3, 4.5), (10, 3.2), (12.4, 4), (14.2, 3)):
        add(x, passage(d, RNG.uniform(55, 130)), a, RNG.uniform(.2, .45))
    amb_out(x, "a_circulation", -23, .3)
    # pluie
    x = mono_loop(12); L = x.shape[1]
    add(x, brun(L, 1500, 9000) * lent(L, (3, 7, 11), .15), 0, .10); add(x, brun(L, 200, 1500), 0, .045)
    for _ in range(1500):
        f = RNG.uniform(1500, 6000); add(x, modal([f], [.004], .016), RNG.uniform(0, 12), RNG.uniform(.02, .14) ** 1.3)
    for _ in range(90): add(x, glou(RNG.uniform(500, 1400), .025), RNG.uniform(0, 12), RNG.uniform(.02, .07))
    amb_out(x, "a_pluie", -22, .25, .8)
    # mer
    x = mono_loop(20); L = x.shape[1]
    add(x, brun(L, 60, 500) * lent(L, (2,), .4), 0, .12)
    for a, amp in ((0, 1), (6.6, .7), (12.8, .9)):
        t = t_(8.5); monte = np.exp(-((t - 2.8) / 1.3) ** 2); ecume = np.exp(-((t - 4.4) / 1.6) ** 2)
        add(x, brun(len(t), 80, 900) * monte * env(len(t), .3, None, .5), a, .35 * amp)
        add(x, brun(len(t), 1200, 7000) * ecume * env(len(t), .3, None, .5) * (1 + .3 * noise(len(t))), a, .13 * amp)
    amb_out(x, "a_mer", -22, .2)
    # canal : clapot
    x = mono_loop(14); L = x.shape[1]
    add(x, brun(L, 200, 1200) * lent(L, (5, 9, 13), .6), 0, .03)
    for _ in range(70):
        a = RNG.uniform(0, 14); f = RNG.uniform(250, 800)
        for k in range(RNG.integers(1, 4)): add(x, glou(f * RNG.uniform(.8, 1.4), RNG.uniform(.03, .08)), a + k * RNG.uniform(.04, .1), RNG.uniform(.03, .14))
        add(x, nb(.2, 300, 1800, .07, .04), a, RNG.uniform(.02, .08))
    amb_out(x, "a_canal", -26, .35, 1.0)
    # nuit : grillons et ville lointaine
    x = mono_loop(14); L = x.shape[1]
    add(x, brun(L, 40, 220) * lent(L, (2, 3), .3), 0, .10)
    for f, per, g in ((4300, .62, .05), (3900, .93, .03), (4750, 1.17, .022)):
        n = int(round(14 / per))
        for i in range(n):
            a = i * 14 / n + RNG.uniform(-.03, .03)
            for k in range(3): add(x, np.sin(TAU * f * t_(.035)) * np.sin(np.pi * t_(.035) / .035), a + k * .055, g)
    add(x, passage(6, 70), 8, .05)
    amb_out(x, "a_nuit", -29, .35)
    # parc / forêt : oiseaux et feuillage
    x = mono_loop(16); L = x.shape[1]
    add(x, brun(L, 1800, 7000) * np.clip(lent(L, (2, 3, 5), .9), 0, None), 0, .014); add(x, brun(L, 100, 500), 0, .02)
    for _ in range(22):
        a = RNG.uniform(0, 16); f = RNG.uniform(2200, 4800); forme = RNG.integers(0, 3); g = RNG.uniform(.015, .09)
        for k in range(RNG.integers(2, 6)):
            s = sw(f, f * (1.35 if forme == 0 else .75), .07, .05, .01) if forme < 2 else sw(f, f, .09, a=.015) * (1 + np.sin(TAU * 38 * t_(.09)))
            add(x, s, a + k * (.1 if forme != 1 else .17), g)
    amb_out(x, "a_parc", -28, .45, 1.4)
    # quartier des néons : grésillement électrique et boîte au loin
    x = mono_loop(60 / 122 * 32); L = x.shape[1]; d = L / SR
    t = np.arange(L) / SR
    f100 = round(100 * d) / d
    hum = sum(np.sin(TAU * f100 * k * t) / k ** 1.3 for k in (1, 2, 3, 5, 7, 9, 13))
    add(x, hum * lent(L, (3, 8), .3), 0, .016)
    for k in range(32):
        add(x, filt(kick(f0=110, f1=55, d=.3), hi=160), k * 60 / 122, .22)
        if k % 4 >= 2: add(x, filt(bass(hz(33 if k % 8 < 4 else 36), .2), hi=260), (k + .5) * 60 / 122, .10)
    for _ in range(14):
        a = RNG.uniform(0, d)
        for k in range(RNG.integers(2, 9)): add(x, nb(.015, 1500, 8000, .004), a + k * RNG.uniform(.01, .05), RNG.uniform(.03, .12))
    add(x, brun(L, 60, 600) * lent(L, (2, 3), .3), 0, .06)
    amb_out(x, "a_neon", -26, .3)
    # atelier de la Combine : machines
    x = mono_loop(12); L = x.shape[1]; t = np.arange(L) / SR
    hum = sum(np.sin(TAU * 50 * k * t) / k for k in (1, 2, 4, 6))
    add(x, hum, 0, .035); add(x, brun(L, 120, 900) * lent(L, (6,), .25), 0, .045)
    clunk = m((modal([190, 430, 980], [.07, .04, .025], .22), 0, .6), (nb(.04, 400, 3500, .01), 0, .5))
    for k in range(10):
        add(x, clunk, k * 1.2, .16); add(x, nb(.3, 2500, 9000, .09, .02), k * 1.2 + .45, .045 if k % 2 else .02)
        add(x, sw(520, 610, .35, a=.1, harm=(1, .4, .3)), k * 1.2 + .7, .018)
    for _ in range(50): add(x, glou(RNG.uniform(200, 600), .05), RNG.uniform(0, 12), RNG.uniform(.02, .06))
    amb_out(x, "a_atelier", -25, .5, 1.0)

# ---------------------------------------------------------------- moteurs, sirène, crissement
def moteur(f0, d, res, cyl=(1, .82, .93, .76), bruit=.25, clac=0.0, drive=2.0, lp=3500, grave=.5):
    """explosions périodiques filtrées par les résonances de l'échappement (convolution circulaire)"""
    n = max(4, int(round(d * f0 / len(cyl))) * len(cyl)); L = int(round(n / f0 * SR))
    imp = np.zeros(L); nz = np.zeros(L)
    for k in range(n):
        i = int((k + RNG.uniform(-.025, .025)) * L / n) % L; a = cyl[k % len(cyl)] * RNG.uniform(.85, 1.15)
        imp[i] += a
        m_ = min(int(.45 * SR / f0), 900)
        idx = (i + np.arange(m_)) % L; nz[idx] += noise(m_) * np.exp(-np.arange(m_) / (m_ / 3)) * a
    t = t_(.12); ir = sum(a * np.sin(TAU * f * t) * np.exp(-t / k) for f, k, a in res)
    h = np.zeros(L); h[:len(ir)] = ir[:L]
    x = np.fft.irfft(np.fft.rfft(imp) * np.fft.rfft(h), L)
    x /= np.std(x) + 1e-9
    x += filt(nz, lo=400, hi=2500) / (np.std(nz) + 1e-9) * bruit
    if clac: c = filt(nz, lo=2200, hi=7000); x += c / (np.std(c) + 1e-9) * clac
    ph = np.arange(L) / L * n
    x += grave * np.sin(TAU * ph) * 1.4 + grave * np.sin(TAU * ph / 2) * .8
    x = np.tanh(x / 3 * drive)
    x = filt(x, lo=35, hi=lp, order=2)
    return x / (np.max(np.abs(x)) + 1e-9) * .68

# nom : (fréquences de base graves/aiguës, réglages)
MOTEURS = {
    "car":     ((52, 128), dict(res=[(95, .03, 1), (230, .014, .7), (520, .006, .45), (1150, .003, .2)])),
    "sport":   ((60, 160), dict(res=[(110, .035, 1), (310, .016, .9), (760, .008, .7), (1600, .004, .4)], cyl=(1, .55, .9, .62, 1, .7, .8, .5), bruit=.45, drive=3.2, lp=5200)),
    "heavy":   ((38, 82), dict(res=[(65, .045, 1), (160, .022, .8), (380, .01, .35)], clac=.7, bruit=.35, lp=3800, grave=.9)),
    "moto":    ((72, 205), dict(res=[(150, .02, .9), (390, .012, 1), (900, .006, .6), (2000, .003, .35)], cyl=(1, .7), bruit=.35, drive=2.8, lp=5500, grave=.3)),
    "scooter": ((84, 190), dict(res=[(240, .01, .8), (640, .008, 1), (1500, .004, .7), (2900, .002, .4)], cyl=(1, .9, .95, .86), bruit=.6, drive=2.4, lp=6000, grave=.12)),
    "kart":    ((66, 150), dict(res=[(180, .016, 1), (470, .01, 1), (1250, .004, .5)], cyl=(1, .8), bruit=.7, clac=.25, drive=2.6, lp=5000, grave=.25)),
    "boat":    ((34, 76), dict(res=[(70, .05, 1), (170, .025, .9), (340, .012, .3)], bruit=.8, lp=1700, grave=.8)),
}

def moteurs():
    for nom, ((lo, hi), kw) in MOTEURS.items():
        for suf, f in (("1", lo), ("2", hi)):
            boucle(moteur(f, 1.6, **kw), f"v_{nom}{suf}", 56)
            INDEX.setdefault("moteurs", {}).setdefault(nom, []).append(f)
    # sirène française à deux tons (la, ré) telle qu'entendue dans la rue
    def ton(f, d):
        t = t_(d); x = np.tanh(1.8 * additive(f, d, [1, .6, .45, .3, .2, .12, .08], phase0=0)); return x * env(len(t), .012, None, .012)
    s = np.concatenate([ton(435, .55), ton(580, .55)])
    s = filt(s, lo=300, hi=3800) + reverb(np.stack([s, s]), .9, 3000, .05, 9)[0] * .25
    boucle(s / np.max(np.abs(s)) * .6, "v_sirene", 56)
    L = int(1.5 * SR); t = np.arange(L) / SR
    x = np.zeros(L)
    for f, q, g in ((1750, 25, 1), (2350, 30, .7), (3500, 18, .3)):
        x += filt(noise(L), peak=f, q=q) * g
    x /= np.std(x); ph = TAU * 1750 * t + 6 * np.sin(TAU * 6 / 1.5 * t)
    x = x * .6 + np.sin(ph) * .5 + np.sin(ph * 4 / 3) * .25
    x *= 1 + .25 * np.sin(TAU * 14 / 1.5 * t) + .12 * np.sin(TAU * 31 / 1.5 * t)
    boucle(x / np.max(np.abs(x)) * .6, "v_pneus", 56)

PARTS = {"musique": musique, "bruitages": fx, "ambiances": ambiances, "moteurs": moteurs}
if __name__ == "__main__":
    path = os.path.join(ICI, "index.json")
    if os.path.exists(path): INDEX.update(json.load(open(path)))
    for nom in (sys.argv[1:] or list(PARTS)):
        RNG = np.random.default_rng(20 + len(nom))
        if nom == "bruitages": INDEX["sprites"] = {}
        if nom == "moteurs": INDEX["moteurs"] = {}
        PARTS[nom]()
    json.dump(INDEX, open(path, "w"), separators=(",", ":"))
    total = sum(os.path.getsize(os.path.join(ICI, f)) for f in os.listdir(ICI) if f.endswith(".mp3"))
    print("total", round(total / 1e6, 2), "Mo")
