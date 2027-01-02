/* La Combine : fabrication, clients, commandes, argent sale, contrôles, avancement de l'histoire.
   Tout est inventé : des billes de fantaisie, des ingrédients imaginaires, des machines abstraites.
   Les intérieurs sont dans labo_int.js, l'histoire dans labo_story.js. */
'use strict';
G.labo=(()=>{
const S=()=>G.save,GM=()=>G.game,ST=()=>G.story,ui=()=>G.ui,W=()=>G.world,PL=()=>G.world.PLACES,INT=()=>G.laboInt,H=()=>G.laboStory;

/* ---------- catalogue ---------- */
const PRODUCTS={
 nuage:{name:'Bulle de Nuage',icon:'☁️',color:'#bfe4ff',base:16,germ:16,time:20,ch:1},
 braise:{name:'Braise Rieuse',icon:'🔥',color:'#ff8a3d',base:34,germ:44,time:35,ch:2}
};
const QMULT=[.85,1,1.3,1.7],STARS=['★','★★','★★★','★★★★'];
/* effets imaginaires : m = bonus de valeur */
const FX={
 flotte:{name:'Cheveux en apesanteur',m:.2},brille:{name:'Peau phosphorescente',m:.25},rimes:{name:'Parle en rimes',m:.3},
 dauphin:{name:'Rire de dauphin',m:.25},paillettes:{name:'Éternue des paillettes',m:.2},pixels:{name:'Voit en 8 bits',m:.35},
 ressorts:{name:'Démarche à ressorts',m:.3},
 /* effets rares : en ajoutant le bon ingrédient sur le bon effet */
 aureole:{name:'Auréole de poche',m:.75,rare:1},opera:{name:'Comédie musicale spontanée',m:.85,rare:1},
 disco:{name:'Boule à facettes humaine',m:.7,rare:1},doublesaut:{name:'Double saut',m:.95,rare:1}
};
const ADDS={
 piment:{name:'Piment martien',icon:'🌶️',price:4,fx:'flotte'},sucre:{name:'Sucre d’étoile',icon:'🍬',price:5,fx:'brille'},
 miel:{name:'Miel de pixel',icon:'🍯',price:6,fx:'rimes'},sel:{name:'Sel de brume',icon:'🧂',price:5,fx:'dauphin'},
 confetti:{name:'Confettis liquides',icon:'🎉',price:4,fx:'paillettes'},encre:{name:'Encre de poulpe galactique',icon:'🐙',price:8,fx:'pixels'},
 caoutchouc:{name:'Caoutchouc de lune',icon:'🌙',price:7,fx:'ressorts'}
};
/* effet présent + nouvel effet = effet rare */
const COMBOS={'flotte+brille':'aureole','rimes+dauphin':'opera','brille+paillettes':'disco','pixels+ressorts':'doublesaut'};
function mixResult(fx,add,cap){const n=ADDS[add].fx,out=fx.slice();
 for(let i=0;i<out.length;i++){const r=COMBOS[out[i]+'+'+n];if(r){out[i]=r;return[...new Set(out)];}}
 if(out.includes(n))return out;out.push(n);while(out.length>cap)out.shift();return out;}

/* machines : w × d en cases ; up = prix des niveaux 2 et 3 */
const MACHINES={
 couveuse:{name:'Couveuse à lueurs',icon:'🥚',price:250,w:1,d:1,up:[600,1800],desc:'Fait éclore des billes à partir d’un germe'},
 melangeur:{name:'Tambour à fantaisie',icon:'🌀',price:600,w:1,d:1,up:[1200,3500],desc:'Ajoute un effet à des billes en vrac'},
 table:{name:'Établi d’emballage',icon:'📦',price:150,w:2,d:1,up:[500,1500],desc:'Met les billes en pochette : indispensable pour vendre'},
 etagere:{name:'Étagère à bocaux',icon:'🗄️',price:200,w:2,d:1,up:[500,1400],desc:'Augmente la place pour le stock'},
 lampe:{name:'Lampe à bonne humeur',icon:'💡',price:350,w:1,d:1,up:[],desc:'Collée à une couveuse : qualité +1'},
 ventilo:{name:'Ventilo turbo',icon:'🌪️',price:400,w:1,d:1,up:[],desc:'Collé à une couveuse ou un tambour : 35 % plus rapide'},
 plante:{name:'Cactus moral',icon:'🌵',price:90,w:1,d:1,up:[],desc:'Ne sert à rien. Il le sait. Il reste.'}
};
const COUV={time:[1,.75,.55],yield:[4,6,9]},MIX={cap:[2,3,3],max:[8,16,32],time:[12,9,6]},TABLE=[1,3,8],SHELF=[60,120,220];

/* locaux : porte posée près d'un lieu connu (dx, dz), taille en cases */
const LOCALS={
 cave:{name:'La cave de Mamie Lou',short:'La cave',w:5,d:4,price:0,near:'epicerie',dx:7,dz:0,floor:'#7a6250',wall:'#94745e'},
 atelier:{name:'L’atelier de Lémenc',short:'L’atelier',w:7,d:5,price:4000,near:'zip',dx:8,dz:0,floor:'#7c828f',wall:'#4f6b7a',ch:3}
};

/* clients : « at » = lieu près duquel on les retrouve, dx/dz = décalage */
const C=(id,name,ch,icon,fav,want,q,wallet,at,dx,dz,msg)=>({id,name,ch,icon,fav,want,q,wallet,at,dx,dz,msg});
const CLIENTS=[
 C('zo','Zo',1,'🧢','nuage','flotte',0,1,'chezzo',7,0,'J’ai les cheveux trop plats. Urgence capillaire.'),
 C('lou','Mamie Lou',2,'👵','nuage','dauphin',0,.95,'epicerie',-6,0,'Pour la belote. Que personne ne sache que je ris.'),
 C('gege','Gégé la Fléchette',2,'🎯','nuage','rimes',0,1,'dart',6,0,'Ce soir je joue en alexandrins. Il me faut de quoi.'),
 C('fanny','Fanny du basket',2,'🏀','braise','ressorts',0,1.05,'basket',8,0,'J’ai un match. Je veux rebondir. Littéralement.'),
 C('karim','Karim du kebab',2,'🥙','braise','dauphin',0,1,'kebab',-6,0,'La clientèle est triste depuis l’arrêté. Aide-moi.'),
 C('mireille','Mireille, infirmière',2,'🩺','nuage','brille',1,1.1,'hopital',6,0,'Garde de nuit. Je veux briller, au sens propre.'),
 C('jojo','Jojo le taxi',2,'🚕','braise','rimes',0,1.05,'taxi',6,0,'Mes courses s’ennuient. Moi aussi.')
];
const client=id=>CLIENTS.find(c=>c.id===id);

/* blanchisseurs : Momo pour commencer, puis tes propres commerces */
const LAUNDRY=[
 {id:'momo',name:'Le salon de Momo',cap:600,fee:.3,ok:()=>S().flags.momo!=='saisir'},
 {id:'nox',name:'La cale de Nox',cap:600,fee:.35,ok:()=>S().flags.momo==='saisir'},
 {id:'kebab',name:'Kebab de la Leysse',cap:1200,fee:.1,ok:()=>!!S().shops.kebab},
 {id:'arcade',name:'Salle d’arcade Pixel',cap:3500,fee:.1,ok:()=>!!S().shops.arcade},
 {id:'club',name:'Club Ultraviolet',cap:12000,fee:.08,ok:()=>!!S().shops.club},
 {id:'concess',name:'Concession Kaizo',cap:30000,fee:.06,ok:()=>!!S().shops.concess},
 {id:'own',name:'Ton commerce',cap:0,fee:.08,ok:()=>!!S().own}
];
const LAUNDER_TIME=30;
const laundryCap=l=>l.id==='own'?1500*(S().own?S().own.level:1):l.cap;
const laundryName=l=>l.id==='own'&&S().own?S().own.name:l.name;

/* ---------- état (dans la sauvegarde) ---------- */
const fresh=()=>({v:1,on:false,follow:true,t:0,sale:0,heat:0,ch:0,i:0,base:null,bon:0,
 n:{prod:0,pack:0,mix:0,sold:0,blanch:0,upg:0},
 stock:[],inv:[],own:{},uid:1,cli:{},ord:[],nextOrd:20,blanch:[],nextCheck:60,disc:{},unread:0,hello:0,helpEdit:0});
let checked=null;
function L(){const s=S();let l=s.labo;if(l===checked&&l)return l;
 if(!l||typeof l!=='object')l=s.labo=fresh();else{const f=fresh();for(const k in f)if(l[k]===undefined)l[k]=f[k];for(const k in f.n)if(l.n[k]===undefined)l.n[k]=0;}
 checked=l;return l;}

/* ---------- outils ---------- */
const value=(p,q,fx)=>Math.round(PRODUCTS[p].base*QMULT[q]*(1+(fx||[]).reduce((a,e)=>a+FX[e].m,0)));
const keyOf=s=>s.p+'|'+s.q+'|'+[...s.fx].sort().join(',')+'|'+(s.pack?1:0);
const units=list=>list.reduce((a,s)=>a+s.n,0);
const fxText=fx=>fx.length?fx.map(e=>FX[e].name).join(', '):'sans effet';
const lotText=s=>`${PRODUCTS[s.p].name} ${STARS[s.q]} × ${s.n}`;
function addLot(list,lot){if(lot.n<=0)return;const k=keyOf(lot),s=list.find(x=>keyOf(x)===k);if(s)s.n+=lot.n;else list.push({p:lot.p,q:lot.q,fx:lot.fx.slice(),pack:!!lot.pack,n:lot.n});}
const tidy=list=>{for(let i=list.length-1;i>=0;i--)if(list[i].n<=0)list.splice(i,1);};
const items=()=>Object.values(L().own).flatMap(o=>o.items);
const has=type=>items().some(i=>i.type===type);
const capacity=()=>60+items().filter(i=>i.type==='etagere').reduce((a,i)=>a+SHELF[i.lv-1],0);
const room=()=>Math.max(0,capacity()-units(L().stock));
const chNum=()=>L().ch+1;
const prodOpen=p=>PRODUCTS[p].ch<=chNum();
const canPay=n=>L().sale+S().money>=n;
/* les fournisseurs prennent d'abord l'argent sale */
function pay(n,cleanOnly){const l=L();if(cleanOnly?S().money<n:!canPay(n)){ui().toast(cleanOnly?'Il faut '+euro(n)+' d’argent propre':'Pas assez d’argent ('+euro(n)+')','bad');return false;}
 let r=n;if(!cleanOnly){const k=Math.min(l.sale,r);l.sale-=k;r-=k;}S().money-=r;if(n)G.audio.play('cash');return true;}
function heat(d){const l=L(),a=l.heat;l.heat=clamp(l.heat+d,0,100);if(a<50&&l.heat>=50)ui().toast('🌡️ Ça chauffe : attention aux contrôles','bad');}
/* un endroit libre autour d'un point : ni dans un mur ni dans l'eau */
const spots={};
function freeSpot(x,z){const w=W();for(let r=0;r<14;r+=1){for(let k=0;k<(r?12:1);k++){const a=k*.5236,u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;if(w.isWater(u,v))continue;const q={x:u,z:v};w.collide(q,.7,0);if(Math.hypot(q.x-u,q.z-v)<.05)return[u,v];}}return[x,z];}
/* dx longe la façade du lieu, dz va vers la rue */
function spotAt(key,at,dx,dz){const p=PL()[at],c=Math.cos(p.ang),n=Math.sin(p.ang);return spots[key]||(spots[key]=freeSpot(p.x+c*dx+p.nx*(dz||0),p.z-n*dx+p.nz*(dz||0)));}
const clientSpot=c=>spotAt('c_'+c.id,c.at,c.dx,c.dz);
const doorSpot=id=>{const k=LOCALS[id];return spotAt('l_'+id,k.near,k.dx,k.dz);};

/* ---------- stock ---------- */
const fits=(s,o)=>s.pack&&s.p===o.p&&s.q>=o.q&&(!o.fx||s.fx.includes(o.fx));
const fitsPlain=(s,o)=>s.pack&&s.p===o.p;
const count=(o,f)=>units(L().stock.filter(s=>(f||fits)(s,o)));
/* retire n unités en commençant par les moins précieuses */
function take(o,n,f){const list=L().stock.filter(s=>(f||fits)(s,o)).sort((a,b)=>value(a.p,a.q,a.fx)-value(b.p,b.q,b.fx));let left=n,q=0,extra=0;const out=[];
 for(const s of list){if(!left)break;const k=Math.min(left,s.n);s.n-=k;left-=k;q=Math.max(q,s.q);extra=Math.max(extra,s.fx.length-(o.fx?1:0));addLot(out,Object.assign({},s,{n:k}));}
 tidy(L().stock);return{q,extra,lots:out};}
/* ce qu'on a sur soi : la marchandise des commandes acceptées */
const bagCount=()=>L().ord.filter(o=>o.st==='ok').reduce((a,o)=>a+Math.min(o.n,count(o,fitsPlain)),0);

/* ---------- clients et commandes ---------- */
const cli=id=>L().cli[id]||(L().cli[id]={k:0,loy:0});
function know(id,loy){const c=cli(id);if(c.k)return false;c.k=1;c.loy=loy||15;return true;}
const known=()=>CLIENTS.filter(c=>cli(c.id).k);
const bestQ=()=>Math.min(3,1+(items().some(i=>i.type==='couveuse'&&i.lv>1)?1:0)+(has('lampe')?1:0));
function newOrder(force){const l=L();const busy=new Set(l.ord.map(o=>o.c));
 const list=known().filter(c=>!busy.has(c.id));if(!list.length)return null;
 const c=force&&!busy.has(force)?client(force):pick(list),k=cli(c.id);let p=c.fav;if(!prodOpen(p))p='nuage';
 /* un effet n'est demandé que si l'on a un tambour, et jamais à la toute première vente */
 const fx=c.want&&has('melangeur')&&l.n.sold>0&&Math.random()<.4?c.want:null,q=Math.min(c.q,bestQ(),l.n.sold<3?0:3);
 const n=2+Math.floor(Math.random()*(2+k.loy/30)),unit=value(p,Math.max(q,1),fx?[fx]:[]);
 const o={id:l.uid++,c:c.id,p,fx,q,n,price:Math.round(n*unit*c.wallet*(1+k.loy/400)*G.laboJour.price(p)),st:'new',exp:l.t+600,neg:0};
 l.ord.push(o);l.unread++;G.audio.play('ring');ui().toast(`📱 ${c.name} : « ${o.n} ${PRODUCTS[p].name}, ${euro(o.price)} ? »`);return o;}
const wantText=o=>`${o.n} × ${PRODUCTS[o.p].name}${o.q?' '+STARS[o.q]+' mini':''}${o.fx?' · '+FX[o.fx].name:''}`;
const dropOrder=o=>{const i=L().ord.indexOf(o);if(i>=0)L().ord.splice(i,1);removeNpc('o'+o.id);if(tracked===o.id)tracked=0;};
function accept(o){if(o.st!=='new')return;o.st='ok';o.exp=L().t+900;tracked=o.id;ST().setWaypoint(null);ui().toast(`✅ Rendez-vous avec ${client(o.c).name} : suis la balise`,'good');G.persist();}
/* négocier : plus tu demandes, plus ça peut casser */
function negotiate(o,up,roll){const k=cli(o.c),p=(up>.2?.3:.72)+k.loy/220;o.neg=1;
 if((roll===undefined?Math.random():roll)<p){o.price=Math.round(o.price*(1+up));ui().toast(`🤝 ${client(o.c).name} accepte ${euro(o.price)}`,'good');accept(o);return true;}
 if((roll===undefined?Math.random():.9)<.6){ui().toast(`😒 ${client(o.c).name} : « Non. Le prix de départ ou rien. »`);return false;}
 k.loy=Math.max(0,k.loy-6);ui().toast(`🙄 ${client(o.c).name} laisse tomber`,'bad');dropOrder(o);return false;}
function deliver(o,plain){const l=L();if(!l.ord.includes(o))return false;const c=client(o.c),k=cli(o.c),f=plain?fitsPlain:fits;
 if(count(o,f)<o.n){ui().toast(`Il te manque ${o.n-count(o,f)} × ${PRODUCTS[o.p].name} en pochette`,'bad');return false;}
 const r=take(o,o.n,f),ok=r.lots.every(s=>fits(Object.assign({},s,{n:1}),o));
 let got=o.price,d=0;
 if(ok){const bonus=Math.max(0,r.q-o.q)*.05+Math.min(2,Math.max(0,r.extra))*.06;got=Math.round(o.price*(1+bonus)*G.laboJour.trend(r.lots));d=8+Math.max(0,r.q-o.q)*3+Math.max(0,r.extra)*3;if(S().flags.c_nox==='solo')d=Math.round(d*1.3);}
 else{got=Math.round(o.price*.6);d=-8;}
 if(S().flags.c_nox==='associe')got=Math.round(got*.9);
 l.sale+=got;k.loy=clamp(k.loy+d,0,100);l.n.sold++;heat(5);G.crime('Trafic de fantaisie');
 G.audio.play('cash');ui().toast(`${ok?'😄':'😕'} ${c.name} paie ${euro(got)} (argent sale)`,ok?'good':'bad');
 const n=npcs['o'+o.id];if(n){n.p.ch.play(ok?'cheer':'scratch');delete npcs['o'+o.id];const key='bye'+o.id;n.until=l.t+3;n.key=key;n.p.wants=false;npcs[key]=n;}
 l.ord.splice(l.ord.indexOf(o),1);if(tracked===o.id)tracked=0;
 /* un client conquis en recommande un autre */
 if(k.loy>=35&&!k.ref){const next=CLIENTS.find(x=>!cli(x.id).k&&x.ch<=chNum()&&prodOpen(x.fav));if(next){k.ref=1;know(next.id,20);ui().toast(`📇 ${c.name} te présente ${next.name}`,'good');}}
 G.persist();return true;}

/* ---------- blanchiment ---------- */
const washing=id=>L().blanch.find(b=>b.id===id);
function launder(lr,amount){const l=L(),n=Math.floor(Math.min(amount===undefined?laundryCap(lr):amount,laundryCap(lr),l.sale));if(n<=0||washing(lr.id))return 0;l.sale-=n;l.blanch.push({id:lr.id,left:n,total:n,fee:lr.fee,carry:0});G.audio.play('cash');ui().toast(`🧺 ${laundryName(lr)} : ${euro(n)} au lavage`);G.persist();return n;}
function launderTick(dt){const l=L();for(let i=l.blanch.length-1;i>=0;i--){const b=l.blanch[i],k=Math.min(b.left,b.total*dt/LAUNDER_TIME);b.left-=k;b.carry+=k*(1-b.fee);const n=Math.floor(b.carry);b.carry-=n;S().money+=n;l.n.blanch+=n;
  if(b.left<=.01){const rest=Math.round(b.carry);S().money+=rest;l.n.blanch+=rest;l.blanch.splice(i,1);G.audio.play('cash');ui().toast('🧺 Argent blanchi : propre comme un sou neuf','good');G.persist();}}}

/* ---------- machines ---------- */
function rectOf(it){const m=MACHINES[it.type],w=it.r%2?m.d:m.w,d=it.r%2?m.w:m.d;return{x0:it.x,y0:it.y,x1:it.x+w,y1:it.y+d,w,d};}
/* deux machines se touchent si leurs cases se côtoient, même en coin */
const touching=(a,b)=>{const A=rectOf(a),B=rectOf(b);return A.x0<=B.x1&&B.x0<=A.x1&&A.y0<=B.y1&&B.y0<=A.y1;};
const beside=(local,it,type)=>local.items.some(o=>o!==it&&o.type===type&&touching(it,o));
const germCost=(p,premium,lv)=>Math.round(PRODUCTS[p].germ*(premium?1.5:1)*(S().flags.c_nox==='associe'?.75:1)*COUV.yield[lv-1]/4);
/* jamais coincé : sans un sou, sans stock et sans rien en cours, Mamie Lou avance un germe */
const broke=()=>!canPay(germCost('nuage',false,1))&&!units(L().stock)&&!items().some(i=>i.job)&&!L().ord.some(o=>o.st==='ok'&&count(o,fitsPlain));
const gratis=(p,premium)=>!premium&&p==='nuage'&&(L().bon>0||broke());
function startBatch(local,it,p,premium){const P=PRODUCTS[p],l=L();if(it.job||!prodOpen(p))return false;
 if(gratis(p,premium)){if(l.bon>0)l.bon--;else ui().toast('👵 Mamie Lou t’avance un germe','good');}else if(!pay(germCost(p,premium,it.lv)))return false;
 const q=Math.min(3,(premium?1:0)+(it.lv>1?1:0)+(beside(local,it,'lampe')?1:0)),T=P.time*COUV.time[it.lv-1];
 it.job={t:T,T,out:{p,q,fx:[],n:COUV.yield[it.lv-1],pack:false}};G.audio.play('pop');G.persist();return true;}
/* mélange : un ingrédient par bille, dans la limite de la contenance du tambour */
function startMix(it,lot,add){if(it.job||!lot||lot.pack||!L().stock.includes(lot))return false;const n=Math.min(lot.n,MIX.max[it.lv-1]),cost=ADDS[add].price*n;const fx=mixResult(lot.fx,add,MIX.cap[it.lv-1]);
 if(!pay(cost))return false;lot.n-=n;tidy(L().stock);for(const e of fx)if(FX[e].rare&&!L().disc[e]){L().disc[e]=1;ui().banner('DÉCOUVERTE',FX[e].name,'good');}
 const T=MIX.time[it.lv-1];it.job={t:T,T,out:{p:lot.p,q:lot.q,fx,n,pack:false}};G.audio.play('pop');G.persist();return true;}
function startPack(it,lot){if(it.job||!lot||lot.pack||!L().stock.includes(lot))return false;const n=lot.n,T=Math.max(1.5,n/TABLE[it.lv-1]);lot.n=0;tidy(L().stock);it.job={t:T,T,auto:1,out:{p:lot.p,q:lot.q,fx:lot.fx.slice(),n,pack:true}};G.audio.play('pop');G.persist();return true;}
function collect(it,quiet){const j=it.job;if(!j||j.t>0)return 0;const l=L(),n=Math.min(j.out.n,j.out.pack?j.out.n:room());if(n<=0){if(!quiet)ui().toast('Stock plein : vends, ou pose une étagère','bad');return 0;}
 addLot(l.stock,Object.assign({},j.out,{n}));j.out.n-=n;
 if(it.type==='couveuse')l.n.prod+=n;if(it.type==='melangeur')l.n.mix++;if(it.type==='table')l.n.pack+=n;
 if(j.out.n<=0)it.job=null;if(!quiet)G.audio.play('cash');G.persist();return n;}
function machineTick(dt){for(const id in L().own){const local=L().own[id];for(const it of local.items){const j=it.job;if(!j)continue;if(j.t>0){const fast=(it.type==='couveuse'||it.type==='melangeur')&&beside(local,it,'ventilo');j.t=Math.max(0,j.t-dt*(fast?1.35:1));
     if(!j.t&&!j.auto){G.audio.play('pop');if(!inside())ui().toast(`${MACHINES[it.type].icon} ${MACHINES[it.type].name} : c’est prêt (${LOCALS[id].short})`,'good');}}
   if(j.auto&&j.t<=0)collect(it);}}}
function upgrade(it){const m=MACHINES[it.type],cost=m.up[it.lv-1];if(!cost||it.job||!pay(cost))return false;it.lv++;L().n.upg++;ui().toast(`⬆️ ${m.name} niveau ${it.lv}`,'good');G.persist();return true;}
function buyMachine(type){const m=MACHINES[type];if(!pay(m.price))return false;L().inv.push({id:L().uid++,type,lv:1});ui().toast(`${m.icon} ${m.name} : dans ta réserve`,'good');G.persist();return true;}
const give=type=>{L().inv.push({id:L().uid++,type,lv:1});};
function giveLocal(id){const l=L();if(!l.own[id]){l.own[id]={items:[]};markers();}}
function buyLocal(id){const k=LOCALS[id];if(L().own[id]||!localOpen(id)||!pay(k.price,true))return false;giveLocal(id);ui().banner('NOUVEAU LOCAL',k.name,'good');G.audio.play('win');G.persist();return true;}
const localOpen=id=>L().on&&(LOCALS[id].ch||1)<=chNum();

/* ---------- risque : les contrôles ---------- */
let checking=false;
function control(force){const l=L(),P=GM().P;if(checking||GM().state.wanted||ST().cur||P.car||P.y>1||W().isWater(P.x,P.z))return false;if(!force&&!bagCount())return false;
 checking=true;l.nextCheck=l.t+150;const a=P.ang,q={x:P.x+Math.sin(a)*2.2,z:P.z+Math.cos(a)*2.2};W().collide(q,.35,0);
 const n=GM().addPed(q.x,q.z,{role:'story',state:'stand',look:ST().PEOPLE.agent.look,name:'Agent'});n.keep=true;n.face=a+Math.PI;npcs.agent={p:n,until:l.t+6,key:'agent'};
 G.audio.play('lose');const chance=clamp(.55+(S().milieu||0)*.03+(S().rep||0)*.01-l.heat/300,.15,.85);
 ui().dialog([{who:'agent',text:'Contrôle anti-fantaisie. Vous avez la tête de quelqu’un qui s’amuse. Qu’est-ce qu’il y a dans ce sac ?'}],['Ouvrir le sac',`Baratiner (${Math.round(chance*100)} %)`,'Détaler']).then(k=>{checking=false;resolveControl(k,chance);});return true;}
function resolveControl(k,chance,roll){const l=L();
 if(k===2){GM().setWanted(2);ui().toast('🏃 Sème-les pour garder ta marchandise','bad');heat(8);return 'fuite';}
 if(k===1&&(roll===undefined?Math.random():roll)<chance){ui().toast('😇 « Des billes pour le loto ? Circulez. »','good');heat(-10);G.persist();return 'ok';}
 let lost=0;for(const o of l.ord.filter(o=>o.st==='ok')){const n=Math.min(o.n,count(o,fitsPlain));if(n){take(o,n,fitsPlain);lost+=n;}dropOrder(o);}
 const fine=Math.min(S().money,40+Math.round(l.heat));S().money-=fine;heat(-20);ui().toast(`📋 ${lost} pochettes confisquées. Amende : ${euro(fine)}`,'bad');G.persist();return 'saisi';}
/* appelé par la police du jeu quand on est arrêté */
function busted(){const l=L();if(!l.on)return;const n=Math.round(l.sale*.4);l.sale-=n;for(const o of l.ord.filter(o=>o.st==='ok')){take(o,Math.min(o.n,count(o,fitsPlain)),fitsPlain);dropOrder(o);}heat(-25);if(n)setTimeout(()=>ui().toast(`🚓 La police garde aussi ${euro(n)} d’argent sale`,'bad'),900);}

/* ---------- personnages de la Combine dans la ville ---------- */
const npcs={};
function removeNpc(key){const n=npcs[key];if(n){GM().removePed(n.p);delete npcs[key];}}
/* crée ou retire un figurant selon qu'on est à portée */
function need(key,x,z,look,name,wave){const P=GM().P,near=dist(P.x,P.z,x,z)<110;let n=npcs[key];
 if(n&&(!GM().peds.includes(n.p)||!near||dist(n.p.sx,n.p.sz,x,z)>1)){removeNpc(key);n=null;}
 if(near&&!n){const p=GM().addPed(x,z,{role:'story',state:'stand',look,name});p.keep=true;p.face=0;n=npcs[key]={p,key};}
 if(n)n.p.wants=!!wave;return n;}
const looks={};
const lookFor=id=>looks[id]||(looks[id]=Object.assign(G.chars.random(),{outfit:''}));
const clientLook=c=>(c.id==='zo'||c.id==='lou')?ST().PEOPLE[c.id].look:lookFor(c.id);
function peopleTick(){const l=L(),want=new Set();
 for(const k in npcs){const n=npcs[k];if(n.until){if(l.t>n.until)removeNpc(k);else want.add(k);}}
 for(const o of l.ord)if(o.st==='ok'){const c=client(o.c),p=clientSpot(c);want.add('o'+o.id);need('o'+o.id,p[0],p[1],clientLook(c),c.name,true);}
 const c=contact();if(c&&c.own){want.add('contact_'+c.who);need('contact_'+c.who,c.x,c.z,ST().PEOPLE[c.who].look,ST().PEOPLE[c.who].name,true);}
 for(const k in npcs)if(!want.has(k))removeNpc(k);}

/* ---------- histoire ---------- */
const chapter=()=>H().CHAPS[Math.min(L().ch,H().CHAPS.length-1)];
const objective=()=>L().on?(chapter().objs||[])[L().i]||null:null;
/* le champ de sauvegarde G.save.combineFinie dit que l'histoire jouable est terminée (jeu libre) */
const storyDone=()=>!!S().combineFinie;
function begin(){const l=L();if(l.on)return;l.on=true;l.ch=0;l.i=0;l.follow=true;l.base=Object.assign({},l.n);G.persist();markers();
 ui().banner('LA COMBINE · CHAPITRE 1',chapter().title,'good');G.audio.play('ring');ui().dialog(H().intro());}
const since=k=>L().n[k]-((L().base||{})[k]||0);
/* où en est un objectif : [fait, à faire] */
function progressOf(o){switch(o.t){
 case'place':return[o.types.filter(t=>has(t)).length,o.types.length];
 case'count':return[Math.max(0,Math.min(o.n,since(o.c))),o.n];
 default:return[0,1];}}
let advancing=false;
async function advance(){if(advancing)return;advancing=true;try{const l=L(),o=objective();if(!o)return;
  if(o.eff)o.eff();l.i++;l.base=Object.assign({},l.n);G.audio.play('win');ui().objective('','');G.persist();
  if(l.i<chapter().objs.length){ui().toast('✔️ '+(o.done||'Étape réussie'),'good');if(o.after)await ui().dialog(o.after());return;}
  /* fin de chapitre : la sauvegarde avance avant les dialogues, rien ne se perd si l'on quitte */
  const ch=chapter(),end=ch.end?ch.end():null;if(ch.reward)S().money+=ch.reward;l.ch++;l.i=0;const nx=chapter();if(nx.soon)S().combineFinie=true;else if(nx.start)nx.start();markers();G.persist();
  if(o.after)await ui().dialog(o.after());if(end)await ui().dialog(end);
  if(ch.reward)ui().toast(`🏁 Chapitre terminé : +${euro(ch.reward)}`,'good');
  if(nx.soon)ui().banner('À SUIVRE','Jeu libre : ton affaire continue','good');else{ui().banner('CHAPITRE '+(l.ch+1),nx.title,'good');if(nx.intro)await ui().dialog(nx.intro());}
 }finally{advancing=false;}}
function chapterTick(){const o=objective();if(!o||advancing||ST().cur||GM().state.paused||o.t==='talk')return;const[a,b]=progressOf(o);if(a>=b)advance();}
/* le personnage à aller voir pour l'objectif en cours */
function contact(){const o=objective();if(!o||o.t!=='talk')return null;const who=o.who,p=ST().PEOPLE[who],at=p&&p.at;
 if(at&&PL()[at])return{who,x:PL()[at].x+(who==='zo'?-3:3),z:PL()[at].z,own:false};
 const f=H().SPOTS[who]||['gare',4,0],s=spotAt('k_'+who,f[0],f[1],f[2]);return{who,x:s[0],z:s[1],own:true};}
let talking=false;
async function talk(){const o=objective();if(!o||o.t!=='talk'||talking)return;talking=true;
 try{if(o.give&&count(o.give)<o.give.n){await ui().dialog(o.missing());return;}
  const opts=o.choice&&o.choice.options;
  const k=await ui().dialog(o.lines(),opts&&opts.map(x=>x.label));if(objective()!==o)return;
  if(o.give){if(count(o.give)<o.give.n)return;take(o.give,o.give.n);}
  if(o.choice){const c=opts[k||0];S().flags[o.choice.key]=c.val;if(c.eff)c.eff();G.persist();await ui().dialog(c.lines());}
  await advance();}finally{talking=false;}}
function objectiveText(){const o=objective();if(!o)return'';const t=typeof o.text==='function'?o.text():o.text,[a,b]=progressOf(o);return b>1?`${t} (${a}/${b})`:t;}
const chapterTitle=()=>chapter().soon?'La Combine · jeu libre':`Combine · ch. ${L().ch+1} : ${chapter().title}`;

/* ---------- affichage et balise ---------- */
let tracked=0;
/* l'objectif affiché en ville : rend la main à l'histoire principale quand il n'y a rien à montrer */
function consigne(){const l=L();if(!l.on||!l.follow||!objective())return false;ui().objective(objectiveText(),chapterTitle());return true;}
function goal(){const l=L();if(!l.on)return null;
 const o=l.ord.find(x=>x.id===tracked&&x.st==='ok');if(o)return clientSpot(client(o.c));
 if(!l.follow)return null;const ob=objective();if(!ob)return null;
 if(ob.t==='talk'){const c=contact();return c&&[c.x,c.z];}
 if(ob.t==='place')return doorSpot('cave');
 if(ob.c==='blanch')return null;
 if(ob.c==='sold'){const n=l.ord.find(x=>x.st==='ok');return n?clientSpot(client(n.c)):null;}
 return doorSpot('cave');}
/* interactions proposées dans la rue */
function actions(out){const l=L(),P=GM().P;if(!l.on||P.car||P.dead)return;const near=(x,z,r)=>{const d=dist(x,z,P.x,P.z);return d<r?d:-1;};
 for(const id in LOCALS){if(!localOpen(id)&&!l.own[id])continue;const p=doorSpot(id),d=near(p[0],p[1],2.8);if(d<0)continue;const k=LOCALS[id];
  if(l.own[id])out.push({label:'Entrer : '+k.short,icon:'🚪',d:d-3,run:()=>enter(id)});else if(k.price)out.push({label:'À vendre : '+k.short,icon:'🔑',d:d-1,run:()=>salePanel(id)});}
 const c=contact();if(c){const d=near(c.x,c.z,3.4);if(d>=0)out.push({label:'Combine : '+ST().PEOPLE[c.who].name,icon:'🤫',d:l.follow?d-12:d-.5,run:talk});}
 for(const o of l.ord)if(o.st==='ok'){const k=client(o.c),p=clientSpot(k),d=near(p[0],p[1],3.2);if(d>=0)out.push({label:'Remettre à '+k.name,icon:'🤝',d:d-9,run:()=>deliverPanel(o)});}}
/* les portes des locaux : un petit panneau posé dans la rue */
const signs={};
function markers(){const g=GM();if(!g||!g.scene)return;const T=THREE,l=L();
 for(const id in LOCALS){const want=l.on&&(!!l.own[id]||localOpen(id)&&!!LOCALS[id].price),owned=!!l.own[id];
  if(signs[id]&&(!want||signs[id].owned!==owned)){g.scene.remove(signs[id].sp);signs[id].sp.material.map.dispose();signs[id].sp.material.dispose();delete signs[id];}
  if(want&&!signs[id]){const c=document.createElement('canvas');c.width=256;c.height=96;const x=c.getContext('2d');x.fillStyle='rgba(20,14,44,.86)';x.fillRect(4,4,248,88);x.strokeStyle=owned?'#35e08a':'#ffd166';x.lineWidth=6;x.strokeRect(4,4,248,88);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='bold 30px system-ui';x.fillText((owned?'🚪 ':'🔑 ')+LOCALS[id].short,128,34,236);x.font='22px system-ui';x.fillText(owned?'Ton local':euro(LOCALS[id].price),128,68,236);
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const sp=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));sp.scale.set(2.3,.86,1);const p=doorSpot(id);sp.position.set(p[0],2.9,p[1]);g.scene.add(G.relief.suivre(sp));signs[id]={sp,owned};}}}
function enter(id){const P=GM().P;if(P.car)return ui().toast('Descends d’abord');if(GM().state.wanted)return ui().toast('Pas avec la police sur les talons','bad');if(ST().cur&&ST().cur.t>0)return ui().toast('Pas le temps : ta mission est chronométrée','bad');INT().enter(id);}
const inside=()=>!!(G.laboInt&&G.laboInt.inside);

