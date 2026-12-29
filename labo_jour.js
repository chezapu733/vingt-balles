/* La Combine, ce qui donne envie de revenir : marché du jour, contrats du jour et de la semaine,
   bilan après une absence, collection. Date réelle de l'appareil ; rien n'est perdu si l'on ne vient pas. */
'use strict';
G.laboJour=(()=>{
const LB=()=>G.labo,ui=()=>G.ui,L=()=>G.labo.L();
/* remplaçable par les tests */
let clock=()=>Date.now();
const AWAY=10*60e3,PER_SALE=20*60e3,MAX_SALES=24;
const pad=n=>String(n).padStart(2,'0');
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
const weekKey=t=>{const d=new Date(t);d.setHours(12,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return dayKey(d.getTime());};
/* le même jour donne le même marché et les mêmes contrats */
function rng(key){let h=2166136261;for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
const one=(r,a)=>a[Math.floor(r()*a.length)];

function state(){const l=L();if(!l.jour)l.jour={day:'',list:[],week:'',big:null,tro:[],last:0};return l.jour;}

/* ---------- marché ---------- */
let cache=null;
function market(){const k=dayKey(clock());if(cache&&cache.k===k)return cache;const r=rng('marche'+k),m={};for(const p in LB().PRODUCTS)m[p]=one(r,[.85,1,1,1.15,1.3]);
 return cache={k,m,fx:one(r,Object.keys(LB().ADDS).map(a=>LB().ADDS[a].fx))};}
const price=p=>market().m[p]||1;
/* +25 % si toute la livraison porte l'effet à la mode */
const trend=lots=>lots.length&&lots.every(s=>s.fx.includes(market().fx))?1.25:1;
const demand=m=>m>=1.3?'très forte demande':m>1?'forte demande':m<1?'marché calme':'demande normale';

/* ---------- contrats ---------- */
const KINDS={
 sold:{icon:'🤝',text:n=>`Servir ${n} commandes`,n:[2,3],pay:30},
 prod:{icon:'🥚',text:n=>`Faire éclore ${n} billes`,n:[8,12,16],pay:5},
 pack:{icon:'📦',text:n=>`Emballer ${n} pochettes`,n:[8,12,16],pay:5},
 blanch:{icon:'🧺',text:n=>`Blanchir ${n} €`,n:[80,150,250],pay:.4},
 mix:{icon:'🌀',text:n=>`Réussir ${n} mélanges`,n:[2,3],pay:25,need:'melangeur'}
};
const BIG=[{c:'sold',n:15},{c:'prod',n:80},{c:'blanch',n:1200},{c:'pack',n:70}];
const BIG_PAY=400;
const TROPHIES=['🦄 Licorne de poche','🛸 Soucoupe de comptoir','🐙 Poulpe porte-bonheur','🎺 Trompette silencieuse','🧦 Chaussette dorée','🐌 Escargot de course','🌈 Arc-en-ciel en bocal','👑 Couronne de Mamie Lou','🚀 Fusée en carton','🦆 Canard conseiller','🎩 Haut-de-forme du maire','🌙 Morceau de lune certifié'];
const MILESTONES=[
 ['🎉 Première vente',()=>L().n.sold>=1],['🛍️ 25 commandes servies',()=>L().n.sold>=25],['🏆 100 commandes servies',()=>L().n.sold>=100],
 ['🥚 100 billes écloses',()=>L().n.prod>=100],['🧺 1 000 € blanchis',()=>L().n.blanch>=1000],['🏚️ Deux locaux',()=>Object.keys(L().own).length>=2],
 ['✨ Premier effet rare',()=>Object.keys(L().disc).length>=1],['🔮 Les quatre effets rares',()=>Object.keys(L().disc).length>=4],['👥 Tous les clients',()=>LB().CLIENTS.every(c=>LB().cli(c.id).k)]
];
const open=()=>L().on&&L().ch>=1;
const make=(c,n,pay)=>({c,n,pay,base:L().n[c]||0,got:0});
const progress=q=>Math.max(0,Math.min(q.n,(L().n[q.c]||0)-q.base));
const ready=q=>!q.got&&progress(q)>=q.n;
function claim(q){const j=state();if(!ready(q))return false;q.got=1;G.save.money+=q.pay;let extra='';
 if(q===j.big){const t=TROPHIES.findIndex((_,i)=>!j.tro.includes(i));if(t>=0){j.tro.push(t);extra=' et '+TROPHIES[t];}}
 G.audio.play('win');ui().toast(`🎁 +${euro(q.pay)}${extra}`,'good');G.persist();return true;}
/* nouveau jour ou nouvelle semaine : ce qui était réussi est payé d'office, le reste est remplacé sans pénalité */
function roll(){if(!open())return false;const j=state(),now=clock(),d=dayKey(now),w=weekKey(now);let fresh=false;
 if(j.day!==d){j.list.forEach(claim);const r=rng('jour'+d),pool=Object.keys(KINDS).filter(k=>!KINDS[k].need||LB().has(KINDS[k].need)),list=[];
  while(list.length<3&&pool.length){const c=pool.splice(Math.floor(r()*pool.length),1)[0],K=KINDS[c],n=one(r,K.n);list.push(make(c,n,Math.round(n*K.pay/5)*5));}
  j.day=d;j.list=list;fresh=true;}
 if(j.week!==w){if(j.big)claim(j.big);const b=one(rng('semaine'+w),BIG);j.big=make(b.c,b.n,BIG_PAY);j.week=w;fresh=true;}
 return fresh;}

/* ---------- pendant l'absence ---------- */
/* les machines finissent leur fournée, et Mamie Lou vend quelques pochettes (plafonné) */
function away(gap){const l=L();let done=0,washed=0,sold=0,got=0;
 for(const id in l.own)for(const it of l.own[id].items){const j=it.job;if(!j||j.t<=0)continue;j.t=0;done++;if(j.auto)LB().collect(it,true);}
 for(const b of l.blanch.splice(0)){const n=Math.round(b.left*(1-b.fee)+b.carry);G.save.money+=n;l.n.blanch+=n;washed+=n;}
 if(l.ch>=1){let left=Math.min(MAX_SALES,Math.floor(gap/PER_SALE));
  for(const s of l.stock.filter(s=>s.pack).sort((a,b)=>LB().value(a.p,a.q,a.fx)-LB().value(b.p,b.q,b.fx))){const k=Math.min(left,s.n);if(!k)continue;s.n-=k;left-=k;sold+=k;got+=Math.round(LB().value(s.p,s.q,s.fx)*price(s.p)*.7*k);}
  for(let i=l.stock.length-1;i>=0;i--)if(l.stock[i].n<=0)l.stock.splice(i,1);l.sale+=got;}
 return{done,washed,sold,got,hours:gap/3600e3};}
function report(r){if(!r.done&&!r.washed&&!r.sold)return;G.audio.play('cash');
 ui().panel('🌙 Pendant ton absence',b=>{LB().note(b,r.hours<1.5?'Tu n’es pas parti longtemps, mais la boutique a tourné.':'Content de te revoir. La boutique a tourné.');
  if(r.sold)LB().row(b,`Mamie Lou a vendu ${r.sold} pochette(s)`,`+${euro(r.got)} d’argent sale (${MAX_SALES} ventes au maximum par absence)`,[],'👵');
  if(r.done)LB().row(b,`${r.done} fournée(s) terminée(s)`,'Elles t’attendent dans tes machines.',[],'⚙️');
  if(r.washed)LB().row(b,'Blanchiment terminé',`+${euro(r.washed)} d’argent propre`,[],'🧺');
  LB().row(b,'Contrats et marché du jour','Les prix ont peut-être changé.',[{t:'Voir',run:()=>setTimeout(()=>LB().show('today'),0)}],'📅');},'phone');}

/* appelé à chaque pas de la Combine */
let told='',next=0;
function tick(){const l=L();if(!l.on)return;const now=clock(),j=state();
 if(j.last&&now-j.last>AWAY){const r=away(now-j.last);j.last=now;G.persist();report(r);}
 j.last=now;if(now<next)return;next=now+1000;
 if(roll()&&told!==j.day){told=j.day;l.unread++;ui().toast('📅 Nouveaux contrats et nouveaux prix dans Affaires','good');G.persist();}}

/* ---------- onglet « Aujourd'hui » ---------- */
function contractRow(b,q,title){const K=KINDS[q.c],p=progress(q);
 const r=LB().row(b,title||K.text(q.n),`${title?K.text(q.n)+' · ':''}${p}/${q.n} · récompense ${euro(q.pay)}${title?' et un objet de collection':''}`,
  [q.got?{t:'Encaissé ✓',off:true,run:()=>{}}:{t:'Encaisser',off:!ready(q),run:()=>claim(q)}],K.icon);LB().bar(r,p/q.n);r.classList.add(title?'lbig':'lday');}
function render(b){const j=state(),m=market();roll();
 if(!open())LB().note(b,'Les contrats du jour commencent au chapitre 2.');
 else{LB().head(b,'Contrats du jour');j.list.forEach(q=>contractRow(b,q));LB().head(b,'Contrat de la semaine');contractRow(b,j.big,'Gros contrat');}
 LB().head(b,'Le marché aujourd’hui');
 for(const p in LB().PRODUCTS){if(!LB().prodOpen(p))continue;const P=LB().PRODUCTS[p],x=m.m[p];LB().row(b,P.name,`${demand(x)}${x!==1?' · prix '+(x>1?'+':'−')+Math.round(Math.abs(x-1)*100)+' %':''}`,[],P.icon);}
 LB().row(b,'À la mode : '+LB().FX[m.fx].name,'Toute livraison avec cet effet est payée 25 % de plus.',[],'🔥');
 const got=MILESTONES.filter(x=>x[1]()).length+j.tro.length;LB().head(b,`Collection · ${got}/${MILESTONES.length+TROPHIES.length}`);
 const g=document.createElement('div');g.className='lcoll';b.appendChild(g);
 const cell=(name,ok)=>{const e=document.createElement('span');e.textContent=ok?name:'❔ '+(name.split(' ').slice(1).join(' '));e.className=ok?'ok':'';g.appendChild(e);};
 for(const[name,test]of MILESTONES)cell(name,test());
 TROPHIES.forEach((t,i)=>{const ok=j.tro.includes(i);cell(ok?t:'❔ Contrat de la semaine',ok);});
 LB().note(b,'Pas de série à tenir : un jour sans jouer ne fait rien perdre.');}

return{market,price,trend,tick,render,roll,claim,progress,ready,state,away,dayKey,weekKey,TROPHIES,
 set clock(f){clock=f;cache=null;next=0;},get clock(){return clock;}};
})();
