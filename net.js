/* Jeu en ligne : un joueur héberge une partie (code à 4 lettres), jusqu'à 8 personnes.
   Connexions directes (PeerJS) : un battement de cœur repère les disparitions, un invité coupé se reconnecte seul. */
'use strict';
G.net=(()=>{
const T=THREE,VER='20b-7',PREFIX='vingtballes-',MAX=8,BATTEMENT=3000,SILENCE=30000;
/* identifiant de cette page : permet à l'hôte de reconnaître un invité qui revient */
const UID=Math.random().toString(36).slice(2,10);
let peer=null,host=false,code='',conn=null,conns=new Map(),players=new Map(),myId='h',sendT=0,status='',bad=false,joining=false,attente=0,equipe=null;
const heard=new Map(),uids=new Map();
const GM=()=>G.game,S=()=>G.save,ui=()=>G.ui;
const active=()=>!!code&&!joining;
const enJeu=()=>document.body.classList.contains('playing');
const me=()=>({name:S().name||'Joueur',look:S().look});
const each=f=>players.forEach(f);
const safe=(c,m)=>{try{if(c&&c.open)c.send(m);}catch(e){}};
const toAll=(m,except)=>{if(host)conns.forEach((c,id)=>{if(id!==except)safe(c,m);});else safe(conn,m);};
const toast=(m,k)=>ui().toast(m,k);
const refresh=()=>{G.menu&&G.menu.netRefresh();};
const etat=(msg,erreur)=>{status=msg||'';bad=!!erreur;refresh();};
function label(name){const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');g.font='700 30px Barlow,system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(14,17,24,.8)';const w=Math.min(250,g.measureText(name).width+28);g.fillRect(128-w/2,10,w,44);g.fillStyle='#f6f3ea';g.fillText(name,128,33,236);
 const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));s.scale.set(2.4,.6,1);return s;}
function addPlayer(id,d){if(id===myId||players.has(id))return;const look=Object.assign({},G.chars.DEF,d.look||{}),name=String(d.name||'Joueur').slice(0,14);const root=new T.Group();root.userData.joueur=true;const ch=G.chars.make(look),tag=label(name);G.relief.suivre(root);root.add(ch.group,tag);GM().scene.add(root);
 players.set(id,{id,name,look,root,ch,tag,x:0,y:0,z:0,a:0,tx:0,ty:0,tz:0,ta:0,s:0,st:'idle',veh:null,vm:null,vmId:'',cn:0,pass:'',dead:false,seen:false});root.visible=false;toast(`👋 ${name} a rejoint la partie`,'good');refresh();}
function dropPlayer(id,muet){const p=players.get(id);if(!p)return;G.monde.debout(p);if(p.vm)p.vm.dispose();p.ch.dispose();GM().scene.remove(p.root);players.delete(id);G.monde.parti(id);if(!muet)toast(`${p.name} a quitté la partie`);refresh();}
const num=v=>Number.isFinite(v)?v:0;
function apply(id,m){const p=players.get(id);if(!p)return;p.tx=num(m.x);p.ty=num(m.y);p.tz=num(m.z);p.ta=num(m.a);p.s=num(m.s);p.st=String(m.st);p.fr=m.fr||0;p.cn=num(m.cn);p.pass=String(m.pa||'').slice(0,80);p.dead=!!m.mort;const an=num(m.an);if(p.an!==undefined&&an!==p.an&&!p.veh&&!p.pass)p.ch.play(String(m.am));p.an=an;
 /* renversé : le même ragdoll chez nous, puis le relevé */
 const rg=Array.isArray(m.rg);if(rg&&!p.rg&&!p.veh&&!p.pass)p.ch.ragdoll(clamp(num(m.rg[0]),-30,30),clamp(num(m.rg[1]),-30,30),2);else if(!rg&&p.rg)p.ch.play('getup');p.rg=rg;
 /* renversé : le même ragdoll chez nous, puis le relevé */
 const a_terre=Array.isArray(m.rg);if(a_terre&&!p.rg)p.ch.ragdoll(clamp(num(m.rg[0]),-30,30),clamp(num(m.rg[1]),-30,30),2);else if(!a_terre&&p.rg)p.ch.play('getup');p.rg=a_terre;
 const veh=m.veh&&(m.veh==='kart'||G.VEHICLES.some(v=>v.id===m.veh))?m.veh:null;
 p.veh=veh;
 if(!p.seen){p.x=p.tx;p.y=p.ty;p.z=p.tz;p.a=p.ta;p.seen=true;p.root.visible=true;refresh();}}