/* ---------- boucle ---------- */
let slow=0,badge=null;
/* le temps de la fabrique : avance aussi à l'intérieur d'un local */
function economy(dt){const l=L();l.t+=dt;if(!l.on)return;
 G.laboJour.tick();
 machineTick(dt);launderTick(dt);if(l.heat>0)l.heat=Math.max(0,l.heat-dt*.12);
 for(const o of[...l.ord])if(l.t>o.exp){if(o.st==='ok'){cli(o.c).loy=Math.max(0,cli(o.c).loy-10);ui().toast(`⌛ ${client(o.c).name} n’a pas été servi`,'bad');}dropOrder(o);}
 if(l.ch>=1&&l.t>=l.nextOrd){l.nextOrd=l.t+25+Math.random()*25;if(l.ord.length<2)newOrder();}}
function notify(){const n=!!(L().unread),e=$('#bPhone');if(e&&badge!==n){badge=n;e.classList.toggle('lnotif',n);}}
let started=false;
function update(dt){if(!started){started=true;init();}const l=L();
 economy(dt);
 slow-=dt;if(slow>0)return;slow=.4;notify();
 if(!l.on){if(!l.hello&&S().story>=1&&!ST().cur&&!GM().state.paused){l.hello=1;l.unread++;G.audio.play('ring');ui().toast('📱 Capitaine Nox : « J’ai une combine. Ouvre Affaires. »');}return;}
 chapterTick();
 if(inside())return;/* à l'intérieur, la rue ne bouge pas */
 peopleTick();
 if(ST().cur||GM().state.paused||GM().state.wanted)return;
 if(l.t>=l.nextCheck){l.nextCheck=l.t+6;if(l.n.sold>=2&&bagCount()&&Math.random()<Math.max(0,l.heat-20)/100*.12)control();}}

