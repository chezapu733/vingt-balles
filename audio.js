/* Tout le son du jeu, synthétisé : bruitages, moteurs à rapports, trafic, crissements, ambiances, radios.
   G.audio.init() / play(nom) / update(état) / setPaused(bool). Rien n'est téléchargé. */
'use strict';
G.audio=(()=>{
const vol={sfx:1,music:1};
let ctx=null,master=null,noise=null,N={},paused=false,lastUpdate=0,lastT=0,gear=0,shiftAt=-9,carId='',station=0,wasCar=false,nextNote=0,step=0,track='',ambT=2,cricketT=0,last={};
const now=()=>performance.now();
const on=()=>G.save.sound!==false;
const set=(p,v,tc)=>p.setTargetAtTime(v,ctx.currentTime,tc||.08);
function gain(v,out){const g=ctx.createGain();g.gain.value=v;g.connect(out||master);return g;}
function filt(type,f,q,out){const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;if(q)n.Q.value=q;if(out)n.connect(out);return n;}
function osc(type,f,out){const o=ctx.createOscillator();o.type=type;o.frequency.value=f;o.connect(out);o.start();return o;}
function loop(out,rate){const s=ctx.createBufferSource();s.buffer=noise;s.loop=true;s.playbackRate.value=rate||1;s.connect(out);s.start(0,Math.random()*2);return s;}

function init(){if(ctx){resume();return;}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ctx=new C();
 const comp=ctx.createDynamicsCompressor();comp.connect(ctx.destination);master=ctx.createGain();master.gain.value=.7*vol.sfx;master.connect(comp);N.musicVol=ctx.createGain();N.musicVol.gain.value=.7*vol.music;N.musicVol.connect(comp);
 noise=ctx.createBuffer(1,ctx.sampleRate*2.7|0,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 /* moteur thermique : trois oscillateurs + souffle, saturés puis filtrés */
 N.engG=gain(0);N.engF=filt('lowpass',600,1.2,N.engG);const sh=ctx.createWaveShaper(),curve=new Float32Array(257);for(let i=0;i<257;i++){const x=i/128-1;curve[i]=Math.tanh(x*2.4);}sh.curve=curve;sh.connect(N.engF);
 N.mix=gain(.55,sh);const g1=gain(.6,N.mix),g2=gain(.45,N.mix),g3=gain(.18,N.mix),g4=gain(.35,N.mix);N.g2=g2;
 N.o1=osc('sawtooth',40,g1);N.o2=osc('square',20,g2);N.o3=osc('sawtooth',80,g3);N.nf=filt('bandpass',150,2,g4);loop(N.nf);
 /* clapot et régime irrégulier (bateau, moteur au ralenti) */
 N.lfoG=ctx.createGain();N.lfoG.gain.value=0;N.lfoG.connect(N.mix.gain);N.lfo=osc('sine',9,N.lfoG);
 /* moteur électrique : sifflement qui monte */
 N.elG=gain(0);N.el1=osc('sine',200,N.elG);const eg=gain(.25,N.elG);N.el2=osc('triangle',400,eg);
 /* crissement des pneus */
 N.sqG=gain(0);N.sq1=filt('bandpass',1900,11,N.sqG);N.sq2=filt('bandpass',2550,14,N.sqG);loop(N.sq1);loop(N.sq2,.93);
 N.windG=gain(0);N.windF=filt('lowpass',500,0,N.windG);loop(N.windF,.8);
 N.waterG=gain(0);N.waterF=filt('bandpass',900,.7,N.waterG);loop(N.waterF,1.1);
 /* sirène à deux tons */
 N.sirG=gain(0);const sf=filt('lowpass',2200,0,N.sirG);N.sir=osc('square',620,sf);
 /* trafic proche : trois voix placées à gauche ou à droite */
 N.voices=[0,1,2].map(()=>{let out=master,pan=null;if(ctx.createStereoPanner){pan=ctx.createStereoPanner();pan.connect(master);out=pan;}const g=gain(0,out),f=filt('lowpass',480,0,g);return{g,f,pan,o:osc('sawtooth',60,f),o2:osc('square',30,f)};});
 /* ambiances */
 N.cityG=gain(0);loop(filt('lowpass',320,0,N.cityG),.6);
 N.rainG=gain(0);loop(filt('highpass',2400,0,filt('lowpass',7000,0,N.rainG)),1);
 N.seaG=gain(0);N.seaF=filt('lowpass',600,0,N.seaG);loop(N.seaF,.7);
 N.musicG=gain(.15,N.musicVol);}

function tone(f,dur,type,vol,to,when,out){const t=when||ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
 g.gain.setValueAtTime(vol||.2,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(out||master);o.start(t);o.stop(t+dur+.02);}
function burst(dur,freq,vol,type,when,out){const t=when||ctx.currentTime,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type=type||'lowpass';f.frequency.value=freq;
 g.gain.setValueAtTime(Math.max(.001,vol),t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(out||master);s.start(t,Math.random()*1.5);s.stop(t+dur);}
const FX={punch(){burst(.12,900,.5);tone(120,.1,'sine',.4,50);},kick(){burst(.16,600,.7);tone(90,.18,'sine',.55,35);},whoosh(){burst(.12,1800,.16,'bandpass');},ko(){burst(.25,500,.7);tone(160,.35,'sawtooth',.2,40);burst(.2,300,.5,'lowpass',ctx.currentTime+.45);},oof(){tone(230,.14,'sawtooth',.13,110);},shot(){burst(.18,2600,.7);tone(220,.12,'square',.25,40);},pump(){burst(.35,1600,.9);tone(120,.25,'square',.35,30);},
 taser(){for(let i=0;i<6;i++)tone(900+Math.random()*900,.05,'square',.14,null,ctx.currentTime+i*.035);},cash(){tone(1200,.09,'square',.12);tone(1800,.22,'square',.12,null,ctx.currentTime+.08);},
 ring(){[0,.14,.28].forEach(d=>tone(1320,.11,'sine',.18,1760,ctx.currentTime+d));},win(){[523,659,784,1047].forEach((f,i)=>tone(f,.22,'triangle',.22,null,ctx.currentTime+i*.1));},
 lose(){[392,330,262].forEach((f,i)=>tone(f,.25,'sawtooth',.14,null,ctx.currentTime+i*.14));},step(){burst(.05,500,.12);},jump(){tone(260,.13,'sine',.14,520);},splash(){burst(.4,1400,.35,'highpass');burst(.6,500,.3);},
 crash(){burst(.45,900,.75);burst(.2,3200,.3,'bandpass');tone(85,.32,'square',.25,32);tone(410,.18,'sawtooth',.08,190);},bump(){burst(.14,420,.4);tone(75,.14,'sine',.35,40);},shift(){burst(.07,900,.1,'bandpass');},
 door(){burst(.09,400,.4);},horn(){tone(392,.35,'square',.14);tone(494,.35,'square',.14);},pop(){tone(700,.08,'sine',.18,1100);},click(){tone(880,.04,'square',.08);}};
function play(n){if(!ctx||!on()||document.hidden||!FX[n])return;FX[n]();}

/* coupe tout ce qui tourne en boucle (pause, réglage « sons coupés », arrière-plan) */
function hush(){if(!ctx)return;for(const g of[N.engG,N.elG,N.sqG,N.windG,N.waterG,N.sirG,N.cityG,N.rainG,N.seaG,...N.voices.map(v=>v.g)])set(g.gain,0,.04);}
/* réglages du joueur : bruitages et musique séparés */
function setVolume(sfx,music){vol.sfx=sfx;vol.music=music;if(!ctx)return;set(master.gain,.7*sfx,.05);set(N.musicVol.gain,.7*music,.05);}
function setPaused(p){paused=!!p;if(!ctx)return;if(paused)hush();set(N.musicG.gain,paused?.06:.15,.1);}

/* ---------- moteur ---------- */
const GEARS=[0,.18,.34,.52,.72,1.05];
const PROFILE={car:{f:1,v:1,sq:.45},sport:{f:1.12,v:1.12,sq:.75},heavy:{f:.66,v:1.1,sq:.55},moto:{f:1.55,v:.85,sq:.3},scooter:{f:2,v:.62,sq:.2},kart:{f:1.75,v:.7,sq:.3},boat:{f:.62,v:1,sq:.6}};
function engine(o){if(o.engine==null||!on()){set(N.engG.gain,0,.06);set(N.elG.gain,0,.06);gear=0;return;}
 const r=clamp(o.engine,0,1.05),gas=o.gas===undefined?1:clamp(o.gas,0,1),kind=o.kind||'car',id=o.id||kind;
 if(o.electric){set(N.engG.gain,0,.06);const f=130+r*720+gas*40;set(N.el1.frequency,f,.05);set(N.el2.frequency,f*2.02,.05);set(N.elG.gain,.025+.04*gas+.03*r,.07);return;}
 set(N.elG.gain,0,.06);
 const p=PROFILE[kind==='car'?(id==='fauve'||id==='raijin'?'sport':id==='cargo'||id==='bison'?'heavy':'car'):kind]||PROFILE.car;
 if(carId!==id){carId=id;gear=0;}
 let rpm;
 if(kind==='scooter'||kind==='boat'||kind==='kart')rpm=1100+Math.pow(r,.7)*4200+gas*(kind==='boat'?900:600);
 else{const g0=gear;if(gear<4&&r>GEARS[gear+1])gear++;else if(gear>0&&r<GEARS[gear]*.9)gear--;
  if(gear!==g0){shiftAt=ctx.currentTime;if(gear>g0&&gas>.5)play('shift');}
  const lo=GEARS[gear]*.55,hi=GEARS[gear+1];rpm=900+5200*clamp((r-lo)/(hi-lo),0,1)+(r<.04?gas*1800:0);}
 const f0=rpm/30*p.f,shift=ctx.currentTime-shiftAt<.11;
 set(N.o1.frequency,f0,.045);set(N.o2.frequency,f0*.5,.045);set(N.o3.frequency,f0*2.012,.045);set(N.nf.frequency,f0*3,.05);set(N.g2.gain,p.sq,.2);
 set(N.lfo.frequency,kind==='boat'?7+r*9:14,.2);set(N.lfoG.gain,kind==='boat'?.3:r<.05&&gas<.1?.16:0,.15);
 set(N.engF.frequency,320+gas*1500+rpm*.16,.07);
 set(N.engG.gain,(.04+.055*gas+.02*r)*p.v*(shift?.35:1),shift?.02:.07);}

/* ---------- ambiance ---------- */
function ambience(o,dt){const a=o.amb;if(!a||!on()){for(const g of[N.cityG,N.rainG,N.seaG])set(g.gain,0,.3);return;}
 const m=o.engine!=null?.45:1;
 set(N.cityG.gain,(a.city||0)*(a.night?.05:.11)*m,.8);
 set(N.rainG.gain,a.rain?.075*(o.engine!=null?.8:1):0,.8);
 const swell=.55+.45*Math.sin(now()*.00075)*Math.sin(now()*.00031+1);
 set(N.seaG.gain,(a.sea||0)*.17*swell*m,.4);set(N.seaF.frequency,350+swell*650,.4);
 ambT-=dt;if(ambT<=0){ambT=1.5+Math.random()*4;const t=ctx.currentTime;
  if(a.nature&&!a.night&&!a.rain){const f=2200+Math.random()*1600;for(let i=0;i<2+Math.random()*3;i++)tone(f,.07,'sine',.035*m,f*(Math.random()<.5?1.3:.8),t+i*.11);}
  else if(a.sea>.4&&!a.night&&Math.random()<.35){tone(1100,.35,'triangle',.03*m,800,t);tone(1050,.3,'triangle',.025*m,760,t+.45);}
  else if(a.city>.5&&Math.random()<.14){tone(370,.25,'square',.012*m,null,t);tone(466,.25,'square',.012*m,null,t);}}
 if(a.night&&!a.rain&&(a.city||0)<.8){cricketT-=dt;if(cricketT<=0){cricketT=.55+Math.random()*.25;const t=ctx.currentTime;for(let i=0;i<3;i++)tone(4300,.035,'sine',.014*m,null,t+i*.06);}}}

/* ---------- musique : plusieurs ambiances et radios ---------- */
const hz=m=>440*Math.pow(2,(m-69)/12);
const TRACKS={
 balade:{name:'',step:.17,vol:.6,chords:[[48,[60,64,67,71]],[45,[57,60,64,67]],[41,[57,60,65,69]],[43,[55,59,62,65]]],lead:'triangle',bass:[0,8],kick:[],snare:[],hat:[4,12],arp:4,melody:.28},
 nuit:{name:'',step:.19,vol:.55,chords:[[45,[57,60,64,67]],[43,[55,58,62,65]],[41,[53,57,60,64]],[40,[52,56,59,62]]],lead:'sine',bass:[0,10],kick:[0],snare:[],hat:[],arp:8,melody:.22,pad:true},
 neon:{name:'Néon FM',step:.138,vol:1,chords:[[45,[57,60,64,69]],[41,[57,60,65,69]],[48,[55,60,64,67]],[43,[55,59,62,67]]],lead:'sawtooth',bass:[0,2,4,6,8,10,12,14],kick:[0,8,10],snare:[4,12],hat:[2,6,10,14],arp:2,melody:.3,pad:true},
 groove:{name:'Radio Canal',step:.145,vol:1,chords:[[38,[57,60,62,65]],[43,[55,59,62,65]],[36,[55,59,60,64]],[45,[55,57,61,64]]],lead:'square',bass:[0,3,6,8,11,14],kick:[0,7,10],snare:[4,12],hat:[0,2,4,6,8,10,12,14,15],arp:0,melody:.34,stab:[2,7,10]},
 boum:{name:'Boum 20',step:.117,vol:1,chords:[[40,[52,55,59,64]],[40,[52,55,59,64]],[36,[52,55,60,64]],[38,[54,57,62,66]]],lead:'square',bass:[2,6,10,14],kick:[0,4,8,12],snare:[4,12],hat:[2,6,10,14],arp:1,melody:.3},
 tension:{name:'',step:.115,vol:1,chords:[[33,[57,60,64,69]],[33,[57,60,64,69]],[34,[58,61,65,70]],[32,[56,59,62,68]]],lead:'sawtooth',bass:[0,2,3,6,8,10,11,14],kick:[0,4,8,12],snare:[4,12],hat:[1,3,5,7,9,11,13,15],arp:2,melody:.18}};
const RADIO=['neon','groove','boum'];
function music(o,ahead){if(!on()||G.save.music===false)return;const t=ctx.currentTime;
 const name=o.tense?'tension':o.engine!=null?RADIO[station%3]:o.amb&&o.amb.night?'nuit':'balade';
 if(name!==track){track=name;step=0;}const tr=TRACKS[name],out=N.musicG,v=tr.vol;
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

/* état transmis à chaque image par le jeu :
   {engine:0..1|null, gas, kind, id, electric, slip:0..1, speed, near:[{d,pan,v,kind}], siren:0..1, tense, amb:{city,rain,sea,nature,night}} */
function update(o){if(!ctx)return;lastUpdate=now();last=o;const dt=clamp((lastUpdate-lastT)/1000,0,.1);lastT=lastUpdate;
 if(paused)return;
 const inCar=o.engine!=null;if(inCar&&!wasCar){station++;track='';}wasCar=inCar;
 engine(o);
 const slip=on()&&inCar?clamp(o.slip||0,0,1):0;set(N.sqG.gain,slip*.3,slip?.05:.08);if(slip)set(N.sq1.frequency,1750+slip*350+Math.sin(now()*.02)*60,.05);
 const sp=Math.abs(o.speed||0),boat=o.kind==='boat';
 set(N.windG.gain,on()&&inCar?Math.min(.14,sp*sp/22000):0,.2);set(N.windF.frequency,300+sp*16,.2);
 set(N.waterG.gain,on()&&inCar&&boat?Math.min(.16,sp*.007+.012):0,.2);set(N.waterF.frequency,500+sp*40,.2);
 const sir=on()&&o.siren>0?o.siren:0;set(N.sirG.gain,sir*.045,.1);set(N.sir.frequency,(ctx.currentTime%1.1)<.55?620:470,.03);
 const near=on()&&o.near||[];N.voices.forEach((v,i)=>{const e=near[i];if(!e){set(v.g.gain,0,.15);return;}const k=e.kind==='moto'?1.7:e.kind==='scooter'?2.1:e.kind==='boat'?.7:1,f=(34+Math.abs(e.v)*5)*k;
  set(v.o.frequency,f,.1);set(v.o2.frequency,f*.5,.1);set(v.f.frequency,240+Math.abs(e.v)*35,.1);set(v.g.gain,.11/(1+e.d/7),.1);if(v.pan)set(v.pan.pan,clamp(e.pan,-1,1)*.8,.1);});
 ambience(o,dt);music(o);}

/* ---------- pause et arrière-plan ---------- */
/* filet de sécurité : si le jeu n'envoie plus rien (dialogue, téléphone), les boucles se taisent et la musique continue en sourdine */
setInterval(()=>{if(!ctx||ctx.state!=='running'||document.hidden||!lastUpdate)return;if(!paused&&now()-lastUpdate<350)return;hush();set(N.musicG.gain,.06,.15);music(last,.45);},200);
function resume(){if(!ctx||document.hidden)return;if(ctx.state!=='running')ctx.resume().catch(()=>{});if(!paused)set(N.musicG.gain,.15,.2);}
document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else resume();});
addEventListener('pagehide',()=>{if(ctx)ctx.suspend().catch(()=>{});});
/* iOS peut laisser le contexte « interrompu » : le prochain toucher le relance */
for(const ev of['pointerdown','touchend','keydown'])addEventListener(ev,()=>{if(ctx&&ctx.state!=='running')resume();},true);
/* retour de dialogue : la musique reprend son volume dès que le jeu renvoie son état */
const feed=o=>{if(ctx&&!paused&&now()-lastUpdate>300)set(N.musicG.gain,.15,.2);update(o);};
return{init,play,update:feed,setPaused,
 get station(){return TRACKS[track]?TRACKS[track].name:'';},get paused(){return paused;},
 get debug(){return ctx?{state:ctx.state,gear,track,eng:N.engG.gain.value,elec:N.elG.gain.value,squeal:N.sqG.gain.value,city:N.cityG.gain.value,rain:N.rainG.gain.value,sea:N.seaG.gain.value,music:N.musicG.gain.value}:null;}};
})();
