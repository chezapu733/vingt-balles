/* Interface : commandes tactiles, HUD, dialogues, téléphone, commerces, création du héros, mini-jeux */
'use strict';
G.ui=(()=>{
const T=THREE,GM=()=>G.game,ST=()=>G.story,S=()=>G.save,W=()=>G.world,PL=()=>G.world.PLACES;
let mainKind=null,renderer,shakeV=0,hudT=0,ctx0=null,mini,mctx,routeT=0,routePts=null,speaker=null,dialogBusy=null,creating=false,kart=null;
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
const show=(s,on)=>$(s).classList.toggle('off',!on);
/* souris présente : on part en mode ordinateur ; pc.js bascule ensuite selon ce qu'on utilise */
let isTouch=!matchMedia('(pointer:fine)').matches&&(matchMedia('(pointer:coarse)').matches||'ontouchstart'in window);
const IC=()=>G.icons;
const click=()=>G.audio.play('click');

/* ---------- messages ---------- */
/* un seul message à la fois, les autres attendent (les alertes passent devant) */
const queue=[];let toastT=0;
function nextToast(){toastT=0;const box=$('#toasts');box.innerHTML='';const m=queue.shift();if(!m)return;box.appendChild(el('div','toast '+m.kind,IC().rich(m.msg)));toastT=setTimeout(nextToast,queue.length?1800:3000);}
function toast(msg,kind){const m={msg,kind:kind||''};if(m.kind==='bad'){queue.unshift(m);clearTimeout(toastT);nextToast();}else{queue.push(m);if(!toastT)nextToast();}if(queue.length>3)queue.pop();}
let banT;function banner(title,sub,kind){const b=$('#banner');b.className='on '+(kind||'');b.innerHTML=`<b>${IC().rich(title)}</b><span>${IC().rich(sub||'')}</span>`;clearTimeout(banT);banT=setTimeout(()=>b.className='',3200);}
let objKey='';function objective(text,title){const k=(title||'')+'|'+(text||'');show('#obj',!!text);if(k===objKey)return;const o=$('#obj'),meme=objKey.split('|')[0]===(title||'');objKey=k;
 o.innerHTML=text?`<small><span>${IC().rich(title||'')}</span><em></em></small>${IC().rich(text)}`:'';if(!meme&&text){o.style.animation='none';void o.offsetWidth;o.style.animation='';}}
function progress(v,label){show('#prog',v>0);if(v>0){$('#prog i').style.width=Math.min(100,v*100)+'%';$('#prog span').textContent=label||'';}}
function flash(){G.mobile.vibrate(60);const f=$('#flash');f.style.opacity=.55;setTimeout(()=>f.style.opacity=0,90);}
function shake(v){shakeV=Math.max(shakeV,v);}

/* ---------- portraits (rendu 3D du personnage) ---------- */
const faces=new Map();let pScene,pCam;
function portrait(look){const k=JSON.stringify(look);if(faces.has(k))return faces.get(k);
 if(!pScene){pScene=new T.Scene();pScene.background=new T.Color('#2b2350');pScene.add(new T.HemisphereLight(0xffffff,0x665577,2));const d=new T.DirectionalLight(0xfff0dd,1.4);d.position.set(1,1,2);pScene.add(d);pCam=new T.PerspectiveCamera(30,1,.1,10);pCam.position.set(.35,1.74,1.45);pCam.lookAt(0,1.64,0);}
 const ch=G.chars.make(look);pScene.add(ch.group);const pr=renderer.getPixelRatio(),size=Math.min(160,innerHeight);
 renderer.setViewport(0,0,size,size);renderer.setScissor(0,0,size,size);renderer.setScissorTest(true);renderer.render(pScene,pCam);
 const c=document.createElement('canvas');c.width=c.height=160;const src=renderer.domElement,px=Math.round(size*pr);c.getContext('2d').drawImage(src,0,src.height-px,px,px,0,0,160,160);
 renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);ch.dispose();const url=c.toDataURL();faces.set(k,url);return url;}

/* ---------- dialogues ---------- */
function dialog(lines,choices){if(dialogBusy)return dialogBusy.then(()=>dialog(lines,choices));const box=$('#dlg');
 const p=new Promise(res=>{let i=0,typer=null,full='';show('#dlg',true);document.body.classList.add('talking');releaseAll();if(!(G.net&&G.net.active()))GM().state.paused=true;
  const done=v=>{clearInterval(typer);G.audio.taire&&G.audio.taire();show('#dlg',false);document.body.classList.remove('talking');GM().state.paused=false;box.onclick=null;dialogBusy=null;speaker=null;res(v);};
  const next=()=>{const l=lines[i],P=ST().PEOPLE[l.who]||{name:l.who},me=l.who==='moi';speaker=l.who;
   {const qui=q=>q.who==='moi'&&S().look.g==='f'?'moi_f':q.who,s=lines[i+1];const jouer=()=>G.audio.dire&&G.audio.dire(qui(l),l.text,s&&[qui(s),s.text],v=>box.classList.toggle('parle',v));
    const re=$('#dlg .re');re.classList.toggle('off',!jouer());re.onclick=e=>{e.stopPropagation();jouer();};}const name=me?(S().name||'Toi'):P.name,look=me?S().look:P.look;
   $('#dlg img').src=portrait(look||G.chars.DEF);$('#dlg b').textContent=name;$('#dlg em').textContent=me?'':P.role||'';full=l.text;let n=0;clearInterval(typer);const t=$('#dlg p');t.textContent='';
   typer=setInterval(()=>{n+=2;t.textContent=full.slice(0,n);if(n>=full.length){clearInterval(typer);typer=null;}},24);$('#dlg .ch').innerHTML='';
   if(i===lines.length-1&&choices){choices.forEach((c,k)=>{const b=el('button','btn',IC().rich(c));b.onclick=e=>{e.stopPropagation();click();done(k);};$('#dlg .ch').appendChild(b);});$('#dlg .nx').textContent='';}else $('#dlg .nx').textContent=(isTouch?'Toucher':'Clic ou Entrée')+(i<lines.length-1?' pour continuer':' pour fermer')+(lines.length>1?'  ·  '+(i+1)+' / '+lines.length:'');};
  box.onclick=()=>{if(typer){clearInterval(typer);typer=null;$('#dlg p').textContent=full;return;}if(i<lines.length-1){i++;click();next();}else if(!choices){click();done(0);}};
  next();});dialogBusy=p;return p;}

/* ---------- appel ou message reçu : une carte avec le visage et la voix, sans arrêter le jeu ---------- */
let carte=null;
function appel(l){const P=ST().PEOPLE[l.who]||{name:l.who};if(carte)carte.fin();
 const d=el('div','appel',`<img alt=""><div><small>${IC().rich('📱')} Message de</small><b></b><p></p></div><span class="son"><i></i><i></i><i></i></span>`);
 d.querySelector('img').src=portrait(P.look||G.chars.DEF);d.querySelector('b').textContent=P.name;d.querySelector('p').textContent=l.text;document.body.appendChild(d);IC().convert(d);
 let t=0;const fin=()=>{clearTimeout(t);d.remove();if(carte&&carte.d===d)carte=null;};carte={d,fin};d.onclick=()=>{G.audio.taire&&G.audio.taire();fin();};
 G.audio.play('ring');t=setTimeout(fin,11000);
 setTimeout(()=>{if(carte&&carte.d===d&&!dialogBusy&&G.audio.dire)G.audio.dire(l.who,l.text,null,v=>{d.classList.toggle('parle',v);if(!v){clearTimeout(t);t=setTimeout(fin,3000);}});},900);}

/* ---------- panneaux (commerces et téléphone) ---------- */
let panelRender=null;
function panel(title,render,cls){panelRender={title,render,cls};releaseAll();show('#panel',true);$('#panel').className=cls||'';draw();}
function draw(){if(!panelRender)return;const body=$('#pbody'),sc=body.scrollTop;$('#ptitle').innerHTML=IC().rich(panelRender.title);body.innerHTML='';panelRender.render(body);IC().convert(body);body.scrollTop=sc;}
function close(){panelRender=null;show('#panel',false);}
function row(body,label,sub,btns,icon){const r=el('div','row');if(icon)r.insertAdjacentHTML('beforeend',IC().of(icon));const t=el('div','tx',`<b>${IC().rich(label)}</b>${sub?`<span>${IC().rich(sub)}</span>`:''}`);r.appendChild(t);
 for(const b of btns||[]){if(!b)continue;const x=el('button','btn'+(b.alt?' alt':''),IC().rich(b.t));x.disabled=!!b.off;x.onclick=()=>{click();b.run();G.persist();draw();};r.appendChild(x);}body.appendChild(r);return r;}
const note=(body,t)=>body.appendChild(el('p','note',IC().rich(t)));
function pay(n){if(S().money<n){toast('Pas assez d\'argent ('+euro(n)+')','bad');return false;}S().money-=n;G.audio.play('cash');return true;}

/* ---------- petites questions ---------- */
function ask(title,value,yesNo){return new Promise(res=>{const m=$('#ask'),i=$('#askIn');$('#askT').textContent=title;i.value=value||'';i.classList.toggle('off',!!yesNo);show('#ask',true);
 const done=v=>{show('#ask',false);i.blur();res(v);};$('#askOk').onclick=()=>done(yesNo?true:i.value.trim());$('#askNo').onclick=()=>done(yesNo?false:null);});}
/* ---------- lieux ---------- */
const clothes=body=>{const l=S().look;row(body,'Style du haut',HAUTS[hautDe(l)],[{t:'◀',alt:1,run:()=>{mettreHaut(l,hautDe(l)-1);GM().makeMe();}},{t:'▶',run:()=>{mettreHaut(l,hautDe(l)+1);GM().makeMe();}}]);for(const[k,label]of[['hair','Coiffure'],['hairC','Couleur des cheveux'],['top','Haut'],['pants','Bas'],['shoes','Chaussures'],['acc','Accessoire']]){const list=G.LOOK[k];
 row(body,label,typeof list[l[k]]==='string'&&list[l[k]][0]!=='#'?list[l[k]]:`Teinte ${l[k]+1}`,[{t:'◀',alt:1,run:()=>{l[k]=(l[k]+list.length-1)%list.length;GM().makeMe();}},{t:'▶',run:()=>{l[k]=(l[k]+1)%list.length;GM().makeMe();}}]);}};
const sleep=()=>{GM().P.hp=100;GM().state.time=8;toast('😴 Une bonne nuit. Il est 8 h.','good');close();};
function homePanel(body,h){const o=S().homes[h.id];if(!o){row(body,h.name,`Loyer si tu le loues : ${euro(h.rent)} toutes les 4 min`,[{t:'Acheter '+euro(h.price),off:S().money<h.price,run:()=>{if(pay(h.price)){S().homes[h.id]={rented:false};banner('NOUVEAU CHEZ TOI',h.name,'good');}}}],'🔑');return;}
 row(body,o.rented?'En location':'Tu habites ici',o.rented?`Rapporte ${euro(h.rent)} toutes les 4 min`:'Dors pour te soigner et passer au matin',[{t:o.rented?'Reprendre':'Mettre en location',alt:1,run:()=>{o.rented=!o.rented;}},!o.rented&&{t:'Dormir',run:sleep},!o.rented&&{t:'Me changer',alt:1,run:()=>panel('Vestiaire',clothes,'side')}],'🏠');}
function shopPanel(body,s){const own=S().shops[s.id];row(body,s.name,own?`Il est à toi : ${euro(s.income)} toutes les 4 min`:`Rapporte ${euro(s.income)} toutes les 4 min`,[own?null:{t:'Acheter '+euro(s.price),off:S().money<s.price,run:()=>{if(pay(s.price)){S().shops[s.id]=1;banner('NOUVEAU PATRON',s.name,'good');}}}],'💼');}
const eat=(body,label,price,hp,icon)=>row(body,label,`Rend ${hp} de santé`,[{t:euro(price),off:GM().P.hp>=100,run:()=>{if(pay(price))GM().P.hp=Math.min(100,GM().P.hp+hp);}}],icon);
function sellVehicles(body,types){const ch=ST().chapter();for(const v of G.VEHICLES.filter(v=>types.includes(v.type))){const own=S().veh.includes(v.id),lock=ST().VEH_CH[v.id]>ch;
 row(body,v.brand+' '+v.name,`${Math.round(v.vmax*3.6)} km/h · accélération ${v.acc}${lock?' · débloqué au chapitre '+ST().VEH_CH[v.id]:''}`,[own?{t:'Faire livrer',alt:1,run:()=>deliverVeh(v.id)}:{t:lock?'🔒':euro(v.price),off:lock||S().money<v.price,run:()=>{if(pay(v.price)){S().veh.push(v.id);banner('NOUVEAU VÉHICULE',v.brand+' '+v.name,'good');deliverVeh(v.id);}}}],v.type==='car'?'🚗':v.type==='boat'?'⛵':v.type==='moto'?'🏍️':'🛵');}}
function deliverVeh(id){const v=G.veh(id),P=GM().P,w=W();if(P.car){toast('Descends d\'abord');return;}
 /* seulement les miens et libres : jamais la copie d'un autre ni celui qu'il conduit */
 GM().cars.filter(c=>c.owned&&c.def.id===id&&!c.distant&&!c.pris&&!c.invite&&!(GM().P.ride&&GM().P.ride.veh.v===c.v)).forEach(c=>GM().removeCar(c));let x,z,a=Math.PI/2;
 if(v.type==='boat'){const d=G.CARTE.pts.garage.bateaux.slice().sort((p,q)=>dist(p[0],p[1],P.x,P.z)-dist(q[0],q[1],P.x,P.z))[0];x=d[0];z=d[1];ST().setWaypoint(d);toast('⛵ Ton bateau t\'attend sur la Leysse (voir carte)');}
 else{const p=G.carte.proche(P.x,P.z),o=Math.max(0,p.e.w/2-1);x=p.x+Math.cos(p.ang)*o;z=p.z-Math.sin(p.ang)*o;a=p.ang;ST().setWaypoint([x,z]);toast('🚚 Véhicule livré sur la route la plus proche');}
 const c=GM().addCar(id,x,z,a,{owned:true});c.kind='parked';close();}
const PANELS={
 epicerie:b=>{eat(b,'Sandwich de Mamie Lou',8,35,'🥪');eat(b,'Yaourt (le douzième)',3,10,'🥛');},
 kebab:b=>{eat(b,'Kebab complet',10,60,'🥙');shopPanel(b,G.SHOPS[0]);},
 arcade:b=>shopPanel(b,G.SHOPS[1]),club:b=>shopPanel(b,G.SHOPS[2]),
 concess:b=>{sellVehicles(b,['scooter','moto','car']);shopPanel(b,G.SHOPS[3]);},
 marina:b=>sellVehicles(b,['boat']),
 armurerie:b=>{for(const w of G.WEAPONS.slice(1)){const own=S().weapons.includes(w.id),lock=(w.id==='pistolet'&&ST().chapter()<3)||(w.id==='pompe'&&ST().chapter()<4);
   row(b,w.name,(w.stun?'Neutralise sans faire de bruit':w.melee?'Corps à corps':'Arme à feu : la police n\'aime pas')+(lock?' · plus tard dans l\'histoire':''),[own?{t:S().weapon===w.id?'En main':'Prendre',off:S().weapon===w.id,run:()=>equip(w.id)}:{t:lock?'🔒':euro(w.price),off:lock||S().money<w.price,run:()=>{if(pay(w.price)){S().weapons.push(w.id);equip(w.id);}}}],w.icon);}
  row(b,'Gilet et soins','Santé au maximum',[{t:'40 €',off:GM().P.hp>=100,run:()=>{if(pay(40))GM().P.hp=100;}}],'🦺');},
 chezzo:b=>{row(b,'Le canapé de Zo','Dormir : santé au maximum, il sera 8 h',[{t:'Dormir',run:sleep}],'🛋️');row(b,'Le miroir de Zo','Change de look',[{t:'Me changer',run:()=>panel('Vestiaire',clothes,'side')}],'🪞');},
 studio:b=>homePanel(b,G.HOMES[0]),loft:b=>homePanel(b,G.HOMES[1]),villa:b=>homePanel(b,G.HOMES[2]),penthouse:b=>homePanel(b,G.HOMES[3]),
 hopital:b=>row(b,'Urgences','Santé au maximum',[{t:'60 €',off:GM().P.hp>=100,run:()=>{if(pay(60))GM().P.hp=100;}}],'💊'),
 police:b=>{const n=Object.values(S().record).reduce((a,c)=>a+c,0),cost=n*40;row(b,'Ton casier',n?`${n} infraction(s) inscrite(s)`:'Vierge. Pour l\'instant.',[n?{t:'Effacer '+euro(cost),off:S().money<cost,run:()=>{if(pay(cost)){S().record={};toast('Casier nettoyé. Personne n\'a rien vu.','good');}}}:null],'📁');},
 lot:b=>{const o=S().own;if(!o){note(b,'Crée ton propre commerce sur ce terrain. Choisis le type, donne-lui un nom.');for(const t of G.OWNBIZ)row(b,t.name,`Rapporte ${euro(t.income)} toutes les 4 min`,[{t:'Ouvrir '+euro(t.cost),off:S().money<t.cost,run:()=>{if(pay(t.cost)){const o=S().own={type:t.id,name:t.name,level:1};ask('Nom de ton commerce ?',t.name+' de '+(S().name||'la team')).then(n=>{o.name=(n||t.name).slice(0,28);banner('OUVERTURE',o.name,'good');G.persist();draw();});}}}],'🏗️');return;}
  const t=G.OWNBIZ.find(x=>x.id===o.type),up=Math.round(t.cost*.7*o.level);row(b,o.name,`${t.name} · niveau ${o.level}/5 · ${euro(t.income*(1+(o.level-1)*.6))} toutes les 4 min`,[o.level<5?{t:'Améliorer '+euro(up),off:S().money<up,run:()=>{if(pay(up))o.level++;}}:null],'🏪');},
 basket:b=>row(b,'Concours de tirs','Mise 10 € · 3 paniers : 25 € · 5 paniers : 70 €',[{t:'Jouer',run:()=>{if(pay(10))basketGame();}}],'🏀'),
 dart:b=>row(b,'Partie de fléchettes','Mise 20 € · 60 points : 35 € · 120 points : 90 €',[{t:'Jouer',run:()=>{if(pay(20))dartGame();}}],'🎯'),
 kart:b=>row(b,'Course de karting','3 tours. Mise 30 €. Sous 23 s : 120 € · sous 28 s : 45 €. Record : '+(S().best.kart?S().best.kart.toFixed(1)+' s':'aucun'),[{t:'Démarrer',run:()=>{if(ST().busy())return toast('Termine d\'abord ta mission');if(GM().P.car)return toast('Descends d\'abord');if(pay(30))startKart();}}],'🏎️'),
 taxi:b=>jobRow(b,'taxi'),pizza:b=>jobRow(b,'pizza'),zip:b=>jobRow(b,'colis'),contrebande:b=>{jobRow(b,'discret');jobRow(b,'volauto');},
 qg:b=>{note(b,'Ton équipe : '+(S().gang||'sans nom'));row(b,'Nom du gang','Visible par tes amis en ligne',[{t:'Choisir',run:()=>ask('Nom de ton gang ?',S().gang||'Les Vingt Balles').then(n=>{if(n){S().gang=n.slice(0,24);G.persist();G.net&&G.net.gang();draw();}})}],'🚩');row(b,'Jouer avec des amis','Crée ou rejoins un groupe',[{t:'Ouvrir',run:()=>G.net.panel()}],'👥');jobRow(b,'bagarre');missionsDuo(b);}
};
function jobRow(b,id){const j=ST().JOBS[id];row(b,j.name,j.legit?'Boulot réglo':'Boulot pas très réglo : mieux payé, plus risqué',[{t:'Accepter',off:ST().busy(),run:()=>{close();ST().startJob(id);}}],j.icon);}
/* missions à deux : lancées d'ici ou du salon ; celui qui lance prend le premier rôle */
function missionsDuo(b){for(const m of ST().TEAM.filter(m=>m.duo))row(b,m.title,`${m.desc} ${euro(m.reward*1.2)} par joueur.`,[{t:'Lancer',off:ST().busy(),run:()=>{close();ST().startTeam(m.id);}}],'👥');}
const hasPanel=id=>!!PANELS[id];
function openPlace(id){const p=PL()[id];G.audio.play('door');panel(p.icon+' '+p.name,PANELS[id]);}
function equip(id){S().weapon=id;GM().me.setWeapon(id);G.persist();}

/* ---------- téléphone ---------- */
const APPS=[['obj','🎯','Objectif'],['msg','💬','Messages'],['jobs','💼','Boulots'],['defi','🏆','Défis'],['biz','🤫','Affaires'],['map','🗺️','Carte'],['bank','🏦','Banque'],['immo','🏘️','Biens'],['gar','🚗','Garage'],['rec','🚨','Casier'],['net','👥','Amis'],['emo','🕺','Gestes'],['set','⚙️','Réglages']];
const EMOTES=[['wave','👋','Saluer'],['dance','💃','Danser'],['cheer','🙌','Fêter ça'],['cross','😎','Poser'],['sitfloor','🧘','S\'asseoir'],['pushup','💪','Pompes']];
const TILES={defi:'#c2603a',obj:'#b9801c',msg:'#2c8f63',jobs:'#8c5b3a',map:'#356fc0',bank:'#23775a',immo:'#a94c37',gar:'#56617a',rec:'#b23a3a',net:'#6553c4',biz:'#3d6b45',emo:'#a84470',set:'#434b5e'};
function phone(){click();panel('📱 Téléphone',b=>{const g=el('div','apps');for(const[id,ic,n]of APPS){const x=el('button','app',`<i>${IC().of(ic)}</i>${n}`);if(TILES[id])x.style.setProperty('--tile',TILES[id]);x.onclick=()=>{click();app(id);};g.appendChild(x);}b.appendChild(g);if(G.net.active()&&G.net.players.size)note(b,'👥 À plusieurs, le jeu continue pendant que tu regardes ton téléphone.');
 note(b,`Santé ${Math.round(GM().P.hp)} · ${euro(S().money)} · Dette ${euro(S().debt)} · 🪙 ${S().secrets.filter(x=>x[0]==='p').length}/20 · secrets ${S().secrets.filter(x=>x[0]!=='p').length}/3`);},'phone');}
const back=b=>{const x=el('button','btn alt back',IC().svg('left')+' Téléphone');x.onclick=phone;b.appendChild(x);};
function app(id){if(id==='net')return G.net.panel();if(id==='map')return bigMap();
 const R={
 emo:b=>{const g=el('div','apps');for(const[e,ic,n]of EMOTES){const x=el('button','app',`<i>${IC().of(ic)}</i>${n}`);x.onclick=()=>{click();close();GM().emote(e);};g.appendChild(x);}b.appendChild(g);note(b,'Bouge ou saute pour arrêter. Tes amis te voient aussi.');},
 obj:b=>{const c=ST().cur,m=ST().nextMain();if(c){row(b,c.m.title,ST().partenaire()&&c.s[c.role.toLowerCase()]||c.s.text,[{t:'Abandonner',alt:1,run:()=>{ST().abort();objective('','');}}],'🎯');}else if(m){const P=ST().PEOPLE[m.giver];row(b,`Chapitre ${m.ch} · ${ST().CHAPTERS[m.ch]}`,`${m.title} : va voir ${P.name}`,[{t:'GPS',run:()=>{ST().setWaypoint(null);close();}}],'📖');}else note(b,'Histoire terminée. La ville est à toi : regarde les « Défis ».');
   note(b,`Progression : ${S().story}/${ST().MAIN.length} missions d'histoire · ${S().jobs} boulots réussis · Quartier ${S().rep} · Milieu ${S().milieu||0}`);},
 msg:b=>{const m=ST().nextMain();for(const id in ST().PEOPLE){const p=ST().PEOPLE[id];if(!p.at)continue;const has=m&&m.giver===id&&!ST().cur;
   const r=row(b,p.name,has?'❗ « '+m.intro[0].text+' »':p.role,[has?{t:'Accepter',run:()=>{close();ST().start(m);}}:null,{t:'GPS',alt:1,run:()=>{const n=PL()[p.at];ST().setWaypoint([n.x,n.z]);close();}}]);const i=el('img','av');i.src=portrait(p.look);r.prepend(i);}},
 jobs:b=>{note(b,'Les petits boulots paient tout de suite et se refont à volonté.');for(const id in ST().JOBS)jobRow(b,id);note(b,'Missions à deux (ou en solo, en faisant les deux rôles). À deux : crée la partie dans « Amis ».');missionsDuo(b);},
 defi:b=>G.defis.render(b),
 bank:b=>{row(b,'Solde',ST().income()?`+ ${euro(ST().income())} toutes les 4 min`:'Aucun revenu passif pour le moment',[],'💶');b.lastChild.querySelector('b').textContent=euro(S().money);
   if(ST().rappelDette())note(b,'📅 '+ST().rappelDette()+'. En retard : pénalité, puis Varga se sert sur tes paies.');
   row(b,'Dette envers M. Varga',S().debt?euro(S().debt):'Réglée. Libre.',S().debt?[100,500,S().debt].map((n,i)=>({t:i===2?'Tout':euro(n),alt:i<2,off:S().money<Math.min(n,S().debt),run:()=>{const a=Math.min(n,S().debt);if(pay(a)){S().debt-=a;if(!S().debt){banner('DETTE REMBOURSÉE','Varga devra trouver un autre moyen de te tenir','good');S().rep+=5;}}}})):[],'📉');},
 immo:b=>{note(b,'Achète sur place (voir la carte). Les loyers et recettes tombent toutes les 4 minutes.');for(const h of G.HOMES){const o=S().homes[h.id];row(b,h.name,o?(o.rented?'Loué : '+euro(h.rent):'Tu y habites'):'À vendre : '+euro(h.price),[{t:'GPS',alt:1,run:()=>{const p=PL()[h.place];ST().setWaypoint([p.x,p.z]);close();}},o?{t:o.rented?'Reprendre':'Louer',run:()=>{o.rented=!o.rented;}}:null],'🏠');}
   for(const s of G.SHOPS)row(b,s.name,S().shops[s.id]?'À toi : '+euro(s.income):'À vendre : '+euro(s.price),[{t:'GPS',alt:1,run:()=>{const p=PL()[s.place];ST().setWaypoint([p.x,p.z]);close();}}],'💼');
   row(b,S().own?S().own.name:'Ton propre commerce',S().own?'Niveau '+S().own.level:'Terrain à vendre du côté de Lémenc',[{t:'GPS',alt:1,run:()=>{const p=PL().lot;ST().setWaypoint([p.x,p.z]);close();}}],'🏗️');},
 gar:b=>{if(!S().veh.length)note(b,'Aucun véhicule à toi. Va à la concession ou à la marina. Le scooter de Zo est devant chez elle.');for(const id of S().veh){const v=G.veh(id);row(b,v.brand+' '+v.name,Math.round(v.vmax*3.6)+' km/h',[{t:'Faire livrer',run:()=>deliverVeh(id)}],v.type==='boat'?'⛵':'🚗');}},
 rec:b=>{const w=GM().state.wanted;row(b,w?'Recherché : '+'★'.repeat(w):'Pas recherché',w?'Éloigne-toi et reste hors de vue des policiers':'Profites-en',[],'🚨');const k=Object.keys(S().record);if(!k.length)note(b,'Casier vierge.');for(const i of k)row(b,i,'× '+S().record[i],[],'📁');},
 set:b=>G.mobile.settings(b),
 biz:b=>G.labo.app(b)
 };
 panel(APPS.find(a=>a[0]===id)[2],b=>{if(document.body.classList.contains('playing'))back(b);R[id](b);},'phone');}
function bigMap(){panel('Carte',b=>{back(b);note(b,'Touche la carte pour placer un GPS.');const c=el('canvas','bigmap');const s=Math.round(Math.max(190,Math.min(innerWidth*.8,innerHeight-185)));c.width=c.height=800;c.style.width=c.style.height=s+'px';const g=c.getContext('2d');g.drawImage(W().mapImage(),0,0,800,800);const k=800/W().SIZE,P=GM().P;
  for(const id in PL()){const p=PL()[id];g.fillStyle='rgba(14,17,24,.85)';g.beginPath();g.arc(p.x*k,p.z*k,13,0,7);g.fill();IC().draw(g,p.icon,p.x*k,p.z*k,17,'#f6f3ea',2.4);}
  const goal=ST().goal();if(goal){g.strokeStyle='#ffd166';g.lineWidth=4;const r=W().route(P.x,P.z,goal[0],goal[1]);g.beginPath();g.moveTo(P.x*k,P.z*k);r.forEach(n=>g.lineTo(n.x*k,n.z*k));g.stroke();}
  g.fillStyle='#fff';g.strokeStyle='#e8313f';g.lineWidth=4;g.beginPath();g.arc(P.x*k,P.z*k,8,0,7);g.fill();g.stroke();
  c.onclick=e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W().SIZE,z=(e.clientY-r.top)/r.height*W().SIZE;ST().setWaypoint([x,z]);toast('📍 GPS placé');close();};b.appendChild(c);},'phone wide');}