function tick(dt){
 /* mission d'équipe reçue pendant qu'on était encore au menu */
 if(equipe&&enJeu()){const e=equipe;equipe=null;G.story.startTeam(e.id,true,e.i);}
 players.forEach(p=>{const k=Math.min(1,dt*10);if(dist(p.x,p.z,p.tx,p.tz)>40){p.x=p.tx;p.z=p.tz;}p.x=lerp(p.x,p.tx,k);p.y=lerp(p.y,p.ty,k);p.z=lerp(p.z,p.tz,k);p.a=wrap(p.a+wrap(p.ta-p.a)*k);
  });
 /* véhicules, places et monde partagé */
 G.monde.tick(dt);
 players.forEach(p=>{p.root.position.set(p.x,p.y,p.z);p.root.rotation.y=p.a;p.tag.position.y=p.pass?3.1:p.veh?2.6:2.35;
  const pv=p.pass&&G.monde.vehicule(p.pass),type=p.pass?(pv?pv.def.type:null):p.veh==='kart'?'car':p.veh?G.veh(p.veh).type:null,t=type?(type==='car'?'sit':type==='boat'?'idle':'ride'):p.st;p.ch.anim(dt,t,p.s);G.mouv.distant(p.ch,!type&&!p.rg?p.fr:0,dt);});
 if(!active())return;sendT-=dt;if(sendT>0)return;sendT=1/12;const P=GM().P,c=P.car;
 if(c&&host&&G.monde.carPartage(c))G.monde.nid(c);
 const m={k:'p',id:myId,x:+P.x.toFixed(2),y:+(c?c.y:P.y).toFixed(2),z:+P.z.toFixed(2),a:+P.ang.toFixed(3),s:+P.speed.toFixed(1),veh:c?c.def.id:null,cn:c&&c.nid||0,pa:P.ride?P.ride.id:'',mort:P.dead?1:0,an:P.actN||0,am:P.act||'',rg:P.rag&&P.rag.leve===undefined?P.rag.v:0,st:!c&&P.emote?P.emote:!c&&P.y<-.2&&G.world.isWater(P.x,P.z)?'swim':P.climb?'climb':Math.abs(P.speed)>4.5?'run':Math.abs(P.speed)>.2?'walk':'idle'};
 if(!c&&!P.ride&&P.climb&&P.climb.mv)m.fr=G.mouv.envoi(P.climb);
 toAll(m);}
function retirer(id){const c=conns.get(id);if(!c)return;conns.delete(id);heard.delete(id);uids.delete(id);toAll({k:'leave',id});dropPlayer(id);try{c.close();}catch(e){}refresh();}
function handle(from,m){if(!m||typeof m!=='object')return;
 if(m.k==='p'){const id=host?from:String(m.id);apply(id,m);if(host){m.id=from;conns.forEach((c,o)=>{if(o!==from)safe(c,m);});}return;}
 /* monde partagé : instantanés et effets vers l'invité, actions vers l'hôte */
 if(m.k==='a'){if(host)G.monde.recevoir(from,m);return;}
 if(m.k==='m'){if(!host)G.monde.instantane(m);return;}
 if(m.k==='f'){if(!host)G.monde.effet(m);return;}
 if(m.k==='ping')return;
 if(m.k==='bye'){if(host)retirer(from);else{leave(true);etat('L\'hôte a quitté : la partie est terminée. Ta progression est gardée.',true);toast('L\'hôte a quitté la partie','bad');}return;}
 if(m.k==='team'){if(enJeu())G.story.startTeam(String(m.id),true,num(m.i));else{equipe={id:String(m.id),i:num(m.i)};toast('🎯 Une mission d\'équipe a commencé : entre dans la ville');}if(host)toAll(m,from);}
 else if(m.k==='step'){if(equipe)equipe.i=Math.min(20,num(m.i));else G.story.syncStep(Math.min(20,num(m.i)),String(m.m));if(host)toAll(m,from);}
 else if(m.k==='teamend'){if(equipe)equipe=null;else G.story.teamEnd(String(m.m),!!m.ok,String(m.why||'').slice(0,60),String(m.n||'').slice(0,14));if(host)toAll(m,from);}
 else if(m.k==='hit'){GM().remoteHit(String(m.id),num(m.d));if(host)toAll(m,from);}
 else if(m.k==='gang'){S().flags.crewName=String(m.name).slice(0,24);toast('🚩 Gang : '+S().flags.crewName);if(host)toAll(m,from);refresh();}
 else if(!host&&m.k==='welcome'){joining=false;clearTimeout(attente);myId=String(m.id);status='';bad=false;G.monde.debut();(m.players||[]).forEach(p=>addPlayer(String(p.id),p));if(m.gang)S().flags.crewName=String(m.gang).slice(0,24);toast('✅ Tu es dans la partie '+code,'good');refresh();}
 else if(!host&&m.k==='join')addPlayer(String(m.id),m);
 else if(!host&&m.k==='leave')dropPlayer(String(m.id));
 else if(!host&&m.k==='reject'){const why=String(m.why).slice(0,120);leave(true);etat(why,true);toast(why,'bad');}}
