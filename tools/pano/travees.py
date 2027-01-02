"""Pour chaque façade photo, une ou deux « travées » propres (fractions de sa largeur, choisies à l'oeil) :
le jeu les répète sur les murs sans photo du même bâtiment.   python3 -I tools/pano/travees.py"""
import os,json,re
J=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets','')
# numéro = rang de la façade dans assets/pano_relief.js
C={0:[(.02,.50),(.55,.98)],1:[(.57,.92)],2:[(.05,.75)],5:[(.03,.97)],6:[(0,.75)],7:[(.02,.43),(.52,.73)],8:[(.02,.98)],9:[(.5,.98)],
10:[(.64,.95)],11:[(.02,.98)],12:[(.02,.98)],13:[(.1,.98)],14:[(0,.33),(.4,.85)],15:[(.05,.95)],16:[(.6,1)],17:[(.15,.85)],18:[(0,.36)],
19:[(.2,.95)],20:[(.08,.92)],21:[(.02,.55)],22:[(.02,.47),(.48,.86)],23:[(.35,.68),(.75,.92)],24:[(.05,.95)],25:[(.05,.95)],26:[(.16,.82)],
28:[(.17,.74)],30:[(.52,.84)],31:[(.45,.95)],32:[(.12,.52)],33:[(.02,.27)],35:[(.15,.97)],36:[(.05,.75)],37:[(.25,.65)],38:[(.4,.98)],
39:[(.3,.7)],40:[(.25,.98)],41:[(.3,.75)],42:[(.02,.98)],44:[(.05,.55)],45:[(.04,.22)],46:[(.1,.52)],47:[(.05,.88)],48:[(.45,.95)],
49:[(.73,.99)],51:[(.29,.62)],52:[(.68,.99)],53:[(.05,.5)],54:[(.62,.8)],55:[(.78,.98)],56:[(.1,.9)],57:[(.05,.95)],58:[(.02,.6)],59:[(.02,.6)]}
D=json.loads(re.search(r'G\.PANO_RELIEF=(\[.*\]);',open(J+'pano_relief.js').read(),re.S).group(1))
out=[]
for i,ts in sorted(C.items()):
    page,x0,y0,x1,y1,_=D[i]
    for a,b in ts:out.append([page,round(x0+a*(x1-x0)),y0,round(x0+b*(x1-x0)),y1,x0,x1])
open(J+'pano_travees.js','w').write('/* Travées répétées sur les autres murs des bâtiments photographiés (tools/pano/travees.py) :\n'
 '   [page, gauche, haut, droite, bas (pixels d\'atlas), gauche et droite de la façade entière] */\nG.PANO_TRAVEES='+json.dumps(out,separators=(',',':'))+';\n')
print(len(out),'travées')
