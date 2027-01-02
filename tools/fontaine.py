"""Fontaine des Éléphants de Chambéry (~18,7 m). Écrit assets/fontaine.bin (lu par fontaine.js).
python tools/fontaine.py (module bpy). Repère de travail : celui de three.js ; Blender reçoit (x,-z,y)."""
import bpy, math, json, struct, os
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'fontaine.bin')
# (couleur, matière : 0 pierre, 1 fonte, 2 ivoire, 3 dorure, 4 drap, 5 bronze)
PIERRE,PIERRE2,FONTE,IVOIRE,OR,DRAP,BRONZE,OEIL=('#ded4bd',0),('#c6baa0',0),('#868d88',1),('#f0e9d2',2),('#d6b055',3),('#80624a',4),('#5f7468',5),('#101214',5)

class Lot:
    def __init__(s): s.v, s.t, s.m, s.s = [], [], [], []
    def mesh(s, verts, faces, mat, lisse=True):
        o = len(s.v); s.v += [Vector(p) for p in verts]
        for f in faces:
            for k in range(1, len(f)-1):
                s.t.append((o+f[0], o+f[k], o+f[k+1])); s.m.append(mat); s.s.append(lisse)
    def add(s, b, M=None):
        o = len(s.v); s.v += [M @ p for p in b.v] if M else list(b.v)
        s.t += [(a+o, c+o, d+o) for a, c, d in b.t]; s.m += b.m; s.s += b.s

def sphere(L, c, r, mat, n=10, m=7):
    vs = [Vector(c)+Vector((r[0]*math.sin(math.pi*j/m)*math.cos(2*math.pi*i/n), r[1]*math.cos(math.pi*j/m), r[2]*math.sin(math.pi*j/m)*math.sin(2*math.pi*i/n))) for j in range(m+1) for i in range(n)]
    L.mesh(vs, [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(m) for i in range(n)], mat)

def lathe(L, prof, n, mat, c=(0,0,0), lisse=False, phase=0.0, mod=None):
    vs = [(c[0]+math.cos(phase+2*math.pi*i/n)*r*(mod(i) if mod else 1), c[1]+y, c[2]-math.sin(phase+2*math.pi*i/n)*r*(mod(i) if mod else 1)) for r, y in prof for i in range(n)]
    L.mesh(vs, [(j*n+i, j*n+(i+1)%n, j*n+(i+1)%n+n, j*n+i+n) for j in range(len(prof)-1) for i in range(n)], mat, lisse)

def carre(L, d, y0, y1, mat, b=.06):
    k = math.sqrt(2); b = min(b, (y1-y0)/3)
    lathe(L, [((d-b)*k, y0), (d*k, y0+b), (d*k, y1-b), ((d-b)*k, y1), (.001, y1)], 4, mat, phase=math.pi/4)

def tube(L, pts, ray, n, mat):
    pts = [Vector(p) for p in pts]; vs = []
    for j, p in enumerate(pts):
        d = (pts[min(j+1, len(pts)-1)]-pts[max(j-1, 0)]).normalized()
        u = d.cross(Vector((1,0,0)) if abs(d.x) < .9 else Vector((0,0,1))).normalized(); w = d.cross(u)
        vs += [p+(u*math.cos(2*math.pi*i/n)+w*math.sin(2*math.pi*i/n))*ray[j] for i in range(n)]
    fs = [(j*n+i, j*n+n+i, j*n+n+(i+1)%n, j*n+(i+1)%n) for j in range(len(pts)-1) for i in range(n)]
    fs += [tuple(range(n)), tuple(range((len(pts)-1)*n, len(pts)*n))[::-1]]
    L.mesh(vs, fs, mat)

def bez(p0, p1, p2, p3, n):
    a, b, c, d = [Vector(p) for p in (p0, p1, p2, p3)]
    return [a*(1-t)**3+b*3*(1-t)**2*t+c*3*(1-t)*t*t+d*t**3 for t in [i/(n-1) for i in range(n)]]

