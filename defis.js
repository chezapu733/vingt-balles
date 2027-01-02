/* Défis du jour et de la semaine pour toute la ville. Date de l'appareil, sans serveur : le même jour donne les
   mêmes défis sur les deux téléphones. La récompense tombe toute seule ; un jour sans jouer ne fait rien perdre. */
'use strict';
G.defis=(()=>{
const S=()=>G.save,GM=()=>G.game,ui=()=>G.ui,ST=()=>G.story,PL=()=>G.world.PLACES;
/* remplaçable par les tests */
let clock=()=>Date.now();
const jourCle=()=>G.laboJour.dayKey(clock()),semaineCle=()=>G.laboJour.weekKey(clock());
const rng=cle=>{let h=2166136261;for(const c of cle)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};};
const km=m=>(m/1000).toFixed(1).replace('.',',');

/* k : compteur ; n : objectif ; r : récompense ; gps : où aller ; unite : affichage des distances */
const JOUR=[
 {k:'boulot',n:2,r:200,t:'Réussis 2 boulots'},
 {k:'boulot:pizza',n:1,r:150,t:'Livre une tournée de pizzas',gps:'pizza'},
 {k:'boulot:taxi',n:1,r:150,t:'Fais une course en taxi',gps:'taxi'},
 {k:'boulot:colis',n:1,r:150,t:'Boucle une tournée de colis Zip!',gps:'zip'},
 {k:'boulot:allees',n:1,r:180,t:'Gagne une course des allées'},
 {k:'route',n:2500,r:150,t:'Parcours 2,5 km au volant',unite:'km'},
 {k:'pied',n:700,r:120,t:'Fais 700 m à pied',unite:'m'},
 {k:'mur',n:4,r:150,t:'Franchis 4 obstacles (murets, clôtures, murs)'},
 {k:'lieu:elephants',n:1,r:100,t:'Passe saluer les Éléphants',pt:'elephants'},
 {k:'lieu:chateau',n:1,r:100,t:'Va prendre l’air au pied du château',pt:'chateau'},
 {k:'lieu:halles',n:1,r:100,t:'Fais un tour aux Halles',pt:'halles'}
];
const SEMAINE=[
 {k:'boulot',n:12,r:1500,t:'Réussis 12 boulots dans la semaine'},
 {k:'route',n:20000,r:1500,t:'Avale 20 km au volant',unite:'km'},
 {k:'mur',n:30,r:1200,t:'Franchis 30 obstacles',},
 {k:'duo',n:2,r:1800,t:'Réussis 2 missions d’équipe (QG, Boulots ou salon ; faisables en solo)'}
];
const TAMPONS=5,BONUS=1000;

function etat(){const s=S();const d=s.dj||(s.dj={jour:'',semaine:'',c:{},w:{},paye:{},tampons:0});
 const j=jourCle(),w=semaineCle();
 if(d.jour!==j){d.jour=j;d.c={};for(const k in d.paye)if(k[0]==='j')delete d.paye[k];d.neuf=1;}
 if(d.semaine!==w){d.semaine=w;d.w={};delete d.paye.s;d.neuf=1;}
 return d;}
/* les trois défis du jour et celui de la semaine, tirés de la date */
function duJour(){const r=rng('ville'+etat().jour),pool=JOUR.slice(),l=[];while(l.length<3){const q=pool.splice(Math.floor(r()*pool.length),1)[0];/* pas deux défis sur le même compteur */if(!l.some(x=>x.k===q.k))l.push(q);}return l;}
const deSemaine=()=>SEMAINE[Math.floor(rng('villes'+etat().semaine)()*SEMAINE.length)];
const avance=(q,src)=>Math.min(q.n,Math.floor(src[q.k]||0));

function payer(q,cle,titre){const d=etat();d.paye[cle]=1;S().money+=q.r;G.audio.play('win');ui().toast(`🏆 ${titre} : ${q.t} · +${euro(q.r)}`,'good');}
function verifier(){const d=etat(),l=duJour();let change=false;
 l.forEach((q,i)=>{if(!d.paye['j'+i]&&avance(q,d.c)>=q.n){payer(q,'j'+i,'Défi du jour');change=true;}});
 if(!d.paye.jt&&l.every((q,i)=>d.paye['j'+i])){d.paye.jt=1;d.tampons++;change=true;
  if(d.tampons%TAMPONS===0){S().money+=BONUS;ui().banner('CARTE REMPLIE',`${TAMPONS} tampons · +${euro(BONUS)}`,'good');}
  else ui().toast(`📅 Journée complète : tampon ${d.tampons%TAMPONS}/${TAMPONS}`,'good');}
 const s=deSemaine();if(!d.paye.s&&avance(s,d.w)>=s.n){payer(s,'s','Défi de la semaine');change=true;}
 if(change)G.persist();}
function compte(k,n){const d=etat();n=n===undefined?1:n;d.c[k]=(d.c[k]||0)+n;d.w[k]=(d.w[k]||0)+n;verifier();}

/* mesures prises en jouant */
let avant=null,mur=null,t=0,acc={route:0,pied:0};
function tick(dt){const g=GM();if(!g||!g.state.running||g.state.paused)return;const P=g.P,k=P.climb;
 if(k&&k.mv&&k!==mur){mur=k;compte('mur');}
 if(avant){const m=Math.hypot(P.x-avant[0],P.z-avant[1]);/* au-delà, c'est un saut d'un lieu à l'autre */
  if(m<Math.max(2,40*dt)&&m>.01&&!P.ride&&!k){if(P.car){if(P.car.def.type!=='boat'&&P.car.def.type!=='kart')acc.route+=m;}else acc.pied+=m;}}
 avant=[P.x,P.z];
 t-=dt;if(t>0)return;t=1;
 for(const a in acc)if(acc[a]>=1){compte(a,acc[a]);acc[a]=0;}
 for(const q of duJour())if(q.pt){const p=G.CARTE.pts[q.pt];if(dist(P.x,P.z,p[0],p[1])<14&&!etat().c[q.k])compte(q.k);}
 const d=etat();if(d.neuf&&S().story>0&&!ST().cur){d.neuf=0;ui().toast('📅 Nouveaux défis : Téléphone, « Défis »','good');}
 verifier();}
/* une ligne pour le coin de l'écran quand l'histoire est finie */
function resume(){const d=etat(),i=duJour().findIndex((q,k)=>!d.paye['j'+k]);return i<0?'':'Défi du jour : '+duJour()[i].t;}

function render(b){const d=etat();
 const titre=x=>{const e=document.createElement('h3');e.textContent=x;b.appendChild(e);};
 const note=x=>{const e=document.createElement('p');e.className='note';e.textContent=x;b.appendChild(e);};
 const ligne=(q,src,cle)=>{const fait=!!d.paye[cle],n=fait?q.n:avance(q,src),r=document.createElement('div');r.className='row';
  const compteur=q.unite==='km'?`${km(n)} / ${km(q.n)} km`:q.unite==='m'?`${n} / ${q.n} m`:`${n} / ${q.n}`;
  r.innerHTML=G.icons.of(fait?'✅':'🎯');const tx=document.createElement('div');tx.className='tx';const a=document.createElement('b'),s=document.createElement('span');a.textContent=q.t;s.textContent=fait?`Réussi · +${euro(q.r)} encaissés`:`${compteur} · récompense ${euro(q.r)}`;tx.append(a,s);r.appendChild(tx);
  const p=q.gps?PL()[q.gps]:q.pt?G.CARTE.pts[q.pt]:null;
  if(p&&!fait){const x=document.createElement('button');x.className='btn alt';x.textContent='GPS';x.onclick=()=>{ST().setWaypoint(q.gps?[p.x,p.z]:[p[0],p[1]]);ui().close();ui().toast('📍 GPS placé');};r.appendChild(x);}
  b.appendChild(r);};
 titre('Aujourd’hui');duJour().forEach((q,i)=>ligne(q,d.c,'j'+i));
 note(`Les trois dans la journée : un tampon. Carte : ${d.tampons%TAMPONS}/${TAMPONS}, ${euro(BONUS)} à la dernière case. Les tampons ne s’effacent jamais.`);
 titre('Cette semaine');ligne(deSemaine(),d.w,'s');
 note('Les boulots s’acceptent sur place ou dans Téléphone, « Boulots ».');
 note('Nouveaux défis chaque jour, et chaque lundi pour la semaine. Rien à perdre si tu ne viens pas.');}

return{compte,tick,render,resume,duJour,deSemaine,etat,TAMPONS,set clock(f){clock=f;},get clock(){return clock;}};
})();
