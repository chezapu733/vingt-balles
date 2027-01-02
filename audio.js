/* Tout le son du jeu : musiques, ambiances, bruitages et moteurs.
   G.audio.init() / play(nom,{gain,rate,pan}) / update(état) / setPaused(bool) / setVolume(bruitages,musique,ambiance).
   Les fichiers de assets/son/ sont fabriqués par assets/son/generer.py. Ils se chargent sans bloquer le jeu ;
   tant qu'un fichier manque (hors connexion, erreur), la synthèse en direct prend le relais. */
'use strict';
G.audio=(()=>{
const vol={sfx:1,music:1,amb:1};
let ctx=null,master=null,noise=null,N={},paused=false,lastUpdate=0,lastT=0,gear=0,shiftAt=-9,carId='',station=0,wasCar=false,nextNote=0,step=0,synthTrack='',ambT=2,cricketT=0,last={};
const now=()=>performance.now();
const on=()=>G.save.sound!==false;
const set=(p,v,tc)=>p.setTargetAtTime(v,ctx.currentTime,tc||.08);
const R=(a,b)=>a+Math.random()*(b-a);
function gain(v,out){const g=ctx.createGain();g.gain.value=v;g.connect(out||master);return g;}
function filt(type,f,q,out){const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;if(q)n.Q.value=q;if(out)n.connect(out);return n;}
function panner(out){if(!ctx.createStereoPanner)return{in:out,pan:null};const p=ctx.createStereoPanner();p.connect(out);return{in:p,pan:p.pan};}
function osc(type,f,out){const o=ctx.createOscillator();o.type=type;o.frequency.value=f;o.connect(out);o.start();return o;}
function loop(out,rate){const s=ctx.createBufferSource();s.buffer=noise;s.loop=true;s.playbackRate.value=rate||1;s.connect(out);s.start(0,Math.random()*2);return s;}

/* ---------- fichiers ---------- */
const DIR='assets/son/';
let IX=null,decoder=null;
const bufs={},pending={},failed={},used={};
const getData=f=>fetch(DIR+f).then(r=>{if(!r.ok)throw new Error(r.status);return r;});
const index=getData('index.json').then(r=>r.json()).then(j=>IX=j).catch(()=>null);
/* le décodage passe par un contexte hors ligne : les fichiers sont prêts avant le premier toucher */
function decode(data){if(!decoder){const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;decoder=new C(2,1,44100);}
 return new Promise((ok,no)=>{const p=decoder.decodeAudioData(data,ok,no);if(p&&p.catch)p.catch(()=>{});});}
function buf(name){if(bufs[name]){used[name]=now();return bufs[name];}
 if(!pending[name]&&!(failed[name]&&now()-failed[name]<20000)){pending[name]=index.then(()=>{if(!IX)throw new Error('index');return getData(name+'.mp3');}).then(r=>r.arrayBuffer()).then(decode)
  .then(b=>{bufs[name]=b;used[name]=now();delete failed[name];trim();}).catch(()=>{failed[name]=now();}).then(()=>{delete pending[name];});}
 return null;}
/* une musique décodée pèse lourd : on n'en garde que trois en mémoire */
function trim(){const m=Object.keys(bufs).filter(n=>n[0]==='m').sort((a,b)=>used[b]-used[a]);for(const n of m.slice(3))if(!(mus&&'m_'+mus.name===n))delete bufs[n];}
buf('fx');buf('m_menu');
/* boucle : le fichier contient une marge de chaque côté, les points de boucle la sautent */
function loopSrc(name,out,offset){const b=buf(name),p=IX&&IX.boucles[name];if(!b||!p)return null;const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=p[0];s.loopEnd=p[1];s.connect(out);
 s.start(0,p[0]+((offset===undefined?Math.random()*(p[1]-p[0]):offset)%(p[1]-p[0])));return s;}
function stopSrc(s,after){if(s)try{s.stop(ctx.currentTime+(after||0));}catch(e){}}

/* ---------- table de mixage ---------- */
function init(){if(ctx){resume();return;}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ctx=new C();
 /* limiteur puis arrondi des crêtes : jamais d'écrêtage, même quand tout sonne en même temps */
 const clip=ctx.createWaveShaper(),cv=new Float32Array(1025);for(let i=0;i<1025;i++){const x=i/512-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.75?a:.75+.22*Math.tanh((a-.75)/.22));}clip.curve=cv;clip.connect(ctx.destination);
 const comp=ctx.createDynamicsCompressor();comp.threshold.value=-9;comp.knee.value=6;comp.ratio.value=14;comp.attack.value=.003;comp.release.value=.22;comp.connect(clip);
 const pre=ctx.createGain();pre.gain.value=.95;pre.connect(comp);N.out=pre;N.meter=ctx.createAnalyser();N.meter.fftSize=2048;clip.connect(N.meter);
 master=gain(.8*vol.sfx,pre);N.musicVol=gain(.8*vol.music,pre);N.ambVol=gain(.8*vol.amb,pre);
 noise=ctx.createBuffer(1,ctx.sampleRate*2.7|0,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 /* réverbération légère */
 N.rev=ctx.createGain();const conv=ctx.createConvolver(),len=ctx.sampleRate*.9|0,ir=ctx.createBuffer(2,len,ctx.sampleRate);for(let c=0;c<2;c++){const x=ir.getChannelData(c);let y=0;for(let i=0;i<len;i++){y+=(Math.random()*2-1-y)*.45;x[i]=y*Math.pow(1-i/len,3.2);}}
 conv.buffer=ir;N.rev.connect(conv);conv.connect(gain(.5,master));
 /* moteur thermique de secours : trois oscillateurs + souffle, saturés puis filtrés */
 N.engG=gain(0);N.engF=filt('lowpass',600,1.2,N.engG);const sh=ctx.createWaveShaper(),curve=new Float32Array(257);for(let i=0;i<257;i++){const x=i/128-1;curve[i]=Math.tanh(x*2.4);}sh.curve=curve;sh.connect(N.engF);
 N.mix=gain(.55,sh);const g1=gain(.6,N.mix),g2=gain(.45,N.mix),g3=gain(.18,N.mix),g4=gain(.35,N.mix);N.g2=g2;
 N.o1=osc('sawtooth',40,g1);N.o2=osc('square',20,g2);N.o3=osc('sawtooth',80,g3);N.nf=filt('bandpass',150,2,g4);loop(N.nf);
 N.lfoG=ctx.createGain();N.lfoG.gain.value=0;N.lfoG.connect(N.mix.gain);N.lfo=osc('sine',9,N.lfoG);
 /* moteur enregistré : deux régimes qui se fondent */
 N.sG=gain(0);N.sF=filt('lowpass',2500,0,N.sG);N.s1=gain(0,N.sF);N.s2=gain(0,N.sF);N.eng=null;
 /* moteur électrique : sifflement qui monte */
 N.elG=gain(0);N.el1=osc('sine',200,N.elG);const eg=gain(.25,N.elG);N.el2=osc('triangle',400,eg);
 N.sqG=gain(0);N.sq1=filt('bandpass',1900,11,N.sqG);N.sq2=filt('bandpass',2550,14,N.sqG);loop(N.sq1);loop(N.sq2,.93);
 N.windG=gain(0);N.windF=filt('lowpass',500,0,N.windG);loop(N.windF,.8);
 N.waterG=gain(0);N.waterF=filt('bandpass',900,.7,N.waterG);loop(N.waterF,1.1);
 N.sirG=gain(0);const sf=filt('lowpass',2200,0,N.sirG);N.sir=osc('square',620,sf);
 N.sirS=gain(0);N.sirSrc=null;N.skidG=gain(0);N.skid=null;
 /* trafic proche : trois voix placées à gauche ou à droite */
 N.voices=[0,1,2].map(()=>{const p=panner(master),g=gain(0,p.in),f=filt('lowpass',480,0,g),sg=gain(0,p.in);return{g,f,sg,src:null,kind:'',pan:p.pan,o:osc('sawtooth',60,f),o2:osc('square',30,f)};});
 /* ambiances de secours */
 N.cityG=gain(0,N.ambVol);loop(filt('lowpass',320,0,N.cityG),.6);
 N.rainG=gain(0,N.ambVol);loop(filt('highpass',2400,0,filt('lowpass',7000,0,N.rainG)),1);
 N.seaG=gain(0,N.ambVol);N.seaF=filt('lowpass',600,0,N.seaG);loop(N.seaF,.7);
 /* musique : un fondu par morceau, puis la mise en sourdine (pause, dialogue) */
 N.duck=gain(1,N.musicVol);N.musicG=gain(.15,N.duck);
 buf('a_rue');
 for(const n of['car1','car2','car3','sport1','sport2','sport3','heavy1','heavy2','moto1','moto2','moto3','moto4','moto5','scooter1','scooter3','scooter4','scooter5','kart1','kart3','kart4','kart5','boat1','pneus'])buf('r_'+n);buf('v_sirene');}

function tone(f,dur,type,vol,to,when,out){const t=when||ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
 g.gain.setValueAtTime(vol||.2,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(out||master);o.start(t);o.stop(t+dur+.02);}
function burst(dur,freq,vol,type,when,out){const t=when||ctx.currentTime,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type=type||'lowpass';f.frequency.value=freq;
 g.gain.setValueAtTime(Math.max(.001,vol),t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(out||master);s.start(t,Math.random()*1.5);s.stop(t+dur);}

/* ---------- bruitages ---------- */
const FX={punch(){burst(.12,900,.5);tone(120,.1,'sine',.4,50);},kick(){burst(.16,600,.7);tone(90,.18,'sine',.55,35);},whoosh(){burst(.12,1800,.16,'bandpass');},ko(){burst(.25,500,.7);tone(160,.35,'sawtooth',.2,40);burst(.2,300,.5,'lowpass',ctx.currentTime+.45);},oof(){tone(230,.14,'sawtooth',.13,110);},shot(){burst(.18,2600,.7);tone(220,.12,'square',.25,40);},pump(){burst(.35,1600,.9);tone(120,.25,'square',.35,30);},
 taser(){for(let i=0;i<6;i++)tone(900+Math.random()*900,.05,'square',.14,null,ctx.currentTime+i*.035);},cash(){tone(1200,.09,'square',.12);tone(1800,.22,'square',.12,null,ctx.currentTime+.08);},
 ring(){[0,.14,.28].forEach(d=>tone(1320,.11,'sine',.18,1760,ctx.currentTime+d));},win(){[523,659,784,1047].forEach((f,i)=>tone(f,.22,'triangle',.22,null,ctx.currentTime+i*.1));},
 lose(){[392,330,262].forEach((f,i)=>tone(f,.25,'sawtooth',.14,null,ctx.currentTime+i*.14));},step(){burst(.05,500,.12);},jump(){tone(260,.13,'sine',.14,520);},splash(){burst(.4,1400,.35,'highpass');burst(.6,500,.3);},
 crash(){burst(.45,900,.75);burst(.2,3200,.3,'bandpass');tone(85,.32,'square',.25,32);tone(410,.18,'sawtooth',.08,190);},bump(){burst(.14,420,.4);tone(75,.14,'sine',.35,40);},shift(){burst(.07,900,.1,'bandpass');},
 door(){burst(.09,400,.4);},horn(){tone(392,.35,'square',.14);tone(494,.35,'square',.14);},pop(){tone(700,.08,'sine',.18,1100);},click(){tone(880,.04,'square',.08);}};
/* volume, réverbération et variation de hauteur de chaque bruitage */
const MIX={hover:[.5,0,.02],click:[.55,0,.03],tick:[.6,0,0],select:[.6,.05,0],confirm:[.7,.15,0],back:[.6,.05,0],open:[.55,.05,0],close:[.5,.05,0],dice:[.65,.1,.04],start:[.85,.2,0],text:[.3,0,.08],phone:[.6,.05,0],buzz:[.6,0,0],ring:[.6,.05,0],pop:[.55,0,.05],
 pas:[.3,.06,.08],nage:[.45,.1,.08],punch:[.85,.08,.08],kick:[.9,.1,.07],whoosh:[.45,0,.1],oof:[.55,.08,.06],ko:[.85,.2,0],hitmetal:[.7,.2,.08],jump:[.45,0,.06],land:[.6,.05,.08],splash:[.75,.15,.05],
 shot:[.8,.35,.05],pump:[.95,.4,.03],taser:[.6,.05,.04],equip:[.55,.05,.04],cash:[.7,.1,.02],coin:[.55,.1,.04],win:[.75,.15,0],lose:[.7,.2,0],door:[.6,.1,.05],porte:[.65,.2,.05],crash:[.95,.25,.08],bump:[.7,.1,.1],glass:[.6,.2,.05],shift:[.3,0,.05],horn:[.55,.12,0],freins:[.4,.1,.08],
 horn_far:[.2,.4,.06],radio1:[.4,.1,.03],radio2:[.4,.1,.03],tonnerre1:[.9,.2,.05],tonnerre2:[.8,.2,.05],mouette:[.22,.3,.08],chien:[.18,.4,.08],vapeur:[.25,.3,.1],clunk:[.3,.3,.08],bulle:[.3,.2,.1]};
const VAR={punch:3,kick:3,whoosh:3,oof:3,nage:2};
const ALIAS={hover:'click',tick:'click',select:'pop',confirm:'ring',back:'click',open:'pop',close:'click',dice:'pop',start:'win',text:'click',phone:'ring',buzz:'ring',equip:'click',coin:'cash',land:'step',hitmetal:'punch',porte:'door',glass:'crash',freins:'bump',nage:'splash'};
const lastPlay={},surfaceVar={};let uiAt=0;
/* sur quoi marche le héros */
function surface(){try{const P=G.game.P,w=G.world;if(G.labo&&G.labo.inside)return'bois';if(P.y>2.2)return'beton';
  const C=G.carte,c=C.sol(P.x,P.z);if(c===C.SOL.herbe)return'herbe';if(c===C.SOL.route||c===C.SOL.cour&&w.district(P.x,P.z)!=='centre')return'bitume';if(c===C.SOL.rail)return'metal';
  return'beton';}catch(e){return'bitume';}}
/* un son de la bande ; faux s'il n'est pas (encore) disponible */
function sample(key,name,o){const b=buf('fx'),p=IX&&IX.sprites[key];if(!b||!p)return false;const m=MIX[name]||[.6,.05,.04],t=ctx.currentTime+(o.delay||0);
 const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.playbackRate.value=(o.rate||1)*(1+R(-m[2],m[2]));g.gain.value=m[0]*(o.gain===undefined?1:o.gain);
 s.connect(g);let out=g;if(o.pan&&ctx.createStereoPanner){const pn=ctx.createStereoPanner();pn.pan.value=clamp(o.pan,-1,1);g.connect(pn);out=pn;}out.connect(o.out||master);
 if(m[1]){const r=ctx.createGain();r.gain.value=m[1]*(G.labo&&G.labo.inside?1.8:1);out.connect(r);r.connect(N.rev);}
 s.start(t,p[0],p[1]+.03);return true;}
function play(n,o){if(!ctx||!on()||document.hidden)return;o=o||{};const t=now();
 if(n==='click'&&!o.ui&&t-uiAt<150)return;/* le bouton a déjà sonné */
 if(t-(lastPlay[n]||0)<35&&!o.delay)return;lastPlay[n]=t;
 let name=n,key=n;
 if(n==='step'){name='pas';const s=surface();let v=1+(Math.random()*4|0);if(v===surfaceVar[s])v=v%4+1;surfaceVar[s]=v;key='pas_'+s+v;}
 else if(VAR[n])key=n+(1+(Math.random()*VAR[n]|0));
 if(sample(key,name,o))return;
 const f=FX[n]||FX[ALIAS[n]];if(f)f();}

/* ---------- interface : chaque bouton a son bruit, sans rien changer aux écrans ---------- */
const BTN='button,.btn,[role=button],summary,input[type=checkbox]',MUTE='.rnd,#bExit,#stickZone';
function uiSound(e){if(!on())return;const b=e.target&&e.target.closest&&e.target.closest(BTN);if(!b||b.disabled||b.matches(MUTE))return;init();
 let n='click',rate=1;const i=b.parentNode?[...b.parentNode.children].indexOf(b):0;
 if(b.matches('#tplay,#tjoin,#tinv,#cgo'))n='start';else if(b.matches('#askOk'))n='confirm';else if(b.matches('#pclose,#askNo,#mgx,.back,[data-back]'))n='back';
 else if(b.matches('#crand'))n='dice';else if(b.matches('.sw button')){n='select';rate=Math.pow(2,[0,2,4,7,9,12,14,16,19][i%9]/12)*.84;}
 else if(b.matches('.pick button')){n='tick';rate=i?1.12:.89;}else if(b.matches('.seg button,.app,.wcard'))n='select';else if(b.matches('#bPhone'))n='phone';else if(b.matches('#tset,#money'))n='open';
 play(n,{rate,ui:1});uiAt=now();}
addEventListener('click',uiSound,true);
let hovered=null;
addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const b=e.target&&e.target.closest&&e.target.closest(BTN);if(b===hovered)return;hovered=b;if(b&&!b.disabled&&!b.matches(MUTE))play('hover');},true);
addEventListener('input',e=>{if(e.target&&e.target.type==='range')play('tick',{rate:.7+((+e.target.value-+e.target.min)/((+e.target.max-+e.target.min)||1))*.7});},true);
/* le menu a droit à sa musique dès le premier toucher */
for(const ev of['pointerdown','touchend','keydown'])addEventListener(ev,()=>{if(!ctx&&on())init();},true);

/* coupe tout ce qui tourne en boucle au premier plan (pause, dialogue, réglage « sons coupés ») */
function hush(){if(!ctx)return;for(const g of[N.engG,N.sG,N.elG,N.sqG,N.skidG,N.windG,N.waterG,N.sirG,N.sirS,...N.voices.map(v=>v.g),...N.voices.map(v=>v.sg)])set(g.gain,0,.04);}
/* réglages du joueur : bruitages, musique et ambiance séparés */
function setVolume(sfx,music,amb){vol.sfx=sfx;vol.music=music;if(amb!==undefined)vol.amb=amb;if(!ctx)return;set(master.gain,.8*vol.sfx,.05);set(N.musicVol.gain,.8*vol.music,.05);set(N.ambVol.gain,.8*vol.amb,.05);}
function setPaused(p){paused=!!p;if(!ctx)return;if(paused)hush();tick();}

/* ---------- voix des dialogues ---------- */
/* les répliques écrites ont un fichier (tools/voix.py) ; celles qui contiennent une somme ou un prénom restent muettes */
const VOIX=new Map(),BLOCS={};let parle=null,demande=0;
const cleVoix=(who,text)=>{let h=2166136261;const s=who+'|'+text;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return(h>>>0).toString(36);};
function voix(who,text){const k=cleVoix(who,text),v=G.VOIX&&G.VOIX[k];if(!v)return null;
 const[nom,debut,long]=v;
 let p=VOIX.get(k);if(!p){if(!BLOCS[nom]){BLOCS[nom]=fetch('assets/voix/'+nom+'.bin').then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();});BLOCS[nom].catch(()=>{delete BLOCS[nom];});}
  p=BLOCS[nom].then(b=>decode(b.slice(debut,debut+long)));
  p.catch(()=>VOIX.delete(k));VOIX.set(k,p);if(VOIX.size>16)VOIX.delete(VOIX.keys().next().value);}
 return p;}