/* ---------- interface : panneaux ---------- */
const note=(b,t)=>ui().note(b,t),row=(b,...a)=>ui().row(b,...a);
const head=(b,t)=>{const h=document.createElement('h3');h.className='sec';h.textContent=t;b.appendChild(h);return h;};
function bar(r,v){const e=document.createElement('u');e.className='lbar';e.innerHTML='<i></i>';e.firstChild.style.width=clamp(v,0,1)*100+'%';r.querySelector('.tx').appendChild(e);return e;}
const money=b=>note(b,`Propre ${euro(S().money)} · Sale ${euro(L().sale)} · Stock ${units(L().stock)}/${capacity()}`);
function stockRows(b){const list=L().stock;if(!list.length)note(b,'Rien pour l’instant.');
 for(const s of list)row(b,lotText(s),`${fxText(s.fx)} · ${s.pack?'en pochette':'en vrac'} · ${euro(value(s.p,s.q,s.fx))} pièce`,[],PRODUCTS[s.p].icon);}
function salePanel(id){const k=LOCALS[id];ui().panel('🔑 '+k.name,b=>{if(L().own[id]){note(b,'Le local est à toi.');row(b,k.name,'',[{t:'Entrer',run:()=>setTimeout(()=>{ui().close();enter(id);},0)}],'🚪');return;}
  row(b,k.name,`${k.w} × ${k.d} cases à aménager. Se paie en argent propre.`,[{t:'Acheter '+euro(k.price),off:S().money<k.price,run:()=>buyLocal(id)}],'🔑');money(b);},'phone');}
