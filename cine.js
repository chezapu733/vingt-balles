/* Les cinématiques, jouées en temps réel dans la ville : ouverture du jeu, carton de chapitre, dialogues des grandes
   missions cadrés sur ceux qui parlent, arrivée de la police. Chacune une seule fois (G.save.vues). Le monde continue
   de vivre ; le joueur, lui, ne bouge pas. Bouton « Passer », Échap (et Entrée ou Espace hors dialogue). */
'use strict';
G.cine=(()=>{
const T=THREE,V=new T.Vector3();
/* missions dont les dialogues sont mis en scène */
const IMPORTANT=new Set(['arrivee','varga1','bateau','piege','casse','rideaux','traitre','final','epi_expose','epi_take','dede1','dede4']);
let C=null,dom=null,veille=0;
const gm=()=>G.game,alt=(x,z)=>G.carte.alt(x,z),vues=()=>G.save.vues||(G.save.vues={});
const vu=id=>!!vues()[id],marquer=id=>{vues()[id]=1;G.persist();};

/* ---------- l'écran : bandes noires, carton titre, bouton Passer ---------- */
function ecran(){if(dom)return dom;const s=document.createElement('style');
 s.textContent=`#cine{position:fixed;inset:0;pointer-events:none;z-index:24;display:none}#cine.on{display:block}
#cine i{position:absolute;left:0;right:0;height:10vh;background:#000;transition:transform .5s ease}#cine i.h{top:0;transform:translateY(-100%)}#cine i.b{bottom:0;transform:translateY(100%)}#cine.vu i{transform:none}
#cine .titre{position:absolute;left:0;right:0;bottom:15vh;text-align:center;color:#fff;opacity:0;transform:translateY(10px);transition:opacity .6s,transform .6s;text-shadow:0 2px 14px #000,0 0 4px #000}
#cine .titre.on{opacity:1;transform:none}#cine .titre small{display:block;font:700 clamp(13px,2.2vw,18px)/1.2 var(--title,system-ui);letter-spacing:.34em;text-transform:uppercase;color:var(--accent,#ffd166)}
#cine .titre b{display:block;font:800 clamp(26px,6vw,56px)/1.1 var(--title,system-ui);letter-spacing:.04em;text-transform:uppercase}
#cine .noir{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .22s}
#cinepass{position:fixed;z-index:45;right:calc(12px + env(safe-area-inset-right));top:calc(10px + env(safe-area-inset-top));min-height:44px;padding:8px 18px;border:1px solid rgba(255,255,255,.4);border-radius:22px;background:rgba(10,12,18,.7);color:#fff;font:700 15px var(--title,system-ui);letter-spacing:.06em;text-transform:uppercase;cursor:pointer;display:none}#cinepass.on{display:block}
body.cine #hud,body.cine #toasts{display:none}body.cine #dlg{z-index:26}`;
 document.head.appendChild(s);
 const d=document.createElement('div');d.id='cine';d.innerHTML='<div class="noir"></div><i class="h"></i><i class="b"></i><div class="titre"><small></small><b></b></div>';document.body.appendChild(d);
 const b=document.createElement('button');b.id='cinepass';b.type='button';b.textContent='Passer ▸';document.body.appendChild(b);
 b.addEventListener('click',e=>{e.stopPropagation();passer();});b.addEventListener('pointerdown',e=>e.stopPropagation());
 return dom={d,b,titre:d.querySelector('.titre'),sous:d.querySelector('.titre small'),nom:d.querySelector('.titre b'),noir:d.querySelector('.noir')};}
function ouvrir(){const e=ecran();G.ui.releaseAll();document.body.classList.add('cine');e.d.classList.add('on');e.b.classList.add('on');void e.d.offsetWidth;e.d.classList.add('vu');}
function fermer(){if(!dom)return;C=null;document.body.classList.remove('cine');dom.d.classList.remove('vu','on');dom.b.classList.remove('on');dom.titre.classList.remove('on');dom.noir.style.opacity=0;G.ui.releaseAll();
 const g=gm(),cam=G.debug.camera;g.state.arrest=0;g.P.iframes=Math.max(g.P.iframes||0,1.5);if(cam&&Number.isFinite(g.cam.fov)){cam.fov=g.cam.fov;cam.updateProjectionMatrix();}g.cam.cur=undefined;}
function carton(t){if(!t){dom.titre.classList.remove('on');return;}dom.sous.textContent=t[1]||'';dom.nom.textContent=t[0];dom.titre.classList.add('on');}

/* ---------- jamais dans un mur ---------- */
/* (x, y absolu, z) est-il dans un bâtiment, un mur ou le sol ? */
function plein(x,y,z,m){const w=G.world,r=y-alt(x,z);if(r<.25)return true;
 for(const b of w.near(x,z,m+.1)){const t=w.haut(b,x,z);if(t>.3&&r<t+m&&r>w.bas(b,x,z)-m&&w.dedans(b,x,z,m))return true;}return false;}
/* de la caméra au sujet, rien en travers (les derniers mètres ne comptent pas : le sujet s'appuie parfois à un mur) */
function voit(p,v,marge){const d=p.distanceTo(v),n=Math.ceil(d/.7);for(let i=1;i<n;i++){const u=i/n;if((1-u)*d<(marge||1.5))break;
  if(plein(lerp(p.x,v.x,u),lerp(p.y,v.y,u),lerp(p.z,v.z,u),.05))return false;}return true;}
/* de combien faut-il monter la caméra pour qu'elle soit libre et voie son sujet */
function monter(p,v){const q=p.clone();for(let h=0;h<=60;h+=h<6?.5:2){q.y=p.y+h;if(!plein(q.x,q.y,q.z,.45)&&voit(q,v,v.distanceTo(q)*.12+2))return h;}return 60;}

/* ---------- un plan : trajet de caméra et de cible (points [x, hauteur au-dessus du sol, z], courbe de Catmull-Rom) ---------- */
const absolu=([x,h,z])=>new T.Vector3(x,alt(x,z)+h,z);
const courbe=pts=>{const p=pts.map(absolu);if(p.length===1)return u=>V.copy(p[0]);const c=new T.CatmullRomCurve3(p,false,'centripetal');return u=>c.getPoint(u,V);};
function preparer(s){const p=courbe(s.p),v=typeof s.v==='function'?null:courbe(s.v),N=28,lift=[];
 s.cam=u=>p(u).clone();s.vise=v?u=>v(u).clone():()=>absolu(s.v());
 for(let i=0;i<=N;i++)lift.push(monter(s.cam(i/N),s.vise(i/N)));
 /* on lisse sans jamais repasser sous ce qui est nécessaire */
 const larg=lift.map((_,i)=>Math.max(...lift.slice(Math.max(0,i-4),i+5)));
 s.haut=larg.map((_,i)=>{const l=larg.slice(Math.max(0,i-4),i+5);return Math.max(lift[i],l.reduce((a,b)=>a+b,0)/l.length);});
 return s;}
const doux=u=>u*u*(3-2*u);
/* autour d'un monument : on choisit le côté d'où la caméra n'a pas à monter (pas de toit entre elle et lui) */
function degage(c,arc,r,haut,vise){let best=0,bm=1e9;for(let k=0;k<16;k++){const a=k*Math.PI/8;let m=0;
  for(let i=0;i<=4;i++){const u=i/4,q=a+(u-.5)*arc,rr=lerp(r[0],r[1],u),p=absolu([c[0]+Math.sin(q)*rr,lerp(haut[0],haut[1],u),c[1]+Math.cos(q)*rr]);m+=monter(p,absolu([c[0],vise,c[1]]));}
  if(m<bm-.01){bm=m;best=a;}}return best;}

/* ---------- jouer une suite de plans ---------- */
function jouer(plans){return new Promise(res=>{ouvrir();C={plans,i:-1,t:0,res,focus:null,brume:1};suivant();});}
function suivant(){const c=C;c.i++;c.t=0;const s=c.plans[c.i];if(!s){const res=c.res;fermer();res();return;}
 preparer(s);carton(s.titre);c.brume=s.brume||1;dom.noir.style.transition='none';dom.noir.style.opacity=1;void dom.noir.offsetWidth;dom.noir.style.transition='';dom.noir.style.opacity=0;}
function passer(){if(!C)return;if(C.dial){/* on rend la vue, le dialogue continue */C.coupe=true;document.body.classList.remove('cine');dom.d.classList.remove('vu','on');dom.b.classList.remove('on');dom.titre.classList.remove('on');G.game.cam.cur=undefined;C=null;return;}
 const res=C.res,reste=C.plans.length;C.i=reste;fermer();res();}

/* ---------- le temps qui passe pendant une cinématique (appelé par main.js) ---------- */
function step(dt){const g=gm(),P=g.P,qui=G.ui.speaker;
 if(!P.car&&!P.ride){if(!qui)g.me.anim(dt,'idle',0);}
 if(qui)g.talk(dt,qui);
 if(!(G.net&&G.net.active())||G.monde.doitTourner())g.mondeSeul(dt);
 g.state.arrest=0;
 C.t+=dt;if(!C.dial){const s=C.plans[C.i];if(s.tick)s.tick(dt);if(C.t>=s.dur)suivant();else if(s.titre&&C.t>s.dur-.5)dom.titre.classList.remove('on');}}
/* la caméra, après tout le reste */
function camera(){if(!C)return;const cam=G.debug.camera;let p,v,fov;
 if(C.dial){const q=cadre(G.ui.speaker||C.dernier);if(!q)return;p=q.p;v=q.v;fov=q.fov;}
 else{const s=C.plans[C.i];if(!s||!s.cam)return;const u=clamp(C.t/s.dur,0,1),e=s.lineaire?u:lerp(u,doux(u),.75);
  p=s.cam(e);v=s.vise(e);const n=s.haut.length-1,a=e*n,i=Math.min(n-1,Math.floor(a));p.y+=lerp(s.haut[i],s.haut[i+1],a-i);fov=s.fov||50;}
 cam.position.copy(p);cam.lookAt(v);if(Math.abs(cam.fov-fov)>.05){cam.fov=fov;cam.updateProjectionMatrix();}
 C.focus=[v.x,v.z];G.story.sansBalise();}
/* vue lointaine : la brume recule le temps du plan (world.update la recalcule à chaque image) */
function brume(){if(!C||C.brume===1)return;const f=G.debug.scene.fog;if(f){f.far*=C.brume;f.near*=C.brume;}}

/* ---------- les dialogues mis en scène ---------- */
/* qui parle, et où est-il */
function trouver(who){const g=gm();if(who==='moi')return null;let best=null,bd=22;for(const n of g.peds){if((n.pid!==who&&n.qui!==who)||n.state==='down')continue;const d=dist(n.x,n.z,g.P.x,g.P.z);if(d<bd){bd=d;best=n;}}return best;}
const tete=n=>new T.Vector3(n.x,alt(n.x,n.z)+(n.y||0)+1.55*(n.ch.group.scale.y||1),n.z);
const moi=()=>{const P=gm().P;return new T.Vector3(P.x,alt(P.x,P.z)+(P.car?P.car.y+1.1:P.y+1.55),P.z);};
/* choisit l'axe de la prise de vue : autour du sujet, le premier angle libre d'où on le voit */
function placer(sujet,base,dist_,haut,angles){for(const k of[1,.75,.55,.4])for(const a of angles){const ang=base+a,p=new T.Vector3(sujet.x+Math.sin(ang)*dist_*k,sujet.y+haut,sujet.z+Math.cos(ang)*dist_*k);
  if(!plein(p.x,p.y,p.z,.25)&&voit(p,sujet,.4))return{ang,k,p};}return null;}
function plan(who){const g=gm(),P=g.P,n=trouver(who),m=moi(),proche=who!=='moi'?n:C.interlocuteur;
 if(who!=='moi'&&n)C.interlocuteur=n;
 const autre=who==='moi'?proche&&tete(proche):n&&m,sujet=who==='moi'||!n?m:tete(n),voiture=!!P.car;
 let r=null,fov=38;
 if(!voiture&&autre&&sujet.distanceTo(autre)<9&&sujet.distanceTo(autre)>.6){/* champ, contrechamp : par-dessus l'épaule de celui qui écoute */
  const vers=Math.atan2(autre.x-sujet.x,autre.z-sujet.z),d=Math.hypot(autre.x-sujet.x,autre.z-sujet.z)+1.5;
  /* l'épaule de l'autre au bord du cadre : un demi-mètre à côté de lui */
  const a=Math.asin(clamp(.55/(d-1.5),.08,.7));r=placer(sujet,vers,d,.16,[a,-a,a*1.4,-a*1.4,a*2.2,-a*2.2,1.3,-1.3]);fov=34;}
 if(!r){/* gros plan (au téléphone, ou personne en face) ; en voiture, on tourne autour d'elle */
  const dir=who==='moi'||!n?P.ang:n.ang;r=placer(sujet,dir,voiture?6.5:2.5,voiture?1.1:.06,[.45,-.45,.8,-.8,1.4,-1.4,2.3,-2.3,3.14]);}
 if(!r)r={ang:P.ang,k:.3,p:sujet.clone().add(new T.Vector3(0,2.2,.1))};
 return{who,p:r.p,sujet,fov,t:C.t,n};}
function cadre(who){if(!who)who='moi';C.dernier=who;
 if(!C.vue||C.vue.who!==who)C.vue=plan(who);
 const q=C.vue,k=C.t-q.t,P=gm().P;
 /* les deux se font face */
 if(q.n&&!P.car&&!P.ride&&dist(q.n.x,q.n.z,P.x,P.z)<9){const a=Math.atan2(q.n.x-P.x,q.n.z-P.z);P.ang=wrap(P.ang+wrap(a-P.ang)*.08);gm().me.group.rotation.y=P.ang;}
 /* léger travelling avant pendant la réplique */
 const u=1-Math.exp(-k*.35),p=q.p.clone().lerp(q.sujet,u*.1),v=q.sujet.clone();v.y-=P.car?.3:.42;/* la boîte de dialogue prend le bas : le visage reste au-dessus */
 return{p,v,fov:q.fov};}
async function dialogue(id,lines){if(C||vu(id))return G.ui.dialog(lines);
 const important=IMPORTANT.has(id.split(':')[1]||id);if(!important)return G.ui.dialog(lines);
 marquer(id);ouvrir();const moi_=C={dial:true,t:0,focus:null,brume:1,dernier:lines[0].who};
 try{return await G.ui.dialog(lines);}finally{if(C===moi_)fermer();}}

/* ---------- l'ouverture du jeu : la ville vue du ciel, les Éléphants, le château, le héros ---------- */
function intro(){if(C||vu('intro'))return Promise.resolve();marquer('intro');const g=gm(),P=g.P,e=G.CARTE.monu.elephants,h=[608,1008];/* les monuments eux-mêmes, pas le point d'où on les regarde */
 const autour=(c,r,a,y)=>[c[0]+Math.sin(a)*r,y,c[1]+Math.cos(a)*r];
 const ae=degage(e,1.3,[32,27],[5,9],5),ah=degage(h,.9,[125,100],[34,46],14);
 const yaw=g.cam.yaw,f=[Math.sin(yaw),Math.cos(yaw)],derriere=(d,y)=>[P.x-f[0]*d,y,P.z-f[1]*d],cp=Math.cos(.121),fin=g.cam.dist;
 return jouer([
  {dur:6.5,brume:2.2,fov:55,titre:['Chambéry','Savoie'],p:[[e[0]-330,125,e[1]-260],[e[0]-230,100,e[1]-120],[e[0]-150,80,e[1]+10]],v:[[e[0]+40,0,e[1]-20],[e[0]-20,6,e[1]+20],[e[0],8,e[1]+30]]},
  {dur:5,brume:1.4,fov:48,titre:['Les Éléphants','Quatre moitiés d’éléphant, une seule fontaine'],p:[autour(e,32,ae-.65,5),autour(e,28,ae,7),autour(e,26,ae+.65,9)],v:[[e[0],4.5,e[1]],[e[0],5.5,e[1]]]},
  {dur:5,brume:1.5,fov:50,titre:['Le château','Les ducs de Savoie'],p:[autour(h,125,ah-.45,34),autour(h,110,ah,40),autour(h,100,ah+.45,46)],v:[[h[0],12,h[1]],[h[0],14,h[1]]]},
  {dur:5,fov:50,lineaire:false,titre:['Vingt balles','Et toi, tu descends du bus'],p:[derriere(22,16),derriere(9,4.5),derriere(fin*cp,P.y+1.55+fin*Math.sin(.121))],v:[[P.x+f[0]*10,1,P.z+f[1]*10],[P.x+f[0]*3,1.6,P.z+f[1]*3],[P.x+f[0]*1.2,P.y+.9,P.z+f[1]*1.2]]},
 ]);}

/* ---------- un nouveau chapitre : on va chez celui qui a la mission, avec le carton ---------- */
function chapitre(m){const id='ch'+m.ch,i=G.story.MAIN.indexOf(m);
 /* seulement à la première mission du chapitre (une partie déjà entamée ne revoit pas de carton au milieu) */
 if(C||vu(id)||i>0&&G.story.MAIN[i-1].ch===m.ch)return Promise.resolve();marquer(id);
 const g=gm(),P=g.P,pl=G.world.PLACES[G.story.PEOPLE[m.giver]&&G.story.PEOPLE[m.giver].at];
 const x=pl?pl.x:P.x,z=pl?pl.z:P.z,nx=pl?pl.nx:-Math.sin(g.cam.yaw),nz=pl?pl.nz:-Math.cos(g.cam.yaw),tx=-nz,tz=nx,titre=[G.story.CHAPTERS[m.ch],'Chapitre '+m.ch];
 return jouer([{dur:4.6,fov:48,titre,p:[[x+nx*26+tx*14,19,z+nz*26+tz*14],[x+nx*15+tx*6,8,z+nz*15+tz*6],[x+nx*8.5+tx*2,3,z+nz*8.5+tz*2]],v:[[x,3,z],[x,1.8,z],[x,1.4,z]]}]);}

/* ---------- la police arrive (la première fois, à pied, hors mission) ---------- */
function police(c){marquer('police');const g=gm(),P=g.P,d=Math.atan2(c.x-P.x,c.z-P.z),s=[Math.cos(d),-Math.sin(d)],f=[Math.sin(d),Math.cos(d)];
 const pres=(back,cote,y)=>[P.x-f[0]*back+s[0]*cote,y,P.z-f[1]*back+s[1]*cote],loin=dist(c.x,c.z,P.x,P.z),
  /* au ras du sol, devant la voiture de police, tournée vers le héros */
  ras=(av,cote,y)=>[c.x-f[0]*av+s[0]*cote,y,c.z-f[1]*av+s[1]*cote];
 return jouer([
  {dur:2.4,fov:clamp(520/loin,20,34),titre:['Police !','Ils t’ont repéré'],p:[pres(2.7,1.8,1.75),pres(2,1.6,1.7)],v:()=>[c.x,.9,c.z]},
  {dur:2.2,fov:36,p:[ras(5.5,2.6,.7),ras(4.5,2.2,.8)],v:()=>[P.x,1.1,P.z]},
 ]);}
function guetter(dt){veille-=dt;if(veille>0)return;veille=.4;const g=gm();
 if(C||vu('police')||!g.state.wanted||g.state.paused||G.story.cur)return;const P=g.P;
 if(P.car||P.ride||P.dead||P.climb||P.rag||G.ui.busyDialog||G.labo&&G.labo.inside)return;
 const c=g.cars.find(c=>c.kind==='police'&&dist(c.x,c.z,P.x,P.z)<45&&dist(c.x,c.z,P.x,P.z)>6);if(c)police(c);}

/* clavier : tant qu'une cinématique joue, les touches ne vont plus au jeu */
addEventListener('keydown',e=>{if(!C)return;const k=e.code,dial=C.dial&&G.ui.busyDialog;
 if(k==='Escape'){e.preventDefault();e.stopImmediatePropagation();passer();return;}
 if(dial)return;e.stopImmediatePropagation();if(k==='Enter'||k==='Space'){e.preventDefault();passer();}},true);

return{jouer,dialogue,intro,chapitre,police,passer,step,camera,brume,guetter,IMPORTANT,plein,voit,
 get actif(){return!!C},get focus(){return C&&C.focus},get etat(){return C&&{i:C.i,t:C.t,dial:!!C.dial}}};
})();
