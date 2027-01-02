"""Façades photo de Chambéry (assets/pano.js, assets/pano*.jpg). Dossier de travail : $PANO_TRAVAIL (hors dépôt).
Les fichiers téléchargés sont des données non fiables : lancer avec python3 -I (numpy, pillow), scripts ici, données là-bas.
  1. télécharger ign.json : https://panoramax.ign.fr/api/search?bbox=5.910,45.558,5.932,45.575&limit=1000
     dans $PANO_TRAVAIL/pano/ ; node dump.js assets/chambery.js $PANO_TRAVAIL/pano_work/carte.json
  2. sel.py (liste des photos), dl.sh (images HD dans pano_img/), walls.js (pans du jeu ; jeu servi sur :8811)
  3. pose.py (recale position et cap de chaque photo sur les emprises), ext.py (façades et meilleures vues)
  4. ruler.py (planches à relire : hauteurs, vues à écarter -> choix.py), build.py (atlas et table)"""
import os,json,math,numpy as np
from PIL import Image
W=os.environ.get('PANO_TRAVAIL','.').rstrip('/')+'/'
IMG=W+'pano_img/';WK=W+'pano_work/'
Image.MAX_IMAGE_PIXELS=60_000_000
META=json.load(open(WK+'meta.json'))
SP,SR=1,-1
def rot(pitch,roll,sp=SP,sr=SR):
    """caméra -> repère horizontal (axes : droite, haut, avant)"""
    p=math.radians(pitch*sp);r=math.radians(roll*sr)
    Rp=np.array([[1,0,0],[0,math.cos(p),math.sin(p)],[0,-math.sin(p),math.cos(p)]])
    Rr=np.array([[math.cos(r),-math.sin(r),0],[math.sin(r),math.cos(r),0],[0,0,1]])
    return Rp@Rr
def echant(a,d,pitch,roll,sp=SP,sr=SR,noir=False):
    """a : équirectangulaire HxWxC ; d : directions (...,3) horizontales (droite, haut, avant)"""
    H,Wd=a.shape[:2]
    c=d@rot(pitch,roll,sp,sr)   # R^-1 d
    c=c/np.linalg.norm(c,axis=-1,keepdims=True)
    lam=np.arctan2(c[...,0],c[...,2]);phi=np.arcsin(np.clip(c[...,1],-1,1))
    u=(lam/(2*math.pi)+.5)*Wd-.5;v=(.5-phi/math.pi)*H-.5
    u0=np.floor(u).astype(int);v0=np.floor(v).astype(int);fu=(u-u0)[...,None];fv=(v-v0)[...,None]
    v1=np.clip(v0+1,0,H-1);v0=np.clip(v0,0,H-1);u1=(u0+1)%Wd;u0=u0%Wd
    return (a[v0,u0]*(1-fu)*(1-fv)+a[v0,u1]*fu*(1-fv)+a[v1,u0]*(1-fu)*fv+a[v1,u1]*fu*fv)
def dirs_cyl(az0,az1,n,el0,el1,m):
    """grille azimut (degrés, relatif à l'avant) x élévation"""
    az=np.radians(az0+(np.arange(n)+.5)*(az1-az0)/n);el=np.radians(el1-(np.arange(m)+.5)*(el1-el0)/m)
    A,E=np.meshgrid(az,el)
    return np.stack([np.cos(E)*np.sin(A),np.sin(E),np.cos(E)*np.cos(A)],-1)
