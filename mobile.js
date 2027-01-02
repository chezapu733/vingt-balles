/* Expérience téléphone : pause, tutoriel, choix du volant, réglages, sauvegarde, manette, écran allumé */
'use strict';
G.mobile=(()=>{
const S=()=>G.save,GM=()=>G.game,ui=()=>G.ui;
const make=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
const shown=s=>{const e=$(s);return!!e&&!e.classList.contains('off');};
const playing=()=>document.body.classList.contains('playing')&&!ui().creating;

/* ---------- son : on garde la main sur la sortie (volume général, mise en veille) ---------- */
let actx=null,out=null;
for(const k of['AudioContext','webkitAudioContext']){const C=window[k];if(!C)continue;
 window[k]=class extends C{constructor(...a){super(...a);try{const dest=this.destination;out=this.createGain();out.gain.value=S().volMaster??1;out.connect(dest);Object.defineProperty(this,'destination',{get:()=>out,configurable:true});actx=this;}catch(e){}}};}
function volumes(){if(out)out.gain.value=S().volMaster??1;const a=G.audio;if(a.setVolume)a.setVolume(S().volSfx??1,S().volMusic??1,S().volAmb??1);}

/* ---------- vibrations (réglables, y compris celles du combat) ---------- */
const nativeVib=navigator.vibrate?navigator.vibrate.bind(navigator):null;
if(nativeVib)try{navigator.vibrate=p=>S().vibration===false?false:nativeVib(p);}catch(e){}
const vibrate=p=>{if(nativeVib&&S().vibration!==false)try{nativeVib(p);}catch(e){}};

/* ---------- affichage ---------- */
/* commandes simplifiées : les flèches deviennent la direction de départ, l'inclinaison reste au choix dans les réglages */
let avis=false;
function migrer(){const s=S();if(s.cmd!==2){if(s.steer==='tilt'){avis=true;}s.steer='arrows';s.cmd=2;}}
function apply(){migrer();document.body.classList.toggle('lefty',!!S().lefty);document.documentElement.style.setProperty('--ts',[1,1.15,1.3][S().textSize||0]);}

/* ---------- pause ---------- */
const portrait=matchMedia('(orientation:portrait) and (pointer:coarse)');
let stopped=false;
/* quelque chose recouvre le jeu : panneau, téléphone, question, mini-jeu, choix du volant, téléphone à la verticale, appli en arrière-plan */
const covered=()=>ui().panelOpen||shown('#pause')||shown('#lobby')||shown('#credits')||shown('#ask')||shown('#mg')||shown('#wheel')||(portrait.matches&&!!$('#rotate'))||document.hidden;
const solo=()=>!G.net.active()||!G.net.players.size;
function pauseState(){const on=covered()&&solo();if(on!==stopped){stopped=on;document.body.classList.toggle('paused',on);if(G.audio.setPaused)G.audio.setPaused(on);if(on)ui().releaseAll();}
 /* sans setPaused : on coupe au moins le moteur et la sirène */
 if(on&&!G.audio.setPaused)G.audio.update({engine:null,siren:0,tense:false});return on;}
/* en pause, le héros reste animé (vestiaire) */
function idle(dt){const P=GM().P;if(!P.car&&!P.ride&&GM().me)GM().me.anim(dt,'idle');}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(G.ui&&G.game)ui().releaseAll();if(G.audio.setPaused)G.audio.setPaused(true);else if(actx)actx.suspend().catch(()=>{});}
 else{stopped=false;if(G.audio.setPaused)G.audio.setPaused(false);if(actx&&actx.state!=='running')actx.resume().catch(()=>{});lock=null;asking=false;}});
addEventListener('pagehide',()=>{if(playing())G.persist();});
/* iOS : le son ne repart parfois qu'au premier toucher */
addEventListener('pointerdown',()=>{if(actx&&actx.state!=='running')actx.resume().catch(()=>{});},true);

/* ---------- écran maintenu allumé, stockage durable ---------- */
let lock=null,asking=false;
function wake(){if(!navigator.wakeLock||lock||asking||document.hidden||!(playing()||G.net.code))return;asking=true;
 navigator.wakeLock.request('screen').then(l=>{lock=l;asking=false;l.addEventListener('release',()=>{if(lock===l)lock=null;});}).catch(()=>setTimeout(()=>asking=false,30000));}