const musique=k=>{if(ctx&&N.musicVol)set(N.musicVol.gain,.8*vol.music*k,.12);};
let etatVoix=null;const dit=v=>{if(etatVoix)etatVoix(v);};
function taire(){demande++;dit(false);etatVoix=null;if(parle){stopSrc(parle);parle=null;musique(1);}}
/* dit la réplique, et prépare la suivante */
function dire(who,text,apres,etat){taire();if(!ctx||!on())return false;etatVoix=etat||null;resume();const moi=demande,p=voix(who,text);if(apres)voix(apres[0],apres[1]);
 if(p)p.then(b=>{if(moi!==demande)return;const s=ctx.createBufferSource(),g=gain((G.save.volVoix??1)*1.25,N.out);s.buffer=b;s.connect(g);
  s.onended=()=>{g.disconnect();if(parle===s){parle=null;musique(1);dit(false);}};parle=s;musique(.35);s.start();dit(true);}).catch(()=>{});
 return!!p;}

/* ---------- moteur ---------- */
const GEARS=[0,.18,.34,.52,.72,1.05];
const PROFILE={car:{f:1,v:1,sq:.45},sport:{f:1.12,v:1.12,sq:.75},heavy:{f:.66,v:1.1,sq:.55},moto:{f:1.55,v:.85,sq:.3},scooter:{f:2,v:.62,sq:.2},kart:{f:1.75,v:.7,sq:.3},boat:{f:.62,v:1,sq:.6}};
function engineType(o){const kind=o.kind||'car',id=o.id||kind;return kind==='car'?(id==='fauve'||id==='raijin'?'sport':id==='cargo'||id==='bison'?'heavy':'car'):PROFILE[kind]?kind:'car';}
function stopEngine(){if(!N.eng)return;for(const c of N.eng.c){stopSrc(c.s,.3);setTimeout(()=>c.g.disconnect(),600);}N.eng=null;}
/* vrais enregistrements : une boucle par régime (IX.reels), la hauteur suit le régime et on passe de l'une à l'autre en
   fondu ; faux tant que les fichiers ne sont pas là */
