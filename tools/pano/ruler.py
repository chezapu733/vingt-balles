import sys,json,math,numpy as np
sys.path.insert(0,'/tmp/claude-0/s/007186048996/scratchpad/pano_work')
from ext import *
from PIL import Image,ImageDraw
from multiprocessing import Pool
R=json.load(open(WK+'cands.json'))
R.sort(key=lambda r:(round(r['mz']/60),r['mx']))
K=16
def job(a):
    r,k=a;f=r['f'];c=r['c'][k];H=c['H'] or f['h']
    top=min(24,max(f["h"],H)+(8 if str(r["n"]) in ("1459","1587","1126") else 3))
    im=rectifie(f,c['i'],c['d0'],f['L']+c['d1'],0,top,K)
    out=Image.new('RGB',(im.width+22,im.height),'black');out.paste(im,(22,0));d=ImageDraw.Draw(out)
    for m in range(2,int(top)+1,2):
        y=int((top-m)*K);d.line([(14,y),(26,y)],fill='yellow');d.text((0,y-6),str(m),fill='yellow')
    return out
if __name__=='__main__':
    k=int(sys.argv[1])
    todo=[(r,k) for r in R if len(r['c'])>k and (len(sys.argv)<3 or str(r['n']) in sys.argv[2].split(','))]
    with Pool(4) as p:ims=p.map(job,todo)
    x=y=rowh=0;page=0;S=Image.new('RGB',(1600,1200),(0,60,90))
    for (r,_),i in zip(todo,ims):
        if i.width>1600:i=i.resize((1600,int(i.height*1600/i.width)))
        if x+i.width>1600:x=0;y+=rowh+20;rowh=0
        if y+i.height+16>1200:
            S.save(WK+'r%d_%d.jpg'%(k,page),quality=88);page+=1;S=Image.new('RGB',(1600,1200),(0,60,90));x=y=rowh=0
        S.paste(i,(x,y+16));ImageDraw.Draw(S).text((x+2,y+3),'#%d h=%.1f L=%.0f'%(r['n'],r['f']['h'],r['f']['L']),fill='yellow')
        x+=i.width+14;rowh=max(rowh,i.height+4)
    S.save(WK+'r%d_%d.jpg'%(k,page),quality=88);print(page+1)
