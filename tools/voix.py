"""Fabrique les voix des dialogues (assets/voix/*.mp3 et assets/voix.js) avec des voix Piper libres.
   node tools/voix_extrait.js > R.json && python3 tools/voix.py R.json DOSSIER_DES_MODELES
   pip install "sherpa-onnx<2" (la version 2 ne lit plus les voix Piper) ; modèles : https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
   Voix : upmc (Jessica, Pierre, CC BY-SA 4.0), siwis (CC BY 4.0), gilles (CC0). ffmpeg nécessaire."""
import os,sys,json,re,subprocess,wave,numpy as np,sherpa_onnx
J=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
OUT=os.path.join(J,'assets','voix');os.makedirs(OUT,exist_ok=True)
# une réplique par fichier, gardée hors du dépôt : seules les nouvelles sont refaites ; le jeu charge un bloc par personnage
CACHE=os.environ.get('VOIX_CACHE',os.path.join(J,'tools','.voix'));os.makedirs(CACHE,exist_ok=True)
REP,MOD=sys.argv[1:3]
MODELES={'jessica':('vits-piper-fr_FR-upmc-medium','fr_FR-upmc-medium',0),'pierre':('vits-piper-fr_FR-upmc-medium','fr_FR-upmc-medium',1),
 'siwis':('vits-piper-fr_FR-siwis-medium','fr_FR-siwis-medium',0),'gilles':('vits-piper-fr_FR-gilles-low','fr_FR-gilles-low',0)}
# personnage : (voix, hauteur, débit)
PERSOS={'zo':('siwis',1.08,1.08),'lou':('jessica',.89,.88),'yuki':('jessica',1.06,1.0),'vera':('siwis',.92,.9),'kross':('siwis',.92,.9),'recit':('siwis',.96,.93),
 'moi_f':('jessica',1.0,1.03),'moi':('pierre',1.05,1.03),'malik':('pierre',.96,1.05),'varga':('pierre',.85,.9),'momo':('pierre',1.14,1.1),
 'nox':('gilles',.87,.92),'rico':('gilles',.95,1.02),'sami':('gilles',1.1,1.06),'dede':('gilles',.92,.88),'agent':('gilles',1.0,1.0)}
def dire(texte):
    t=texte.replace('’',"'").replace('«','').replace('»','').replace('M. ','Monsieur ').replace('Mme ','Madame ').replace('…','... ')
    t=re.sub(r'(\d)[\s\u00a0\u202f](\d{3})',r'\1\2',t).replace('€',' euros')
    return re.sub(r'[^\w\s\'.,;:!?()\-]',' ',t)
cache={}
def moteur(nom):
    d,f,_=MODELES[nom]
    if d not in cache:
        p=os.path.join(MOD,d)
        cache[d]=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
            vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=os.path.join(p,f+'.onnx'),tokens=os.path.join(p,'tokens.txt'),data_dir=os.path.join(p,'espeak-ng-data')),num_threads=4),max_num_sentences=1))
    return cache[d]
R=[r for r in json.load(open(REP)) if re.search(r'[.!?…»]\s*$',r['text'])]
faits={}
for r in R:
    voix,h,v=PERSOS.get(r['who'],PERSOS['agent']);sortie=os.path.join(CACHE,r['k']+'.mp3')
    if not os.path.exists(sortie):
        a=moteur(voix).generate(dire(r['text']),sid=MODELES[voix][2],speed=v)
        x=np.asarray(a.samples,np.float32)
        if not len(x):print('muette :',r['who'],repr(r['text']));continue
        x=x/max(1e-6,np.abs(x).max())*.89
        with wave.open(sortie+'.wav','wb') as w:
            w.setnchannels(1);w.setsampwidth(2);w.setframerate(a.sample_rate);w.writeframes((x*32767).astype(np.int16).tobytes())
        # hauteur changée sans toucher à la durée, niveau égalisé
        sr=a.sample_rate
        subprocess.run(['ffmpeg','-v','error','-y','-i',sortie+'.wav','-af',
            'asetrate=%d,aresample=22050,atempo=%.4f,loudnorm=I=-16:TP=-1.5:LRA=11'%(round(sr*h),1/h),'-ac','1','-ar','22050','-b:a','40k',sortie],check=True)
        os.remove(sortie+'.wav')
    faits[r['k']]=r['who']
blocs,table={},{}
for k,who in faits.items():
    b=open(os.path.join(CACHE,k+'.mp3'),'rb').read();x=blocs.setdefault(who,bytearray());table[k]=[who,len(x),len(b)];x+=b
for f in os.listdir(OUT):
    if f.endswith('.bin'):os.remove(os.path.join(OUT,f))
for who,x in blocs.items():open(os.path.join(OUT,who+'.bin'),'wb').write(x)
open(os.path.join(J,'assets','voix.js'),'w').write('/* Répliques qui ont une voix (tools/voix.py). Clé = personnage + texte : [bloc assets/voix/<nom>.bin, début, longueur]. */\nG.VOIX='+json.dumps(table,separators=(',',':'))+';\n')
print(len(table),'voix,',len(blocs),'blocs,',round(sum(map(len,blocs.values()))/1e6,1),'Mo')