const CAL={car:1,sport:1.08,heavy:.55,moto:1.3,scooter:1.1,kart:1.7,boat:.55};
function sampledEngine(type,rpm,gas,r,level,shift){const L=IX&&IX.reels&&IX.reels[type];if(!L)return false;
 let prets=true;for(const[n]of L)if(!buf(n))prets=false;if(!prets)return false;
 if(!N.eng||N.eng.type!==type){stopEngine();N.eng={type,c:L.map(([n,t])=>{const g=gain(0,N.sF);return{g,s:loopSrc(n,g,0),t};})};}
 const c=N.eng.c,v=rpm*(CAL[type]||1);let i=0;while(i<c.length-2&&v>c[i+1].t)i++;
 const x=c.length<2?0:clamp(Math.log(v/c[i].t)/Math.log(c[i+1].t/c[i].t),0,1),y=clamp((x-.25)/.5,0,1);/* fondu au milieu seulement : chaque boucle reste nette sur son régime */
 c.forEach((q,k)=>{set(q.s.playbackRate,clamp(v/q.t,.55,1.9),.045);set(q.g.gain,k===i?Math.cos(y*1.5708):k===i+1?Math.sin(y*1.5708):0,.06);});
 set(N.sF.frequency,2600+gas*5200+v*.5,.07);set(N.sG.gain,level*(shift?.45:1),shift?.02:.07);return true;}
