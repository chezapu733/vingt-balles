/* Histoire, missions, boulots, argent, secrets */
'use strict';
G.story=(()=>{
const T=THREE,W=()=>G.world,GM=()=>G.game,S=()=>G.save,ui=()=>G.ui,PL=()=>G.world.PLACES;
const look=o=>Object.assign({g:'f',skin:1,hair:0,hairC:0,top:0,pants:0,shoes:0,acc:0,outfit:''},o);
const PEOPLE={
 zo:{name:'Zo',role:'Meilleure amie, zéro limite',at:'chezzo',look:look({g:'f',skin:2,hair:6,hairC:6,top:4,pants:2,shoes:2})},
 malik:{name:'Malik',role:'Mécano et pilote',at:'qg',look:look({g:'m',skin:4,hair:5,hairC:0,outfit:'work',shoes:1})},
 yuki:{name:'Yuki',role:'Hackeuse de l\'arcade',at:'arcade',look:look({g:'f',skin:0,hair:1,hairC:7,top:6,pants:2,acc:4,shoes:0})},
 lou:{name:'Mamie Lou',role:'Épicière. Sait tout.',at:'epicerie',look:look({g:'f',skin:1,hair:3,hairC:5,top:8,pants:4,acc:1})},
 varga:{name:'M. Varga',role:'Ton créancier',at:'banque',look:look({g:'m',skin:0,hair:0,hairC:0,outfit:'suit',acc:1})},
 rico:{name:'Rico',role:'Chef des Scorpions',at:'entrepot',look:look({g:'m',skin:2,hair:4,hairC:4,top:1,pants:2,acc:1})},
 nox:{name:'Capitaine Nox',role:'Contrebande en tout genre',at:'contrebande',look:look({g:'m',skin:3,hair:2,hairC:5,top:0,pants:3,acc:3})},
 kross:{name:'Vera Kross',role:'La femme en haut de la tour',at:'kross',look:look({g:'f',skin:0,hair:3,hairC:3,outfit:'suit'})},
 moi:{name:'Toi',look:null}
};
const L=(who,text)=>({who,text});
const MENACE=()=>S().flags.end;

/* ---------- missions principales ---------- */
const MAIN=[
 {id:'arrivee',ch:1,title:'Vingt balles',giver:'zo',reward:40,
  intro:[L('zo','Te voilà ! Alors, cette grande arrivée ? T\'as combien sur toi ?'),L('moi','Vingt euros. Et une dette de cinq mille.'),L('zo','Cinq mille ?! Ok. Ici on a une règle : on accepte TOUS les boulots.'),L('zo','Mamie Lou a un colis qui attend. Va le chercher à l\'épicerie. Ta carte est dans ton téléphone.')],
  steps:[{t:'talk',at:'epicerie',who:'lou',text:'Va voir Mamie Lou à l\'épicerie',lines:[L('lou','Ah, l\'amie de Zo. Enfin, amie… elle me doit onze yaourts.'),L('lou','Porte ça au studio de la rue Basse. Ne le secoue pas. Il mord.')]},
   {t:'go',at:'studio',text:'Livre le colis au studio rue Basse'}],
  outro:[L('zo','Premier boulot, premier billet. Passe voir Slice City, ils cherchent quelqu\'un.')]},
 {id:'pizza1',ch:1,title:'Chaud devant',giver:'zo',reward:90,
  intro:[L('zo','Slice City. Trois pizzas, un scooter, un chrono. Tu peux garder le mien, l\'orange devant chez moi.')],
  steps:[{t:'go',at:'pizza',text:'Récupère les pizzas chez Slice City'},{t:'go',at:'chezzo',text:'Livraison 1 : chez Zo (elle a commandé, évidemment)',time:80,lend:'zig'},{t:'go',at:'hopital',text:'Livraison 2 : l\'hôpital',time:80},{t:'go',at:'police',text:'Livraison 3 : le commissariat. Reste calme.',time:75}],
  outro:[L('zo','Livrer les flics avec mon scooter sans assurance. Je suis fière.'),L('zo','Malik veut te voir au QG. Il a un « petit problème à plumes ».')]},
 {id:'poulet',ch:1,title:'Bernard s\'est échappé',giver:'malik',reward:150,
  intro:[L('malik','Bernard. Poulet de compétition. Trois fois champion du quartier.'),L('malik','Il s\'est barré avec ma clé de douze. Attrape-le, il traîne près du terrain de basket.')],
  steps:[{t:'chicken',at:'basket',text:'Attrape Bernard le poulet'},{t:'go',at:'qg',text:'Ramène Bernard au QG'}],
  outro:[L('malik','Mon champion ! Pour ça, je te bidouille tes moteurs. Tout ce que tu conduis ira plus vite.')],done:()=>{S().flags.tuning=1;}},
 {id:'varga1',ch:2,title:'Des nouvelles de Varga',giver:'varga',reward:400,
  intro:[L('varga','Bonjour. Cinq mille euros. Je passe prendre des nouvelles de mon argent.'),L('varga','Je peux être patient, si vous me rendez service. Un certain Sami quitte la banque en voiture. Suivez-le. Discrètement.')],
  steps:[{t:'follow',from:[520,540],to:[940,960],text:'File la voiture verte sans te faire repérer (ni la perdre)'},
   {t:'talk',at:null,who:'moi',text:'Prends la photo',lines:[L('moi','Sami descend… il remet une clé USB à quelqu\'un. Clic. J\'ai la photo.'),L('moi','Sami m\'a vu. Il a l\'air terrifié, pas dangereux. Je fais quoi ?')],choice:{key:'varga',options:[{label:'Donner la photo à Varga',val:'give'},{label:'Prévenir Sami et mentir à Varga',val:'warn'}]}}],
  outro:()=>S().flags.varga==='give'?[L('varga','Excellent. Vous voyez, quand vous voulez. Voici pour vous.'),L('lou','Sami ? Il n\'est pas rentré ce soir. Fais attention à qui tu rends service.')]:[L('varga','Une photo floue ? Décevant.'),L('lou','Sami est passé. Il dit merci. Il dit aussi : « Varga travaille pour la Tour ». Garde ça en tête.')],
  done:()=>{if(S().flags.varga==='warn')S().rep+=2;else{S().money+=200;S().rep-=1;}}},
 {id:'filature2',ch:2,title:'Les Scorpions',giver:'malik',reward:500,
  intro:[L('malik','Les Scorpions ont tagué le QG. Et volé ma cafetière. Ça, c\'est la guerre.'),L('malik','Passe à l\'armurerie si tu veux une batte, sinon tes poings feront l\'affaire. Ils sont dans la zone industrielle.')],
  steps:[{t:'fight',at:[1150,420],n:3,text:'Mets les Scorpions au tapis'},{t:'pick',items:[[1150,424]],text:'Récupère la cafetière',icon:'☕'},{t:'talk',at:null,who:'rico',text:'Rico veut parler',lines:[L('rico','Pas mal. Vraiment pas mal. Bosse avec nous : meilleures paies, moins de questions.'),L('moi','Et mes potes ?'),L('rico','Tes potes te rapportent des cafetières. Moi je te rapporte du cash.')],choice:{key:'gang',options:[{label:'Rester avec l\'équipe',val:'crew'},{label:'Travailler aussi pour les Scorpions',val:'scorp'}]}}],
  outro:()=>S().flags.gang==='scorp'?[L('rico','Sage décision. Prime de bienvenue.'),L('zo','…T\'as signé avec les mecs à la cafetière ?')]:[L('zo','Je savais que tu nous lâcherais pas. On devrait se donner un nom. Et passe voir le capitaine Nox au port.')],
  done:()=>{if(S().flags.gang==='scorp')S().money+=600;else S().rep+=2;}},
 {id:'bateau',ch:3,title:'Caisses sans étiquette',giver:'nox',reward:900,need:1000,
  intro:[L('nox','Trois caisses flottent au large. Elles sont tombées… d\'un bateau. Pas le mien. Si on demande.'),L('nox','Prends le Têtard amarré au quai et rapporte-les. La garde côtière n\'a pas d\'humour.')],
  steps:[{t:'pick',items:[[1520,1060],[1555,1180],[1525,1310]],text:'Repêche les 3 caisses (en bateau)',icon:'📦'},{t:'heat',n:2,text:'La police arrive !'},{t:'escape',text:'Sème la police'},{t:'go',at:'contrebande',text:'Livre au Ponton 13'}],
  outro:[L('nox','T\'as le pied marin. Et la conscience légère. J\'adore. Yuki a entendu des trucs sur Varga, va la voir.')]},
 {id:'espion',ch:3,title:'Les oreilles de Yuki',giver:'yuki',reward:1100,
  intro:[L('yuki','Varga, c\'est pas un usurier. C\'est un recruteur. Il choisit des gens endettés et il les fait travailler pour Kross.'),L('yuki','Pose mon micro devant la tour. Trois vigiles. S\'ils te voient, c\'est fini.')],
  steps:[{t:'spy',at:'kross',guards:3,time:9,text:'Pose le micro à la Tour Kross sans être vu'}],
  outro:[L('yuki','Ça marche… « Le projet Vitrine : racheter tout le Quartier et le raser. » Ils veulent raser chez nous.'),L('zo','Ok. Là, c\'est plus drôle. Il nous faut du fric et des preuves. J\'ai une idée. Très mauvaise. Viens au QG.')]},
 {id:'casse',ch:4,title:'Le casse de l\'Éclat',giver:'zo',reward:6000,
  intro:[L('zo','La bijouterie Éclat. Elle appartient à Kross. Leurs diamants paient les bulldozers.'),L('zo','Un vrai plan : repérage, déguisement, voiture de fuite, puis on frappe de nuit ou de jour, comme tu le sens.'),L('zo','Fais le repérage d\'abord.')],
  steps:[{t:'spy',at:'bijou',guards:2,time:7,text:'Repérage : observe la bijouterie sans te faire voir'},
   {t:'talk',at:'armurerie',who:'moi',text:'Achète les déguisements à l\'armurerie (300 €)',cost:300,lines:[L('moi','Deux cagoules, une combinaison et une fausse moustache. Pour le moral.')],choice:{key:'heist',options:[{label:'Plan discret : déguisé en livreur',val:'soft'},{label:'Plan musclé : masques et fracas',val:'loud'}]}},
   {t:'park',at:[870,660],text:'Gare un véhicule de fuite dans la rue derrière la bijouterie, puis descends'},
   {t:'hold',at:'bijou',time:6,text:'Vide les vitrines',disguise:true},
   {t:'heat',n:3,soft:2,text:'ALARME ! Cours à la voiture !'},{t:'escape',text:'Sème la police'},{t:'go',at:'qg',text:'Rentre au QG avec le butin'}],
  outro:[L('malik','J\'ai jamais vu autant de cailloux brillants. Bernard non plus.'),L('yuki','Et dans le coffre : les plans signés de Vera Kross. On la tient.')]},
 {id:'traitre',ch:5,title:'Le traître',giver:'yuki',reward:2500,
  intro:[L('yuki','Quelqu\'un a vendu le QG. Varga a chargé nos preuves dans sa voiture et il file vers le port.'),L('yuki','Rattrape-le. Percute-le autant qu\'il faut.')],
  steps:[{t:'chase',from:[660,420],hits:5,text:'Rattrape Varga et percute sa voiture'},{t:'talk',at:null,who:'varga',text:'Fais parler Varga',lines:[L('varga','Stop, stop ! Elle me tient aussi. Ma dette est plus grosse que la vôtre.'),L('varga','La vôtre est effacée. Tenez, le dossier. Laissez-moi partir.')]}],
  outro:[L('zo','Ta dette est effacée. ENFIN. Il reste une chose : la Tour.')],done:()=>{S().debt=0;}},
 {id:'final',ch:5,title:'La Tour Kross',giver:'zo',reward:15000,
  intro:[L('zo','Ce soir on finit ça. Ses gardes sont armés. Équipe-toi, mange un truc, et rejoins-moi devant la tour.')],
  steps:[{t:'fight',at:'kross',n:5,gun:true,text:'Neutralise la sécurité de la Tour Kross'},{t:'hold',at:'kross',time:5,text:'Force le serveur central'},
   {t:'talk',at:null,who:'kross',text:'Face à Vera Kross',lines:[L('kross','Vous êtes arrivé avec vingt euros. Je peux vous en faire gagner vingt millions.'),L('kross','Ou vous publiez, vous restez fauché, et une autre Kross arrivera dans un an.'),L('moi','…')],choice:{key:'end',options:[{label:'Tout publier : sauver le Quartier',val:'expose'},{label:'Accepter l\'argent et prendre sa place',val:'take'}]}},
   {t:'heat',n:4,text:'La sécurité privée et la police débarquent'},{t:'escape',text:'Disparais'}],
  outro:()=>S().flags.end==='expose'?[L('lou','Tu passes à la télé, mon enfant. Le Quartier reste debout.'),L('zo','On est fauchés mais on est des héros. Demain, on livre des pizzas ?'),L('moi','FIN. Merci d\'avoir joué. La ville reste ouverte.')]:[L('kross','Bienvenue au sommet.'),L('zo','Le penthouse est joli. Mais t\'as vu ? Mamie Lou a fermé boutique.'),L('moi','FIN. Merci d\'avoir joué. La ville est à toi.')],
  done:()=>{if(S().flags.end==='take')S().money+=80000;else S().rep+=10;}}
];
const CHAPTERS=['','Arrivée','La dette','Eaux troubles','Le casse','La Tour'];
const nextMain=()=>MAIN[S().story]||null;
const chapter=()=>{const m=nextMain();return m?m.ch:6;};
const UNLOCK={scooter:1,car:1,moto:1,boat:1};
const VEH_CH={zig:1,glisse:1,puce:1,cargo:2,tanto:2,ampere:2,tetard:2,bison:3,fauve:4,comete:4,eclair:4,raijin:5};

/* ---------- boulots répétables ---------- */
function spot(r){r=r||Math.random;for(let k=0;k<30;k++){const w=W(),i=Math.floor(r()*(w.XS.length-1)),j=Math.floor(r()*(w.ZS.length-1));const x=w.XS[i]+w.HALF+2+r()*(w.XS[i+1]-w.XS[i]-w.HALF*2-4),z=w.ZS[j]+w.HALF+2.2;if(!w.isWater(x,z))return[x,z];}return[400,700];}
const far=(from,min,r)=>{for(let k=0;k<40;k++){const s=spot(r);if(dist(s[0],s[1],from[0],from[1])>min)return s;}return spot(r);};
const pos=a=>typeof a==='string'?[PL()[a].x,PL()[a].z]:a;
const JOBS={
 taxi:{name:'Taxi',icon:'🚕',legit:true,need:'Il te faut une voiture',make(){const a=spot(),b=far(a,250);const pay=Math.round(20+dist(...a,...b)*.22);return{title:'Course en taxi',reward:pay,steps:[{t:'pickup',at:a,text:'Va chercher le client (en voiture, arrête-toi à côté)'},{t:'go',at:b,veh:true,drop:true,text:'Dépose le client',time:Math.round(30+dist(...a,...b)/11)}]};}},
 pizza:{name:'Livreur de pizzas',icon:'🍕',legit:true,make(){let p=pos('pizza');const steps=[{t:'go',at:'pizza',text:'Récupère la commande chez Slice City'}];let total=0;for(let i=0;i<3;i++){const n=far(p,120);const d=dist(...p,...n);total+=d;steps.push({t:'go',at:n,text:`Livraison ${i+1}/3`,time:Math.round(25+d/8),lend:i?null:'zig'});p=n;}return{title:'Tournée de pizzas',reward:Math.round(30+total*.14),steps};}},
 colis:{name:'Livreur Zip!',icon:'📦',legit:true,make(){let p=pos('zip');const steps=[{t:'go',at:'zip',text:'Prends les colis au dépôt Zip!'}];let total=0;for(let i=0;i<4;i++){const n=far(p,90);total+=dist(...p,...n);steps.push({t:'go',at:n,text:`Colis ${i+1}/4`});p=n;}return{title:'Tournée de colis',reward:Math.round(30+total*.13),steps};}},
 discret:{name:'Marchandise discrète',icon:'🕶️',make(){const b=far(pos('contrebande'),420);return{title:'Marchandise discrète',reward:Math.round(260+dist(...pos('contrebande'),...b)*.3),steps:[{t:'go',at:'contrebande',text:'Charge la marchandise au Ponton 13'},{t:'heat',n:2,text:'Quelqu\'un a parlé : la police te cherche'},{t:'go',at:b,text:'Livre le client sans te faire prendre'},{t:'escape',text:'Sème la police'}]};}},
 volauto:{name:'Voiture sur commande',icon:'🚘',make(){const a=far(pos('contrebande'),350),m=pick(['fauve','ampere','bison','raijin']);return{title:'Voiture sur commande',reward:{fauve:650,ampere:420,bison:500,raijin:950}[m],steps:[{t:'steal',at:a,car:m,guards:2,text:`Emprunte la ${G.veh(m).brand} ${G.veh(m).name} signalée`},{t:'go',at:'contrebande',veh:'mission',text:'Amène-la au Ponton 13 sans trop l\'abîmer'}]};}},
 filature:{name:'Filature privée',icon:'📸',make(){const a=pick([[380,420],[800,540],[1080,960],[520,1080]]),b=far(a,350);return{title:'Filature privée',reward:320,steps:[{t:'follow',from:a,to:b,text:'Suis la voiture verte à bonne distance'}]};}},
 bagarre:{name:'Contrat musclé',icon:'👊',make(){const a=pick([[1150,420],[1160,720],[1150,900],[120,1150],[780,1260]]);return{title:'Contrat musclé',reward:380,steps:[{t:'fight',at:a,n:4,gun:S().story>5&&Math.random()<.4,text:'Fais déguerpir la bande'}]};}},
 perruque:{name:'Urgence capillaire',icon:'💇',legit:true,make(){const c=spot();return{title:'La perruque du maire',reward:210,steps:[{t:'pick',items:[0,1,2,3,4].map(()=>[c[0]+(Math.random()-.5)*60,c[1]+Math.random()*4]),icon:'💇',text:'Le vent a dispersé les perruques du maire',time:60},{t:'go',at:'police',text:'Rapporte-les discrètement au commissariat',time:90}]};}}
};

/* un véhicule prêté quand l'étape serait impossible à pied */
function lend(id){const g=GM(),P=g.P,v=G.veh(id),w=W();if(P.car&&P.car.def.vmax>=v.vmax&&(v.type!=='car'||P.car.def.type==='car'))return;
 if(!P.car&&g.cars.some(c=>c.kind==='parked'&&(c.owned||c.free)&&c.def.vmax>=v.vmax&&(v.type!=='car'||c.def.type==='car')&&c.def.type!=='boat'&&dist(c.x,c.z,P.x,P.z)<25))return;
 const near=(a,q)=>a.reduce((b,k)=>Math.abs(k-q)<Math.abs(b-q)?k:b),rz=near(w.ZS,P.z),rx=near(w.XS,P.x);let x,z,a=Math.PI/2;
 if(Math.abs(rz-P.z)<Math.abs(rx-P.x)){x=clamp(P.x+4,w.XS[0],w.XS[w.XS.length-1]);z=rz+4.5;}else{x=rx+4.5;z=clamp(P.z+4,w.ZS[0],w.ZS[w.ZS.length-1]);a=0;}
 const c=g.addCar(id,x,z,a,{kind:'parked'});c.free=true;setTimeout(()=>ui().toast('🔑 Véhicule prêté juste à côté : '+v.brand+' '+v.name),900);}
/* ---------- moteur de mission ---------- */
let cur=null,beacon,arrow,chips=[],giverNpc={},eggs={},incomeT=240,nagT=600,honks=0;
const busy=()=>!!cur;
function cleanup(){if(!cur)return;ui().progress(0);if(cur.data&&cur.data.masked||cur.m.id==='casse'||cur.m.team)disguise(false);for(const e of cur.ents){if(e.kind==='car'){if(GM().P.car!==e.o)GM().removeCar(e.o);else{e.o.mission=false;e.o.kind='player';}}else if(e.kind==='ped')GM().removePed(e.o);else GM().scene.remove(e.o);}cur.ents=[];}
function fail(why){if(!cur)return;const m=cur.m;cleanup();cur=null;ui().banner('MISSION RATÉE',why,'bad');G.audio.play('lose');G.net&&G.net.missionEnd&&G.net.missionEnd(false);}
function abort(){if(cur){cleanup();cur=null;ui().toast('Mission abandonnée');}}
async function start(m,opt){const o=opt||{};if(cur){ui().toast('Termine d\'abord la mission en cours');return false;}
 if(m.need&&5000-S().debt<m.need&&S().debt>0){await ui().dialog([L('varga',`Avant d'aller plus loin, j'aimerais voir ${euro(m.need-(5000-S().debt))} de plus. Ouvrez votre banque sur votre téléphone.`)]);return false;}
 if(m.intro&&!o.skip)await ui().dialog(m.intro);
 cur={m,i:-1,ents:[],t:0,data:{}};advance(true);return true;}
function startJob(id,seedOpt){const J=JOBS[id];if(!J)return;if(cur){ui().toast('Termine d\'abord la mission en cours');return;}
 const m=J.make();m.job=id;cur={m,i:-1,ents:[],t:0,data:{}};ui().toast(J.icon+' Nouveau boulot : '+m.title);advance(true);}
function advance(first,remote){if(!cur)return;if(!first){G.audio.play('pop');ui().progress(0);}
 /* on retire les objets de l'étape précédente */
 cur.ents=cur.ents.filter(e=>{if(!e.step)return true;if(e.kind==='car'){if(GM().P.car!==e.o)GM().removeCar(e.o);}else if(e.kind==='ped')GM().removePed(e.o);else GM().scene.remove(e.o);return false;});
 cur.i++;if(!remote&&!first&&cur.m.team&&G.net&&G.net.missionStep)G.net.missionStep(cur.i,cur.m.id);
 const s=cur.m.steps[cur.i];if(!s){finish();return;}
 cur.t=s.t==='go'||s.t==='pick'?s.time||0:0;cur.data={};cur.s=s;ui().objective(s.text,cur.m.title);setup(s);}
async function finish(){const m=cur.m;cleanup();cur=null;ui().objective('','');let reward=m.reward||0;if(m.job&&S().flags.gang==='scorp'&&!JOBS[m.job].legit)reward=Math.round(reward*1.25);if(m.team)reward=Math.round(reward*1.2);
 S().money+=reward;S().jobs++;if(!m.job&&!m.team){S().story++;if(m.done)m.done();}
 G.audio.play('win');GM().celebrate();ui().banner('MISSION RÉUSSIE','+ '+euro(reward),'good');G.persist();G.net&&G.net.missionEnd&&G.net.missionEnd(true);
 if(m.outro){await ui().dialog(typeof m.outro==='function'?m.outro():m.outro);}
 refreshGivers();const nx=nextMain();if(!m.job&&nx){setTimeout(()=>{G.audio.play('ring');ui().toast(`📱 ${PEOPLE[nx.giver].name} a un truc pour toi`);},3500);}}

function addEnt(kind,o,step){cur.ents.push({kind,o,step});return o;}
function prop(x,z,icon,y){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.font='88px system-ui';g.textAlign='center';g.textBaseline='middle';g.shadowColor='#ffd166';g.shadowBlur=24;g.fillText(icon,64,70);
 const sp=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));sp.scale.set(1.5,1.5,1);sp.position.set(x,y||1.1,z);GM().scene.add(sp);return sp;}