function keep(){try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});}catch(e){}}

/* ---------- descendre ---------- */
const tooFast=()=>!!(GM().P.car||GM().P.ride)&&Math.abs(GM().P.speed)>8.3;
/* lancé à pleine vitesse, « Descendre » freine tout seul puis fait sortir */
let sortie=null;
function tryExit(){const c=GM().P.car;if(GM().P.ride){if(tooFast()){vibrate(30);ui().toast('Ralentis avant de descendre','bad');return;}GM().exitCar();return;}if(!c)return;if(tooFast()){sortie=c;vibrate(20);ui().toast('On freine pour descendre…');return;}GM().exitCar();}
function sortieTick(){if(!sortie)return;const P=GM().P,I=GM().input;if(P.car!==sortie){sortie=null;I.brake=0;return;}
 if(tooFast()){I.brake=1;I.gas=0;}else{sortie=null;I.brake=0;GM().exitCar();}}

/* ---------- choix du volant ---------- */
let wheelTimer=0;
function range(label,min,max,step,value,on,fmt){const r=make('label','slide',`<span>${label}</span>`),i=make('input'),v=make('em');i.type='range';i.min=min;i.max=max;i.step=step;i.value=value;
 const txt=()=>v.textContent=fmt?fmt(+i.value):Math.round(i.value*100)+' %';i.oninput=()=>{on(+i.value);txt();G.persist();};txt();r.append(i,v);return r;}
function btn(t,run,alt){const b=make('button','btn'+(alt?' alt':''),G.icons.rich(t));b.onclick=()=>{G.audio.play('click');run();};return b;}
function closeWheel(){clearInterval(wheelTimer);const w=$('#wheel');if(w)w.remove();G.persist();}
function arrows(){S().steer='arrows';closeWheel();ui().toast('◀ ▶ Flèches pour tourner');}
function wheel(){ui().releaseAll();let w=$('#wheel');if(w)w.remove();w=make('div');w.id='wheel';const box=make('div','wbox');w.appendChild(box);document.body.appendChild(w);
 box.appendChild(make('h2','','Direction en voiture'));const row=make('div','wchoice');box.appendChild(row);
 const tilt=make('button','wcard best',`<i class="phone-turn">${G.icons.svg('phone')}</i><b>Incliner</b><span>Ton téléphone devient le volant</span>`);
 const arr=make('button','wcard',`<i>${G.icons.svg('left')}${G.icons.svg('right')}</i><b>Flèches</b><span>Deux gros boutons</span>`);row.append(tilt,arr);
 box.appendChild(make('p','note','Tu pourras changer dans les réglages.'));
 arr.onclick=()=>{G.audio.play('click');arrows();};
 tilt.onclick=()=>{G.audio.play('click');S().steer='tilt';ui().askTilt(true);calibrate(box);};}
function calibrate(box){const T=ui().tilt;box.innerHTML='';box.appendChild(make('h2','','Tiens-le droit, comme un volant'));
 const g=make('div','gauge','<i></i>'),msg=make('p','note','Mets-toi dans ta position de jeu, puis valide.');box.append(g,msg);
 box.appendChild(range('Sensibilité',.5,2,.1,S().steerSens||1,v=>S().steerSens=v));
 const foot=make('div','cfoot');box.appendChild(foot);
 foot.append(btn('Plutôt les flèches',arrows,true),btn('C\'est droit, je valide',()=>{if(!T.got||T.state==='denied'){arrows();return;}S().steer='tilt';S().tiltZero=Math.round(T.deg*10)/10;T.v=0;closeWheel();ui().toast('📱 Volant réglé. Penche pour tourner.','good');}));
 let n=0;clearInterval(wheelTimer);wheelTimer=setInterval(()=>{if(!g.isConnected){clearInterval(wheelTimer);return;}n++;
  const d=clamp((T.deg-(S().tiltZero||0))/30,-1,1);g.firstChild.style.left=(50+d*46)+'%';
  if(T.state==='denied')msg.textContent='Capteur refusé par le téléphone : choisis les flèches.';else if(!T.got&&n>15)msg.textContent='Aucun capteur détecté : choisis les flèches.';},100);}