function synthEngine(o){if(o.engine==null||!on()){set(N.engG.gain,0,.06);set(N.sG.gain,0,.06);set(N.elG.gain,0,.06);gear=0;if(o.engine==null)stopEngine();return;}
 const r=clamp(o.engine,0,1.05),gas=o.gas===undefined?1:clamp(o.gas,0,1),kind=o.kind||'car',id=o.id||kind;
 if(o.electric){set(N.engG.gain,0,.06);set(N.sG.gain,0,.06);const f=130+r*720+gas*40;set(N.el1.frequency,f,.05);set(N.el2.frequency,f*2.02,.05);set(N.elG.gain,.025+.04*gas+.03*r,.07);return;}
 set(N.elG.gain,0,.06);
 const type=engineType(o),p=PROFILE[type];
 if(carId!==id){carId=id;gear=0;}
 let rpm;
 if(kind==='scooter'||kind==='boat'||kind==='kart')rpm=1100+Math.pow(r,.7)*4200+gas*(kind==='boat'?900:600);
 else{const g0=gear;if(gear<4&&r>GEARS[gear+1])gear++;else if(gear>0&&r<GEARS[gear]*.9)gear--;
  if(gear!==g0){shiftAt=ctx.currentTime;if(gear>g0&&gas>.5)play('shift');}
  const lo=GEARS[gear]*.55,hi=GEARS[gear+1];rpm=900+5200*clamp((r-lo)/(hi-lo),0,1)+(r<.04?gas*1800:0);}
 const f0=rpm/30*p.f,shift=ctx.currentTime-shiftAt<.11;
 if(sampledEngine(type,rpm,gas,r,(.16+.2*gas+.07*r)*p.v,shift)){set(N.engG.gain,0,.06);return;}
 set(N.o1.frequency,f0,.045);set(N.o2.frequency,f0*.5,.045);set(N.o3.frequency,f0*2.012,.045);set(N.nf.frequency,f0*3,.05);set(N.g2.gain,p.sq,.2);
 set(N.lfo.frequency,kind==='boat'?7+r*9:14,.2);set(N.lfoG.gain,kind==='boat'?.3:r<.05&&gas<.1?.16:0,.15);
 set(N.engF.frequency,320+gas*1500+rpm*.16,.07);
 set(N.engG.gain,(.04+.055*gas+.02*r)*p.v*(shift?.35:1),shift?.02:.07);}