/* messages d'erreur compréhensibles */
function explique(t){if(['network','server-error','socket-error','socket-closed','disconnected'].includes(t))return'Serveur de connexion injoignable. Vérifie ta connexion Internet puis réessaie.';
 if(t==='browser-incompatible')return'Ce navigateur ne permet pas le jeu à plusieurs.';
 if(t==='webrtc')return'La connexion directe a été bloquée (réseau d\'école ou d\'entreprise ?). Essaie un autre réseau.';
 return'Connexion impossible ('+t+'). Réessaie.';}
function rate(msg){leave(true);etat(msg,true);toast(msg,'bad');}
function newPeer(id){const p=id?new Peer(id):new Peer();p.on('disconnected',()=>{if(peer===p&&!p.destroyed)setTimeout(()=>{if(peer===p&&!p.destroyed&&p.disconnected)try{p.reconnect();}catch(e){}},3000);});return p;}
function pret(){if(typeof Peer==='undefined'){etat('Le mode en ligne n\'est pas disponible ici.',true);return false;}if(navigator.onLine===false){etat('Pas de connexion Internet.',true);return false;}return true;}
function create(essai){if(!pret())return;leave(true);host=true;myId='h';code=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random()*24)]).join('');joining=true;etat('Création de la partie…');
 const p=peer=newPeer(PREFIX+code);p.on('open',()=>{if(peer!==p)return;joining=false;clearTimeout(attente);etat('');});
 p.on('error',e=>{if(peer!==p)return;if(e.type==='unavailable-id'&&joining&&(essai||0)<5){create((essai||0)+1);return;}if(joining)rate(explique(e.type));else if(e.type!=='peer-unavailable')etat('Serveur de connexion coupé : de nouveaux amis ne peuvent pas entrer pour l\'instant.',true);});
 p.on('connection',c=>{if(peer!==p)return;let id=null;c.on('data',m=>{if(peer!==p||!m||typeof m!=='object')return;if(!id){if(m.k!=='hello')return;if(m.v!==VER){safe(c,{k:'reject',why:'Versions différentes : fermez puis rouvrez le jeu tous les deux.'});return;}
     const u=String(m.uid||'');if(u)uids.forEach((x,o)=>{if(x===u)retirer(o);});
     if(conns.size>=MAX-1){safe(c,{k:'reject',why:'Partie complète (8 joueurs).'});return;}
     id=c.peer;conns.set(id,c);heard.set(id,Date.now());uids.set(id,u);safe(c,{k:'welcome',id,gang:S().gang,players:[{id:'h',...me()},...[...players.values()].map(o=>({id:o.id,name:o.name,look:o.look}))]});toAll({k:'join',id,name:m.name,look:m.look},id);addPlayer(id,m);return;}
    if(conns.get(id)!==c)return;heard.set(id,Date.now());handle(id,m);});
   const bye=()=>{if(id&&conns.get(id)===c)retirer(id);};c.on('close',bye);c.on('error',bye);});
 clearTimeout(attente);attente=setTimeout(()=>{if(peer===p&&joining)rate('Le serveur de connexion ne répond pas. Réessaie dans un instant.');},15000);}