/* ---------- mini-jeux ---------- */
function mini2d(title,setup){close();releaseAll();const wrap=$('#mg');show('#mg',true);GM().state.paused=!(G.net&&G.net.active());const c=$('#mgc'),g=c.getContext('2d');c.width=640;c.height=360;let raf=0,alive=true;
 const end=(msg,gain)=>{alive=false;cancelAnimationFrame(raf);if(gain){S().money+=gain;G.audio.play('win');}else G.audio.play('lose');G.persist();banner(title,msg,gain?'good':'bad');setTimeout(()=>{show('#mg',false);GM().state.paused=false;c.onpointerdown=c.onpointerup=c.onpointermove=null;},900);};
 const at=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)/r.width*640,(e.clientY-r.top)/r.height*360];};
 const step=setup(g,c,end,at);$('#mgx').onclick=()=>end('Abandon',0);let last=performance.now();
 const loop=t=>{if(!alive)return;const dt=Math.min(.033,(t-last)/1000);last=t;step(dt);raf=requestAnimationFrame(loop);};raf=requestAnimationFrame(loop);}
function basketGame(){mini2d('Basket',(g,c,end,at)=>{let shots=5,score=0,ball=null,drag=null,cur=null;const hoop={x:500,y:130};const reset=()=>{ball={x:90+Math.random()*90,y:290,vx:0,vy:0,fly:false,prev:290};};reset();
 c.onpointerdown=e=>{if(!ball.fly){drag=at(e);cur=drag;}};c.onpointermove=e=>{if(drag)cur=at(e);};c.onpointerup=e=>{if(!drag)return;const p=at(e),dx=p[0]-drag[0],dy=p[1]-drag[1];drag=null;if(dy>-25)return;ball.vx=dx*3.1;ball.vy=dy*3.1;ball.fly=true;G.audio.play('jump');};
 return dt=>{if(ball.fly){ball.prev=ball.y;ball.vy+=900*dt;ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
   for(const rx of[hoop.x-34,hoop.x+34]){const d=Math.hypot(ball.x-rx,ball.y-hoop.y);if(d<19){const nx=(ball.x-rx)/d,ny=(ball.y-hoop.y)/d,v=ball.vx*nx+ball.vy*ny;if(v<0){ball.vx-=1.6*v*nx;ball.vy-=1.6*v*ny;}}}
   if(ball.x>556&&ball.y<170&&ball.y>40&&ball.vx>0){ball.vx*=-.6;ball.x=556;}
   let over=false;if(!ball.scored&&ball.prev<hoop.y&&ball.y>=hoop.y&&Math.abs(ball.x-hoop.x)<26){score++;ball.scored=true;G.audio.play('cash');}
   if(ball.y>390||ball.x>680||ball.x<-40)over=true;if(over){shots--;if(!shots)return end(`${score}/5 paniers`,score>=5?70:score>=3?25:0);reset();}}
  const gr=g.createLinearGradient(0,0,0,360);gr.addColorStop(0,'#2a1f55');gr.addColorStop(1,'#ff8f6b');g.fillStyle=gr;g.fillRect(0,0,640,360);g.fillStyle='#b8572b';g.fillRect(0,316,640,44);
  g.fillStyle='#4b5266';g.fillRect(578,100,10,216);g.fillStyle='#fff';g.fillRect(566,50,12,120);g.strokeStyle='#ff6a14';g.lineWidth=6;g.beginPath();g.moveTo(hoop.x-34,hoop.y);g.lineTo(hoop.x+34,hoop.y);g.lineTo(566,hoop.y);g.stroke();
  g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=1;for(let i=0;i<=6;i++){g.beginPath();g.moveTo(hoop.x-34+i*11.3,hoop.y);g.lineTo(hoop.x-20+i*6.6,hoop.y+40);g.stroke();}
  g.fillStyle='#ff8a1f';g.beginPath();g.arc(ball.x,ball.y,15,0,7);g.fill();g.strokeStyle='#7a3b0c';g.lineWidth=2;g.beginPath();g.arc(ball.x,ball.y,15,0,7);g.moveTo(ball.x-15,ball.y);g.lineTo(ball.x+15,ball.y);g.stroke();
  if(drag){g.strokeStyle='#fff';g.lineWidth=3;g.setLineDash([6,8]);g.beginPath();let x=ball.x,y=ball.y,vx=(cur[0]-drag[0])*3.1,vy=(cur[1]-drag[1])*3.1;g.moveTo(x,y);for(let i=0;i<9;i++){vy+=900*.05;x+=vx*.05;y+=vy*.05;g.lineTo(x,y);}g.stroke();g.setLineDash([]);}
  g.fillStyle='#fff';g.font='bold 22px Barlow,system-ui';g.textAlign='left';g.fillText(`Paniers ${score} · Ballons ${shots}`,16,30);g.font='14px Barlow,system-ui';g.fillText('Glisse vers le haut et lâche pour tirer',16,52);};});}
