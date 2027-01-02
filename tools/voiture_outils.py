"""Outils de modélisation des voitures (utilisés par voitures.py).
Coordonnées du jeu : x = largeur, y = hauteur, z = avant. On ne construit que la moitié x>=0, puis on la reflète.
Principe : la carrosserie est une surface spline (courbes de caractère tirées d'après les photos : ligne de bas de
caisse, plis, épaule, ceinture), avec arêtes franches choisies ; les vitres, optiques, calandres et passages de roue
sont ensuite découpés exactement dans la tôle à partir de contours tracés en vue de côté, de face ou de dessus."""
import math
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon, delaunay_2d_cdt

PI=math.pi; TAU=math.tau
def lerp(a,b,t): return a+(b-a)*t
def clamp(v,a=0.,b=1.): return a if v<a else b if v>b else v
def smooth(a,b,x):
    t=clamp((x-a)/((b-a) or 1e-9)); return t*t*(3-2*t)

def curve(pts):
    """courbe lisse sans dépassement passant par les points (t,v) ; renvoie une fonction"""
    if isinstance(pts,(int,float)): return lambda t,v=float(pts): v
    if callable(pts): return pts
    P=sorted(pts); n=len(P)
    xs=[p[0] for p in P]; ys=[p[1] for p in P]
    d=[(ys[i+1]-ys[i])/((xs[i+1]-xs[i]) or 1e-9) for i in range(n-1)]
    m=[0.]*n
    if n>1:
        m[0]=d[0]; m[-1]=d[-1]
        for i in range(1,n-1):
            if d[i-1]*d[i]<=0: m[i]=0.
            else:
                h0=xs[i]-xs[i-1]; h1=xs[i+1]-xs[i]
                w1=2*h1+h0; w2=h1+2*h0; m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i])
    def f(t):
        if n==1 or t<=xs[0]: return ys[0]
        if t>=xs[-1]: return ys[-1]
        lo,hi=0,n-1
        while hi-lo>1:
            md=(lo+hi)//2
            if xs[md]<=t: lo=md
            else: hi=md
        h=xs[hi]-xs[lo]; s=(t-xs[lo])/h; s2=s*s; s3=s2*s
        return (2*s3-3*s2+1)*ys[lo]+(s3-2*s2+s)*h*m[lo]+(-2*s3+3*s2)*ys[hi]+(s3-s2)*h*m[hi]
    return f

# ============================================================ triangles
# un sommet : (x,y,z,nx,ny,nz) ; un triangle : (v0,v1,v2,matière)
def norm3(x,y,z):
    l=math.sqrt(x*x+y*y+z*z) or 1.
    return x/l,y/l,z/l

def face_n(a,b,c):
    ux,uy,uz=b[0]-a[0],b[1]-a[1],b[2]-a[2]; vx,vy,vz=c[0]-a[0],c[1]-a[1],c[2]-a[2]
    return uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx

def oriente(t):
    """le sens des sommets suit les normales"""
    a,b,c,m=t; fx,fy,fz=face_n(a,b,c)
    if fx*(a[3]+b[3]+c[3])+fy*(a[4]+b[4]+c[4])+fz*(a[5]+b[5]+c[5])<0: return (a,c,b,m)
    return t