function synthAmbience(o,dt){const a=o.amb;if(!a||!on()){for(const g of[N.cityG,N.rainG,N.seaG])set(g.gain,0,.3);return;}
 const m=o.engine!=null?.45:1;
 set(N.cityG.gain,(a.city||0)*(a.night?.05:.11)*m,.8);
 set(N.rainG.gain,(+a.rain||0)*.075*(o.engine!=null?.8:1),.8);
 const swell=.55+.45*Math.sin(now()*.00075)*Math.sin(now()*.00031+1);
 set(N.seaG.gain,(a.sea||0)*.17*swell*m,.4);set(N.seaF.frequency,350+swell*650,.4);
 ambT-=dt;if(ambT<=0){ambT=1.5+Math.random()*4;const t=ctx.currentTime;
  if(a.nature&&!a.night&&!a.rain){const f=2200+Math.random()*1600;for(let i=0;i<2+Math.random()*3;i++)tone(f,.07,'sine',.035*m,f*(Math.random()<.5?1.3:.8),t+i*.11);}
  else if(a.sea>.4&&!a.night&&Math.random()<.35){tone(1100,.35,'triangle',.03*m,800,t);tone(1050,.3,'triangle',.025*m,760,t+.45);}
  else if(a.city>.5&&Math.random()<.14){tone(370,.25,'square',.012*m,null,t);tone(466,.25,'square',.012*m,null,t);}}
 if(a.night&&!a.rain&&(a.city||0)<.8){cricketT-=dt;if(cricketT<=0){cricketT=.55+Math.random()*.25;const t=ctx.currentTime;for(let i=0;i<3;i++)tone(4300,.035,'sine',.014*m,null,t+i*.06);}}}

const hz=m=>440*Math.pow(2,(m-69)/12);
const TRACKS={
 balade:{step:.17,vol:.6,chords:[[48,[60,64,67,71]],[45,[57,60,64,67]],[41,[57,60,65,69]],[43,[55,59,62,65]]],lead:'triangle',bass:[0,8],kick:[],snare:[],hat:[4,12],arp:4,melody:.28},
 nuit:{step:.19,vol:.55,chords:[[45,[57,60,64,67]],[43,[55,58,62,65]],[41,[53,57,60,64]],[40,[52,56,59,62]]],lead:'sine',bass:[0,10],kick:[0],snare:[],hat:[],arp:8,melody:.22,pad:true},
 neon:{step:.138,vol:1,chords:[[45,[57,60,64,69]],[41,[57,60,65,69]],[48,[55,60,64,67]],[43,[55,59,62,67]]],lead:'sawtooth',bass:[0,2,4,6,8,10,12,14],kick:[0,8,10],snare:[4,12],hat:[2,6,10,14],arp:2,melody:.3,pad:true},
 groove:{step:.145,vol:1,chords:[[38,[57,60,62,65]],[43,[55,59,62,65]],[36,[55,59,60,64]],[45,[55,57,61,64]]],lead:'square',bass:[0,3,6,8,11,14],kick:[0,7,10],snare:[4,12],hat:[0,2,4,6,8,10,12,14,15],arp:0,melody:.34,stab:[2,7,10]},
 boum:{step:.117,vol:1,chords:[[40,[52,55,59,64]],[40,[52,55,59,64]],[36,[52,55,60,64]],[38,[54,57,62,66]]],lead:'square',bass:[2,6,10,14],kick:[0,4,8,12],snare:[4,12],hat:[2,6,10,14],arp:1,melody:.3},
 tension:{step:.115,vol:1,chords:[[33,[57,60,64,69]],[33,[57,60,64,69]],[34,[58,61,65,70]],[32,[56,59,62,68]]],lead:'sawtooth',bass:[0,2,3,6,8,10,11,14],kick:[0,4,8,12],snare:[4,12],hat:[1,3,5,7,9,11,13,15],arp:2,melody:.18}};