function deliverPanel(o){const c=client(o.c);if(count(o)>=o.n){deliver(o);return;}
 ui().panel('🤝 '+c.name,b=>{if(!L().ord.includes(o)){note(b,'C’est réglé.');return;}note(b,'Commande : '+wantText(o)+' · '+euro(o.price));
  row(b,`En pochette et conforme : ${count(o)}/${o.n}`,'Il faut le bon produit, la bonne qualité et le bon effet.',[],'📦');
  if(count(o,fitsPlain)>=o.n)row(b,'Livrer autre chose','Même produit, sans l’effet ou la qualité : 60 % du prix',[{t:'Livrer quand même',alt:1,run:()=>{if(deliver(o,true))setTimeout(()=>ui().close(),0);}}],'🙈');
  else note(b,'Retourne à la fabrique : couveuse, puis établi.');},'phone');}

/* ---------- application « Affaires » ---------- */
let tab='';
const TABS=[['today','📅','Du jour'],['story','📖','Histoire'],['orders','💬','Commandes'],['clients','👥','Clients'],['stock','📦','Stock'],['cash','🧺','Argent'],['locals','🏚️','Locaux']];
function show(t){tab=t;ui().app('biz');$('#pbody').scrollTop=0;}
function app(b){const l=L();l.unread=0;notify();
 if(!tab)tab=storyDone()?'today':'story';
 if(!l.on){note(b,'Depuis l’arrêté municipal « zéro fantaisie », tout ce qui fait rire est interdit. Le capitaine Nox a une combine : fabriquer des billes de fantaisie et les vendre sous le manteau.');
  row(b,'La Combine','Une deuxième histoire, à côté de tes missions.',[{t:'J’en suis',run:()=>setTimeout(()=>{ui().close();begin();},0)}],'🤫');return;}
 const tabs=document.createElement('div');tabs.className='ltabs';
 for(const[id,ic,n]of TABS){const x=document.createElement('button');x.className='btn'+(tab===id?'':' alt');const k=id==='orders'?l.ord.filter(o=>o.st==='new').length:0;x.innerHTML=`<i>${ic}</i><span>${n}</span>${k?`<em>${k}</em>`:''}`;x.dataset.tab=id;x.onclick=()=>{G.audio.play('click');show(id);};tabs.appendChild(x);}
 b.appendChild(tabs);APPS[tab](b);}