def fondre(L, voxel, faces):
    """union organique par remaillage voxel, lissage puis allègement"""
    me = bpy.data.meshes.new('e'); me.from_pydata([Vector((p.x, -p.z, p.y)) for p in L.v], [], L.t)
    ob = bpy.data.objects.new('e', me); bpy.context.scene.collection.objects.link(ob)
    r = ob.modifiers.new('r', 'REMESH'); r.mode, r.voxel_size = 'VOXEL', voxel
    s = ob.modifiers.new('s', 'SMOOTH'); s.factor, s.iterations = .6, 3
    n = len(bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())).polygons)*2
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1.0, faces/max(1, n))
    res = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    res.calc_loop_triangles()
    out = [(v.co.x, v.co.z, -v.co.y) for v in res.vertices], [tuple(t.vertices) for t in res.loop_triangles]
    bpy.data.objects.remove(ob); return out

def oreille(L, s):
    cont = [(0,.72),(.42,.98),(.86,.92),(1.1,.55),(1.12,.02),(.98,-.55),(.7,-1.02),(.38,-1.12),(.16,-.72),(0,-.4)]
    o = Vector((s*.68, 3.42, 1.12)); u_ = Vector((s*.86, .02, -.5)).normalized(); v_ = Vector((0,1,0)); nor = u_.cross(v_).normalized()*(1 if s > 0 else -1)
    pt = lambda u, v, e: o+u_*u*1.04+v_*v+nor*(.34*math.sin(min(1, u/1.15)*math.pi)+e)
    n, K = len(cont), [.02,.45,.78,1.0]
    for face, e in ((1,.05), (-1,-.05)):
        vs = [pt(.34+(u-.34)*k, -.02+(v+.02)*k, e*(1.4-k*.7)) for k in K for u, v in cont]
        fs = []
        for j in range(3):
            for i in range(n):
                a, b = j*n+i, j*n+(i+1)%n; q = (a, a+n, b+n, b)
                fs.append(q if face*s < 0 else q[::-1])
        L.mesh(vs, fs, FONTE)
    bord = [pt(u, v, 0) for u, v in cont]; tube(L, bord+bord[:1], [.055]*(n+1), 6, FONTE)

def elephant():
    c = Lot()
    for p, r in (((0,2.38,-.25),(1.18,1.18,1.45)), ((0,3.0,.05),(1.02,.86,1.0)), ((0,2.95,.8),(.82,.88,.8)), ((0,3.28,1.38),(.78,.82,.68))):
        sphere(c, p, r, FONTE, 14, 10)
    for s in (-1,1):
        sphere(c, (s*.3,3.82,1.32), (.43,.36,.45), FONTE); sphere(c, (s*.43,2.78,1.6), (.3,.42,.34), FONTE); sphere(c, (s*.52,3.25,1.78), (.22,.17,.16), FONTE)
        tube(c, [(s*.68,2.35,.35), (s*.72,1.55,.68), (s*.73,1.05,.8), (s*.74,.45,.76), (s*.75,.16,.78), (s*.75,0,.78)], [.6,.46,.45,.38,.45,.47], 14, FONTE)
    tr = bez((0,3.05,1.78), (0,2.5,2.75), (0,1.15,2.05), (0,.72,2.6), 14)+bez((0,.72,2.6), (0,.45,2.9), (0,.55,3.2), (0,.9,3.14), 7)[1:]
    ray = [(.48-.35*(i/(len(tr)-1))**.75)*(.93 if 3 <= i < len(tr)-2 and i % 2 else 1) for i in range(len(tr))]
    tube(c, tr, ray, 14, FONTE)
    L = Lot(); L.mesh(*fondre(c, .055, 5200), FONTE)
    for s in (-1,1):
        oreille(L, s)
        tube(L, bez((s*.34,2.6,1.85), (s*.42,1.75,2.15), (s*.52,1.45,2.7), (s*.6,1.95,3.08), 12), [.125-.11*(i/11)**1.5 for i in range(12)], 9, IVOIRE)
        tube(L, [(s*.34,2.74,1.8), (s*.345,2.54,1.88)], [.17,.15], 10, DRAP)
        sphere(L, (s*.66,3.14,1.83), (.075,.06,.06), OEIL, 8, 5); sphere(L, (s*.665,3.235,1.81), (.12,.045,.08), FONTE, 8, 4)
        for k in (-1,0,1):
            sphere(L, (s*.75+math.sin(k*.62)*.43, .14, .78+math.cos(k*.62)*.43), (.14,.13,.09), IVOIRE, 8, 5)
    nz, na = 9, 19
    def drap(j, i, g=0.0):
        z = -1.0+1.62*j/(nz-1); a = -1.92+3.84*i/(na-1); k = math.sqrt(max(.12, 1-((z+.25)/1.45)**2))
        return Vector((math.sin(a)*(1.18*k+.1+g), 2.38+math.cos(a)*(1.18*k+.12+g+max(0, .42-abs(z-.05)*.22)), z))
    L.mesh([drap(j, i) for j in range(nz) for i in range(na)], [(j*na+i, (j+1)*na+i, (j+1)*na+i+1, j*na+i+1) for j in range(nz-1) for i in range(na-1)], DRAP)
    for j in (1, nz-1):
        tube(L, [drap(j, i, .03) for i in range(na)], [.065]*na, 6, OR)
    for i in (0, na-1):
        tube(L, [drap(j, i, .02) for j in range(nz)], [.07]*nz, 6, OR)
        for j in range(nz):
            p = drap(j, i); tube(L, [p, p+Vector((math.copysign(.03, p.x), -.3, 0))], [.035,.012], 5, OR)
    sphere(L, (0,3.72,2.03), (.16,.2,.07), OR, 10, 6)
    tube(L, bez((-.62,3.6,1.72), (-.3,3.95,2.06), (.3,3.95,2.06), (.62,3.6,1.72), 11), [.05]*11, 6, OR)
    return L