function dartGame(){mini2d('Fléchettes',(g,c,end,at)=>{const NUM=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5],cx=320,cy=185,R=140;let t=Math.random()*9,n=3,total=0,hits=[],last='';
 const aim=()=>[cx+Math.sin(t*1.7)*95+Math.sin(t*4.3)*22,cy+Math.cos(t*2.3)*80+Math.sin(t*5.1)*18];
 const score=(x,y)=>{const d=Math.hypot(x-cx,y-cy)/R;if(d>1)return 0;if(d<.07)return 50;if(d<.15)return 25;const a=(Math.atan2(x-cx,-(y-cy))+6.283+Math.PI/20)%6.283,v=NUM[Math.floor(a/(Math.PI/10))%20];return d>.92?v*2:d>.55&&d<.65?v*3:v;};
 c.onpointerdown=()=>{if(!n)return;const[x,y]=aim(),hx=x+(Math.random()-.5)*12,hy=y+(Math.random()-.5)*12,s=score(hx,hy);hits.push([hx,hy]);total+=s;last='+'+s;n--;G.audio.play('punch');if(!n)setTimeout(()=>end(total+' points',total>=120?90:total>=60?35:0),700);};
 return dt=>{t+=dt;g.fillStyle='#241a3f';g.fillRect(0,0,640,360);for(let i=0;i<20;i++){const a0=i*Math.PI/10-Math.PI/20-Math.PI/2;for(const[r0,r1,cols]of[[.15,.55,['#15131c','#eee3c8']],[.55,.65,['#e8313f','#19b37a']],[.65,.92,['#15131c','#eee3c8']],[.92,1,['#e8313f','#19b37a']]]){g.fillStyle=cols[i%2];g.beginPath();g.arc(cx,cy,r1*R,a0,a0+Math.PI/10);g.arc(cx,cy,r0*R,a0+Math.PI/10,a0,true);g.fill();}
    g.fillStyle='#fff';g.font='13px Barlow,system-ui';g.textAlign='center';g.textBaseline='middle';const am=i*Math.PI/10-Math.PI/2;g.fillText(NUM[i],cx+Math.cos(am)*(R+14),cy+Math.sin(am)*(R+14));}
  g.fillStyle='#19b37a';g.beginPath();g.arc(cx,cy,R*.15,0,7);g.fill();g.fillStyle='#e8313f';g.beginPath();g.arc(cx,cy,R*.07,0,7);g.fill();
  for(const[x,y]of hits){g.fillStyle='#ffd166';g.beginPath();g.arc(x,y,5,0,7);g.fill();}
  if(n){const[x,y]=aim();g.strokeStyle='#23e6ff';g.lineWidth=3;g.beginPath();g.arc(x,y,13,0,7);g.moveTo(x-20,y);g.lineTo(x+20,y);g.moveTo(x,y-20);g.lineTo(x,y+20);g.stroke();}
  g.fillStyle='#fff';g.font='bold 22px Barlow,system-ui';g.textAlign='left';g.fillText(`Score ${total}  ${last}`,16,30);for(let i=0;i<n;i++)IC().draw(g,'dart',28+i*30,54,24,'#ffc23d',2.4);g.font='14px Barlow,system-ui';g.fillText('Touche quand le viseur est bien placé',16,340);};});}