function recalibrate(){ui().close();S().steer='tilt';ui().askTilt(true);wheel();calibrate($('#wheel .wbox'));}

/* ---------- tutoriel : 5 étapes validées par le geste ---------- */
let tut=null;
const touch=()=>ui().isTouch&&!pad.on;
const STEPS=[
 {t:()=>touch()?'Pose ton pouce à gauche et glisse pour marcher':'Marche avec ZQSD, les flèches ou le stick gauche',hl:'#stick',
  run(s,P){if(!P.car&&s.x!==undefined)s.d=(s.d||0)+Math.min(1,dist(P.x,P.z,s.x,s.z));s.x=P.x;s.z=P.z;return(s.d||0)/6;}},
 {t:()=>touch()?'Glisse ton doigt sur le décor pour regarder autour':'Regarde autour : souris ou stick droit',
  run(s){const c=GM().cam;if(s.y!==undefined&&c.drag<.3)s.d=(s.d||0)+Math.abs(wrap(c.yaw-s.y));s.y=c.yaw;return(s.d||0)/1.2;}},
 {t:()=>touch()?'Appuie sur « Sauter »':'Saute avec Espace ou A',hl:()=>$('#bJump').classList.contains('off')?'#bAct':'#bJump',run(s,P){if(!P.car&&(P.vy>2||P.climb))s.ok=1;return s.ok||0;}},
 {t:()=>touch()?'Ouvre ton téléphone 📱, puis referme-le':'Ouvre ton téléphone (T ou Start), puis referme-le',hl:'#bPhone',run(s){if(ui().panelOpen){s.seen=1;return 0;}return s.seen||0;}},
 {t:P=>P.car?(touch()?'À droite : « Avancer ». À gauche : ◀ ▶ pour tourner':'Roule un peu'):'Suis la balise dorée, monte sur le scooter et roule',hl:'#bAct',
  run(s,P){if(!P.car){s.x=undefined;if(!G.story.busy()){const c=GM().cars.find(c=>c.owned&&c.def.type!=='boat');if(c){G.story.setWaypoint([c.x,c.z]);s.way=1;}}return 0;}
   if(s.way){G.story.setWaypoint(null);s.way=0;}if(s.x!==undefined)s.d=(s.d||0)+Math.min(3,dist(P.x,P.z,s.x,s.z));s.x=P.x;s.z=P.z;return(s.d||0)/40;}}
];
function startTutorial(from){endCard();tut={i:from||0,s:{},card:make('div')};const c=tut.card;c.id='tut';c.innerHTML='<small></small><p></p><b class="bar"><i></i></b><div></div>';
 c.lastChild.append(btn('Passer',()=>step(tut.i+1),true),btn('Tout passer',()=>finish(true),true));$('#hud').appendChild(c);document.body.classList.add('tuto');S().tutoStep=tut.i;}
function unmark(){document.querySelectorAll('.tut-hl').forEach(e=>e.classList.remove('tut-hl'));}
function endCard(){if(!tut)return;unmark();tut.card.remove();if(tut.s.way)G.story.setWaypoint(null);tut=null;document.body.classList.remove('tuto');}
function step(i){if(!tut)return;unmark();if(tut.s.way)G.story.setWaypoint(null);if(i>=STEPS.length)return finish();tut.i=i;tut.s={};S().tutoStep=i;G.persist();}
function finish(skipped){endCard();S().tuto=1;delete S().tutoStep;G.persist();if(!skipped){G.audio.play('win');ui().banner('C\'EST BON, TU SAIS TOUT','La balise dorée mène chez Zo','good');}}
function tutorialTick(){if(!tut||shown('#dlg')||shown('#wheel'))return;const P=GM().P,st=STEPS[tut.i],c=tut.card;
 const v=st.run(tut.s,P);c.querySelector('small').textContent=`Apprendre ${tut.i+1}/${STEPS.length}`;const t=st.t(P);if(c.querySelector('p').textContent!==t)c.querySelector('p').innerHTML=G.icons.rich(t);
 c.querySelector('.bar i').style.width=Math.min(100,v*100)+'%';if(st.hl){const e=$(typeof st.hl==='function'?st.hl():st.hl);if(e)e.classList.add('tut-hl');}
 if(v>=1&&!tut.s.done){tut.s.done=1;G.audio.play('pop');vibrate(20);const me=tut,i=tut.i;setTimeout(()=>{if(tut===me&&tut.i===i)step(i+1);},400);}}