function setup(s){const p=s.at?pos(s.at):null;
 if(s.lend)lend(s.lend);if(s.t==='follow')lend('zig');if(s.t==='chase')lend('ampere');if(s.t==='pickup')lend('ampere');
 if(s.t==='pick'){cur.data.items=s.items.map(([x,z])=>({x,z,sp:addEnt('obj',prop(x,z,s.icon||'📦',W().isWater(x,z)?-.2:1.1),true),got:false}));}
 else if(s.t==='chicken'){const n=GM().addPed(p[0]+6,p[1]-6,{look:G.chars.random(),state:'run',speed:6.1,role:'story'});n.ch.group.visible=false;n.home={x:p[0],z:p[1]-6};n.keep=true;addEnt('ped',n,true);const b=chickenMesh();addEnt('obj',b,true);cur.data={n,b};}
 else if(s.t==='follow'){const r=W().route(s.from[0],s.from[1],s.to[0],s.to[1]);r.pop();const c=GM().addCar('ampere',r[0].x,r[0].z,0,{kind:'mission',color:'#19b37a'});c.mission=true;const ch=G.chars.make(G.chars.random());GM().seat(c,ch);addEnt('car',c,true);cur.data={c,path:r.slice(1),lost:0,near:0,sus:0};}
 else if(s.t==='chase'){const n=W().nodes[W().nearestNode(s.from[0],s.from[1])];const c=GM().addCar('fauve',n.x,n.z,0,{kind:'mission',color:'#20222c'});c.mission=true;const ch=G.chars.make(PEOPLE.varga.look);GM().seat(c,ch);addEnt('car',c,true);cur.data={c,path:[],hits:0,from:W().nearestNode(s.from[0],s.from[1]),lost:0};c.flee=true;}
 else if(s.t==='fight'){const list=[];for(let i=0;i<s.n;i++){const a=i/s.n*6.283,x=p[0]+Math.cos(a)*5,z=p[1]+Math.sin(a)*5;const q={x,z};W().collide(q,.4,0);const n=GM().addPed(q.x,q.z,{role:'enemy',state:'stand',hp:s.gun?90:70,gun:!!s.gun&&i%2===0,speed:3.8+Math.random(),look:Object.assign(G.chars.random(),{top:s.gun?0:1,outfit:s.gun?'suit':'',acc:s.gun?1:3}),id:'m'+cur.i+'_'+i});n.keep=true;list.push(addEnt('ped',n,true));}cur.data.list=list;}
 else if(s.t==='spy'){const guards=[];for(let i=0;i<s.guards;i++){const n=GM().addPed(p[0]-10+i*10,p[1]+(i%2?6:3),{role:'story',state:'stand',look:Object.assign(G.chars.random(),{g:'m',outfit:'suit',acc:1})});n.keep=true;n.face=0;addEnt('ped',n,true);
   const cone=new T.Mesh(new T.CircleGeometry(11,16,-.5,1),new T.MeshBasicMaterial({color:0xff3050,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide}));cone.rotation.x=-Math.PI/2;GM().scene.add(cone);addEnt('obj',cone,true);guards.push({n,cone,base:(i*2.4)%6.28,phase:i*2});}cur.data={guards,prog:0};}
 else if(s.t==='steal'){const c=GM().addCar(s.car,p[0],p[1]+3,Math.PI/2,{kind:'parked'});c.mission=true;c.free=true;addEnt('car',c,false);cur.data.c=c;cur.missionCar=c;
   for(let i=0;i<(s.guards||0);i++){const n=GM().addPed(p[0]-4+i*8,p[1],{role:'enemy',state:'stand',hp:60,speed:4});n.aggro=11;n.keep=true;addEnt('ped',n,false);}}
 else if(s.t==='pickup'){const n=GM().addPed(p[0],p[1],{role:'story',state:'stand'});n.wants=true;n.face=0;n.keep=true;addEnt('ped',n,true);cur.data.n=n;}
 else if(s.t==='heat'){const n=s.soft&&S().flags.heist==='soft'?s.soft:s.n;GM().setWanted(0);GM().raise(n);ui().toast('🚨 '+s.text,'bad');const me=cur,i=cur.i;setTimeout(()=>{if(cur===me&&cur.i===i)advance();},300);}
 else if(s.t==='race'){}}
