/* Ordinateur : bascule tactile / clavier-souris, souris capturée pour la caméra, viser et frapper, aide des touches */
'use strict';
G.pc=(()=>{
const S=()=>G.save,GM=()=>G.game,ui=()=>G.ui;
const shown=s=>{const e=$(s);return!!e&&!e.classList.contains('off');};
const enJeu=()=>document.body.classList.contains('playing');
let cv=null,locked=false,voulu=false,desk=false,tir=false,visee=false,distAvant=null,sorti=0,cle='',azerty=/^fr/i.test(navigator.language||'fr');
/* lettres réellement imprimées sur les touches de déplacement */
if(navigator.keyboard&&navigator.keyboard.getLayoutMap)navigator.keyboard.getLayoutMap().then(m=>{const w=m.get('KeyW');if(w){azerty=w==='z';cle='';}}).catch(()=>{});
/* dans un local de la Combine, la souris reste libre : on y clique les machines */
const dedans=()=>!!(G.labo&&G.labo.inside);
const libre=()=>enJeu()&&!ui().creating&&!G.mobile.covered()&&!ui().busyDialog;

function mode(v){if(v===desk)return;desk=v;ui().setTouch(!v);document.body.classList.toggle('desk',v);cle='';if(G.game&&G.game.input)ui().releaseAll();}
/* on ne bascule à la souris que s'il y en a vraiment une (un doigt imite parfois la souris) */
const vraieSouris=()=>matchMedia('(any-pointer:fine)').matches;
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){if(desk)mode(false);}else if(e.pointerType==='mouse'&&!desk&&vraieSouris())mode(true);},true);
addEventListener('keydown',e=>{if(e.target.tagName!=='INPUT'&&e.target.tagName!=='TEXTAREA'&&!desk&&e.code)mode(true);},true);

function lock(){if(!desk||locked||!cv||!cv.requestPointerLock)return;try{const r=cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
function unlock(){if(!locked)return;voulu=true;document.exitPointerLock();}
function finVisee(){if(distAvant!==null){GM().cam.dist=distAvant;distAvant=null;}visee=false;}
function relacher(){if(tir){tir=false;GM().input.held.attack=false;}finVisee();}

function init(renderer){cv=renderer.domElement;desk=!ui().isTouch;document.body.classList.toggle('desk',desk);
 cv.addEventListener('mousedown',e=>{if(!desk)return;e.preventDefault();if(dedans())return;
  if(ui().busyDialog){if(locked)$('#dlg').click();return;}
  if(!libre())return;
  if(!locked){if(e.button===0)lock();return;}
  const P=GM().P;if(P.car||P.ride)return;const w=G.weapon(S().weapon);P.ang=GM().cam.yaw;
  if(e.button===0){tir=true;GM().input.held.attack=true;GM().input.attack=true;}
  else if(e.button===2){if(w.melee)GM().input.dodge=true;else{visee=true;distAvant=GM().cam.dist;GM().cam.dist=3.2;}}});
 addEventListener('mouseup',e=>{if(e.button===0&&tir){tir=false;GM().input.held.attack=false;}else if(e.button===2&&visee)finVisee();});
 document.addEventListener('mousemove',e=>{if(!locked||!libre())return;const c=GM().cam,k=S().camSens||1;c.yaw=wrap(c.yaw-e.movementX*.0024*k);c.pitch=clamp(c.pitch+e.movementY*.0018*k*(S().invertY?-1:1),-.15,1.15);c.drag=0;});
 cv.addEventListener('wheel',e=>{if(!libre()||dedans())return;const c=GM().cam;if(distAvant===null)c.dist=clamp(c.dist+Math.sign(e.deltaY)*.5,3.6,8.5);},{passive:true});
 document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===cv;document.body.classList.toggle('locked',locked);
  if(!locked){relacher();const moi=voulu;voulu=false;sorti=performance.now();/* Échap libère la souris : c'est la pause */if(!moi&&libre())G.menu.pause();}});
 /* un bouton cliqué ne doit pas garder le clavier (Espace le relancerait) */
 addEventListener('click',e=>{if(enJeu()&&e.pointerType==='mouse'){const b=e.target.closest&&e.target.closest('#hud button');if(b)b.blur();}});
 addEventListener('blur',relacher);}

/* à chaque image : la souris capturée oriente le héros quand il vise ou frappe */
function aim(){if(!locked)return;const g=GM(),P=g.P;if(!libre()){relacher();return;}if(P.car||P.ride)return;g.cam.drag=0;if(tir||visee)P.ang=g.cam.yaw;}

function touches(){return azerty?['Z','Q','S','D']:['W','A','S','D'];}
function liste(){const[h,g,b,d]=touches();return[['Marcher',[h,g,b,d]],['Marcher (flèches)',['↑','←','↓','→']],['Marcher lentement',['Maj']],['Sauter, grimper',['Espace']],['Regarder',['Souris']],['Frapper, tirer',['Clic','F']],['Viser / esquiver',['Clic droit','C']],['Action, monter, descendre',['E']],['Changer d\'arme',['R']],['Accélérer, freiner',[h,b]],['Tourner en voiture',[g,d]],['Klaxon',['H']],['Téléphone',['T']],['Carte',['M']],['Pause',['Échap','P']],['Cacher cette aide',['?']]];}
function aide(car){const pad=G.mobile.pad.on,[h,g,b,d]=touches();const k=a=>a.map(x=>`<kbd>${x}</kbd>`).join('');
 const l=(a,t)=>`<div>${k(a)}<span>${t}</span></div>`;
 if(pad)return car?l(['RT'],'Accélérer')+l(['LT'],'Freiner')+l(['B'],'Descendre')+l(['Start'],'Pause'):l(['A'],'Sauter')+l(['X'],'Frapper')+l(['Y'],'Action')+l(['Start'],'Pause');
 return car?l([h,b],'Avancer, freiner')+l([g,d],'Tourner')+l(['H'],'Klaxon')+l(['E'],'Descendre')+l(['Échap'],'Pause')
  :dedans()?l([h,g,b,d],'Marcher')+l(['Clic'],'Utiliser une machine')+l(['E'],'Action')+l(['T'],'Téléphone')+l(['Échap'],'Pause')
  :(locked?'':`<div>${G.icons.svg('mouse')}<span>Clique sur le jeu pour viser à la souris</span></div>`)+l([h,g,b,d],'Marcher')+l(['Espace'],'Sauter')+l(['Clic'],'Frapper')+l(['E'],'Action')+l(['T'],'Téléphone')+l(['Échap'],'Pause');}
/* appelé par le HUD, dix fois par seconde */
function hud(car){
 /* un écran avec des boutons s'ouvre : on rend la souris */
 if(locked&&(dedans()||G.mobile.covered()||ui().creating||ui().busyDialog&&$('#dlg .ch').children.length))unlock();
 const voir=desk&&libre()&&S().aide!==false&&!shown('#dlg');$('#keys').classList.toggle('off',!voir);
 if(voir){const c=[car,locked,G.mobile.pad.on,azerty,dedans()].join();if(c!==cle){cle=c;$('#keys').innerHTML=aide(car);}}
 const x=$('#cross');x.classList.toggle('off',!(locked&&!car));x.classList.toggle('arme',!G.weapon(S().weapon).melee);}
function toggleHelp(){S().aide=S().aide===false;G.persist();ui().toast(S().aide===false?'Aide des touches cachée (? pour la revoir)':'Aide des touches affichée');}

return{init,lock,unlock,aim,hud,liste,toggleHelp,mode,get locked(){return locked},get desk(){return desk},get lastUnlock(){return sorti}};
})();
