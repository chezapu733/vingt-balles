/* Jeu en ligne : un joueur héberge un groupe (code à 4 lettres), jusqu'à 8 personnes */
'use strict';
G.net=(()=>{
const T=THREE,VER='20b-4',PREFIX='vingtballes-',MAX=8;
let peer=null,host=false,code='',conn=null,conns=new Map(),players=new Map(),myId='h',sendT=0,status='',tries=0,joining=false;
const GM=()=>G.game,S=()=>G.save,ui=()=>G.ui;
const active=()=>!!code&&!joining;
const me=()=>({name:S().name||'Joueur',look:S().look});
const each=f=>players.forEach(f);
const safe=(c,m)=>{try{if(c&&c.open)c.send(m);}catch(e){}};
const toAll=(m,except)=>{if(host)conns.forEach((c,id)=>{if(id!==except)safe(c,m);});else safe(conn,m);};
function label(name){const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');g.font='bold 30px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(15,10,35,.75)';const w=Math.min(250,g.measureText(name).width+28);g.fillRect(128-w/2,10,w,44);g.fillStyle='#fff';g.fillText(name,128,33,236);
 const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));s.scale.set(2.4,.6,1);return s;}
function addPlayer(id,d){if(id===myId||players.has(id))return;const look=Object.assign({},G.chars.DEF,d.look||{}),name=String(d.name||'Joueur').slice(0,14);const root=new T.Group(),ch=G.chars.make(look),tag=label(name);root.add(ch.group,tag);GM().scene.add(root);
 players.set(id,{id,name,look,root,ch,tag,x:0,y:0,z:0,a:0,tx:0,ty:0,tz:0,ta:0,s:0,st:'idle',veh:null,vm:null,seen:false});root.visible=false;toast(`👋 ${name} est dans la ville`);refresh();}
function dropPlayer(id){const p=players.get(id);if(!p)return;if(p.vm)p.vm.dispose();p.ch.dispose();GM().scene.remove(p.root);players.delete(id);toast(`${p.name} est parti`);refresh();}
const toast=m=>ui().toast(m);
const num=v=>Number.isFinite(v)?v:0;
function apply(id,m){const p=players.get(id);if(!p)return;p.tx=num(m.x);p.ty=num(m.y);p.tz=num(m.z);p.ta=num(m.a);p.s=num(m.s);p.st=String(m.st);const an=num(m.an);if(p.an!==undefined&&an!==p.an&&!p.vm)p.ch.play(String(m.am));p.an=an;
 const veh=m.veh&&(m.veh==='kart'||G.VEHICLES.some(v=>v.id===m.veh))?m.veh:null;
 if(veh!==p.veh){if(p.vm){p.root.add(p.ch.group);p.vm.dispose();p.vm=null;}p.veh=veh;if(veh){p.vm=G.vehicles.make(veh==='kart'?{type:'kart',color:'#23c4d8'}:G.veh(veh));p.root.add(p.vm.group);p.vm.group.add(p.ch.group);const s=p.vm.seat||{x:0,y:0,z:0};p.ch.group.position.set(s.x,s.y,s.z);p.ch.group.visible=!p.vm.hidden;}else{p.ch.group.position.set(0,0,0);p.ch.group.visible=true;}}
 if(!p.seen){p.x=p.tx;p.y=p.ty;p.z=p.tz;p.a=p.ta;p.seen=true;p.root.visible=true;}}
function tick(dt){players.forEach(p=>{const k=Math.min(1,dt*10);if(dist(p.x,p.z,p.tx,p.tz)>40){p.x=p.tx;p.z=p.tz;}p.x=lerp(p.x,p.tx,k);p.y=lerp(p.y,p.ty,k);p.z=lerp(p.z,p.tz,k);p.a=wrap(p.a+wrap(p.ta-p.a)*k);
  p.root.position.set(p.x,p.y,p.z);p.root.rotation.y=p.a;p.tag.position.y=p.veh?2.6:2.35;const t=p.vm?(p.vm.def.type==='car'||p.veh==='kart'?'sit':p.vm.def.type==='boat'?'idle':'ride'):p.st;p.ch.anim(dt,t,p.s);});
 if(!active())return;sendT-=dt;if(sendT>0)return;sendT=1/12;const P=GM().P,c=P.car;
 const m={k:'p',id:myId,x:+P.x.toFixed(2),y:+(c?c.y:P.y).toFixed(2),z:+P.z.toFixed(2),a:+P.ang.toFixed(3),s:+P.speed.toFixed(1),veh:c?c.def.id:null,an:P.actN||0,am:P.act||'',st:!c&&P.emote?P.emote:!c&&P.y<-.2&&G.world.isWater(P.x,P.z)?'swim':P.climb?'climb':Math.abs(P.speed)>4.5?'run':Math.abs(P.speed)>.2?'walk':'idle'};
 if(host){m.time=GM().state.time;m.w=G.world.weather;}toAll(m);}