function synthMusic(want,ahead){const t=ctx.currentTime;
 const name={menu:'balade',jour:'balade',nuit:'nuit',poursuite:'tension',mission:'nuit',boum:'boum'}[want];if(!name)return;
 if(name!==synthTrack){synthTrack=name;step=0;}const tr=TRACKS[name],out=N.musicG,v=tr.vol;
 if(nextNote<t)nextNote=t+.02;
 while(nextNote<t+(ahead||.25)){const s=step%16,bar=Math.floor(step/16),sec=Math.floor(bar/8)%4,[root,ch]=tr.chords[bar%4],w=nextNote;
  /* 32 mesures : entrée, couplet, refrain avec mélodie, respiration */
  const drums=sec!==3,full=sec===1||sec===2,calm=name==='balade'||name==='nuit';
  if(tr.bass.includes(s))tone(hz(root-(s%8===6?-12:0)),tr.step*2.2,'triangle',.62*v,null,w,out);
  if(drums){if(tr.kick.includes(s))tone(130,.12,'sine',.7*v,42,w,out);if(tr.snare.includes(s))burst(.13,1900,.34*v,'bandpass',w,out);if(tr.hat.includes(s))burst(.035,7500,.16*v,'highpass',w,out);}
  if(tr.pad&&s===0)for(const n of ch.slice(0,3))tone(hz(n),tr.step*15,calm?'sine':'triangle',.09*v,null,w,out);
  if(tr.stab&&full&&tr.stab.includes(s))for(const n of ch)tone(hz(n),.09,'square',.045*v,null,w,out);
  if(tr.arp&&(full||calm)&&s%tr.arp===0)tone(hz(ch[(s/tr.arp+bar)%ch.length|0]),tr.step*1.6,calm?'triangle':tr.lead,(calm?.16:.075)*v,null,w,out);
  if((sec===2||sec===3||(calm&&sec===1))&&s%2===0){const rr=rng(1+name.length*131+Math.floor(bar/2)%4*17+Math.floor(bar/32)%3*977+((bar%2)*16+s)*7919);rr();rr();
   if(rr()<tr.melody){const n=ch[Math.floor(rr()*ch.length)]+12+(rr()<.2?2:0);tone(hz(n),tr.step*(rr()<.3?5:2),tr.lead,(tr.lead==='sine'||tr.lead==='triangle'?.2:.09)*v,null,w,out);}}
  step++;nextNote+=tr.step;}}


/* ---------- ambiances : ce qu'on entend dépend de l'endroit où l'on est ---------- */
const AMB={};/* nom -> {g, pan, src, off} */
function layer(name,level,pan,tc){let l=AMB[name];if(!l){if(level<=.004)return;const p=panner(N.ambVol);l=AMB[name]={g:gain(0,p.in),pan:p.pan,src:null,off:0};}
 if(level>.004){l.off=0;if(!l.src)l.src=loopSrc('a_'+name,l.g);}else if(l.src){if(!l.off)l.off=now();else if(now()-l.off>5000){stopSrc(l.src);l.src=null;l.off=0;}}
 set(l.g.gain,level,tc||.7);if(l.pan)set(l.pan,clamp(pan||0,-.85,.85),.4);}
/* eau (mer ou canal) et passants autour du héros, avec leur direction par rapport à la caméra */
function probe(){const w=G.world,gm=G.game,P=gm.P,yaw=gm.cam.yaw,side=(dx,dz,d)=>(dz*Math.sin(yaw)-dx*Math.cos(yaw))/(d||1);
 const o={sea:0,seaPan:0,canal:0,canalPan:0,crowd:0,crowdPan:0,traffic:0,trafficPan:0};
 for(let i=0;i<12;i++)for(const r of[9,22,40,62]){const dx=Math.cos(i*.5236)*r,dz=Math.sin(i*.5236)*r,x=P.x+dx,z=P.z+dz;if(!w.isWater(x,z))continue;
  const k='canal',q=1/(1+r/30);o[k]+=q;o[k+'Pan']+=side(dx,dz,r)*q;}
 for(const n of gm.peds){const dx=n.x-P.x,dz=n.z-P.z,d=Math.hypot(dx,dz);if(d>30||n.state==='down'||n.hidden)continue;const q=1-d/30;o.crowd+=q;o.crowdPan+=side(dx,dz,d)*q;}
 for(const c of gm.cars){if(c===P.car||Math.abs(c.speed)<1)continue;const dx=c.x-P.x,dz=c.z-P.z,d=Math.hypot(dx,dz);if(d>75)continue;const q=1-d/75;o.traffic+=q;o.trafficPan+=side(dx,dz,d)*q;}
 for(const k of['sea','canal','crowd','traffic'])o[k+'Pan']=o[k]?o[k+'Pan']/o[k]:0;
 o.sea=clamp(o.sea/5,0,1);o.canal=clamp(o.canal/4,0,1);o.crowd=clamp((o.crowd-1)/5,0,1);o.traffic=clamp(o.traffic/3,0,1);return o;}
let evT=4,swimT=0,wantedWas=0,thunderT=14;
let lastMix={},lastPan={};
function ambiances(scene,dt){if(scene==='talk'){/* dialogue : le décor reste, en retrait */if(on())for(const n in lastMix)layer(n,lastMix[n]*.45,lastPan[n]);return;}
 const L={rue:0,foule:0,circulation:0,pluie:0,mer:0,canal:0,nuit:0,parc:0,neon:0,atelier:0},pan={};
 if(!on()){for(const n in L)layer(n,0);return;}
 if(scene==='title'){L.rue=.35;L.neon=.25;L.nuit=.3;}
 else if(scene==='creator'){L.rue=.3;L.parc=.2;}
 else if(scene==='inside'){L.atelier=.75;L.pluie=.12*G.render.meteo.pluie;}
 else if(scene==='play'){const P=G.game.P,w=G.world,di=w.district(P.x,P.z),night=w.night>.6,rain=G.render.meteo.pluie,o=probe(),car=P.car?.45:1;
  L.rue=({centre:.5,verney:.25,gare:.65,quartier:.45,mixte:.55,forest:.05})[di]*(night?.7:1);
  L.foule=o.crowd*.55*(night&&di!=='centre'?.5:1)*(rain?.4:1);pan.foule=o.crowdPan;
  L.circulation=o.traffic*.45;pan.circulation=o.trafficPan;
  L.mer=o.sea*.75;pan.mer=o.seaPan;L.canal=o.canal*.8;pan.canal=o.canalPan;
  L.neon=di==='centre'?(night?.55:.22):0;
  L.nuit=night&&rain<.3?(di==='centre'?.2:.6):0;
  L.parc=!night&&rain<.3?({forest:.8,verney:.7,quartier:.18}[di]||0):0;
  L.pluie=.6*rain;
  for(const n in L)if(n!=='pluie')L[n]*=car;else if(P.car)L[n]*=.8;
  events(dt,{di,night,rain,o});}
 lastMix=L;lastPan=pan;const hold=paused?.45:1;
 for(const n in L)layer(n,L[n]*hold,pan[n]);}