function startKart(){close();const k=PL().kart,t=k.track,c=GM().addCar({id:'kart',brand:'Turbo',name:'Kart',type:'kart',vmax:19,acc:13,turn:3,color:'#ff2fa0'},t.cx,t.cz-t.rz,-Math.PI/2,{owned:false,kind:'parked'});c.free=true;c.mission=true;
 GM().enterCar(c);GM().cam.yaw=c.ang;kart={c,cp:1,lap:0,t:-3,ret:[k.x,k.z]};banner('KARTING','3 tours. Suis la balise jaune !','good');}
function kartTick(dt){if(!kart)return;const t=PL().kart.track,c=kart.c;if(GM().P.car!==c)return endKart(false);kart.t+=dt;if(kart.t<0){c.vx=c.vz=0;c.x=t.cx;c.z=t.cz-t.rz;objective(String(Math.ceil(-kart.t)),'Départ dans');return;}
 const a=-Math.PI/2-kart.cp*Math.PI/2,px=t.cx+Math.cos(a)*t.rx,pz=t.cz+Math.sin(a)*t.rz;ST().setWaypoint([px,pz]);
 if(dist(c.x,c.z,px,pz)<9){kart.cp++;G.audio.play('pop');if(kart.cp>4){kart.cp=1;kart.lap++;if(kart.lap>=3)return endKart(true);}}
 if(dist(c.x,c.z,t.cx,t.cz)>60)return endKart(false);objective(`Tour ${kart.lap+1}/3 · ${kart.t.toFixed(1)} s`,'Karting');}