def grille(P,mat,dehors,miroir_u=(False,False),miroir_v=(False,False),ferme_v=False,aire=1e-9):
    """surface à partir d'une grille de points P[v][u] (numpy Nv x Nu x 3).
    dehors : fonction(point) -> vecteur indicatif vers l'extérieur ; miroir_* : la normale au bord est celle du plan x=0"""
    P=np.asarray(P,float); nv,nu=P.shape[:2]
    du=np.empty_like(P); dv=np.empty_like(P)
    du[:,1:-1]=P[:,2:]-P[:,:-2]; du[:,0]=P[:,1]-P[:,0]; du[:,-1]=P[:,-1]-P[:,-2]
    dv[1:-1]=P[2:]-P[:-2]; dv[0]=P[1]-P[0]; dv[-1]=P[-1]-P[-2]
    if ferme_v:
        dv[0]=P[1]-P[-2]; dv[-1]=dv[0]
    for k,flag in((0,miroir_u[0]),(-1,miroir_u[1])):
        if flag:
            nb=P[:,1 if k==0 else -2].copy(); nb[:,0]=-nb[:,0]
            du[:,k]=(P[:,1]-nb) if k==0 else (nb-P[:,-2])
    for k,flag in((0,miroir_v[0]),(-1,miroir_v[1])):
        if flag:
            nb=P[1 if k==0 else -2].copy(); nb[:,0]=-nb[:,0]
            dv[k]=(P[1]-nb) if k==0 else (nb-P[-2])
    N=np.cross(du,dv)
    L=np.linalg.norm(N,axis=2)
    # normales dégénérées (points confondus) : reprises des voisines
    for _ in range(3):
        bad=L<1e-9
        if not bad.any(): break
        for v,u in zip(*np.nonzero(bad)):
            s=np.zeros(3)
            for a,b in((v-1,u),(v+1,u),(v,u-1),(v,u+1)):
                if 0<=a<nv and 0<=b<nu and L[a,b]>=1e-9: s+=N[a,b]/L[a,b]
            N[v,u]=s
        L=np.linalg.norm(N,axis=2)
    L[L==0]=1; N=N/L[...,None]
    # orientation : un seul signe pour toute la grille (vote)
    vote=0.
    for v in range(0,nv,max(1,nv//6)):
        for u in range(0,nu,max(1,nu//12)):
            d=dehors(P[v,u]); vote+=float(np.dot(N[v,u],d))
    if vote<0: N=-N
    for m,flag in((0,miroir_u[0]),(-1,miroir_u[1])):
        if flag: N[:,m,0]=0; N[:,m]/=np.maximum(np.linalg.norm(N[:,m],axis=1),1e-9)[:,None]
    for m,flag in((0,miroir_v[0]),(-1,miroir_v[1])):
        if flag: N[m,:,0]=0; N[m]/=np.maximum(np.linalg.norm(N[m],axis=1),1e-9)[:,None]
    V=[[tuple(P[v,u])+tuple(N[v,u]) for u in range(nu)] for v in range(nv)]
    T=[]
    for v in range(nv-1):
        for u in range(nu-1):
            a,b,c,d=V[v][u],V[v][u+1],V[v+1][u+1],V[v+1][u]
            for tri in((a,b,c),(a,c,d)):
                fx,fy,fz=face_n(*tri)
                if fx*fx+fy*fy+fz*fz<aire*aire: continue
                mm=mat(v,u) if callable(mat) else mat
                T.append(oriente(tri+(mm,)))
    return T

def lisse(tris,angle=38):
    """recalcule les normales : moyenne (pondérée par l'aire) des faces voisines qui font moins de `angle` degrés"""
    F=[]
    for a,b,c,m in tris:
        f=face_n(a,b,c); F.append((f,norm3(*f)))
    at={}
    for i,(a,b,c,m) in enumerate(tris):
        for v in(a,b,c): at.setdefault((round(v[0],4),round(v[1],4),round(v[2],4)),[]).append(i)
    ca=math.cos(math.radians(angle)); out=[]
    for i,(a,b,c,m) in enumerate(tris):
        ni=F[i][1]; vs=[]
        for v in(a,b,c):
            s=[0.,0.,0.]
            for j in at[(round(v[0],4),round(v[1],4),round(v[2],4))]:
                f,n=F[j]
                if n[0]*ni[0]+n[1]*ni[1]+n[2]*ni[2]>=ca: s[0]+=f[0]; s[1]+=f[1]; s[2]+=f[2]
            vs.append((v[0],v[1],v[2])+norm3(*s))
        out.append((vs[0],vs[1],vs[2],m))
    return out

def raccorde(tris,angle=28):
    """moyenne les normales déjà calculées aux points communs (raccord entre pièces de la coque)"""
    at={}
    for i,t in enumerate(tris):
        for k in range(3):
            v=t[k]; at.setdefault((round(v[0],3),round(v[1],3),round(v[2],3)),[]).append((i,k))
    ca=math.cos(math.radians(angle)); new=[[t[0],t[1],t[2],t[3]] for t in tris]
    for key,L in at.items():
        if len(L)<2: continue
        ns=[tris[i][k][3:] for i,k in L]
        for (i,k),n in zip(L,ns):
            s=[0.,0.,0.]
            for m in ns:
                if m[0]*n[0]+m[1]*n[1]+m[2]*n[2]>=ca: s[0]+=m[0]; s[1]+=m[1]; s[2]+=m[2]
            v=tris[i][k]; new[i][k]=(v[0],v[1],v[2])+norm3(*s)
    return [tuple(t) for t in new]

def bouge(tris,d=(0,0,0),mat=None):
    out=[]
    for a,b,c,m in tris:
        out.append(tuple((v[0]+d[0],v[1]+d[1],v[2]+d[2])+v[3:] for v in(a,b,c))+(mat or m,))
    return out
def gonfle(tris,d,mat=None):
    """décale le long des normales"""
    return [tuple((v[0]+v[3]*d,v[1]+v[4]*d,v[2]+v[5]*d)+v[3:] for v in t[:3])+(mat or t[3],) for t in tris]
def envers(tris,d=0.,mat=None):
    """la même surface vue de l'intérieur, décalée de d vers l'intérieur"""
    out=[]
    for a,b,c,m in tris:
        vs=[(v[0]-v[3]*d,v[1]-v[4]*d,v[2]-v[5]*d,-v[3],-v[4],-v[5]) for v in(a,b,c)]
        out.append((vs[0],vs[2],vs[1],mat or m))
    return out
def matiere(tris,mat): return [t[:3]+(mat,) for t in tris]
def miroir(tris):
    out=[]
    for a,b,c,m in tris:
        vs=[(-v[0],v[1],v[2],-v[3],v[4],v[5]) for v in(a,b,c)]
        out.append((vs[0],vs[2],vs[1],m))
    return out
def transforme(tris,M3,t=(0,0,0)):
    """M3 : matrice 3x3 (rotation éventuellement avec échelle positive)"""
    M3=np.asarray(M3,float); Nm=np.linalg.inv(M3).T; t=np.asarray(t,float); out=[]
    for a,b,c,m in tris:
        vs=[]
        for v in(a,b,c):
            p=M3@v[:3]+t; n=Nm@v[3:]; n/=np.linalg.norm(n) or 1
            vs.append((p[0],p[1],p[2],n[0],n[1],n[2]))
        out.append(oriente((vs[0],vs[1],vs[2],m)))
    return out
def rotX(a): c,s=math.cos(a),math.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def rotY(a): c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rotZ(a): c,s=math.cos(a),math.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])

# ============================================================ découpe
VUES={ # (axes de projection, filtre sur la normale et la position, direction du rayon)
 'cote':((2,1),lambda n,p,s:n[0]>s,(-1,0,0)),
 'face':((0,1),lambda n,p,s:n[2]>s and p[2]>0,(0,0,-1)),
 'arriere':((0,1),lambda n,p,s:n[2]<-s and p[2]<0,(0,0,1)),
 'dessus':((0,2),lambda n,p,s:n[1]>s,(0,-1,0)),
 'dessous':((0,2),lambda n,p,s:n[1]<-s,(0,1,0)),
}

def _split(poly,ax,ay,nx,ny):
    """coupe un polygone (liste de (2d, sommet)) par la droite passant en (ax,ay) de normale (nx,ny) -> (dedans, dehors)"""
    d=[(q[0]-ax)*nx+(q[1]-ay)*ny for q,v in poly]
    if min(d)>=-1e-7: return poly,None
    if max(d)<=1e-7: return None,poly
    ins=[]; out=[]; n=len(poly)
    for i in range(n):
        (qa,va),(qb,vb)=poly[i],poly[(i+1)%n]; da,db=d[i],d[(i+1)%n]
        (ins if da>=0 else out).append(poly[i])
        if (da>=0)!=(db>=0):
            t=da/(da-db)
            q=(qa[0]+(qb[0]-qa[0])*t,qa[1]+(qb[1]-qa[1])*t)
            p=tuple(va[k]+(vb[k]-va[k])*t for k in range(3))
            nn=norm3(va[3]+(vb[3]-va[3])*t,va[4]+(vb[4]-va[4])*t,va[5]+(vb[5]-va[5])*t)
            ins.append((q,p+nn)); out.append((q,p+nn))
    return ins,out

def aire2(pts):
    return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:]+pts[:1]))/2