/* les petits bruits qui passent */
function events(dt,e){const gm=G.game,P=gm.P,w=gm.state.wanted;
 if(w>wantedWas)play(Math.random()<.5?'radio1':'radio2',{delay:.5});wantedWas=w;
 if(e.rain>.6){thunderT-=dt;if(thunderT<=0){thunderT=R(18,45);play(Math.random()<.5?'tonnerre1':'tonnerre2',{pan:R(-.6,.6),gain:R(.5,1)});}}
 evT-=dt;if(evT>0)return;evT=R(5,14);
 if(e.o.sea>.25&&!e.night)play('mouette',{pan:e.o.seaPan+R(-.3,.3),gain:R(.5,1)});
 else if((e.di==='quartier'||e.di==='forest')&&Math.random()<.3)play('chien',{pan:R(-.8,.8),gain:R(.5,1)});
 else if((e.di==='centre'||e.di==='mixte'||e.di==='gare')&&Math.random()<.35)play('horn_far',{pan:R(-.8,.8),gain:R(.4,1),rate:R(.85,1.15)});}
let atelierT=3;
function atelier(dt){atelierT-=dt;if(atelierT>0)return;atelierT=R(1.6,4.5);play(pick(['clunk','vapeur','bulle']),{pan:R(-.7,.7),gain:R(.6,1)});}

/* ---------- musique : menu, jour du quartier, néons de nuit, poursuite, mission, autoradio ---------- */
const LEVEL={menu:.78,jour:.46,nuit:.48,poursuite:.68,mission:.52,boum:.6};
const RADIO=['nuit','jour','boum'],STATIONS={nuit:'Néon FM',jour:'Radio Canal',boum:'Boum 20'};
let mus=null,wantName=null,wantAt=0,chaseUntil=0,radioOn=false;const musPos={};
function sceneNow(){const c=document.body.classList;if(!c.contains('playing'))return c.contains('creating')?'creator':'title';
 if(c.contains('creating'))return'creator';if(G.labo&&G.labo.inside)return'inside';return !paused&&now()-lastUpdate>450?'talk':'play';}
function musicWant(scene){radioOn=false;if(!on()||G.save.music===false)return null;
 if(scene==='title'||scene==='creator')return'menu';if(scene==='inside')return'mission';
 if(last.tense)chaseUntil=now()+5000;if(now()<chaseUntil)return'poursuite';
 if(last.engine!=null){radioOn=true;return RADIO[station%3];}
 if(G.story&&G.story.cur)return'mission';
 const night=last.amb&&last.amb.night;let neon=false;try{neon=G.world.district(G.game.P.x,G.game.P.z)==='centre';}catch(e){}
 return night||neon&&G.world.night>.3?'nuit':'jour';}
function stopMusic(fade){if(!mus)return;const m=mus;mus=null;musPos[m.name]=(musPos[m.name]||0)+ctx.currentTime-m.t0;
 m.g.gain.cancelScheduledValues(ctx.currentTime);m.g.gain.setValueAtTime(m.g.gain.value,ctx.currentTime);m.g.gain.linearRampToValueAtTime(0,ctx.currentTime+fade);stopSrc(m.src,fade+.05);}
function startMusic(name,fade){const g=gain(0,N.duck),src=loopSrc('m_'+name,g,musPos[name]||0);if(!src){g.disconnect();return false;}
 stopMusic(name==='poursuite'?.7:2);g.gain.setValueAtTime(0,ctx.currentTime);g.gain.linearRampToValueAtTime(LEVEL[name],ctx.currentTime+fade);mus={name,g,src,t0:ctx.currentTime};return true;}
function music(scene){const want=musicWant(scene);
 set(N.duck.gain,paused?.35:scene==='talk'?.55:1,.25);
 if(!want){stopMusic(.6);set(N.musicG.gain,0,.1);wantName=null;return;}
 if(want!==wantName){wantName=want;wantAt=now();}
 /* on attend un instant avant de changer (limite de quartier), sauf pour la poursuite, le menu et la radio */
 const quick=want==='poursuite'||want==='menu'||radioOn||!mus||mus.name==='menu';
 if((!mus||mus.name!==want)&&(quick||now()-wantAt>2500))startMusic(want,want==='poursuite'?.5:1.6);
 /* secours : le fichier n'est pas arrivé */
 const lost=failed['m_'+want]&&!mus;set(N.musicG.gain,lost?.15:0,.2);if(lost)synthMusic(want,.45);}

/* état transmis à chaque image par le jeu :
   {engine:0..1|null, gas, kind, id, electric, slip:0..1, speed, near:[{d,pan,v,kind}], siren:0..1, tense, amb:{city,rain,sea,nature,night}} */