function chickenMesh(){const B=new (W().Builder)(),m=W().mtx,c=W().col;const sp=new T.SphereGeometry(.5,10,8),bx=new T.BoxGeometry(1,1,1);
 B.geo(sp,m(0,.45,0,.5,.46,.6),c('#ffffff'));B.geo(sp,m(0,.75,.24,.28,.3,.28),c('#ffffff'));B.geo(bx,m(0,.93,.24,.05,.12,.16),c('#e8313f'));B.geo(bx,m(0,.73,.42,.09,.07,.12),c('#ffb000'));B.geo(sp,m(0,.62,-.3,.16,.34,.2),c('#f2e6d0'));for(const s of[-1,1]){B.geo(bx,m(s*.1,.12,0,.05,.24,.05),c('#ffb000'));B.geo(sp,m(s*.11,.79,.34,.04,.04,.04),c('#111111'));B.geo(sp,m(s*.25,.46,-.02,.1,.26,.4),c('#e9e9e9'));}
 const k=new T.Mesh(B.build(),new T.MeshLambertMaterial({vertexColors:true}));GM().scene.add(k);return k;}
/* voitures pilotées par la mission */
function drive(c,dt){if(!cur||!cur.data||cur.data.c!==c)return;const d=cur.data,P=GM().P;let target=null,speed=0;
 if(c.flee){if(!d.path.length||dist(c.x,c.z,d.path[0].x,d.path[0].z)<9){const opts=W().adj[d.from];let best=opts[0],bs=-1;for(const n of opts){const s=dist(W().nodes[n].x,W().nodes[n].z,P.x,P.z)*(.6+Math.random()*.8);if(s>bs){bs=s;best=n;}}d.from=best;d.path=[W().nodes[best]];}
  target=d.path[0];const far_=dist(c.x,c.z,P.x,P.z);speed=far_>110?5:far_>60?11:19-d.hits*2;if(dist(c.x,c.z,target.x,target.z)<22)speed=Math.min(speed,9);}
 else{while(d.path.length&&dist(c.x,c.z,d.path[0].x,d.path[0].z)<8)d.path.shift();target=d.path[0];const far_=dist(c.x,c.z,P.x,P.z);speed=!target||d.started!==true?0:far_>60?6:11.5;if(far_<45)d.started=true;}
 if(!target){c.speed=0;return;}c.speed+=clamp(speed-c.speed,-20*dt,9*dt);GM().rail(c,target.x,target.z,c.speed,dt);}