const APPS={
 today(b){G.laboJour.render(b);},
 story(b){const o=objective();row(b,chapterTitle(),o?objectiveText():'Les chapitres suivants arrivent bientôt. En attendant : sers tes clients et agrandis ton affaire.',[{t:L().follow?'Suivi ✓':'Suivre',alt:!L().follow,run:()=>{L().follow=!L().follow;ui().objective('','');}},o?{t:'GPS',alt:1,run:()=>{L().follow=true;ST().setWaypoint(null);setTimeout(()=>ui().close(),0);}}:null],'📖');
  if(o&&o.hint)note(b,o.hint);for(const d of(chapter().objs||[]).slice(0,L().i))note(b,'✔️ '+(typeof d.text==='function'?d.text():d.text));
  head(b,'Chapitres');H().CHAPS.forEach((c,i)=>{if(i<6)note(b,`${i<L().ch?'✅':c.soon?'🔒':i===L().ch?'▶️':'🔒'} ${i+1}. ${c.title}${c.soon?' · bientôt':''}`);});},
 orders(b){const l=L();if(!l.ord.length)note(b,l.ch<1?'Les premières commandes arrivent au chapitre 2.':'Aucune demande pour l’instant. Ça va sonner.');
  for(const o of l.ord){const c=client(o.c),min=Math.max(1,Math.ceil((o.exp-l.t)/60));
   if(o.st==='new')row(b,`${c.icon} ${c.name} · ${euro(o.price)}`,`« ${c.msg} » ${wantText(o)} · en stock : ${count(o)}`,[{t:'Accepter',run:()=>accept(o)},o.neg?null:{t:'+15 %',alt:1,run:()=>negotiate(o,.15)},o.neg?null:{t:'+35 %',alt:1,run:()=>negotiate(o,.35)},{t:'Non',alt:1,run:()=>dropOrder(o)}]).classList.add('lorder');
   else row(b,`${c.icon} ${c.name} · ${euro(o.price)}`,`${wantText(o)} · prêt : ${Math.min(o.n,count(o))}/${o.n} · ${min} min`,[{t:'GPS',run:()=>{tracked=o.id;ST().setWaypoint(null);setTimeout(()=>ui().close(),0);}},{t:'Annuler',alt:1,run:()=>{cli(o.c).loy=Math.max(0,cli(o.c).loy-6);dropOrder(o);}}]).classList.add('lorder');}},
 clients(b){const k=known();if(!k.length)note(b,'Pas encore de clients. Suis l’histoire.');else note(b,'Un client content en présente un autre.');
  for(const c of k){const s=cli(c.id);const r=row(b,`${c.icon} ${c.name}${s.loy>=60?' · fidèle':''}`,`Aime : ${PRODUCTS[c.fav].name}, ${FX[c.want].name.toLowerCase()} · fidélité ${Math.round(s.loy)} %`,[]);bar(r,s.loy/100);}},
 stock(b){money(b);stockRows(b);const d=Object.keys(L().disc);if(d.length){head(b,'Effets rares découverts');note(b,d.map(e=>FX[e].name).join(' · '));}
  if(L().inv.length){head(b,'Matériel en réserve');note(b,L().inv.map(i=>MACHINES[i.type].icon+' '+MACHINES[i.type].name).join(' · ')+' — à poser avec « Aménager » dans un local.');}},
 cash(b){const l=L();money(b);const h=row(b,'Chaleur',l.heat<20?'Personne ne te regarde':l.heat<50?'On parle de toi':'Contrôles possibles quand tu livres',[],'🌡️');bar(h,l.heat/100);
  note(b,'L’argent sale paie les germes et les machines. Pour les locaux, les véhicules et la dette, il faut le blanchir.');
  for(const lr of LAUNDRY){if(!lr.ok())continue;const w=washing(lr.id),cap=laundryCap(lr),n=Math.floor(Math.min(cap,l.sale));
   const r=row(b,laundryName(lr),w?`En cours : reste ${euro(w.left)}`:`Jusqu’à ${euro(cap)} à la fois · commission ${Math.round(lr.fee*100)} %`,[w?null:{t:'Blanchir '+euro(n),off:n<1,run:()=>launder(lr,n)}],'🧺');if(w)bar(r,1-w.left/w.total);}
  if(!Object.keys(S().shops).length&&!S().own)note(b,'Un commerce acheté en ville blanchit plus, et moins cher.');},
 locals(b){money(b);for(const id in LOCALS){const k=LOCALS[id],own=L().own[id],go=()=>{ST().setWaypoint(doorSpot(id));setTimeout(()=>ui().close(),0);};
   if(own)row(b,k.name,`${own.items.length} machine(s) · ${own.items.filter(i=>i.job&&i.job.t<=0).length} prête(s)`,[{t:'GPS',alt:1,run:go}],'🚪');
   else if(localOpen(id))row(b,k.name,`${k.w} × ${k.d} cases · argent propre`,[{t:'GPS',alt:1,run:go},{t:'Acheter '+euro(k.price),off:S().money<k.price,run:()=>buyLocal(id)}],'🔑');
   else row(b,k.name,'Plus tard',[],'🔒');}
  note(b,'D’autres locaux arriveront avec les prochains chapitres.');}};

function init(){checked=null;badge=null;L();markers();}
return{PRODUCTS,FX,ADDS,COMBOS,MACHINES,LOCALS,CLIENTS,LAUNDRY,STARS,COUV,MIX,
 L,fresh,value,units,fxText,lotText,mixResult,stockRows,money,head,bar,note,row,capacity,room,rectOf,touching,beside,
 germCost,gratis,startBatch,startMix,startPack,collect,upgrade,buyMachine,give,buyLocal,giveLocal,localOpen,prodOpen,
 newOrder,accept,negotiate,deliver,know,cli,launder,control,resolveControl,busted,heat,
 begin,talk,advance,objective,objectiveText,chapter,storyDone,contact,consigne,goal,actions,markers,enter,app,show,update,economy,init,clientSpot,doorSpot,pay,count,addLot,has,progressOf,
 get inside(){return inside()},get tracked(){return tracked}};
})();