/* « encore » : on revient dans une partie qu'on vient de perdre */
function join(c0,encore){const want=String(c0||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);if(want.length!==4){etat('Le code fait 4 lettres.',true);return;}if(!pret())return;leave(true);host=false;code=want;joining=true;let essais=0;
 etat(encore?'Connexion perdue. Nouvelle tentative…':'Connexion à la partie '+code+'…');
 const perdu=()=>encore?'Impossible de retrouver la partie '+want+'. L\'hôte est peut-être parti.':null;
 const p=peer=newPeer();const dial=()=>{if(peer!==p||!joining)return;const c=conn=p.connect(PREFIX+code,{reliable:true});c.on('open',()=>safe(c,{k:'hello',v:VER,uid:UID,...me()}));c.on('data',m=>{if(conn===c){heard.set('h',Date.now());handle('h',m);}});
   c.on('close',()=>{if(conn!==c||joining)return;coupure();});};
 p.on('open',()=>{if(joining)dial();});p.on('error',e=>{if(peer!==p||!joining)return;if(e.type==='peer-unavailable'){if(++essais<(encore?6:2)){setTimeout(dial,encore?3000:1500);return;}rate(perdu()||'Aucune partie avec le code '+want+'. Vérifie le code ; ton ami doit rester sur le jeu, écran allumé.');}else rate(explique(e.type));});
 clearTimeout(attente);attente=setTimeout(()=>{if(peer===p&&joining)rate(perdu()||'Pas de réponse. Vérifie le code et ta connexion.');},encore?40000:20000);}
function coupure(){const c=code;if(!c||host)return;toast('Connexion à la partie perdue : je réessaie','bad');join(c,true);}
function leave(keep){const p=peer,dire=active(),etaitInvite=dire&&!host;if(dire)toAll({k:'bye'});clearTimeout(attente);peer=null;conn=null;conns.clear();heard.clear();uids.clear();equipe=null;[...players.keys()].forEach(id=>dropPlayer(id,true));code='';joining=false;myId='h';G.monde.fin(etaitInvite);
 /* petit délai : le message d'au revoir doit partir avant la fermeture */
 if(p)setTimeout(()=>{try{p.destroy();}catch(e){}},dire?250:0);if(!keep){status='';bad=false;}refresh();}
/* battement de cœur : ceux qui ne répondent plus sont retirés */
let avant=Date.now();
setInterval(()=>{const now=Date.now(),trou=now-avant>BATTEMENT*3;avant=now;if(!active())return;
 /* notre page a été endormie : on ne reproche pas le silence aux autres */
 if(trou)heard.forEach((v,k)=>heard.set(k,now));
 toAll({k:'ping'});
 if(host)[...conns.keys()].forEach(id=>{if(now-(heard.get(id)||now)>SILENCE)retirer(id);});
 else if(now-(heard.get('h')||now)>SILENCE)coupure();},BATTEMENT);
addEventListener('pagehide',()=>{if(active())toAll({k:'bye'});});
addEventListener('offline',()=>{if(code)toast('Connexion Internet coupée','bad');});
const lien=()=>location.origin+location.pathname+'?g='+code;
function copier(text,ok){const ko=()=>toast('Envoie ce code à tes amis : '+code);navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(text).then(()=>toast(ok,'good'),ko):ko();}
/* lien d'invitation : partage natif, sinon copie */
function invite(){const url=lien(),text='Rejoins-moi dans 20 Balles ! Code '+code,copy=()=>copier(url,'Lien copié : colle-le à tes amis');
 if(navigator.share)navigator.share({title:'20 Balles',text,url}).catch(e=>{if(e.name!=='AbortError')copy();});else copy();}
return{panel:()=>G.menu.lobby(),create:()=>create(0),join,leave,tick,active,each,invite,lien,copyCode:()=>copier(code,'Code copié'),
 team:(id,i)=>toAll({k:'team',id,i}),missionStep:(i,m)=>toAll({k:'step',i,m}),missionEnd:(ok,m,why)=>toAll({k:'teamend',ok,m,why,n:S().name}),hit:(id,d)=>{if(active()&&id)toAll({k:'hit',id,d});},gang:()=>{if(active())toAll({k:'gang',name:S().gang});},
 get code(){return code},get id(){return myId},get invite(){return !host&&!!code&&!joining},get hote(){return host&&!!code&&!joining},
 envoyer:m=>{if(!host)safe(conn,m);},envoyerA:(id,m)=>{if(host)safe(conns.get(id),m);},get players(){return players},get status(){return status},get error(){return bad},get busy(){return joining},get isHost(){return host}};
})();
