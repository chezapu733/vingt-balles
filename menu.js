/* Menus : écran titre, pause, salon entre amis, crédits, réglage de qualité.
   main.js pose les actions de base (#tplay, #tjoin, #tnew, #tset, #tinv) ; ce fichier les habille et les complète. */
'use strict';
G.menu=(()=>{
const S=()=>G.save,ui=()=>G.ui,ST=()=>G.story,IC=()=>G.icons;
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
const shown=s=>{const e=$(s);return!!e&&!e.classList.contains('off');};
const show=(s,on)=>$(s).classList.toggle('off',!on);
const enJeu=()=>document.body.classList.contains('playing');
const clic=()=>{G.audio.init();G.audio.play('click');};
const bouton=(cls,html,run)=>{const b=el('button',cls,html);b.onclick=()=>{clic();run();};return b;};
const btn=(icone,texte,run,alt)=>bouton('btn'+(alt?' alt':''),(icone?IC().svg(icone):'')+`<span>${esc(texte)}</span>`,run);

/* ---------- le mode histoire est-il terminé ? (une seule réponse pour tout le jeu) ----------
   Il y a deux histoires : la campagne (fin choisie dans flags.end, puis épilogue) et la Combine,
   dont les chapitres jouables se terminent par G.save.combineFinie. Finir l'une des deux suffit. */
/* le chapitre 7 est la suite : il ne referme pas le jeu libre des parties déjà terminées */
const campagneFinie=()=>!!(S().flags||{}).end&&(!ST().nextMain()||ST().nextMain().ch>=7);
const histoireFinie=()=>campagneFinie()||!!S().combineFinie;
G.histoireFinie=histoireFinie;

/* ---------- qualité des graphismes ---------- */
const qualite=()=>S().quality==='low'?'fluide':S().quality==='high'?'beau':'auto';
/* le choix va au moteur graphique (render.js) : « auto » laisse l'appareil décider */
function choisirQualite(v){delete S().qualite;G.qualite.regler(v==='fluide'?'low':v==='beau'?'high':'auto');}

/* ---------- écran titre ---------- */
let jouer=null,pret=false;
const invitation=(new URLSearchParams(location.search).get('g')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
let invite=invitation.length===4?invitation:'';
const perso=()=>!!(S().look&&S().name);
function entree(sel,icone,titre,sous,fin){$(sel).innerHTML=IC().svg(icone)+`<span class="tx"><b>${esc(titre)}</b><small>${esc(sous)}</small></span>`+IC().svg(fin||'right','fin');}
function titre(){if(!pret)return;const fini=histoireFinie(),campagne=campagneFinie(),ch=ST().chapter(),nom=ST().CHAPTERS[ch];
 entree('#tplay','book','Histoire',!perso()?'Débarque avec 20 € en poche':campagne&&!ST().nextMain()?'Terminée : épilogue et défis':S().story?`Continuer : chapitre ${ch}${nom?', '+nom:''}`:'Continuer','play');
 entree('#tfree','city','Jeu libre',fini?'La ville est à toi':'Termine l\'histoire pour débloquer',fini?'right':'lock');
 $('#tfree').classList.toggle('locked',!fini);$('#tfree').setAttribute('aria-disabled',!fini);
 const n=G.net.players.size+1;entree('#tjoin','people','Entre amis',G.net.code&&!G.net.busy?`Partie ${G.net.code} en cours · ${n} joueur${n>1?'s':''}`:'Créer ou rejoindre une partie');
 $('#tset').innerHTML=IC().svg('gear')+'<b>Réglages</b>';$('#tcred').innerHTML=IC().svg('info')+'<b>Crédits</b>';
 const inv=!!invite&&!G.net.code;show('#tinv',inv);if(inv)entree('#tinv','key','Rejoindre tes amis','Partie '+invite);$('#tinv').classList.toggle('primary',inv);$('#tplay').classList.toggle('primary',!inv);}
function initTitre(){if(pret)return;pret=true;
 jouer=$('#tplay').onclick;const amis=$('#tjoin').onclick,rejoindre=$('#tinv').onclick,nouveau=$('#tnew').onclick,reglages=$('#tset').onclick;
 $('#tplay').onclick=()=>{fermerTout();jouer();};
 $('#tfree').onclick=()=>{if(!histoireFinie()){const b=$('#tfree');G.audio.init();G.audio.play('lose');b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');ui().toast('🔒 Termine le mode histoire pour débloquer le jeu libre');return;}
  if(ST().busy())ST().abort();fermerTout();jouer();};
 /* sans personnage : on le crée d'abord (le salon s'ouvre ensuite) */
 $('#tjoin').onclick=()=>{if(perso()){clic();lobby();}else amis();};
 $('#tinv').onclick=()=>{const c=invite;invite='';if(!c)return;if(!perso()){if(rejoindre)rejoindre();return;}clic();try{history.replaceState(null,'',location.pathname);}catch(e){}G.net.join(c);lobby();};
 $('#tcred').onclick=()=>{clic();credits();};
 $('#tset').onclick=reglages;$('#tnew').onclick=()=>{clic();nouveau();};
 titre();
 if(!G.ui.isTouch)$('#tplay').focus({preventScroll:true});}
new MutationObserver(()=>{if(shown('#title'))initTitre();}).observe($('#title'),{attributes:true,attributeFilter:['class']});

/* ---------- feuilles (pause, salon, crédits) ---------- */
function feuille(sel,titreTxt,fermer){const root=$(sel),ancienne=root.firstChild,haut=ancienne?ancienne.scrollTop:0;root.innerHTML='';const s=el('div','sheet');const h=el('header','',`<h2>${esc(titreTxt)}</h2>`);
 if(fermer){const x=bouton('croix',IC().svg('close'),fermer);x.setAttribute('aria-label','Fermer');h.appendChild(x);}s.appendChild(h);root.appendChild(s);show(sel,true);if(ancienne){s.style.animation='none';s.scrollTop=haut;requestAnimationFrame(()=>s.scrollTop=haut);}return s;}
function cacher(sel){show(sel,false);$(sel).innerHTML='';}
function fermerTout(){fermerSalon();cacher('#credits');fermerPause();}

/* ---------- crédits ---------- */
function credits(){const s=feuille('#credits','Crédits',()=>cacher('#credits'));
 s.appendChild(el('dl','credits',[['20 Balles','Un jeu en monde ouvert : histoire, boulots et parties entre amis. La ville est inspirée du centre de Chambéry ; commerces, marques et personnages sont inventés.'],
  ['Carte','© contributeurs OpenStreetMap, Overture Maps Foundation. La carte dérivée (assets/chambery.js) est distribuée sous licence ODbL.'],
  ['Façades photographiées','Photos de rue 360° de Panoramax (instance IGN), Licence Ouverte Etalab 2.0 : © IGN, Grand Chambéry et les contributeurs Panoramax. Photos recadrées et redressées, visages et plaques floutés.'],
  ['Fenêtres, volets, portes et devantures','Découpés dans ces mêmes photos (Panoramax, instance IGN, Licence Ouverte Etalab 2.0) puis recomposés sur les autres bâtiments. Enseignes inventées.'],
  ['Relief','Terrain Tiles (AWS Open Data, format Terrarium), d\'après les données SRTM, EU-DEM et autres sources publiques compilées par Mapzen.'],
  ['Sons des véhicules','Vrais enregistrements sous licence CC0 (freesound.org) : AlexanderChe, Nox_Sound, dezoris, ninebilly, editboy23, Mihacappy, valeriocn, allencote, druki, FRSOUTHDEV, martian, AugustSandberg, audible-edge. Boucles préparées à partir des dépôts mellow-road, betotgas, tidewater et car-engine-sound-library.'],
  ['Végétation des montagnes','© ESA WorldCover project (données Copernicus Sentinel modifiées), via Overture Maps Foundation, licence CC BY 4.0.'],
  ['Conception','Une idée et des retours de joueurs, réalisés avec l\'aide de Claude.'],['Personnages, véhicules et façades','Modélisés pour le jeu avec Blender.'],
  ['Moteur 3D','Three.js (licence MIT)'],['Jeu en ligne','PeerJS (licence MIT)'],['Polices','Barlow et Barlow Condensed, The Barlow Project Authors (licence OFL)'],['Icônes et interface','Dessinées pour le jeu'],['Voitures','Modélisées pour le jeu (Blender)'],['Corps des personnages','MakeHuman / MPFB2 (CC0)'],['Matières, ciels et objets','Poly Haven (CC0)'],['Musiques et bruitages','Composés et synthétisés pour le jeu'],['Voix des personnages','Voix de synthèse Piper (rhasspy), transformées pour chaque personnage : « upmc » Jessica et Pierre (CC BY-SA 4.0), « siwis » (CC BY 4.0), « gilles » (CC0).']].map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')));}

/* ---------- pause ---------- */
function pause(){if(!enJeu()||ui().creating||ui().busyDialog)return;ui().close();ui().releaseAll();page();document.body.classList.add('menu');}
function fermerPause(){if(!shown('#pause'))return;cacher('#pause');document.body.classList.remove('menu');}
function reprendre(){fermerPause();G.pc.lock();}
function page(){const s=feuille('#pause','Pause');if(G.net.players.size)s.appendChild(el('p','','Partie entre amis : le jeu continue pour tout le monde.'));
 const item=(icone,texte,run,cls)=>{s.appendChild(bouton('mbtn'+(cls?' '+cls:''),IC().svg(icone)+`<span class="tx"><b>${esc(texte)}</b></span>`,run));};
 item('play','Reprendre',reprendre,'primary');
 item('map','Carte',()=>{fermerPause();ui().bigMap();});
 item('phone','Téléphone',()=>{fermerPause();ui().phone();});
 item('people','Entre amis',()=>{fermerPause();lobby();});
 item('gear','Réglages',()=>{fermerPause();ui().app('set');});
 if(!ui().isTouch)item('keyboard','Commandes',commandes);
 item('door','Menu principal',quitter);
 if(!ui().isTouch)s.firstChild.nextSibling.focus&&s.querySelector('.mbtn').focus({preventScroll:true});}
function quitter(){const go=()=>{G.persist();G.net.leave();setTimeout(()=>location.reload(),350);};
 if(G.net.code)ui().ask('Quitter la partie entre amis ?','',true).then(y=>{if(y)go();});else go();}
function commandes(){const s=feuille('#pause','Commandes',page);s.style.background='var(--solid)';s.style.width='min(620px,100%)';s.style.padding='14px 16px';
 const t=el('div','touches');for(const[a,k]of G.pc.liste())t.appendChild(el('div','',`<span>${esc(a)}</span><span>${k.map(x=>`<kbd>${esc(x)}</kbd>`).join('')}</span>`));s.appendChild(t);
 s.appendChild(el('p','','Manette : sticks pour marcher et regarder, gâchettes pour accélérer et freiner, A sauter, X frapper, Y action, Start pause.'));}

/* ---------- salon entre amis ---------- */
let salon=false,saisie='';
function fermerSalon(){if(!salon)return;salon=false;cacher('#lobby');titre();}
function lobby(){salon=true;ui().close();ui().releaseAll();dessinerSalon();}
function netRefresh(){if(salon)dessinerSalon();titre();}
function joueur(look,nom,info,action){const d=el('div','joueur');const i=el('img','av');i.alt='';i.src=ui().portrait(look||G.chars.DEF);d.appendChild(i);d.appendChild(el('div','',`<b>${esc(nom)}</b><small>${esc(info)}</small>`));if(action)d.appendChild(action);return d;}
function statut(s,N){if(!N.status)return;s.appendChild(el('div','statut'+(N.error?' bad':''),(N.busy?'<i class="tourne"></i>':IC().svg(N.error?'alert':'info'))+`<span>${esc(N.status)}</span>`));}
function dessinerSalon(){const N=G.net,focus=document.activeElement&&document.activeElement.id;const s=feuille('#lobby','Entre amis',fermerSalon);
 if(/claude/.test(location.hostname))s.appendChild(el('div','statut bad',IC().svg('alert')+'<span>Le jeu à plusieurs ne marche pas sur le lien de test Claude : il faut la version hébergée sur un site normal.</span>'));
 statut(s,N);
 if(!N.code){const champ=el('label','champ','<span>Ton pseudo</span>'),n=el('input');n.id='lnom';n.maxLength=14;n.value=S().name||'';n.placeholder='Pseudo';n.autocomplete='off';n.onchange=()=>{const v=n.value.trim().slice(0,14);if(v){S().name=v;G.persist();}else n.value=S().name||'';};champ.appendChild(n);s.appendChild(champ);
  const cols=el('div','cols');s.appendChild(cols);
  const a=el('div','col',`<h3>${IC().svg('plus')} Créer</h3><p>Tu reçois un code et un lien à envoyer à tes amis. Jusqu'à 8 joueurs.</p>`);const c=btn('flag','Créer une partie',()=>N.create());c.id='lcreer';a.appendChild(c);
  const b=el('div','col',`<h3>${IC().svg('key')} Rejoindre</h3>`),i=el('input','codein');i.id='jcode';i.maxLength=4;i.placeholder='CODE';i.autocomplete='off';i.autocapitalize='characters';i.spellcheck=false;i.value=saisie;i.setAttribute('aria-label','Code de la partie');
  i.oninput=()=>{saisie=i.value=i.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);};const va=()=>N.join(i.value);i.onkeydown=e=>{if(e.key==='Enter'){clic();va();}};
  const r=btn('arrow','Rejoindre',va,true);r.id='lrejoindre';b.append(i,r);cols.append(a,b);
  if(!enJeu())s.appendChild(el('p','note','Vous jouez dans la même ville : balades, courses improvisées et missions d\'équipe. Chacun garde son argent et sa progression.'));}
 else if(N.busy){const f=el('div','actions');f.appendChild(btn('close','Annuler',()=>N.leave(),true));s.appendChild(f);}
 else{const haut=el('div','cols');const g=el('div','col',`<h3>${IC().svg('key')} Code de la partie</h3><div class="code4">${[...N.code].map(x=>`<b>${x}</b>`).join('')}</div><div class="lien">${esc(N.lien())}</div>`);
  const f=el('div','actions');f.appendChild(btn('share','Inviter',()=>N.invite()));f.appendChild(btn('copy','Copier le code',()=>N.copyCode(),true));g.appendChild(f);haut.appendChild(g);s.appendChild(haut);
  const gang=N.isHost?S().gang:S().flags.crewName;s.appendChild(el('h3','',`${IC().svg('people')} Joueurs ${N.players.size+1}/8${gang?' · '+esc(gang):''}`));
  const l=el('div','joueurs');l.appendChild(joueur(S().look,S().name||'Toi',(N.isHost?'Toi, tu héberges':'Toi')));
  for(const p of N.players.values()){const gps=enJeu()&&p.seen?btn('pin','GPS',()=>{ST().setWaypoint([p.tx,p.tz]);fermerSalon();},true):null;l.appendChild(joueur(p.look,p.name,(p.id==='h'?'Héberge · ':'')+(p.seen?'En ville':'Au salon'),gps));}
  if(!N.players.size)l.appendChild(el('div','joueur vide','En attente d\'un ami…'));s.appendChild(l);
  const fin=el('div','actions fin');fin.appendChild(enJeu()?btn('play','Retour au jeu',()=>{fermerSalon();G.pc.lock();}):btn('play','Entrer dans la ville',()=>{fermerSalon();$('#tplay').click();}));
  fin.appendChild(btn('door',N.isHost?'Fermer la partie':'Quitter la partie',()=>N.leave(),true));s.appendChild(fin);
  if(enJeu()){s.appendChild(el('h3','',`${IC().svg('target')} Missions d'équipe`));s.appendChild(el('p','note','Tout le monde participe, chacun touche la récompense.'));
   for(const m of ST().TEAM){const r=el('div','row',IC().svg('flag'));r.appendChild(el('div','tx',`<b>${esc(m.title)}</b><span>${euro(m.reward*1.2)} par joueur${m.roles?' · '+esc(m.roles.A)+' (toi) et '+esc(m.roles.B):''}</span>`));const b=btn('','Lancer',()=>{fermerSalon();ST().startTeam(m.id);});b.disabled=ST().busy();r.appendChild(b);s.appendChild(r);}}}
 if(focus){const e=$('#'+focus);if(e&&$('#lobby').contains(e))e.focus({preventScroll:true});}}

/* ---------- clavier : Échap, menus ---------- */
function escape(){if(shown('#ask'))$('#askNo').click();else if(shown('#wheel'))return;else if(ui().panelOpen)ui().close();else if(shown('#mg'))$('#mgx').click();else if(shown('#credits'))cacher('#credits');
 else if(salon){fermerSalon();if(enJeu())G.pc.lock();}else if(shown('#pause'))reprendre();else if(enJeu())pause();}
addEventListener('keydown',e=>{const dans=e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA';
 if(dans){if(e.key==='Escape'){e.target.blur();escape();}else if(e.key==='Enter'&&e.target.id==='askIn')$('#askOk').click();return;}
 if(enJeu()&&!shown('#pause'))return;
 const root=['#ask','#panel','#lobby','#credits','#pause','#title'].find(shown);if(!root)return;
 if(e.key==='Escape'&&!enJeu()){escape();return;}
 const d=e.code==='ArrowDown'?1:e.code==='ArrowUp'?-1:0;if(!d)return;const liste=[...$(root).querySelectorAll('button,input')].filter(x=>!x.disabled&&x.offsetParent!==null);if(!liste.length)return;
 e.preventDefault();const i=liste.indexOf(document.activeElement);liste[i<0?0:(i+d+liste.length)%liste.length].focus();});

return{pause,reprendre,lobby,netRefresh,credits,escape,titre,histoireFinie,qualite,choisirQualite,quitter,fermerTout};
})();
