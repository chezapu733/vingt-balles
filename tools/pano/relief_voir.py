"""Contrôle à l'oeil du relief : dessine les éléments de assets/pano_relief.js sur les atlas.
   python3 -I tools/pano/relief_voir.py DOSSIER_SORTIE  (une image par façade ; numpy inutile, pillow seul)"""
import os,sys,json,re
from PIL import Image,ImageDraw
J=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')
D=json.loads(re.search(r'G\.PANO_RELIEF=(\[.*\]);',open(J+'/assets/pano_relief.js').read(),re.S).group(1))
C={'f':(0,255,255),'n':(0,160,255),'h':(0,90,255),'v':(255,0,0),'p':(255,0,255),'s':(255,255,0),'a':(255,140,0),
   'b':(0,255,0),'g':(140,255,140),'c':(255,255,255),'e':(255,120,180),'m':(0,0,0),'t':(160,90,255),'d':(255,60,60)}
A=[Image.open(J+'/assets/pano%d.jpg'%i).convert('RGB') for i in range(5) if os.path.exists(J+"/assets/pano%d.jpg"%i)]
os.makedirs(sys.argv[1],exist_ok=True)
for i,(page,x0,y0,x1,y1,L) in enumerate(D):
    im=A[page].crop((x0,y0,x1,y1));k=2 if x1-x0<700 else 1.4
    im=im.resize((int(im.width*k),int(im.height*k)));d=ImageDraw.Draw(im)
    for e in L:
        c,a,b,cc,dd=e[:5]
        d.rectangle([a*k,b*k,max(a+2,cc)*k,dd*k],outline=C[c],width=2)
    im.save(os.path.join(sys.argv[1],'r%02d_%d_%d.jpg'%(page,x0,y0)),quality=88)
print(len(D),'façades dessinées')