/* ---------- à chaque image ---------- */
function tick(){const P=GM().P;wake();
 sortieTick();
 if(avis&&P.car&&ui().isTouch&&!covered()&&!shown('#dlg')){avis=false;ui().toast('◀ ▶ pour tourner. L\'inclinaison reste dans les réglages.');}
 tutorialTick();}

/* ---------- réglages ---------- */
function settings(b){const R=ui().row,head=t=>b.appendChild(make('h3','sec',t)),s=S();
 const toggle=(label,sub,on,a,z,run)=>R(b,label,sub,[{t:on?a:z,alt:!on,run}]);
 head('Son');
 b.appendChild(range('Volume général',0,1,.05,s.volMaster??1,v=>{s.volMaster=v;volumes();}));
 if(G.audio.setVolume){b.appendChild(range('Bruitages',0,1,.05,s.volSfx??1,v=>{s.volSfx=v;volumes();}));b.appendChild(range('Musique',0,1,.05,s.volMusic??1,v=>{s.volMusic=v;volumes();}));b.appendChild(range('Voix',0,1,.05,s.volVoix??1,v=>{s.volVoix=v;}));b.appendChild(range('Ambiance',0,1,.05,s.volAmb??1,v=>{s.volAmb=v;volumes();}));}
 toggle('Sons','Moteurs, coups, sirènes',s.sound!==false,'Activés','Coupés',()=>s.sound=s.sound===false);
 toggle('Musique','Ambiance',s.music!==false,'Activée','Coupée',()=>s.music=s.music===false);
 const tactile=ui().isTouch;head('Commandes');
 R(b,'Conduite',s.conduite==='sportive'?'Sportive : la voiture glisse, à toi de rattraper':'Facile : direction douce, aides et dégagement automatique',[{t:s.conduite==='sportive'?'Sportive':'Facile',run:()=>{s.conduite=s.conduite==='sportive'?'facile':'sportive';}}]);
 if(tactile){R(b,'Direction en voiture','Flèches, ou en inclinant le téléphone',[{t:s.steer==='tilt'?'Inclinaison':'Flèches',run:()=>{s.steer=s.steer==='tilt'?'arrows':'tilt';if(s.steer==='tilt')ui().askTilt(true);}},s.steer!=='tilt'?null:{t:'Calibrer',alt:1,run:()=>setTimeout(recalibrate,0)}]);
  b.appendChild(range('Sensibilité du volant',.5,2,.1,s.steerSens||1,v=>s.steerSens=v));}
 else{R(b,'Clavier et souris','Clique sur le jeu : la souris tourne la caméra. Échap : pause.',[],'keyboard');toggle('Aide des touches','En bas à gauche de l\'écran',s.aide!==false,'Affichée','Cachée',()=>s.aide=s.aide===false);}
 b.appendChild(range(tactile?'Sensibilité de la caméra':'Sensibilité de la souris',.4,2,.1,s.camSens||1,v=>s.camSens=v));
 toggle('Caméra verticale inversée','',!!s.invertY,'Oui','Non',()=>s.invertY=!s.invertY);
 if(tactile){toggle('Mode gaucher','Commandes en miroir',!!s.lefty,'Oui','Non',()=>{s.lefty=!s.lefty;apply();});
  if(nativeVib)toggle('Vibrations','',s.vibration!==false,'Activées','Coupées',()=>{s.vibration=s.vibration===false;vibrate(40);});}
 head('Affichage');
 R(b,'Taille du texte','',[{t:['Normale','Grande','Très grande'][s.textSize||0],run:()=>{s.textSize=((s.textSize||0)+1)%3;apply();}}]);
 {const r=R(b,'Graphismes','Auto s\'adapte à l\'appareil',[]),c=make('div','choix'),q=G.menu.qualite();
  for(const[v,t]of[['auto','Auto'],['fluide','Fluide'],['beau','Beau']]){const x=make('button',q===v?'sel':'',t);x.dataset.q=v;x.setAttribute('aria-pressed',q===v);x.onclick=()=>{G.audio.play('click');G.menu.choisirQualite(v);for(const y of c.children){y.classList.toggle('sel',y===x);y.setAttribute('aria-pressed',y===x);}};c.appendChild(x);}r.appendChild(c);}
 const d=document.documentElement;if(d.requestFullscreen||d.webkitRequestFullscreen)R(b,'Plein écran','',[{t:'Activer',run:ui().fullscreen}]);
 else if(!navigator.standalone&&ui().isTouch)ui().note(b,'Pour jouer en plein écran sur iPhone : bouton Partager, puis « Sur l\'écran d\'accueil ». Exporte d\'abord ta partie ci-dessous.');
 head('Ma partie');
 R(b,'Sauvegarde','La copier, la garder, la reprendre ailleurs',[{t:'Exporter',run:()=>setTimeout(exportPanel,0)},{t:'Importer',alt:1,run:()=>setTimeout(importPanel,0)}]);
 if(playing())R(b,'Menu principal','Ta partie est enregistrée',[{t:'Quitter',alt:1,run:()=>setTimeout(G.menu.quitter,0)}]);
 if(playing())R(b,'Tutoriel','Les 5 gestes de base',[{t:'Revoir',alt:1,run:()=>{ui().close();startTutorial(0);}}]);
 R(b,'Recommencer','Efface ta partie',[{t:'Effacer',alt:1,run:()=>ui().ask('Effacer toute la partie ?','',true).then(y=>{if(y)G.resetSave();})}]);}