function stepUpdate(dt){const s=cur.s,d=cur.data,P=GM().P,p=s.at?pos(s.at):null,w=W();
 if(cur.t>0){cur.t-=dt;if(cur.t<=0){fail('Trop tard !');return;}}
 const near=(x,z,r)=>dist(P.x,P.z,x,z)<r;
 if(s.t==='go'){const r=P.car?7:4;if(near(p[0],p[1],s.at==='contrebande'&&P.car?14:r)&&(!s.veh||P.car)&&Math.abs(P.speed)<(s.drop?2:40)){
   if(s.veh==='mission'&&P.car!==cur.missionCar)return;advance();}}
 else if(s.t==='talk'){if(!s.at){talkStep(s);}}
 else if(s.t==='pickup'){if(P.car&&P.car.def.type==='car'&&near(p[0],p[1],8)&&Math.abs(P.speed)<1.5){ui().toast('🧍 « '+pick(['Suivez cette mouette ! Non, je rigole.','Vite, j\'ai un mariage. Pas le mien.','Roulez doucement, je transporte un gâteau.','Au plus court, je paie au plus long.'])+' »');advance();}}
 else if(s.t==='pick'){let left=0;for(const it of d.items){if(it.got)continue;it.sp.position.y=(w.isWater(it.x,it.z)?-.2:1.1)+Math.sin(GM().state.clock*3+it.x)*.15;if(near(it.x,it.z,P.car?4.5:1.6)){it.got=true;it.sp.visible=false;G.audio.play('cash');}else left++;}if(!left)advance();else ui().objective(`${s.text} (${d.items.length-left}/${d.items.length})`,cur.m.title);}
 else if(s.t==='chicken'){const n=d.n;d.b.position.set(n.x,n.y+Math.abs(Math.sin(GM().state.clock*14))*.18,n.z);d.b.rotation.y=n.ang;if(near(n.x,n.z,1.5)){G.audio.play('pop');ui().toast('🐔 Attrapé ! Cot cot.');advance();}}
 else if(s.t==='follow'){const c=d.c,dd=dist(c.x,c.z,P.x,P.z);if(!d.started){ui().objective('Approche-toi de la voiture verte pour commencer',cur.m.title);return;}
   d.sus=clamp(d.sus+(dd<13?dt*26:-dt*14),0,100);d.lost=dd>75?d.lost+dt:0;ui().objective(`${s.text} · soupçon ${Math.round(d.sus)} %`,cur.m.title);
   if(d.sus>=100)return fail('Tu t\'es fait repérer');if(d.lost>7)return fail('Tu l\'as perdu');if(!d.path.length&&dd<60)advance();}
 else if(s.t==='chase'){const c=d.c,dd=dist(c.x,c.z,P.x,P.z);d.lost=dd>230?d.lost+dt:0;if(d.lost>14)return fail('Il s\'est volatilisé');ui().objective(`${s.text} (${d.hits}/${s.hits})`,cur.m.title);if(d.hits>=s.hits){c.speed=0;c.flee=false;d.path=[];advance();}}
 else if(s.t==='fight'){const left=d.list.filter(n=>n.state!=='down').length;ui().objective(`${s.text} (${left} restant${left>1?'s':''})`,cur.m.title);if(near(p[0],p[1],22))d.list.forEach(n=>{if(n.state==='stand')n.state='chase';});if(!left)advance();}
 else if(s.t==='spy'){let seen=false;for(const g of d.guards){const n=g.n;const a=g.base+Math.sin(GM().state.clock*.55+g.phase)*1.6;n.ang=a;n.face=a;n.ch.group.rotation.y=a;g.cone.position.set(n.x,n.y+.12,n.z);g.cone.rotation.z=a-Math.PI/2;
     const dd=dist(n.x,n.z,P.x,P.z);if(dd<11&&Math.abs(wrap(Math.atan2(P.x-n.x,P.z-n.z)-a))<.5&&w.clear(n.x,n.z,P.x,P.z,P.y+1.5))seen=true;if(dd<1.6)seen=true;}
   if(seen){d.alert=(d.alert||0)+dt;if(d.alert>.6)return fail('Un vigile t\'a repéré');}else d.alert=Math.max(0,(d.alert||0)-dt);
   if(near(p[0],p[1],3.2)&&!P.car){d.prog+=dt;ui().progress(d.prog/s.time,seen?'⚠️ Tu es vu !':'Ne bouge plus…');if(d.prog>=s.time){ui().progress(0);advance();}}else ui().progress(0);}
 else if(s.t==='hold'){if(near(p[0],p[1],3.5)&&!P.car){d.prog=(d.prog||0)+dt;ui().progress(d.prog/s.time,s.text);if(s.disguise&&!d.masked){d.masked=true;disguise(true);}if(d.prog>=s.time){ui().progress(0);G.crime(cur.m.id==='casse'?'Braquage':'Effraction');advance();}}else{d.prog=Math.max(0,(d.prog||0)-dt);ui().progress(0);}}
 else if(s.t==='park'){if(!P.car&&GM().cars.some(c=>c.def.type!=='boat'&&c.kind==='parked'&&dist(c.x,c.z,p[0],p[1])<10)){advance();}}
 else if(s.t==='steal'){if(P.car===d.c){GM().crime(12,'Vol de véhicule',false);advance();}}
 else if(s.t==='escape'){if(!GM().state.wanted){disguise(false);advance();}}
}
function disguise(on){const l=Object.assign({},S().look);if(on)l.outfit=S().flags.heist==='soft'?'work':'mask';S().tmpLook=on?l:null;const keep=S().look;S().look=l;GM().makeMe();S().look=keep;}
let talking=false;
async function talkStep(s){if(talking)return;talking=true;const me=cur,i=cur.i;
 const pickC=await ui().dialog(s.lines,s.choice&&s.choice.options.map(o=>o.label));
 if(cur===me&&cur.i===i){if(s.cost){if(S().money<s.cost){ui().toast('Pas assez d\'argent : il faut '+euro(s.cost));talking=false;return;}S().money-=s.cost;}
  if(s.choice){S().flags[s.choice.key]=s.choice.options[pickC||0].val;G.persist();}advance();}talking=false;}