function endKart(ok){const k=kart;kart=null;ST().setWaypoint(null);objective('','');if(GM().P.car===k.c)GM().exitCar(true);GM().removeCar(k.c);GM().tp(k.ret[0],k.ret[1]);
 if(!ok){banner('KARTING','Course abandonnée','bad');return;}const s=k.t,best=!S().best.kart||s<S().best.kart;if(best)S().best.kart=s;const gain=s<23?120:s<28?45:0;S().money+=gain;G.persist();G.audio.play(gain?'win':'lose');banner('ARRIVÉE',`${s.toFixed(1)} s${best?' · record !':''}${gain?' · +'+euro(gain):''}`,gain?'good':'bad');}

/* ---------- commandes ---------- */
const stick={id:null,x:0,y:0},keys={},TILT={v:0,deg:0,got:false,state:'unknown'};
function screenAngle(){const a=screen.orientation&&typeof screen.orientation.angle==='number'?screen.orientation.angle:(window.orientation||0);return(a+360)%360;}
function tiltFrom(dx,dy){const a=screenAngle();let sx=a===90?-dy:a===270?dy:a===180?-dx:dx,sy=a===90?dx:a===270?-dx:a===180?-dy:dy;if(sy<-.35){sx=-sx;sy=-sy;}
 TILT.deg=Math.atan2(-sx,Math.max(sy,.5))*180/Math.PI;const deg=TILT.deg-(S().tiltZero||0),m=Math.max(0,Math.abs(deg)-2.5);TILT.v+=(Math.sign(deg)*Math.min(1,m*(S().steerSens||1)/27)-TILT.v)*.4;TILT.got=true;}