/* ---------- export / import ---------- */
const encode=()=>'20B1:'+btoa(unescape(encodeURIComponent(JSON.stringify(S()))));
function decode(txt){const t=String(txt||'').replace(/\s+/g,'');if(!t.startsWith('20B1:'))return null;
 try{const o=JSON.parse(decodeURIComponent(escape(atob(t.slice(5)))));const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  return obj(o)&&Number.isFinite(o.money)&&Number.isFinite(o.debt)&&Array.isArray(o.weapons)&&Array.isArray(o.veh)&&obj(o.homes)&&obj(o.shops)?o:null;}catch(e){return null;}}
function load(txt){const o=decode(txt);if(!o){ui().toast('Code de sauvegarde illisible','bad');return;}
 ui().ask('Remplacer ta partie par celle-ci ?','',true).then(y=>{if(!y)return;try{localStorage.setItem('vingt_balles_v1',JSON.stringify(o));}catch(e){ui().toast('Impossible d\'écrire la sauvegarde','bad');return;}G.persist=()=>{};location.reload();});}
function area(value,ro){const t=make('textarea','code');t.value=value;t.readOnly=!!ro;t.rows=3;t.spellcheck=false;if(!ro)t.placeholder='Colle ton code ici (il commence par 20B1:)';return t;}
function copy(text,done){const ok=()=>ui().toast(done,'good');const old=()=>{const t=area(text,true);document.body.appendChild(t);t.select();try{document.execCommand('copy');ok();}catch(e){ui().toast('Copie impossible : sélectionne le texte à la main','bad');}t.remove();};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,old);else old();}
function exportPanel(){G.persist();const code=encode();ui().panel('💾 Exporter ma partie',b=>{ui().note(b,'Garde ce code ailleurs (message à toi-même, notes). Il permet de reprendre ta partie sur un autre téléphone.');b.appendChild(area(code,true));
 const f=make('div','cfoot');f.appendChild(btn('Copier',()=>copy(code,'Code copié')));
 if(navigator.share)f.appendChild(btn('Envoyer',()=>navigator.share({title:'Ma partie 20 Balles',text:code}).catch(()=>{}),true));
 f.appendChild(btn('Fichier',()=>{const a=make('a');a.href=URL.createObjectURL(new Blob([code],{type:'text/plain'}));a.download='20-balles-sauvegarde.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);},true));b.appendChild(f);},'phone');}
function importPanel(){ui().panel('📂 Importer une partie',b=>{const t=area('',false),file=make('input');file.type='file';file.accept='.txt,text/plain';file.className='off';
 file.onchange=()=>{const f=file.files[0];if(f&&f.size<200000)f.text().then(x=>{t.value=x;load(x);});};
 b.append(t,file);const f=make('div','cfoot');f.append(btn('Importer',()=>load(t.value)),btn('Choisir un fichier',()=>file.click(),true));b.appendChild(f);},'phone');}

/* ---------- manette ---------- */
const pad={on:false,x:0,y:0,gas:0,brake:0};let prev=[],running=false,focus=null,last=0;
const dead=v=>Math.abs(v)<.18?0:(v-Math.sign(v)*.18)/.82;
/* l'écran du dessus, pour naviguer à la manette */
const layer=()=>['#ask','#wheel','#mg','#panel','#lobby','#credits','#pause','#dlg','#title','#creator'].find(shown);
function mark(e){if(focus)focus.classList.remove('padfocus');focus=e;if(e){G.audio.play('hover');e.classList.add('padfocus');e.scrollIntoView({block:'nearest'});}}
function move(root,dir){const list=[...$(root).querySelectorAll('button,input[type=range]')].filter(e=>!e.disabled&&e.offsetParent!==null);if(!list.length)return;
 let i=list.indexOf(focus);i=i<0?0:(i+dir+list.length)%list.length;mark(list[i]);}
function press(n){const root=layer(),P=GM().P;
 if(n===9){if(['#panel','#pause','#lobby','#credits'].includes(root))G.menu.escape();else if(!root&&playing())G.menu.pause();else if(root==='#title')$('#tplay').click();else if(root==='#creator')$('#cgo').click();return;}
 if(root){
  if(n>=12){if(focus&&focus.type==='range'&&n>=14){n===15?focus.stepUp():focus.stepDown();focus.dispatchEvent(new Event('input'));}else move(root,n===12||n===14?-1:1);}
  else if(n===0){if(root==='#mg'){const c=$('#mgc');if(c.onpointerdown)c.onpointerdown({clientX:0,clientY:0});}else if(focus&&focus.isConnected&&$(root).contains(focus))focus.click();else if(root==='#dlg')$('#dlg').click();else move(root,1);}
  else if(n===1){if(['#panel','#pause','#lobby','#credits'].includes(root))G.menu.escape();else if(root==='#mg')$('#mgx').click();else if(root==='#ask')$('#askNo').click();}
  return;}
 if(!playing())return;
 if(n===0&&!P.car&&!P.ride)GM().input.jump=true;else if(n===2)GM().input.attack=true;else if(n===1&&(P.car||P.ride))tryExit();else if(n===1)GM().input.dodge=true;else if(n===3)ui().act();else if(n===8)ui().app('map');else if(n===4)ui().nextWeapon();else if(n===5&&P.car)G.audio.play('horn');}
function poll(now){const g=[...(navigator.getGamepads?navigator.getGamepads():[])].find(p=>p&&p.connected);
 if(!g){running=false;pad.on=false;pad.x=pad.y=pad.gas=pad.brake=0;mark(null);return;}requestAnimationFrame(poll);
 const dt=Math.min(.05,(now-last)/1000||0);last=now;const val=i=>g.buttons[i]?g.buttons[i].value:0;
 pad.x=dead(g.axes[0]||0);pad.y=dead(g.axes[1]||0);pad.gas=val(7);pad.brake=val(6);
 g.buttons.forEach((b,i)=>{if(b.pressed&&!prev[i]){pad.on=true;press(i);}prev[i]=b.pressed;});if(pad.x||pad.y)pad.on=true;
 if(!layer()&&playing()){const rx=dead(g.axes[2]||0),ry=dead(g.axes[3]||0);if(rx||ry){const c=GM().cam,k=S().camSens||1;c.yaw=wrap(c.yaw-rx*dt*2.8*k);c.pitch=clamp(c.pitch+ry*dt*1.6*k*(S().invertY?-1:1),-.15,1.15);c.drag=0;}mark(null);}}
addEventListener('gamepadconnected',()=>{if(!running){running=true;prev=[];requestAnimationFrame(poll);}if(G.ui&&playing())ui().toast('🎮 Manette connectée','good');});
addEventListener('gamepaddisconnected',()=>{if(playing())G.menu.pause();});

return{init:apply,tick,holds:pauseState,idle,settings,volumes,vibrate,tryExit,tooFast,startTutorial,keep,wheel,pad,covered,get stopped(){return stopped},get tutorial(){return tut&&tut.i}};
})();