def monument():
    L = Lot(); N = 56
    lathe(L, [(9.15,-.35),(9.15,.16),(9.08,.22),(8.72,.22)], N, PIERRE2)
    lathe(L, [(8.56,.2),(8.56,.34),(8.44,.42),(8.4,.82),(8.6,.9),(8.66,1.0),(8.6,1.08),(8.0,1.08),(7.9,1.0),(7.86,.82),(7.86,.3),(3.2,.3)], N, PIERRE)
    for k in range(16):
        a = k*math.pi/8+math.pi/16; T = Lot(); carre(T, .19, .22, .92, PIERRE2, .05)
        L.add(T, Matrix.Translation((math.cos(a)*8.47, 0, -math.sin(a)*8.47)) @ Matrix.Rotation(a+math.pi/2, 4, 'Y'))
    c = 1/math.cos(math.pi/8)
    lathe(L, [(r*c, y) for r, y in [(3.85,.3),(3.85,.55),(3.62,.68),(3.45,.72),(3.45,1.34),(3.56,1.42),(3.74,1.52),(3.74,1.68),(3.6,1.72),(.001,1.72)]], 8, PIERRE, phase=math.pi/8)
    for k in range(4):
        T = Lot(); sphere(T, (0,1.05,3.52), (.26,.3,.14), BRONZE, 12, 8); sphere(T, (0,.92,3.62), (.11,.08,.1), BRONZE, 8, 5)
        lathe(T, [(.05,.5),(.3,.62),(.46,.74),(.5,.8),(.4,.8),(.05,.68)], 14, PIERRE2, (0,0,3.86), True)
        L.add(T, Matrix.Rotation(k*math.pi/2+math.pi/4, 4, 'Y'))
    carre(L, 1.45, 1.72, 5.2, PIERRE2, .12)
    for d, y0, y1, m in ((1.78,5.5,5.72,PIERRE),(1.95,5.72,5.96,PIERRE),(1.62,5.96,6.35,PIERRE2),(1.32,6.35,8.15,PIERRE),(1.46,8.15,8.3,PIERRE2),(1.66,8.3,8.55,PIERRE),(1.2,8.55,8.8,PIERRE2)):
        carre(L, d, y0, y1, m)
    for k in range(4):
        T = Lot()
        q = lambda x0, x1, y0, y1, z, m: T.mesh([(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)], [(0,1,2,3)], m, False)
        q(-1.02, 1.02, 6.55, 7.95, 1.33, BRONZE)
        for a, b in (((-1.06,6.53),(1.06,6.53)),((-1.06,7.97),(1.06,7.97)),((-1.06,6.53),(-1.06,7.97)),((1.06,6.53),(1.06,7.97))):
            tube(T, [(a[0],a[1],1.35),(b[0],b[1],1.35)], [.05,.05], 6, OR)
        if k % 2 == 0:
            for j in range(5):
                x, i = -.82, 0
                while x < .78:
                    d = .06+((j*7+i*5) % 6)*.022; q(x, min(.82, x+d), 7.62-j*.22, 7.72-j*.22, 1.335, OR); x += d+.035; i += 1
        else:
            for i in range(5):
                x = -.68+i*.34
                sphere(T, (x,7.45-(i%2)*.08,1.33), (.09,.1,.06), BRONZE, 8, 5); tube(T, [(x,7.33-(i%2)*.08,1.33),(x+.04,6.7,1.33)], [.1,.13], 7, BRONZE)
        L.add(T, Matrix.Rotation(k*math.pi/2, 4, 'Y'))
    lathe(L, [(1.16,8.8),(1.2,8.92),(1.1,9.04),(.92,9.1),(.98,9.22),(.9,9.32),(.82,9.36)], 24, PIERRE, lisse=True)
    y, rang = 9.36, 0
    while y < 14.9:
        r = .8-.18*(y-9.36)/5.6
        lathe(L, [(r*.9,y),(r,y+.2),(r*1.08,y+.33),(r*.9,y+.36)], 16, PIERRE if rang % 2 else PIERRE2, phase=rang*math.pi/16, mod=lambda i: 1.0 if i % 2 == 0 else .93)
        y += .36; rang += 1
    for k in range(4):
        T = Lot(); sphere(T, (0,10.15,.84), (.36,.46,.1), BRONZE, 14, 8); sphere(T, (0,10.15,.94), (.1,.1,.06), OR, 8, 5)
        for s in (-1,1):
            tube(T, [(-s*.58,9.45,.8),(s*.55,11.25,.82)], [.04,.04], 6, BRONZE); sphere(T, (s*.58,11.31,.82), (.07,.15,.05), OR, 8, 5)
        L.add(T, Matrix.Rotation(k*math.pi/2+math.pi/4, 4, 'Y'))
    lathe(L, [(.64,y),(.74,y+.08),(.66,y+.16),(.66,15.55),(.86,15.85),(1.04,15.98)], 24, PIERRE, lisse=True)
    for k in range(12):
        d = Vector((math.cos(k*math.pi/6), 0, -math.sin(k*math.pi/6)))
        tube(L, [d*.6+Vector((0,y+.1,0)), d*.82+Vector((0,y+.62,0)), d*1.08+Vector((0,y+.8,0))], [.13,.09,.03], 6, BRONZE)
    carre(L, 1.02, 15.98, 16.2, PIERRE, .05)
    lathe(L, [(.62,16.2),(.66,16.32),(.52,16.38),(.52,16.52),(.001,16.52)], 20, PIERRE2, lisse=True)
    # la statue : le général en habit long et cape, un rouleau à la main
    y = 16.52
    for s in (-1,1):
        tube(L, [(s*.16,y,.02),(s*.14,y+.45,0),(s*.12,y+.9,0)], [.1,.115,.15], 9, BRONZE); sphere(L, (s*.29,y+1.68,0), (.13,.07,.12), OR, 10, 5)
    lathe(L, [(.36,y+.6),(.31,y+.95),(.24,y+1.22),(.3,y+1.5),(.29,y+1.66),(.12,y+1.75)], 14, BRONZE, lisse=True)
    sphere(L, (0,y+1.95,.01), (.155,.19,.165), BRONZE, 12, 9); sphere(L, (0,y+2.04,-.03), (.175,.13,.18), BRONZE, 12, 7)
    n = 12; prof = [(.5,y+.2),(.42,y+.8),(.34,y+1.4),(.27,y+1.66)]
    vs = [(math.sin(math.pi*(.62+.76*i/(n-1)))*r, h, math.cos(math.pi*(.62+.76*i/(n-1)))*r-.03) for r, h in prof for i in range(n)]
    fs = [(j*n+i, j*n+i+1, (j+1)*n+i+1, (j+1)*n+i) for j in range(3) for i in range(n-1)]
    L.mesh(vs, fs, BRONZE); L.mesh(vs, [f[::-1] for f in fs], BRONZE)
    tube(L, [(.28,y+1.55,0),(.48,y+1.32,.18),(.56,y+1.4,.55)], [.11,.085,.06], 8, BRONZE); tube(L, [(.56,y+1.25,.58),(.56,y+1.62,.56)], [.055,.055], 8, IVOIRE)
    tube(L, [(-.28,y+1.55,0),(-.42,y+1.15,.02),(-.36,y+.82,.14)], [.11,.08,.06], 8, BRONZE); tube(L, [(-.36,y+.95,.16),(-.52,y+.1,-.06)], [.035,.02], 6, BRONZE)
    return L