let gotOrient=false;
addEventListener('deviceorientation',e=>{if(e.beta==null||e.gamma==null)return;gotOrient=true;const b=e.beta*Math.PI/180,g=e.gamma*Math.PI/180;tiltFrom(-Math.cos(b)*Math.sin(g),Math.sin(b));});
addEventListener('devicemotion',e=>{const g=e.accelerationIncludingGravity;if(gotOrient||!g||g.x==null||g.y==null)return;const n=Math.hypot(g.x,g.y,g.z||0);if(n>4)tiltFrom(g.x/n,g.y/n);});
function askTilt(force){const D=window.DeviceOrientationEvent;/* la demande de l'iPhone n'arrive qu'après le choix de l'inclinaison */if(!force&&S().steer!=='tilt')return;if(!isTouch||TILT.state!=='unknown'||!D||typeof D.requestPermission!=='function')return;TILT.state='asking';D.requestPermission().then(r=>TILT.state=r==='granted'?'granted':'denied').catch(()=>TILT.state='unknown');}
const tilting=()=>isTouch&&S().steer==='tilt'&&TILT.got&&TILT.state!=='denied';
function releaseAll(){const i=GM().input;i.mx=i.my=i.gas=i.brake=i.left=i.right=0;i.jump=i.attack=false;i.held={};stick.id=null;$('#knob').style.transform='';document.querySelectorAll('.on-press').forEach(e=>e.classList.remove('on-press'));}
function hold(sel,down,up){const e=$(sel);let ids=new Set();e.addEventListener('pointerdown',ev=>{ev.preventDefault();ids.add(ev.pointerId);e.setPointerCapture(ev.pointerId);e.classList.add('on-press');down();});
 const end=ev=>{if(!ids.delete(ev.pointerId))return;if(!ids.size){e.classList.remove('on-press');up&&up();}};e.addEventListener('pointerup',end);e.addEventListener('pointercancel',end);
 /* pas de « clic fantôme » sur ce qui apparaît sous le doigt quand le bouton disparaît (porte d'un local) */
 e.addEventListener('touchend',ev=>ev.preventDefault(),{passive:false});}
function bind(){const I=GM().input;
 const zone=$('#stickZone'),base=$('#stick'),knob=$('#knob');
 const move=ev=>{const dx=ev.clientX-stick.x,dy=ev.clientY-stick.y,d=Math.hypot(dx,dy),R=innerHeight>=600?70:55,k=d>R?R/d:1;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;I.mx=clamp(dx/R,-1,1);I.my=clamp(dy/R,-1,1);};
 zone.addEventListener('pointerdown',ev=>{ev.preventDefault();stick.id=ev.pointerId;zone.setPointerCapture(ev.pointerId);stick.x=ev.clientX;stick.y=ev.clientY;base.style.left=ev.clientX+'px';base.style.top=ev.clientY+'px';base.classList.add('live');});
 zone.addEventListener('pointermove',ev=>{if(ev.pointerId===stick.id)move(ev);});
 const up=ev=>{if(ev.pointerId!==stick.id)return;stick.id=null;I.mx=I.my=0;knob.style.transform='';base.classList.remove('live');base.style.left=base.style.top='';};zone.addEventListener('pointerup',up);zone.addEventListener('pointercancel',up);
 hold('#bJump',()=>I.jump=true);hold('#bDodge',()=>I.dodge=true);hold('#bHit',()=>I.held.attack=true,()=>I.held.attack=false);hold('#bGas',()=>I.gas=1,()=>I.gas=0);hold('#bBrake',()=>I.brake=1,()=>I.brake=0);hold('#bL',()=>I.left=1,()=>I.left=0);hold('#bR',()=>I.right=1,()=>I.right=0);hold('#bHorn',()=>G.audio.play('horn'));
 /* le gros bouton : sur téléphone il fait ce que son libellé annonce (action, sauter, frapper, descendre) */
 hold('#bAct',()=>{askTilt();if(ctx0){ctx0.run();return;}if(!isTouch)return;if(mainKind==='jump')I.jump=true;else if(mainKind==='attack')I.held.attack=true;else if(mainKind==='exit')G.mobile.tryExit();},()=>{if(mainKind==='attack')I.held.attack=false;});
 $('#bExit').addEventListener('pointerdown',e=>{e.preventDefault();G.mobile.tryExit();});
 $('#bPhone').onclick=()=>{askTilt();phone();};$('#bPause').onclick=()=>G.menu.pause();$('#money').onclick=()=>app('bank');$('#mini').onclick=()=>bigMap();$('#pclose').onclick=()=>{click();close();};
 $('#bWeap').onclick=nextWeapon;
 /* caméra : glisser sur le décor */
 const cv=renderer.domElement,pts=new Map();cv.addEventListener('pointerdown',e=>{if(document.pointerLockElement)return;pts.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId);});
 cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p||document.pointerLockElement)return;const c=GM().cam,k=S().camSens||1;c.yaw=wrap(c.yaw-(e.clientX-p[0])*.0065*k);c.pitch=clamp(c.pitch+(e.clientY-p[1])*.004*k*(S().invertY?-1:1),-.15,1.15);c.drag=0;pts.set(e.pointerId,[e.clientX,e.clientY]);});
 const end=e=>pts.delete(e.pointerId);cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
 addEventListener('keydown',e=>{const tag=e.target.tagName;if(tag==='INPUT'||tag==='TEXTAREA')return;keys[e.code]=true;if(e.repeat)return;const on=document.body.classList.contains('playing');
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();G.menu.escape();return;}
  if(e.key==='?'||e.code==='F1'){e.preventDefault();G.pc.toggleHelp();return;}
  if(dialogBusy){if(e.code==='Enter'||e.code==='Space'){e.preventDefault();$('#dlg').click();}return;}
  if(!on||G.mobile.covered())return;
  if(e.code==='Space')I.jump=true;if(e.code==='KeyC')I.dodge=true;if(e.code==='KeyF'||e.code==='KeyK')I.attack=true;if(e.code==='KeyE')act();if(e.code==='KeyT')phone();if(e.code==='KeyM'||e.key==='m'||e.key==='M')bigMap();if(e.code==='KeyR')nextWeapon();if(e.code==='KeyH')G.audio.play('horn');});
 addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false;releaseAll();});
 addEventListener('contextmenu',e=>e.preventDefault());}
let kb=false;
function act(){if(ctx0)ctx0.run();else if(GM().P.car||GM().P.ride)G.mobile.tryExit();}
function nextWeapon(){const w=S().weapons,i=w.indexOf(S().weapon);if(w.length<2)return;equip(w[(i+1)%w.length]);G.audio.play('equip');toast(G.weapon(S().weapon).icon+' '+G.weapon(S().weapon).name);}
function readInput(){const I=GM().input,k=G.mobile.covered()?{}:keys,x=((k.KeyD||k.ArrowRight)?1:0)-((k.KeyA||k.KeyQ||k.ArrowLeft)?1:0),y=((k.KeyS||k.ArrowDown)?1:0)-((k.KeyW||k.KeyZ||k.ArrowUp)?1:0);
 const pd=G.mobile.pad;
 if(x||y){kb=true;const s=k.ShiftLeft||k.ShiftRight?.6:1;I.mx=x*s;I.my=y*s;}else if(pd.x||pd.y){kb=true;I.mx=pd.x;I.my=pd.y;}else if(kb){kb=false;I.mx=I.my=0;}
 if(GM().P.car){const gas=I.gas||((k.KeyW||k.KeyZ||k.ArrowUp)?1:0)||pd.gas,br=I.brake||((k.KeyS||k.ArrowDown)?1:0)||pd.brake;I.gasK=gas;I.brakeK=br;
  const target=x||(I.right-I.left)||pd.x||(tilting()?TILT.v:0);I.steer+=(target-I.steer)*.25;}
 else if(pd.gas>.5&&!G.mobile.covered())I.attack=true;
 G.pc.aim();}