def triangule(poly):
    """triangles convexes couvrant un polygone 2D quelconque"""
    tr=tessellate_polygon([[Vector((p[0],p[1],0)) for p in poly]])
    out=[]
    for t in tr:
        pts=[poly[i] for i in t]
        if aire2(pts)<0: pts=pts[::-1]
        if abs(aire2(pts))>1e-8: out.append(pts)
    return out

def dans_poly(q,poly):
    x,y=q; c=False
    for a,b in zip(poly,poly[1:]+poly[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: c=not c
    return c

def decoupe(tris,poly,vue,seuil=.2,filtre=None):
    """sépare les triangles vus dans `vue` en (hors du contour, dans le contour), coupés exactement
    (seuls les triangles traversés par le contour sont redécoupés, par triangulation contrainte)"""
    (i,j),sel,_=VUES[vue]
    poly=[(float(a),float(b)) for a,b in poly]
    propre=[poly[0]]
    for p in poly[1:]:
        if math.dist(p,propre[-1])>1e-4: propre.append(p)
    if math.dist(propre[0],propre[-1])<1e-4: propre.pop()
    poly=propre
    aretes=[(a,b,min(a[0],b[0]),max(a[0],b[0]),min(a[1],b[1]),max(a[1],b[1])) for a,b in zip(poly,poly[1:]+poly[:1])]
    xs=[p[0] for p in poly]; ys=[p[1] for p in poly]; bx0,bx1,by0,by1=min(xs),max(xs),min(ys),max(ys)
    dehors=[]; dedans=[]
    for t in tris:
        a,b,c,m=t
        q=[(v[i],v[j]) for v in(a,b,c)]
        x0=min(q[0][0],q[1][0],q[2][0]); x1=max(q[0][0],q[1][0],q[2][0]); y0=min(q[0][1],q[1][1],q[2][1]); y1=max(q[0][1],q[1][1],q[2][1])
        if x1<bx0 or x0>bx1 or y1<by0 or y0>by1:
            dehors.append(t); continue
        n=((a[3]+b[3]+c[3])/3,(a[4]+b[4]+c[4])/3,(a[5]+b[5]+c[5])/3)
        p=((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3)
        if not sel(n,p,seuil) or (filtre and not filtre(p,n,m)):
            dehors.append(t); continue
        d=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(q[1][1]-q[0][1])
        proches=[e for e in aretes if not(e[3]<x0 or e[2]>x1 or e[5]<y0 or e[4]>y1)]
        if not proches or abs(d)<1e-9:
            (dedans if dans_poly(((q[0][0]+q[1][0]+q[2][0])/3,(q[0][1]+q[1][1]+q[2][1])/3),poly) else dehors).append(t); continue
        V=[Vector(qq) for qq in q]; E=[]
        for e in proches:
            n0=len(V); V+=[Vector(e[0]),Vector(e[1])]; E.append((n0,n0+1))
        res=delaunay_2d_cdt(V,E,[[0,1,2]] if d>0 else [[0,2,1]],0,1e-6)
        pts=res[0]
        morceaux=[]
        for f in res[2]:
            if len(f)!=3: continue
            P=[pts[k] for k in f]
            cx=(P[0][0]+P[1][0]+P[2][0])/3; cy=(P[0][1]+P[1][1]+P[2][1])/3
            w1=((cx-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(cy-q[0][1]))/d
            w2=((q[1][0]-q[0][0])*(cy-q[0][1])-(cx-q[0][0])*(q[1][1]-q[0][1]))/d
            if w1<-1e-6 or w2<-1e-6 or w1+w2>1+1e-6: continue
            morceaux.append((dans_poly((cx,cy),poly),P))
        if not morceaux or all(m_[0] for m_ in morceaux): (dedans if (morceaux or dans_poly((p[i],p[j]),poly)) else dehors).append(t); continue
        if not any(m_[0] for m_ in morceaux): dehors.append(t); continue
        cache={}
        def som(pt):
            k=(round(pt[0],6),round(pt[1],6))
            v=cache.get(k)
            if v is None:
                w1=((pt[0]-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(pt[1]-q[0][1]))/d
                w2=((q[1][0]-q[0][0])*(pt[1]-q[0][1])-(pt[0]-q[0][0])*(q[1][1]-q[0][1]))/d
                w0=1-w1-w2
                v=tuple(a[k_]*w0+b[k_]*w1+c[k_]*w2 for k_ in range(3))+norm3(*(a[k_]*w0+b[k_]*w1+c[k_]*w2 for k_ in range(3,6)))
                cache[k]=v
            return v
        f0=face_n(a,b,c)
        for dans,P in morceaux:
            vs=[som(pt) for pt in P]
            f=face_n(*vs)
            if f[0]*f[0]+f[1]*f[1]+f[2]*f[2]<1e-14: continue
            if f[0]*f0[0]+f[1]*f0[1]+f[2]*f0[2]<0: vs=[vs[0],vs[2],vs[1]]
            (dedans if dans else dehors).append((vs[0],vs[1],vs[2],m))
    return dehors,dedans

class Surface:
    """lancer de rayons sur un ensemble de triangles"""
    def __init__(self,tris):
        A=np.array([t[0] for t in tris],float); B=np.array([t[1] for t in tris],float); C=np.array([t[2] for t in tris],float)
        self.a=A[:,:3]; self.e1=B[:,:3]-A[:,:3]; self.e2=C[:,:3]-A[:,:3]
        self.na=A[:,3:]; self.nb=B[:,3:]; self.nc=C[:,3:]
    def rayon(self,o,d):
        d=np.asarray(d,float); o=np.asarray(o,float)
        h=np.cross(d,self.e2); a=np.einsum('ij,ij->i',self.e1,h)
        ok=np.abs(a)>1e-10; f=np.where(ok,1/np.where(ok,a,1),0)
        s=o-self.a; u=f*np.einsum('ij,ij->i',s,h)
        q=np.cross(s,self.e1); v=f*(q@d)
        t=f*np.einsum('ij,ij->i',self.e2,q)
        ok&=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(t>1e-6)
        if not ok.any(): return None
        idx=np.nonzero(ok)[0]; k=idx[np.argmin(t[idx])]
        p=o+d*t[k]; n=self.na[k]*(1-u[k]-v[k])+self.nb[k]*u[k]+self.nc[k]*v[k]
        n=n/(np.linalg.norm(n) or 1)
        return (float(p[0]),float(p[1]),float(p[2]),float(n[0]),float(n[1]),float(n[2]))
    def vise(self,q,vue):
        """point de la surface visé en (a,b) dans la vue"""
        (i,j),_,d=VUES[vue]
        o=[0.,0.,0.]; o[i]=q[0]; o[j]=q[1]
        k=3-i-j; o[k]=-d[k]*8
        return self.rayon(o,d)

def densifie(pts,pas,ferme=True):
    out=[]; L=list(pts)+([pts[0]] if ferme else [])
    for a,b in zip(L,L[1:]):
        n=max(1,int(math.dist(a,b)/pas))
        out+=[tuple(a[k]+(b[k]-a[k])*i/n for k in range(len(a))) for i in range(n)]
    if not ferme: out.append(tuple(pts[-1]))
    return out

def lisse2d(pts,n=6,ferme=True,coins=()):
    """adoucit un contour (Catmull-Rom) ; coins : indices restant anguleux"""
    L=list(pts); N=len(L); out=[]
    for i in range(N if ferme else N-1):
        p1,p2=L[i],L[(i+1)%N]
        p0=L[(i-1)%N] if (ferme or i>0) else p1
        p3=L[(i+2)%N] if (ferme or i+2<N) else p2
        if i in coins: p0=p1
        if (i+1)%N in coins: p3=p2
        for k in range(n):
            t=k/n; t2=t*t; t3=t2*t
            out.append(tuple(.5*((2*p1[d])+(-p0[d]+p2[d])*t+(2*p0[d]-5*p1[d]+4*p2[d]-p3[d])*t2+(-p0[d]+3*p1[d]-3*p2[d]+p3[d])*t3) for d in range(2)))
    if not ferme: out.append(tuple(L[-1]))
    return out

def projette(surf,contour,vue,pas=.025,ferme=True):
    out=[]
    for q in densifie(contour,pas,ferme):
        h=surf.vise(q,vue)
        if h: out.append(h)
    return out

# ============================================================ pièces
def tube(pts,r,mat,seg=6,ferme=False,bouts=True,ovale=None):
    """tube le long d'une ligne brisée de points 3D ; r : nombre ou liste"""
    P=[np.array(p[:3],float) for p in pts]
    Q=[P[0]]
    for p in P[1:]:
        if np.linalg.norm(p-Q[-1])>1e-4: Q.append(p)
    P=Q
    if len(P)<2: return []
    if ferme and np.linalg.norm(P[0]-P[-1])<1e-4: P=P[:-1]
    n=len(P); rings=[]; prev=None
    for k,p in enumerate(P):
        a=P[(k-1)%n] if (ferme or k>0) else p
        b=P[(k+1)%n] if (ferme or k<n-1) else p
        d=b-a; d/=np.linalg.norm(d) or 1
        if prev is None:
            u=np.cross(d,(0,1,0) if abs(d[1])<.9 else (1,0,0))
        else:
            u=prev-d*np.dot(prev,d)
        u/=np.linalg.norm(u) or 1; prev=u; v=np.cross(d,u)
        rr=r[min(k,len(r)-1)] if isinstance(r,(list,tuple)) else r
        rings.append([p+u*(rr*math.cos(i*TAU/seg))+v*(rr*math.sin(i*TAU/seg)) for i in range(seg+1)])
    if ferme: rings.append(rings[0])
    G=np.array(rings)
    centres=P+([P[0]] if ferme else [])
    T=[]
    for j in range(len(G)-1):
        for i in range(seg):
            a,b,c,d=G[j,i],G[j,i+1],G[j+1,i+1],G[j+1,i]
            def v(p,ctr):
                n_=p-ctr; n_=n_/(np.linalg.norm(n_) or 1); return tuple(p)+tuple(n_)
            va,vb,vc,vd=v(a,centres[j]),v(b,centres[j]),v(c,centres[j+1]),v(d,centres[j+1])
            for tri in((va,vb,vc),(va,vc,vd)):
                f=face_n(*tri)
                if sum(x*x for x in f)>1e-16: T.append(oriente(tri+(mat,)))
    if bouts and not ferme:
        for j,dirn in((0,P[0]-P[1]),(n-1,P[-1]-P[-2])):
            dn=dirn/(np.linalg.norm(dirn) or 1); c=tuple(P[j])+tuple(dn)
            for i in range(seg):
                a=tuple(G[j,i])+tuple(dn); b=tuple(G[j,i+1])+tuple(dn)
                if sum(x*x for x in face_n(c,a,b))>1e-16: T.append(oriente((c,a,b,mat)))
    return T

def loft(rings,mat,angle=40,bouts=(True,True),ferme=True):
    """peau entre des sections successives (listes de points 3D de même longueur)"""
    R=[[np.array(p,float) for p in r] for r in rings]
    n=len(R[0]); T=[]
    centre=sum((sum(r)/n for r in R))/len(R)
    def v(p): return tuple(p)+(0,0,0)
    for j in range(len(R)-1):
        for i in range(n if ferme else n-1):
            k=(i+1)%n
            a,b,c,d=R[j][i],R[j][k],R[j+1][k],R[j+1][i]
            for tri in((a,b,c),(a,c,d)):
                f=face_n(*tri)
                if sum(x*x for x in f)>1e-16: T.append((v(tri[0]),v(tri[1]),v(tri[2]),mat))
    for j,flag in((0,bouts[0]),(len(R)-1,bouts[1])):
        if flag:
            c=sum(R[j])/n
            for i in range(n):
                a,b=R[j][i],R[j][(i+1)%n]
                tri=(c,b,a) if j==0 else (c,a,b)
                if sum(x*x for x in face_n(*tri))>1e-16: T.append((v(tri[0]),v(tri[1]),v(tri[2]),mat))
    # orientation : vers l'extérieur (volume signé)
    vol=0.
    for a,b,c,m in T:
        pa,pb,pc=np.array(a[:3])-centre,np.array(b[:3])-centre,np.array(c[:3])-centre
        vol+=np.dot(pa,np.cross(pb,pc))
    if vol<0: T=[(a,c,b,m) for a,b,c,m in T]
    return lisse(T,angle)

def ellipse(c,u,v,a,b,n=16,e=2.):
    """section (super)elliptique : centre c, axes u et v, demi-tailles a et b"""
    c=np.array(c,float); u=np.array(u,float); v=np.array(v,float); out=[]
    for i in range(n):
        t=i*TAU/n; co,si=math.cos(t),math.sin(t)
        out.append(c+u*(a*math.copysign(abs(co)**(2/e),co))+v*(b*math.copysign(abs(si)**(2/e),si)))
    return out

def boite(c,s,mat,b=.02,n=4,rot=None):
    """boîte aux arêtes arrondies (loft de sections superelliptiques)"""
    sx,sy,sz=[x/2 for x in s]; b=min(b,sx*.9,sy*.9,sz*.9)
    if b<=0 or n<=2:
        P=[[np.array((x,y,z)) for x,y in((-sx,-sy),(sx,-sy),(sx,sy),(-sx,sy))] for z in(-sz,sz)]
        T=loft(P,mat,30)
        return transforme(T,np.eye(3) if rot is None else rot,c)
    rings=[]
    for z,k in((-sz,b),(-sz+b*.3,b*.3),(-sz+b,0),(sz-b,0),(sz-b*.3,b*.3),(sz,b)):
        rings.append(ellipse((0,0,z),(1,0,0),(0,1,0),sx-k,sy-k,max(12,n*4),5.))
    T=loft(rings,mat,50)
    M=np.eye(3) if rot is None else rot
    return transforme(T,M,c)

def revolution(prof,mats,seg=24,c=(0,0,0),angle=35):
    """profil [(x,r)] tourné autour de l'axe x ; mats : nom ou liste par bande ; faces vers l'extérieur du profil"""
    T=[]
    for k in range(len(prof)-1):
        (x0,r0),(x1,r1)=prof[k],prof[k+1]
        m=mats[k] if isinstance(mats,list) else mats
        for i in range(seg):
            a0=i*TAU/seg; a1=(i+1)*TAU/seg
            p=lambda x,r,a:(c[0]+x,c[1]+r*math.cos(a),c[2]+r*math.sin(a),0,0,0)
            A,B,C,D=p(x0,r0,a0),p(x0,r0,a1),p(x1,r1,a1),p(x1,r1,a0)
            for tri in((A,C,B),(A,D,C)):
                if sum(x*x for x in face_n(*tri))>1e-16: T.append(tri+(m,))
    return lisse(T,angle)

def sphere(c,r,mat,nu=12,nv=6,echelle=(1,1,1),demi=False):
    rings=[]
    for j in range(nv+1):
        a=-PI/2+PI*j/nv if not demi else PI/2*j/nv
        y=math.sin(a)*r; rr=max(1e-4,math.cos(a)*r)
        rings.append([(c[0]+rr*math.cos(i*TAU/nu)*echelle[0],c[1]+y*echelle[1],c[2]+rr*math.sin(i*TAU/nu)*echelle[2]) for i in range(nu)])
    return loft(rings,mat,60,(demi,False))

def plaque(contour3d,mat,n):
    """polygone plan (liste de points 3D), normale n"""
    pts=[Vector(p) for p in contour3d]
    tr=tessellate_polygon([pts]); T=[]
    n=norm3(*n)
    for t in tr:
        vs=[tuple(pts[i])+n for i in t]
        T.append(oriente((vs[0],vs[1],vs[2],mat)))
    return T

def bande(A,B,mat,dehors=None,angle=45):
    """bande de triangles entre deux lignes de points de même longueur"""
    T=[]
    for i in range(len(A)-1):
        a,b,c,d=A[i],A[i+1],B[i+1],B[i]
        for tri in((a,b,c),(a,c,d)):
            if sum(x*x for x in face_n(*tri))>1e-15: T.append(tuple(tuple(p[:3])+(0,0,0) for p in tri)+(mat,))
    if dehors is not None:
        out=[]
        for a,b,c,m in T:
            f=face_n(a,b,c)
            if np.dot(f,dehors)<0: b,c=c,b
            out.append((a,b,c,m))
        T=out
    return lisse(T,angle)