def emballer(L, arbre, M=None):
    """normales (arêtes vives au-delà de 50°) et occlusion ambiante cuite dans la couleur de chaque sommet"""
    fn = [(L.v[b]-L.v[a]).cross(L.v[c]-L.v[a]) for a, b, c in L.t]
    cle = [tuple(int(round(x*500)) for x in p) for p in L.v]; autour = {}
    for k, t in enumerate(L.t):
        for i in t: autour.setdefault(cle[i], []).append(k)
    dirs = [(math.sqrt(1-(i+.5)/24)*math.cos(i*2.399963), math.sqrt(1-(i+.5)/24)*math.sin(i*2.399963), math.sqrt((i+.5)/24)) for i in range(24)]
    verts, idx, vus, ao_vu = [], [], {}, {}
    for k, t in enumerate(L.t):
        hexc, mat = L.m[k]; nk = fn[k].normalized()
        for i in t:
            p, n = L.v[i], nk
            if L.s[k]:
                s = Vector()
                for j in autour[cle[i]]:
                    if L.s[j] and fn[j].normalized().dot(nk) > .64: s += fn[j]
                if s.length: n = s.normalized()
            q = tuple(int(round(x*1000)) for x in p); nn = tuple(int(round(max(-1, min(1, x))*127)) for x in n)
            key = (q, nn, hexc)
            if key not in vus:
                if (q, nn) not in ao_vu:
                    wp, wn = (M @ p, M.to_3x3() @ n) if M else (p, n)
                    u = wn.orthogonal().normalized(); w = wn.cross(u); occ = 0.0
                    for d in dirs:
                        h = arbre.ray_cast(wp+wn*.025, u*d[0]+w*d[1]+wn*d[2], 1.6)
                        if h[0] is not None: occ += 1-(h[3]/1.6)*.6
                    ao_vu[(q, nn)] = max(.3, 1-occ/24*.9)
                col = [int(int(hexc[j:j+2], 16)*ao_vu[(q, nn)]**.75) for j in (1, 3, 5)]
                vus[key] = len(verts); verts.append((q, nn, mat, col))
            idx.append(vus[key])
    return verts, idx

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
el, mo = elephant(), monument()
poses = [Matrix.Rotation(k*math.pi/2, 4, 'Y') @ Matrix.Translation((0, 1.72, 1.55)) for k in range(4)]
tout = Lot(); tout.add(mo)
for M in poses: tout.add(el, M)
arbre = BVHTree.FromPolygons(tout.v, tout.t)
parts = [('socle', emballer(mo, arbre)), ('elephant', emballer(el, arbre, poses[0]))]
tete, corps = [], bytearray()
for nom, (verts, idx) in parts:
    assert len(verts) < 65536
    tete.append({'nom': nom, 'nv': len(verts), 'ni': len(idx)})
    for v in verts: corps += struct.pack('<3h', *v[0])
    for v in verts: corps += struct.pack('<3bB', *v[1], v[2])
    for v in verts: corps += struct.pack('<3B', *v[3])
    if len(corps) & 1: corps += b'\0'
    corps += struct.pack('<%dH' % len(idx), *idx)
h = json.dumps({'parts': tete}).encode(); h += b' '*(-(4+len(h)) % 4)
open(OUT, 'wb').write(struct.pack('<I', len(h))+h+corps)
print('triangles', (len(parts[0][1][1])+4*len(parts[1][1][1]))//3, 'octets', os.path.getsize(OUT), 'hauteur', max(p.y for p in mo.v))