function emit(ev,x){if(!cur){return;}const s=cur.s;
 if(ev==='fail')return fail(x);
 if(ev==='ram'&&s.t==='chase'&&x===cur.data.c){cur.data.hits++;ui().toast('💥 '+cur.data.hits+'/'+s.hits);}
 if(ev==='ko'&&s.t==='follow'){}
 if(ev==='sunk'&&cur.missionCar===x)fail('La voiture a coulé');}

/* ---------- personnages du monde ---------- */
function refreshGivers(){const m=nextMain();for(const id in giverNpc){giverNpc[id].wants=m&&m.giver===id;}}
function spawnPeople(){for(const id in PEOPLE){const p=PEOPLE[id];if(!p.at)continue;const pl=PL()[p.at],x=pl.x+(id==='zo'?-3:3),z=pl.z;const n=GM().addPed(x,z,{role:'story',state:'stand',look:p.look,name:p.name});n.keep=true;n.face=pl.south?0:Math.PI;n.pid=id;giverNpc[id]=n;}refreshGivers();}
const CHAT={zo:['On accepte tout. Sauf les lundis.','T\'as mangé ? Non ? Moi non plus.','Un jour on aura un immeuble à nous.'],malik:['Touche pas à la clé de douze.','Bernard s\'entraîne. Ne le regarde pas.','Un scooter, ça se respecte.'],yuki:['J\'ai piraté le distributeur. Il rend des compliments.','Il y a 20 puces dorées cachées en ville. J\'en cherche encore.','La nuit, regarde le ciel depuis le belvédère.'],lou:['Il paraît qu\'un canard géant flotte au large.','Onze yaourts, mon enfant. Onze.','Dors. Les affaires attendront.'],varga:['Les intérêts ne dorment jamais.','Votre banque est dans votre téléphone.'],rico:['Passe quand tu veux cogner.'],nox:['La mer garde les secrets. Et mes caisses.'],kross:['Vous n\'avez pas rendez-vous.']};

