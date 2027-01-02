"""Remplace trois cases de la planche du sol (assets/sol_coul.jpg, sol_nor.jpg) par des sols Poly Haven (CC0).
   python3 -I tools/sols.py DOSSIER_DES_JPG_1K assets
   (fichiers <nom>_diff_1k.jpg, _nor_gl_1k.jpg, _rough_1k.jpg de https://dl.polyhaven.org)"""
import sys,os
from PIL import Image,ImageEnhance
SRC,OUT=sys.argv[1:3]
CASES={0:('asphalt_04',.5,.62),      # bitume des rues : grain fin, sans grandes fissures
       1:('concrete_pavement_02',.8,1.08),  # trottoirs et rues piétonnes : dalles
       5:('cobblestone_floor_08',.75,.9)}   # pavés du centre ancien
coul=Image.open(os.path.join(OUT,'sol_coul.jpg')).convert('RGB');nor=Image.open(os.path.join(OUT,'sol_nor.jpg')).convert('RGB')
for k,(n,sat,gain) in CASES.items():
    xy=((k%2)*1024,(k//2)*1024)
    f=lambda m:Image.open(os.path.join(SRC,'%s_%s_1k.jpg'%(n,m))).resize((1024,1024),Image.LANCZOS)
    coul.paste(ImageEnhance.Brightness(ImageEnhance.Color(f('diff').convert('RGB')).enhance(sat)).enhance(gain),xy)
    g=f('nor_gl').convert('RGB');nor.paste(Image.merge('RGB',(g.getchannel(0),g.getchannel(1),f('rough').convert('L'))),xy)
# herbe : le détail de la photo, reverdi (pelouse tondue plutôt que tapis de feuilles mortes)
g=Image.open(os.path.join(SRC,'leafy_grass_diff_1k.jpg')).convert('L').resize((1024,1024),Image.LANCZOS)
m=sum(i*n for i,n in enumerate(g.histogram()))/g.size[0]/g.size[1]
coul.paste(Image.merge('RGB',[g.point(lambda v,c=c:max(0,min(255,int(c*(.35+.65*v/m))))) for c in(92,114,52)]),(0,1024))
coul.save(os.path.join(OUT,'sol_coul.jpg'),quality=82);nor.save(os.path.join(OUT,'sol_nor.jpg'),quality=80)
print('3 cases remplacées')