function handle(from,m){if(!m||typeof m!=='object')return;
 if(m.k==='p'){const id=host?from:String(m.id);apply(id,m);if(host){m.id=from;delete m.time;delete m.w;conns.forEach((c,o)=>{if(o!==from)safe(c,m);});}else if(m.time!=null){const st=GM().state;if(Math.abs(st.time-m.time)>.1)st.time=num(m.time);if(m.w&&m.w!==G.world.weather&&['clair','nuages','pluie','brume'].includes(m.w))G.world.setWeather(m.w);}return;}
 if(m.k==='team'){G.story.startTeam(String(m.id),true,num(m.i));if(host)toAll(m,from);}
 else if(m.k==='step'){G.story.syncStep(Math.min(20,num(m.i)),String(m.m));if(host)toAll(m,from);}
 else if(m.k==='teamend'){G.story.teamEnd(String(m.m),!!m.ok,String(m.why||'').slice(0,60),String(m.n||'').slice(0,14));if(host)toAll(m,from);}
 else if(m.k==='hit'){GM().remoteHit(String(m.id),num(m.d));if(host)toAll(m,from);}
 else if(m.k==='gang'){S().flags.crewName=String(m.name).slice(0,24);toast('🚩 Gang : '+S().flags.crewName);if(host)toAll(m,from);}
 else if(!host&&m.k==='welcome'){joining=false;myId=String(m.id);tries=0;status='';(m.players||[]).forEach(p=>addPlayer(String(p.id),p));if(m.gang)S().flags.crewName=String(m.gang).slice(0,24);toast('✅ Tu as rejoint le groupe '+code);refresh();}
 else if(!host&&m.k==='join')addPlayer(String(m.id),m);
 else if(!host&&m.k==='leave')dropPlayer(String(m.id));
 else if(!host&&m.k==='reject'){status=String(m.why);leave(true);toast(status);refresh();}}
function newPeer(id){const p=id?new Peer(id):new Peer();p.on('disconnected',()=>{if(peer===p&&!p.destroyed)setTimeout(()=>{if(peer===p&&!p.destroyed&&p.disconnected)p.reconnect();},800);});return p;}
function create(){if(typeof Peer==='undefined')return;leave(true);host=true;myId='h';code=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random()*24)]).join('');joining=true;status='Création du groupe…';refresh();
 const p=peer=newPeer(PREFIX+code);p.on('open',()=>{if(peer!==p)return;joining=false;status='';refresh();});
 p.on('error',e=>{if(peer!==p)return;if(e.type==='unavailable-id'){create();return;}if(joining){status='Impossible de créer le groupe ('+e.type+')';leave(true);refresh();}});
 p.on('connection',c=>{let id=null;c.on('data',m=>{if(!id){if(!m||m.k!=='hello')return;if(m.v!==VER){safe(c,{k:'reject',why:'Versions différentes : fermez puis rouvrez le jeu tous les deux'});return;}if(conns.size>=MAX-1){safe(c,{k:'reject',why:'Groupe complet (8 joueurs)'});return;}
     id=c.peer;conns.set(id,c);safe(c,{k:'welcome',id,gang:S().gang,players:[{id:'h',...me()},...[...players.values()].map(o=>({id:o.id,name:o.name,look:o.look}))]});toAll({k:'join',id,name:m.name,look:m.look},id);addPlayer(id,m);return;}handle(id,m);});
   const bye=()=>{if(id&&conns.get(id)===c){conns.delete(id);toAll({k:'leave',id});dropPlayer(id);}};c.on('close',bye);c.on('error',bye);});}