/* ---------- HUD ---------- */
function drawMini(){const s=220,g=mctx,P=GM().P,c=GM().cam,map=W().mapImage(),zoom=(P.car?1.05:1.5)*s/220;
 g.clearRect(0,0,s,s);g.save();g.beginPath();g.arc(s/2,s/2,s/2,0,7);g.clip();g.fillStyle='#1d5f8f';g.fillRect(0,0,s,s);g.translate(s/2,s/2);g.rotate(c.yaw-Math.PI);g.scale(zoom,zoom);g.translate(-P.x,-P.z);g.drawImage(map,0,0,W().SIZE,W().SIZE);
 const gs=GM().state;if(gs.wanted){const Z=gs.zone,on=(gs.clock*2|0)%2;g.fillStyle=gs.mode==='chase'?'rgba(255,45,80,.34)':on?'rgba(60,120,255,.3)':'rgba(255,60,90,.25)';g.beginPath();g.arc(Z.x,Z.z,Z.r,0,7);g.fill();g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=3/zoom;g.stroke();}
 const goal=ST().goal();if(goal){routeT-=.1;if(routeT<=0){routeT=1;routePts=W().route(P.x,P.z,goal[0],goal[1]);}if(routePts&&dist(P.x,P.z,goal[0],goal[1])>25){g.strokeStyle='#ffd166';g.lineWidth=5/zoom*1.4;g.lineJoin='round';g.beginPath();g.moveTo(P.x,P.z);routePts.forEach((n,i)=>{if(i||dist(n.x,n.z,P.x,P.z)>12)g.lineTo(n.x,n.z);});g.stroke();}}
 const dot=(x,z,col,r)=>{g.fillStyle=col;g.beginPath();g.arc(x,z,r/zoom,0,7);g.fill();};
 for(const n of GM().peds){if(n.role==='enemy'&&n.state!=='down')dot(n.x,n.z,'#ff3b5c',5);else if(n.role==='cop')dot(n.x,n.z,'#3b8bff',5);}
 for(const k of GM().cars){if(k.kind==='police')dot(k.x,k.z,(GM().state.clock*3|0)%2?'#3b8bff':'#ff3b5c',7);else if(k.owned&&k!==P.car)dot(k.x,k.z,'#23e6ff',5);else if(k.kind==='mission')dot(k.x,k.z,'#19e38a',7);}
 G.net&&G.net.each(p=>dot(p.x,p.z,'#ff4fa3',6));
 if(goal){const d=dist(P.x,P.z,goal[0],goal[1]),lim=(s/2-12)/zoom;let gx=goal[0],gz=goal[1];if(d>lim){gx=P.x+(gx-P.x)/d*lim;gz=P.z+(gz-P.z)/d*lim;}dot(gx,gz,'#ffd166',8);}
 g.restore();
 /* le nord tourne avec la carte */
 {const a=c.yaw-Math.PI,nx=s/2+Math.sin(a)*(s/2-14),ny=s/2-Math.cos(a)*(s/2-14);g.fillStyle='rgba(14,17,24,.85)';g.beginPath();g.arc(nx,ny,11,0,7);g.fill();g.fillStyle='#f6f3ea';g.font='800 15px "Barlow Cond",system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('N',nx,ny+1);}
 g.save();g.translate(s/2,s/2);g.rotate(c.yaw-P.ang);g.fillStyle='#fff';g.strokeStyle='#0e1118';g.lineWidth=3;g.beginPath();g.moveTo(0,-11);g.lineTo(8,9);g.lineTo(0,4);g.lineTo(-8,9);g.closePath();g.fill();g.stroke();g.restore();}
const WICON={poings:'fist',batte:'bat',taser:'bolt',pistolet:'pistol',pompe:'blast'};
const vu={};const poser=(sel,html)=>{if(vu[sel]!==html){vu[sel]=html;$(sel).innerHTML=html;}};
let argent=null,laboIcones=false;
/* les boutons de la Combine sont créés à la première visite d'un local : on les habille alors */
function habillerCombine(){const b=$('#lbar');if(!b)return;laboIcones=true;IC().convert($('#lExit'));IC().convert($('#lEdit'));IC().convert(b);new MutationObserver(()=>IC().convert(b)).observe(b,{childList:true,subtree:true});}
function hudArgent(){const m=Math.round(S().money);if(m===argent)return;const e=$('#money');e.textContent=euro(m);if(argent!==null&&document.body.classList.contains('playing')){const d=$('#delta'),n=m-argent;d.textContent=(n>0?'+':'−')+euro(Math.abs(n));d.className=n<0?'moins':'';e.classList.remove('bump');void d.offsetWidth;d.classList.add('on');e.classList.add('bump');}argent=m;}
function tick(dt){if(!laboIcones)habillerCombine();readInput();shakeV=Math.max(0,shakeV-dt*1.5);if(!GM().state.paused&&!G.mobile.stopped)kartTick(dt);G.mobile.tick(dt);
 hudT-=dt;if(hudT>0)return;hudT=.1;const gm=GM(),P=gm.P,car=P.car,st=gm.state,bord=!!(car||P.ride);
 hudArgent();$('#hp i').style.width=Math.max(0,P.hp)+'%';$('#hp').classList.toggle('low',P.hp<35);
 poser('#stars',st.wanted?[0,1,2,3,4].map(i=>i<st.wanted?IC().svg('star'):IC().svg('starLine','vide')).join(''):'');$('#stars').classList.toggle('hid',!!st.wanted&&st.mode!=='chase');
 const chase=st.mode==='chase',left=Math.ceil((gm.searchTime()-st.unseen)/(dist(P.x,P.z,st.zone.x,st.zone.z)>st.zone.r?2:1));show('#wstate',!!st.wanted);$('#wstate').classList.toggle('chase',chase);if(st.wanted)poser('#wstate',IC().rich(chase?'👁️ Repéré':st.detect>.15?'❗ Ils t\'aperçoivent':!st.onSite&&dist(P.x,P.z,st.zone.x,st.zone.z)<=st.zone.r?'🚓 Police : cache-toi':`🔍 Reste caché : ${Math.max(1,left)} s`));
 const h=Math.floor(st.time),m=Math.floor(st.time%1*6)*10;poser('#clock',IC().svg(({clair:W().night>.5?'moon':'sun',nuages:'cloud',pluie:'rain',brume:'fog'})[W().weather]||'sun')+` ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')} · ${esc(W().DNAME[W().district(P.x,P.z)]||'')}`);
 const but=ST().goal(),em=$('#obj em');if(em){const d=but?dist(P.x,P.z,but[0],but[1]):0,t=d>8?(d<1000?Math.round(d/5)*5+' m':(d/1000).toFixed(1).replace('.',',')+' km'):'';if(em.textContent!==t)em.textContent=t;}
 const amis=G.net.code?G.net.players.size:0;show('#group',!!amis);if(amis)poser('#group',IC().svg('people')+' '+(amis+1)+' dans le groupe');
 const acts=ST().context();ctx0=acts.find(a=>a.label!=='Descendre'||!bord)||null;
 const w=G.weapon(S().weapon),wic=IC().svg(WICON[w.id]||'fist');poser('#bWeap',`${wic}<b>${esc(w.name)}</b>${S().weapons.length>1?'<kbd>R</kbd>':''}`);show('#bWeap',!bord&&(S().weapons.length>1||!isTouch));
 const foe=gm.peds.some(n=>n.state!=='down'&&(n.role==='enemy'||n.role==='cop'&&st.wanted)&&dist(n.x,n.z,P.x,P.z)<30),close=gm.peds.some(n=>n.state!=='down'&&n.role!=='story'&&dist(n.x,n.z,P.x,P.z)<3);
 const nage=W().isWater(P.x,P.z)&&P.y<-.2,jic=IC().svg(nage?'swim':'jump');
 /* téléphone : un gros bouton contextuel, au plus un petit à côté ; ordinateur : inchangé */
 let main=ctx0&&{icon:IC().of(ctx0.icon),label:ctx0.label},sec=null;mainKind=null;
 if(isTouch){const dedans=!!(G.labo&&G.labo.inside),pres=gm.peds.some(n=>n.state!=='down'&&(n.role==='enemy'||n.role==='cop'&&st.wanted)&&dist(n.x,n.z,P.x,P.z)<7);
  if(bord){if(main)sec='#bExit';else{main={icon:IC().svg('door'),label:'Descendre'};mainKind='exit';}}
  else if(!dedans){const frappe=(pres||!w.melee)&&!nage;
   if(!main){if(frappe){main={icon:wic,label:w.melee?'Frapper':w.stun?'Taser':'Tirer'};mainKind='attack';}else{main={icon:jic,label:nage?'Nager':'Sauter'};mainKind='jump';}}
   if(mainKind==='attack')sec=foe?'#bDodge':'#bJump';else if(pres||close)sec='#bHit';else if(ctx0)sec='#bJump';}}
 else{sec=bord?'#bExit':null;show('#bJump',!bord);show('#bDodge',!bord&&foe);show('#bHit',!bord&&(foe||close||!w.melee));}
 show('#bAct',!!main);if(main)poser('#bAct',`<i>${main.icon}</i><span>${IC().rich(main.label)}</span><kbd>E</kbd>`);
 if(isTouch)for(const s of['#bJump','#bHit','#bDodge'])show(s,s===sec);
 poser('#bJump',jic+(isTouch?`<small>${nage?'Nager':'Sauter'}</small>`:''));poser('#bHit',wic+(isTouch?'<small>Frapper</small>':''));poser('#bDodge',IC().svg('shield')+(isTouch?'<small>Esquive</small>':''));
 show('#stickZone',!bord);show('#stick',!bord);show('#bExit',sec==='#bExit');
 for(const s of['#bGas','#bBrake'])show(s,!!car);show('#speed',bord);show('#bHorn',!!car&&!isTouch&&car.def.type!=='kart');document.body.classList.toggle('driving',!!car);document.body.classList.toggle('tilt',!!car&&tilting());$('#bExit').classList.remove('dis');show('#bL',!!car&&!tilting());show('#bR',!!car&&!tilting());
 if(bord)poser('#speed',`<b>${Math.round(Math.abs(car?car.speed:P.speed)*3.6)}</b> km/h`);
 G.pc.hud(!!car);drawMini();}

function fullscreen(){const d=document.documentElement,f=d.requestFullscreen||d.webkitRequestFullscreen;if(!f)return;try{const p=f.call(d);if(p&&p.then)p.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})).catch(()=>{});}catch(e){}}