/* ---------- interactions proposées ---------- */
function context(){const P=GM().P,out=[];if(P.dead)return out;
 if(P.car){out.push({label:'Descendre',icon:'🚪',d:9,run:()=>GM().exitCar()});}
 else{
  for(const c of GM().cars){const d=dist(c.x,c.z,P.x,P.z);const reach=c.def.type==='boat'?5.5:c.v.len/2+1.6;if(d<reach&&P.y<1&&c!==(cur&&cur.data&&(cur.s.t==='follow'||cur.s.t==='chase')&&cur.data.c)&&Math.abs(c.speed)<4)out.push({label:c.owned||c.free?c.def.brand+' '+c.def.name:'Emprunter',icon:c.def.type==='boat'?'⛵':c.def.type==='car'?'🚗':'🛵',d:d-1,run:()=>GM().enterCar(c)});}
  for(const l of W().ladders){if(dist(l.x,l.z,P.x,P.z)<1.5&&P.y<1)out.push({label:'Grimper',icon:'🪜',d:.2,run:()=>{P.climb={phase:'up',x:l.x,z:l.z,top:l.top,tx:l.tx,tz:l.tz,t:0};P.ang=-Math.PI/2;}});
    else if(P.y>l.top-1&&dist(l.tx,l.tz,P.x,P.z)<2.6)out.push({label:'Descendre',icon:'🪜',d:.2,run:()=>{P.climb={phase:'down',x:l.x,z:l.z,top:l.top,t:0};P.y=l.top;P.ang=-Math.PI/2;}});}
  const m=nextMain();
  for(const id in giverNpc){const n=giverNpc[id],d=dist(n.x,n.z,P.x,P.z);if(d<3){const has=!cur&&m&&m.giver===id;out.push({label:has?'Mission : '+m.title:'Parler à '+PEOPLE[id].name,icon:has?'❗':'💬',d:d-2,run:()=>{if(has)start(m);else ui().dialog([L(id,pick(CHAT[id]||['…']))]);}});}}
  if(cur&&cur.s.t==='talk'&&cur.s.at){const p=pos(cur.s.at);if(dist(P.x,P.z,p[0],p[1])<5)out.push({label:'Parler',icon:'💬',d:-5,run:()=>talkStep(cur.s)});}
  for(const id in PL()){const pl=PL()[id];if(dist(P.x,P.z,pl.x,pl.z)<3.4&&P.y<1&&ui().hasPanel(id))out.push({label:pl.name,icon:pl.icon,d:1,run:()=>ui().openPlace(id)});}
 }
 return out.sort((a,b)=>a.d-b.d);}

