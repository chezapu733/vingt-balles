/* Démarrage et boucle principale */
'use strict';
(()=>{
const T=THREE;
let renderer,scene,camera,last=0,mode='title',orbit=0,saveT=5,started=false;
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
/* résolution dynamique : on baisse la finesse si l'image rame, on la remonte ensuite */
let ratio=1,ema=16,acc=0,pret=false;const maxRatio=()=>Math.min(devicePixelRatio||1,G.qualite.profil.dpr);
G.applyQuality=()=>{ratio=maxRatio();renderer.setPixelRatio(ratio);resize();if(pret)G.render.configurer();};
function adapt(ms){if(ms<=0||ms>250||document.hidden)return;ema+=(ms-ema)*.05;acc+=ms;if(acc<2500)return;acc=0;
 const min=Math.min(G.qualite.profil.dpr>1?1:.7,maxRatio()),next=ema>29?Math.max(min,ratio-.2):ema<19?Math.min(maxRatio(),ratio+.15):ratio;if(next!==ratio){ratio=next;renderer.setPixelRatio(ratio);resize();}}
/* effacer la partie : plus rien ne doit la réécrire pendant le rechargement */
const reset=G.resetSave;G.resetSave=()=>{G.persist=()=>{};reset();};
/* écran de chargement : barre de progression des images et des modèles */
function ecran(texte,k){const l=$('#loading');if(!l)return;if(!l.firstElementChild){l.textContent='';const t=document.createElement('div'),b=document.createElement('div'),i=document.createElement('i');b.style.cssText='width:min(320px,60vw);height:6px;margin:14px auto 0;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden';i.style.cssText='display:block;height:100%;width:0;background:#ffd166;transition:width .2s';b.appendChild(i);l.append(t,b);}
 l.firstElementChild.textContent=texte;l.querySelector('i').style.width=Math.round(k*100)+'%';}
async function charger(){ecran('Chargement de la ville…',0);await G.assets.charger(k=>ecran('Chargement de la ville…',k*.85));ecran('Construction des rues…',.9);await new Promise(r=>setTimeout(r,60));boot();}
function boot(){renderer=new T.WebGLRenderer({antialias:!G.qualite.profil.post,powerPreference:'high-performance'});document.body.prepend(renderer.domElement);
 renderer.toneMapping=T.ACESFilmicToneMapping;
 scene=new T.Scene();camera=new T.PerspectiveCamera(62,1,.3,1400);G.applyQuality();addEventListener('resize',resize);addEventListener('orientationchange',()=>setTimeout(resize,300));
 G.world.init(scene,renderer);pret=true;G.game.init(scene,camera,renderer);G.ui.init(renderer);G.mobile.init();G.game.seedVehicles();G.story.init();
 for(const id of G.save.veh){/* les véhicules achetés se redemandent au garage */}
 G.ui.equip(G.save.weapon);
 const s=G.save,P=s.pos;if(P&&!G.world.isWater(P.x,P.z)){G.game.tp(P.x,P.z);}G.game.state.time=s.look?s.time||9:13;/* nouvelle partie : en plein jour */
 $('#tplay').textContent=s.look&&s.name?'Continuer':'Jouer';$('#tnew').classList.toggle('off',!(s.look&&s.name));
 $('#tplay').onclick=()=>{begin();if(!(G.save.look&&G.save.name))create();else play();};
 $('#tnew').onclick=()=>G.ui.ask('Effacer ta partie et recommencer ?','',true).then(y=>{if(y)G.resetSave();});
 const enter=after=>{begin();const go=()=>{play();after();};if(!(G.save.look&&G.save.name))create(go);else go();};
 $('#tjoin').onclick=()=>enter(()=>G.net.panel());
 $('#tset').onclick=()=>{G.audio.init();G.audio.play('click');G.ui.app('set');};
 /* lien d'invitation : ?g=CODE rejoint tout seul le groupe */
 const inv=(new URLSearchParams(location.search).get('g')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
 if(inv.length===4){const b=$('#tinv');b.textContent='👥 Rejoindre le groupe '+inv;b.classList.remove('off');b.onclick=()=>enter(()=>{try{history.replaceState(null,'',location.pathname);}catch(e){}G.net.join(inv);G.net.panel();});}
 $('#loading').remove();$('#title').classList.remove('off');requestAnimationFrame(loop);
 if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});}
function begin(){G.audio.init();G.mobile.volumes();G.mobile.keep();G.ui.askTilt();if(G.ui.isTouch)G.ui.fullscreen();$('#title').classList.add('off');}
function create(then){G.ui.close();mode='creator';G.game.tp(G.CARTE.pts.depart[0]-2,G.CARTE.pts.depart[1]);G.game.P.ang=0;orbit=0;G.ui.creator(()=>{play(true);then&&then();});}
async function play(first){G.ui.close();mode='play';started=true;document.body.classList.add('playing');G.game.state.running=true;G.game.makeMe();G.ui.equip(G.save.weapon);G.game.cam.yaw=G.game.P.ang=2.237;
 for(let i=0;i<12;i++)G.game.spawnCivil(true);for(let i=0;i<7;i++)G.game.spawnTraffic(true);
 if(first){await G.cine.intro();G.audio.play('ring');await G.ui.dialog([{who:'zo',text:'Allô ? T\'es descendu du bus ? Ici tu débarques avec ce que t\'as dans les poches.'},{who:'moi',text:'Vingt balles. Et Varga à mes trousses.'},{who:'zo',text:'Parfait. Viens chez moi : suis la balise dorée, elle est sur ta carte. Et pique un truc à manger en route. Non, je rigole.'}]);
  G.mobile.startTutorial(0);}
 else if(!G.save.tuto&&G.save.tutoStep!==undefined)G.mobile.startTutorial(G.save.tutoStep);}
function loop(t){requestAnimationFrame(loop);adapt(t-last);const dt=Math.min(.05,(t-last)/1000||0);last=t;step(dt);G.render.frame(scene,camera);}
function step(dt){const gm=G.game,P=gm.P,held=mode==='play'&&G.mobile.holds();
 if(mode==='play'){const cine=G.cine.actif;if(cine){if(!held)G.cine.step(dt);}else if(!gm.state.paused&&!held)gm.update(dt);else if(G.ui.speaker&&!held)gm.talk(dt,G.ui.speaker);else if(held)G.mobile.idle(dt);
  /* l'hôte en pause, en dialogue ou dans un local : la ville continue pour les invités */
  if(!cine&&(gm.state.paused||held||G.labo&&G.labo.inside)&&G.monde.doitTourner())gm.mondeSeul(dt);G.net.tick(dt);G.ui.tick(dt);if(G.cine.actif)G.cine.camera();else if(!held)G.cine.guetter(dt);
  saveT-=dt;if(saveT<=0){saveT=5;if(!P.car&&!P.ride&&P.y>=0&&P.y<1&&!G.world.isWater(P.x,P.z))G.save.pos={x:P.x,z:P.z};G.save.time=gm.state.time;G.persist();}}
 else{orbit+=dt;gm.me.anim(dt,mode==='creator'?'idle':'wave',0);gm.me.group.rotation.y=P.ang;
  if(camera.near!==.3){camera.near=.3;camera.updateProjectionMatrix();}
  if(mode==='creator'){const a=P.ang+Math.sin(orbit*.5)*.5,wide=camera.aspect;const h=G.carte.alt(P.x,P.z);camera.position.set(P.x+Math.sin(a)*3.4,h+P.y+1.5,P.z+Math.cos(a)*3.4);
   const side=.62*Math.min(1.4,wide/1.6);camera.lookAt(P.x-Math.cos(a)*-side,h+P.y+1,P.z+Math.sin(a)*-side);gm.state.time=15;}
  /* écran titre : lent travelling au-dessus du canal, à la tombée de la nuit, tours allumées en face */
  else{const x=985+Math.sin(orbit*.05)*45;const h=G.carte.alt(x,766);camera.position.set(x,h+20,766);camera.lookAt(x-210,h+9,742);}}
 G.mouv.apres(mode==='play'&&gm.state.paused?0:dt);
 const foc=mode==='play'&&G.cine.focus;
 G.world.update(held?0:dt,mode==='title'?20.2:gm.state.time,camera,mode==='title'?987:foc?foc[0]:P.x,mode==='title'?850:foc?foc[1]:P.z);if(foc)G.cine.brume();}
G.debug={step,get mode(){return mode},render:()=>G.render.frame(scene,camera),get renderer(){return renderer},get scene(){return scene},get camera(){return camera}};
addEventListener('load',()=>setTimeout(()=>charger().catch(e=>{const l=$('#loading');if(l)l.textContent='Erreur au démarrage : '+e.message;console.error(e);}),30));
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(started)G.audio.init();}else if(started)G.persist();});
})();

/* écran fixe sur téléphone : Safari ignore « user-scalable=no », on bloque les gestes de zoom et,
   si la page s'est quand même agrandie, on la ramène à sa taille en réécrivant la balise viewport */
(()=>{const non=e=>e.preventDefault(),o={passive:false};
 for(const n of['gesturestart','gesturechange','gestureend','dblclick'])document.addEventListener(n,non,o);
 document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault();},o);
 const m=document.querySelector('meta[name=viewport]'),vv=window.visualViewport;if(!m||!vv)return;let essais=0;
 const remettre=()=>{if(vv.scale<=1.02){essais=0;return;}if(essais++>4)return;const c=m.content;m.content=c.replace('maximum-scale=1','maximum-scale=1.0001,minimum-scale=1');setTimeout(()=>{m.content=c;},60);};
 vv.addEventListener('resize',remettre);window.addEventListener('pageshow',remettre);document.addEventListener('visibilitychange',remettre);remettre();})();
/* l'iPhone annonce parfois l'ancienne taille juste après une rotation : on recalcule un peu plus tard */
for(const n of['orientationchange','pageshow'])window.addEventListener(n,()=>{for(const d of[150,600])setTimeout(()=>window.dispatchEvent(new Event('resize')),d);});