/* ---------- le haut : sa forme (dont la veste en cuir : veste « cut 2 » en matière « pat 2 ») ---------- */
const HAUTS=['Tee-shirt','Sweat à capuche','Veste','Veste en cuir'];
const estCuir=l=>(l.cut|0)===2&&(l.pat|0)===2;
const hautDe=l=>estCuir(l)?3:l.cut|0;
const mettreHaut=(l,i)=>{i=(i+4)%4;const etait=estCuir(l);l.cut=i===3?2:i;if(i===3)l.pat=2;else if(etait)l.pat=0;};
/* ---------- création du héros ---------- */
function creator(done){creating=true;const l=Object.assign({},G.chars.DEF,S().look||G.chars.DEF);S().look=l;GM().makeMe();document.body.classList.add('creating');show('#creator',true);
 const body=$('#cbody');const render=()=>{const sc=body.scrollTop;body.innerHTML='';const seg=el('div','seg');for(const[v,n]of[['f','Fille'],['m','Garçon']]){const b=el('button','btn'+(l.g===v?'':' alt'),n);b.onclick=()=>{l.g=v;click();GM().makeMe();render();};seg.appendChild(b);}body.appendChild(seg);
  for(const[k,label]of[['skin','Peau'],['hair','Coupe'],['hairC','Cheveux'],['cut','Style du haut'],['top','Haut'],['pants','Bas'],['shoes','Chaussures'],['acc','Accessoire']]){
   if(k==='cut'){const r=el('div','crow',`<span>${label}</span>`),sw=el('div','pick'),a=el('button','btn alt',IC().svg('left')),z=el('button','btn alt',IC().svg('right'));a.setAttribute('aria-label',label+' précédent');z.setAttribute('aria-label',label+' suivant');const va=d=>()=>{mettreHaut(l,hautDe(l)+d);click();GM().makeMe();render();};a.onclick=va(-1);z.onclick=va(1);sw.append(a,el('b','',HAUTS[hautDe(l)]),z);r.appendChild(sw);body.appendChild(r);continue;}
   /* en cuir, la couleur du haut est celle du cuir */
   if(k==='top'&&estCuir(l)){const r=el('div','crow','<span>Cuir</span>'),sw=el('div','sw');G.CUIRS.forEach((c,i)=>{const b=el('button',(l.cuirC!=null?l.cuirC:l.top+l.pants)%4===i?'sel':'');b.style.background=c;b.setAttribute('aria-label','Cuir '+(i+1));b.onclick=()=>{l.cuirC=i;click();GM().makeMe();render();};sw.appendChild(b);});r.appendChild(sw);body.appendChild(r);continue;}
   const list=G.LOOK[k],r=el('div','crow',`<span>${label}</span>`);
   if(typeof list[0]==='string'&&list[0][0]==='#'){const sw=el('div','sw');list.forEach((c,i)=>{const b=el('button',l[k]===i?'sel':'');b.style.background=c;b.setAttribute('aria-label',label+' '+(i+1));b.onclick=()=>{l[k]=i;click();GM().makeMe();render();};sw.appendChild(b);});r.appendChild(sw);}
   else{const sw=el('div','pick');const a=el('button','btn alt',IC().svg('left')),z=el('button','btn alt',IC().svg('right'));a.setAttribute('aria-label',label+' précédent');z.setAttribute('aria-label',label+' suivant');a.onclick=()=>{l[k]=(l[k]+list.length-1)%list.length;click();GM().makeMe();render();};z.onclick=()=>{l[k]=(l[k]+1)%list.length;click();GM().makeMe();render();};sw.append(a,el('b','',list[l[k]]),z);r.appendChild(sw);}body.appendChild(r);}body.scrollTop=sc;more();};
 const more=()=>$('#cmore').classList.toggle('hid',body.scrollHeight-body.scrollTop-body.clientHeight<12);body.onscroll=more;$('#cmore').onclick=()=>body.scrollBy({top:body.clientHeight*.8,behavior:'smooth'});
 render();requestAnimationFrame(more);$('#cname').value=S().name||'';
 $('#crand').onclick=()=>{Object.assign(l,G.chars.random(),{g:l.g,cuirC:null});click();GM().makeMe();render();};
 $('#cgo').onclick=()=>{S().name=$('#cname').value.trim().slice(0,14)||(l.g==='f'?'Lina':'Sacha');creating=false;show('#creator',false);document.body.classList.remove('creating');askTilt();G.persist();done();};}

function init(r){renderer=r;mini=$('#mini');mctx=mini.getContext('2d');mctx.scale(mini.width/220,mini.height/220);IC().hydrate(document);bind();G.pc.init(r);}
function setTouch(v){isTouch=!!v;}
return{appel,act,setTouch,get busyDialog(){return!!dialogBusy},bigMap,nextWeapon,tilt:TILT,get panelOpen(){return!!panelRender},get speaker(){return speaker},ask,init,tick,toast,banner,objective,progress,flash,shake,shakeAmt:()=>shakeV,dialog,panel,close,row,note,hasPanel,openPlace,phone,app,creator,portrait,fullscreen,askTilt,releaseAll,equip,
 get creating(){return creating},get isTouch(){return isTouch}};
})();