/* ---------- objets cachés et secrets ---------- */
function setupSecrets(){const spots=[[660,104],[60,330],[52,1290],[1468,330],[700,1455],[330,1440],[1440,1450],[1080,750],[195,795],[1400,620],[250,126],[590,196]];
 const roofs=W().ladders.filter((l,i)=>i%5===2).slice(0,8).map(l=>[l.tx-1,l.tz+1,l.top]);
 [...spots,...roofs].forEach((s,i)=>{if(S().secrets.includes('p'+i))return;const sp=prop(s[0],s[1],'🪙',(s[2]||0)+1.1);sp.scale.set(1,1,1);chips.push({id:'p'+i,x:s[0],z:s[1],y:s[2]||0,sp});});
 /* canard géant */
 {const B=new (W().Builder)(),m=W().mtx,c=W().col,sp=new T.SphereGeometry(.5,16,12);B.geo(sp,m(0,2,0,11,7,13),c('#ffd91f'));B.geo(sp,m(0,7,3.5,6,6,6),c('#ffd91f'));B.geo(sp,m(0,6.4,6.8,3.4,1.3,3),c('#ff8a1f'));for(const s of[-1,1]){B.geo(sp,m(s*1.7,8,5.6,.9,1.1,.9),c('#14151c'));B.geo(sp,m(s*5,2.4,-.5,1.6,3.6,7),c('#ffc400'));}B.geo(sp,m(0,4,-6,3,4,3),c('#ffd91f'));
  eggs.duck=new T.Mesh(B.build(),new T.MeshLambertMaterial({vertexColors:true}));eggs.duck.position.set(760,-2,1570);GM().scene.add(eggs.duck);}
 /* soucoupe */
 {const B=new (W().Builder)(),m=W().mtx,c=W().col,sp=new T.SphereGeometry(.5,16,10);B.geo(sp,m(0,0,0,9,1.6,9),c('#c9d2e8'));B.geo(sp,m(0,.8,0,3.6,2.4,3.6),c('#7fffd4'));for(let i=0;i<8;i++)B.geo(sp,m(Math.cos(i*.785)*3.8,-.3,Math.sin(i*.785)*3.8,.6,.6,.6),c('#ff2fa0'));
  eggs.ufo=new T.Mesh(B.build(),new T.MeshBasicMaterial({vertexColors:true}));eggs.ufo.visible=false;GM().scene.add(eggs.ufo);
  eggs.beam=new T.Mesh(new T.CylinderGeometry(1,3.5,9,20,1,true),new T.MeshBasicMaterial({color:0x9affd8,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide}));eggs.beam.visible=false;GM().scene.add(eggs.beam);}}
function found(id,name,money){if(S().secrets.includes(id))return false;S().secrets.push(id);S().money+=money;G.audio.play('win');ui().banner('SECRET TROUVÉ',name+' · +'+euro(money),'good');G.persist();return true;}
function secretsUpdate(dt){const P=GM().P,t=GM().state.clock,time=GM().state.time;
 for(const c of chips){if(c.got)continue;c.sp.position.y=c.y+1.1+Math.sin(t*2.5+c.x)*.15;if(dist(P.x,P.z,c.x,c.z)<1.6&&Math.abs(P.y-c.y)<2){c.got=true;c.sp.visible=false;S().secrets.push(c.id);S().money+=60;const n=S().secrets.filter(x=>x[0]==='p').length;G.audio.play('cash');ui().toast(`🪙 Puce dorée ${n}/20 · +60 €`);if(n>=20){S().money+=5000;ui().banner('COLLECTION COMPLÈTE','+ 5 000 €','good');}G.persist();}}
 eggs.duck.position.y=-2+Math.sin(t*.8)*.35;eggs.duck.rotation.y=t*.08;if(dist(P.x,P.z,760,1570)<12)found('duck','Le Canard Suprême',300);
 const night=time<4||time>23;const u=eggs.ufo;u.visible=eggs.beam.visible=night&&!S().secrets.includes('ufo');if(u.visible){u.position.set(660+Math.sin(t*.4)*2,13+Math.sin(t*1.3),110);u.rotation.y=t;eggs.beam.position.set(u.position.x,8,110);if(dist(P.x,P.z,660,110)<3.5)found('ufo','Rencontre du troisième type',700);}
 if(W().isWater(P.x,P.z)&&dist(P.x,P.z,590,750)<6&&!P.car)found('note','Une bouteille sous le pont, avec 20 €. La tienne ?',20);}