function update(o){if(!ctx)return;lastUpdate=now();last=o;const dt=clamp((lastUpdate-lastT)/1000,0,.1);lastT=lastUpdate;
 if(paused)return;
 const inCar=o.engine!=null;if(inCar&&!wasCar)station++;wasCar=inCar;
 synthEngine(o);
 const slip=on()&&inCar?clamp(o.slip||0,0,1):0;
 if(slip&&!N.skid)N.skid=loopSrc('r_pneus',N.skidG);
 if(N.skid){set(N.sqG.gain,0,.05);set(N.skidG.gain,slip*.32,slip?.05:.08);set(N.skid.playbackRate,.9+slip*.16+Math.sin(now()*.011)*.02,.05);}
 else{set(N.sqG.gain,slip*.3,slip?.05:.08);if(slip)set(N.sq1.frequency,1750+slip*350+Math.sin(now()*.02)*60,.05);}
 const sp=Math.abs(o.speed||0),boat=o.kind==='boat';
 set(N.windG.gain,on()&&inCar?Math.min(.14,sp*sp/22000):0,.2);set(N.windF.frequency,300+sp*16,.2);
 set(N.waterG.gain,on()&&inCar&&boat?Math.min(.16,sp*.007+.012):0,.2);set(N.waterF.frequency,500+sp*40,.2);
 const sir=on()&&o.siren>0?o.siren:0;
 if(sir&&!N.sirSrc)N.sirSrc=loopSrc('v_sirene',N.sirS,0);
 if(N.sirSrc){set(N.sirG.gain,0,.1);set(N.sirS.gain,sir*.34,.15);if(!sir&&N.sirS.gain.value<.005){stopSrc(N.sirSrc);N.sirSrc=null;}}
 else{set(N.sirG.gain,sir*.045,.1);set(N.sir.frequency,(ctx.currentTime%1.1)<.55?435:580,.03);}
 const near=on()&&o.near||[];N.voices.forEach((v,i)=>{const e=near[i];if(!e){set(v.g.gain,0,.15);set(v.sg.gain,0,.15);return;}
  if(v.pan)set(v.pan,clamp(e.pan,-1,1)*.8,.1);
  const kind=e.kind==='moto'||e.kind==='scooter'||e.kind==='boat'?e.kind:'car',voix=IX&&IX.reels&&IX.reels[kind],nom=voix&&voix[Math.min(voix.length-1,kind==='moto'?2:1)][0];
  if(v.kind!==kind){stopSrc(v.src,.05);v.src=null;v.kind=kind;}
  if(!v.src&&nom&&buf(nom))v.src=loopSrc(nom,v.sg);
  if(v.src){set(v.g.gain,0,.05);set(v.src.playbackRate,clamp(.6+Math.abs(e.v)*.03+Math.max(0,1-e.d/30)*.08,.55,1.6),.15);set(v.sg.gain,.34/(1+e.d/6),.1);}
  else{const k=kind==='moto'?1.7:kind==='scooter'?2.1:kind==='boat'?.7:1,f=(34+Math.abs(e.v)*5)*k;
   set(v.o.frequency,f,.1);set(v.o2.frequency,f*.5,.1);set(v.f.frequency,240+Math.abs(e.v)*35,.1);set(v.g.gain,.11/(1+e.d/7),.1);}});
 /* brasses */
 const P=G.game&&G.game.P;if(P&&!P.car&&P.y<-1.5&&P.speed>.3){swimT-=dt;if(swimT<=0){swimT=.7;play('nage');}}}

/* ---------- horloge du son : musique et ambiances, même quand le jeu est arrêté (menu, dialogue, pause) ---------- */
let tickT=0,chaseReady=false;
function tick(){if(!ctx||ctx.state!=='running'||document.hidden)return;const t=now(),dt=clamp((t-tickT)/1000,0,.5);tickT=t;
 const scene=sceneNow();
 set(N.out.gain,on()?.95:0,.06);/* « sons coupés » coupe aussi les queues en cours */
 if(scene==='play'&&!chaseReady){chaseReady=true;buf('m_poursuite');}
 if(scene==='title'||scene==='creator'||scene==='talk'||paused)hush();
 if(scene==='inside'){hush();if(!paused)atelier(dt);}
 /* sans les fichiers d'ambiance, on garde les souffles synthétiques */
 if(failed.a_rue){if(scene==='play')synthAmbience(last,dt);else for(const g of[N.cityG,N.rainG,N.seaG])set(g.gain,0,.3);}
 else ambiances(scene,dt);
 music(scene);}
setInterval(()=>{try{tick();}catch(e){}},150);
function resume(){if(!ctx||document.hidden)return;if(ctx.state!=='running')ctx.resume().catch(()=>{});}
document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else resume();});
addEventListener('pagehide',()=>{if(ctx)ctx.suspend().catch(()=>{});});
/* iOS peut laisser le contexte « interrompu » : le prochain toucher le relance */
for(const ev of['pointerdown','touchend','keydown'])addEventListener(ev,()=>{if(ctx&&ctx.state!=='running')resume();},true);
/* niveau de sortie mesuré (pour les essais) */
function level(){if(!ctx)return null;const d=new Float32Array(N.meter.fftSize);N.meter.getFloatTimeDomainData(d);let p=0,s=0;for(const v of d){p=Math.max(p,Math.abs(v));s+=v*v;}return{peak:p,rms:Math.sqrt(s/d.length)};}
return{init,play,update,setPaused,setVolume,level,dire,taire,get parle(){return!!parle;},
 get station(){return radioOn&&mus?STATIONS[mus.name]||'':'';},get paused(){return paused;},
 get debug(){return ctx?{state:ctx.state,gear,track:mus?mus.name:'',want:wantName,eng:N.sG.gain.value+N.engG.gain.value,engine:N.eng&&N.eng.type,elec:N.elG.gain.value,squeal:N.sqG.gain.value+N.skidG.gain.value,siren:N.sirS.gain.value,
  city:AMB.rue?AMB.rue.g.gain.value:0,rain:AMB.pluie?AMB.pluie.g.gain.value:0,sea:AMB.mer?AMB.mer.g.gain.value:0,amb:Object.fromEntries(Object.entries(AMB).filter(([,l])=>l.src).map(([n,l])=>[n,+l.g.gain.value.toFixed(2)])),
  loaded:Object.keys(bufs),failed:Object.keys(failed),music:mus?mus.g.gain.value:0}:null;}};
})();