function join(c0){if(typeof Peer==='undefined')return;const want=String(c0||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);if(want.length!==4){toast('Le code fait 4 lettres');return;}leave(true);host=false;code=want;joining=true;status='Connexion au groupe '+code+'…';refresh();tries=0;
 const p=peer=newPeer();const dial=()=>{if(peer!==p)return;const c=conn=p.connect(PREFIX+code,{reliable:true});c.on('open',()=>safe(c,{k:'hello',v:VER,...me()}));c.on('data',m=>{if(conn===c)handle('h',m);});
   c.on('close',()=>{if(conn!==c)return;toast('Le groupe s\'est fermé');leave(true);refresh();});};
 p.on('open',dial);p.on('error',e=>{if(peer!==p)return;if(e.type==='peer-unavailable'){if(++tries<7){setTimeout(dial,1500);return;}status='Aucun groupe avec le code '+code+'. Ton ami doit rester sur le jeu, écran allumé.';}else if(joining)status='Connexion impossible ('+e.type+')';else return;leave(true);refresh();});
 setTimeout(()=>{if(peer===p&&joining){status='Pas de réponse. Vérifie le code et la connexion.';leave(true);refresh();}},20000);}
function leave(keep){const p=peer;peer=null;conn=null;conns.clear();[...players.keys()].forEach(dropPlayer);code='';joining=false;if(p)try{p.destroy();}catch(e){}if(!keep){status='';}}
/* lien d'invitation : partage natif, sinon copie */
function invite(){const url=location.origin+location.pathname+'?g='+code,text='Rejoins-moi dans 20 Balles ! Code '+code;
 const copy=()=>{const ko=()=>toast('Envoie ce code à ton ami : '+code);navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(url).then(()=>toast('Lien copié : colle-le à ton ami'),ko):ko();};
 if(navigator.share)navigator.share({title:'20 Balles',text,url}).catch(e=>{if(e.name!=='AbortError')copy();});else copy();}
let open=false;
function refresh(){if(open&&!$('#panel').classList.contains('off')&&$('#ptitle').textContent==='👥 Jouer avec des amis')panel();}
function panel(){open=true;ui().panel('👥 Jouer avec des amis',b=>{const R=ui().row,N=ui().note;
  if(typeof Peer==='undefined'){N(b,'Le mode en ligne n\'est pas disponible ici.');return;}
  if(status)N(b,status);
  if(/claude/.test(location.hostname))N(b,'Le jeu à plusieurs ne marche pas sur le lien de test Claude. Il faut la version hébergée sur un site normal.');
  if(!code){R(b,'Créer un groupe','Tu obtiens un code à envoyer à tes amis',[{t:'Créer',run:()=>setTimeout(create,0)}],'➕');const r=R(b,'Rejoindre','Tape le code de ton ami',[{t:'Rejoindre',run:()=>{const v=$('#jcode').value;setTimeout(()=>join(v),0);}}],'🔑');const i=document.createElement('input');i.id='jcode';i.maxLength=4;i.placeholder='CODE';i.autocapitalize='characters';r.insertBefore(i,r.querySelector('button'));
    N(b,'Vous jouez dans la même ville : balades, courses improvisées et missions d\'équipe. Chacun garde son argent et sa progression.');}
  else{R(b,'Code du groupe : '+code,`${players.size+1}/8 joueurs${S().flags.crewName&&!host?' · '+S().flags.crewName:host&&S().gang?' · '+S().gang:''}`,[{t:'Inviter',run:invite},{t:'Quitter',alt:1,run:()=>{leave();}}],'🚩');
    for(const p of players.values())R(b,p.name,'En ville',[{t:'GPS',run:()=>{G.story.setWaypoint([p.x,p.z]);ui().close();}}],'🧍');
    N(b,'Missions d\'équipe (tout le monde participe, chacun touche la récompense) :');for(const m of G.story.TEAM)R(b,m.title,euro(m.reward*1.2)+' par joueur',[{t:'Lancer',off:G.story.busy(),run:()=>{ui().close();G.story.startTeam(m.id);}}],'🎯');}},'phone');}
return{panel,create,join,leave,tick,active,each,
 team:(id,i)=>toAll({k:'team',id,i}),missionStep:(i,m)=>toAll({k:'step',i,m}),missionEnd:(ok,m,why)=>toAll({k:'teamend',ok,m,why,n:S().name}),hit:(id,d)=>{if(active()&&id)toAll({k:'hit',id,d});},gang:()=>{if(active())toAll({k:'gang',name:S().gang});},
 get code(){return code},get players(){return players}};
})();