/* ---------- argent ---------- */
function income(){let n=0;for(const h of G.HOMES){const o=S().homes[h.id];if(o&&o.rented)n+=h.rent;}for(const s of G.SHOPS)if(S().shops[s.id])n+=s.income;const o=S().own;if(o){const b=G.OWNBIZ.find(x=>x.id===o.type);if(b)n+=Math.round(b.income*(1+(o.level-1)*.6));}return n;}
function update(dt){if(!GM())return;
 incomeT-=dt;if(incomeT<=0){incomeT=240;const n=income();if(n){S().money+=n;G.audio.play('cash');ui().toast('🏦 Loyers et commerces : +'+euro(n));G.persist();}}
 nagT-=dt;if(nagT<=0){nagT=900;if(S().debt>0&&!cur){G.audio.play('ring');ui().toast('📱 Varga : « J\'espère que vous pensez à moi. »');}}
 if(cur)stepUpdate(dt);
 secretsUpdate(dt);updateBeacon(dt);}
function goal(){const P=GM().P;if(cur){const s=cur.s,d=cur.data;if(s.t==='chicken'&&d.n)return[d.n.x,d.n.z];if((s.t==='follow'||s.t==='chase')&&d.c)return[d.c.x,d.c.z];
  if(s.t==='pick'&&d.items){if(W().isWater(d.items[0].x,d.items[0].z)&&!(P.car&&P.car.def.type==='boat')){const bt=GM().cars.filter(c=>c.def.type==='boat').sort((a,b)=>dist(a.x,a.z,P.x,P.z)-dist(b.x,b.z,P.x,P.z))[0];if(bt)return[bt.x,bt.z];}const l=d.items.filter(i=>!i.got).sort((a,b)=>dist(a.x,a.z,P.x,P.z)-dist(b.x,b.z,P.x,P.z))[0];return l?[l.x,l.z]:null;}
  if(s.t==='escape'||s.t==='heat')return null;if(s.at)return pos(s.at);return null;}
 if(waypoint)return waypoint;const m=nextMain();return m?[giverNpc[m.giver].x,giverNpc[m.giver].z]:null;}
let waypoint=null;
function setWaypoint(p){waypoint=p;}
function updateBeacon(){if(!beacon){beacon=new T.Group();const c=new T.Mesh(new T.CylinderGeometry(1.1,1.1,60,16,1,true),new T.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide,fog:false}));c.position.y=30;beacon.add(c);
  arrow=new T.Mesh(new T.OctahedronGeometry(.45),new T.MeshBasicMaterial({color:0xffd166,fog:false}));beacon.add(arrow);GM().scene.add(beacon);}
 const g=goal(),P=GM().P;beacon.visible=!!g;if(!g)return;if(waypoint&&dist(P.x,P.z,waypoint[0],waypoint[1])<6)waypoint=null;const d=dist(P.x,P.z,g[0],g[1]);beacon.position.set(g[0],0,g[1]);beacon.children[0].visible=d>8;arrow.position.y=3+Math.sin(GM().state.clock*4)*.25;arrow.rotation.y+=.05;}

/* mission d'équipe : reçue ou lancée en ligne */
const TEAM=[
 {id:'t_entrepot',title:'Raid sur l\'entrepôt',reward:1200,steps:[{t:'go',at:'entrepot',text:'Regroupement à l\'Entrepôt 9'},{t:'fight',at:'entrepot',n:6,text:'Nettoyez l\'entrepôt'},{t:'hold',at:'entrepot',time:5,text:'Chargez la marchandise'},{t:'heat',n:3,text:'La police encercle la zone'},{t:'escape',text:'Semez la police'},{t:'go',at:'qg',text:'Retour au QG'}]},
 {id:'t_banque',title:'Le coup de la banque',reward:2600,steps:[{t:'go',at:'armurerie',text:'Équipement à l\'armurerie'},{t:'go',at:'banque',text:'Rendez-vous devant la banque'},{t:'hold',at:'banque',time:12,text:'Percez le coffre',disguise:true},{t:'heat',n:4,text:'Alarme générale !'},{t:'escape',text:'Semez la police'},{t:'go',at:'contrebande',text:'Planquez le butin au Ponton 13'}]},
 {id:'t_caisses',title:'Pêche en bande',reward:900,steps:[{t:'go',at:'marina',text:'Rendez-vous à la marina'},{t:'pick',items:[[1520,1000],[1560,1100],[1530,1220],[1570,1300],[1500,1380],[1300,1520]],text:'Repêchez les caisses',icon:'📦',time:240},{t:'go',at:'contrebande',text:'Livrez au Ponton 13'}]}
];
function startTeam(id,remote){const m=TEAM.find(x=>x.id===id);if(!m)return;if(cur){if(!remote){ui().toast('Termine d\'abord la mission en cours');return;}abort();}
 cur={m:Object.assign({team:true},m),i:-1,ents:[],t:0,data:{}};ui().banner('MISSION D\'ÉQUIPE',m.title,'good');advance(true);if(!remote&&G.net)G.net.team(id);}
function syncStep(i){if(!cur||!cur.m.team)return;while(cur&&cur.i<i)advance(false,true);}

function init(){spawnPeople();setupSecrets();const m=nextMain();ui().objective(m?`Va voir ${PEOPLE[m.giver].name} (❗)`:'Ville libre : ouvre ton téléphone',m?CHAPTERS[m.ch]:'Fin');}
return{init,update,emit,drive,context,start,startJob,startTeam,syncStep,abort,busy,goal,setWaypoint,refreshGivers,nextMain,chapter,income,found,
 PEOPLE,MAIN,JOBS,TEAM,CHAPTERS,VEH_CH,get cur(){return cur},hasPerk:k=>!!S().flags[k]||(k==='cardio'&&S().jobs>=25)};
})();
