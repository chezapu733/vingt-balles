/* La Combine : chapitres 1 et 2 joués de bout en bout avec les vrais boutons, puis jeu libre, risques, reprise et petit écran.
   Lancer depuis le dossier qui contient h.js (serveur http sur le port indiqué dans h.js). */
require('./h.js')(async h=>{let p=h.p;const ev=(f,a)=>p.evaluate(f,a),sleep=ms=>p.waitForTimeout(ms);
 let bad=0;const check=(name,ok,extra)=>{console.log((ok?'ok  ':'ECHEC ')+name+(extra!==undefined?' · '+extra:''));if(!ok)bad++;};
 /* dialogues : toucher jusqu'à la fin, en choisissant le bouton « choice » */
 const talk=async(choice=0)=>{for(let k=0;k<80;k++){const st=await ev(c=>{const d=document.querySelector('#dlg');if(d.classList.contains('off'))return 'fini';const bs=d.querySelectorAll('.ch button');if(bs.length){bs[Math.min(c,bs.length-1)].click();return 'choix';}d.click();return 'suite';},choice);if(st==='fini'){await sleep(40);if(await ev(()=>document.querySelector('#dlg').classList.contains('off')))return;}await sleep(15);}};
 const step=s=>h.run(s||.6);
 const act=async()=>{await step(.4);return ev(()=>{const b=document.querySelector('#bAct');return b.classList.contains('off')?'':b.textContent;});};
 const tapAct=async re=>{const t=await act();if(!re.test(t)){check('bouton d’action '+re,false,'affiché : « '+t+' »');return false;}await p.tap('#bAct');await sleep(60);return true;};
 const close=()=>ev(()=>G.ui.close());
 const obj=()=>ev(()=>({ch:G.save.labo.ch+1,i:G.save.labo.i,texte:G.labo.objectiveText()}));
 const go=async(x,z)=>{await ev(([x,z])=>{const g=G.game;if(g.P.car)g.exitCar(true);g.setWanted(0);g.tp(x,z);for(let i=0;i<10;i++)G.debug.step(1/30);},[x,z]);};
 const goContact=async()=>{const c=await ev(()=>G.labo.contact());await go(c.x,c.z+(c.own?1.5:-1.6));};
 const goDoor=async id=>{const s=await ev(id=>G.labo.doorSpot(id),id||'cave');await go(s[0],s[1]);};
 const phone=async tab=>{if(await ev(()=>!G.ui.panelOpen)){await p.tap('#bPhone');await sleep(80);await p.locator('#pbody .app',{hasText:'Affaires'}).tap();await sleep(80);}else await ev(()=>G.ui.app('biz'));
  if(tab){await p.locator(`.ltabs button[data-tab="${tab}"]`).tap();await sleep(80);}};
 const cell=(x,y)=>ev(([x,y])=>G.laboInt.screenOf(x,y),[x,y]);
 const items=()=>ev(()=>G.save.labo.own.cave.items.map(i=>({t:i.type,x:i.x,y:i.y,r:i.r,job:i.job?Math.round(i.job.t):null})));
 const tapItem=async type=>{const it=await ev(t=>{const i=G.save.labo.own[G.laboInt.room].items.find(i=>i.type===t);return i&&{x:i.x,y:i.y};},type);const[sx,sy]=await cell(it.x,it.y);await p.touchscreen.tap(sx,sy);await sleep(150);};
 const title=()=>ev(()=>G.ui.panelOpen?document.querySelector('#ptitle').textContent:'');
 /* une fournée complète : couveuse puis établi, avec les boutons du jeu */
 const batch=async(prod='nuage')=>{await tapItem('couveuse');if(await title()==='')await tapItem('couveuse');if(!await p.locator(`#pbody .row[data-p="${prod}"] .btn`).count()){await h.shot('debug');console.log('DEBUG panneau « '+await title()+' »',JSON.stringify(await items()),await ev(()=>JSON.stringify({stock:G.save.labo.stock,sale:G.save.labo.sale,inside:G.labo.inside,dlg:!document.querySelector('#dlg').classList.contains('off'),p:document.querySelector('#pbody').textContent.slice(0,200)})));}
  await p.locator(`#pbody .row[data-p="${prod}"] .btn`).first().tap();await sleep(60);await close();await step(25);await tapItem('couveuse');await sleep(60);
  await close();await tapItem('table');await p.locator('#pbody .btn',{hasText:'Emballer'}).first().tap();await sleep(60);await close();await step(8);};

 await h.play();await step(1);
 check('départ avec 20 €',await ev(()=>G.save.money===20));
 /* ---------- on accepte la combine ---------- */
 await p.tap('#bPhone');await sleep(100);await h.shot('c01_telephone');
 await p.locator('#pbody .app',{hasText:'Affaires'}).tap();await sleep(80);await h.shot('c02_affaires_intro');
 await p.locator('#pbody .btn',{hasText:'J’en suis'}).tap();await sleep(150);await h.shot('c03_appel_nox');await talk();await step(3);
 check('chapitre 1 lancé',(await obj()).ch===1,(await obj()).texte);await h.shot('c04_objectif_ville');
 /* 1. Mamie Lou */
 await goContact();check('bouton Mamie Lou',/Mamie Lou/.test(await act()),await act());await h.shot('c05_lou');await tapAct(/Combine/);await talk();await step(1);
 check('la cave et le matériel sont donnés',await ev(()=>!!G.save.labo.own.cave&&G.save.labo.inv.length===2&&G.save.labo.i===1));
 /* 2. installer */
 await goDoor('cave');await step(1);await h.shot('c06_porte_cave');await tapAct(/Entrer/);await step(1);await sleep(400);
 check('on est dans la cave',await ev(()=>G.labo.inside&&document.body.classList.contains('indoor')));await h.shot('c07_cave_vide');
 await p.tap('#lEdit');await sleep(200);await h.shot('c08_amenager');
 await p.locator('#lbar button[data-k="couveuse"]').tap();await sleep(150);await p.locator('#lbar button[data-k="table"]').tap();await sleep(250);await h.shot('c09_posees');
 let its=await items();check('les deux machines sont posées',its.length===2,JSON.stringify(its));
 /* glisser la couveuse vers le fond à droite, avec un vrai glissé */
 {const c=its.find(i=>i.t==='couveuse'),[x0,y0]=await cell(c.x,c.y),[x1,y1]=await cell(4,1);await p.mouse.move(x0,y0);await p.mouse.down();await p.mouse.move((x0+x1)/2,(y0+y1)/2,{steps:5});await p.mouse.move(x1,y1,{steps:5});await sleep(150);await h.shot('c10_glisser');await p.mouse.up();await sleep(150);
  const n=(await items()).find(i=>i.t==='couveuse');check('glisser-déposer',n.x===4&&n.y===1,n.x+','+n.y);
  /* sur une case occupée : refusé, la machine revient */
  const t=(await items()).find(i=>i.t==='table'),[a,b]=await cell(4,1),[c2,d]=await cell(t.x,t.y);await p.mouse.move(a,b);await p.mouse.down();await p.mouse.move(c2,d,{steps:6});await p.mouse.up();await sleep(150);
  const m=(await items()).find(i=>i.t==='couveuse');check('case occupée refusée',m.x===4&&m.y===1,m.x+','+m.y);
  /* tourner l'établi */
  const[tx,ty]=await cell(t.x,t.y);await p.touchscreen.tap(tx,ty);await sleep(150);await p.locator('#lbar button[data-k="rot"]').tap();await sleep(200);const r=(await items()).find(i=>i.t==='table');check('tourner',r.r===1,'r='+r.r);await h.shot('c11_tournee');await p.locator('#lbar button[data-k="rot"]').tap();await sleep(100);
  check('ranger et boutique visibles',await p.locator('#lbar button[data-k="store"]').isVisible()&&await p.locator('#lbar button[data-k="shop"]').isVisible());
  await p.locator('#lbar button[data-k="shop"]').tap();await sleep(150);await h.shot('c12_boutique');await close();}
 await p.locator('#lbar button[data-k="done"]').tap();await step(1.5);
 check('étape « installer » validée',(await obj()).i===2,(await obj()).texte);await h.shot('c13_cave_installee');
 /* 3. première fournée */
 await tapItem('couveuse');check('le panneau de la couveuse s’ouvre au toucher',/Couveuse/.test(await title()),await title());await h.shot('c14_panneau_couveuse');
 await p.locator('#pbody .row[data-p="nuage"] .btn').first().tap();await sleep(100);await step(3);await sleep(600);await h.shot('c15_fournee_en_cours');
 check('la fabrication avance panneau ouvert',await ev(()=>{const j=G.save.labo.own.cave.items.find(i=>i.type==='couveuse').job;return j&&j.t<j.T;}));
 await close();await step(22);await sleep(300);await h.shot('c16_pret');await tapItem('couveuse');await step(1.5);
 check('4 billes récupérées',await ev(()=>G.labo.units(G.save.labo.stock)===4&&G.save.labo.i===3),(await obj()).texte);await close();
 /* 4. emballer */
 await tapItem('table');await h.shot('c17_panneau_etabli');await p.locator('#pbody .btn',{hasText:'Emballer'}).tap();await sleep(80);await close();await step(8);
 check('pochettes prêtes',await ev(()=>G.save.labo.stock.some(s=>s.pack&&s.n===4)&&G.save.labo.i===4),(await obj()).texte);
 /* 5. Zo */
 await p.tap('#lExit');await step(1.5);check('sortie de la cave',await ev(()=>!G.labo.inside&&!document.body.classList.contains('indoor')));
 await goContact();await h.shot('c18_zo');await tapAct(/Combine : Zo/);await sleep(100);await talk();await step(1);await talk();await step(1);await talk();await step(1);
 check('chapitre 2 ouvert',(await obj()).ch===2,(await obj()).texte);
 check('argent sale et récompense',await ev(()=>G.save.labo.sale===40&&G.save.money===120),await ev(()=>G.save.money+' € propre, '+G.save.labo.sale+' € sale'));
 check('tambour offert',await ev(()=>G.save.labo.inv.some(i=>i.type==='melangeur')));
 /* reprise : rechargement au milieu de l'histoire */
 await h.run(6);await p.reload();await p.waitForSelector('#title:not(.off)',{timeout:200000});await h.play();await step(1);
 check('après rechargement',await ev(()=>G.save.labo.ch===1&&!!G.save.labo.own.cave&&!G.labo.inside&&G.save.labo.own.cave.items.length===2),(await obj()).texte);
 /* ---------- chapitre 2 : servir 3 commandes ---------- */
 await goDoor('cave');await tapAct(/Entrer/);await step(1);await batch();await batch();
 check('stock pour vendre',await ev(()=>G.labo.units(G.save.labo.stock)>=8),await ev(()=>G.labo.units(G.save.labo.stock)));
 await p.tap('#lExit');await step(1);
 for(let n=0;n<3;n++){for(let k=0;k<40&&!await ev(()=>G.save.labo.ord.some(o=>o.st==='new'));k++)await step(4);
  await phone('orders');if(n===0)await h.shot('c19_commandes');await p.locator('.lorder .btn',{hasText:'Accepter'}).first().tap();await sleep(80);await close();await step(1);
  const o=await ev(()=>G.save.labo.ord.find(o=>o.st==='ok'));
  const s=await ev(id=>G.labo.clientSpot(G.labo.CLIENTS.find(c=>c.id===id)),o.c);await go(s[0],s[1]+1.6);await step(1);if(n===0)await h.shot('c20_livraison');
  const have=await ev(o=>G.labo.count(o),o);if(have<o.n){await ev(o=>G.labo.addLot(G.save.labo.stock,{p:o.p,q:Math.max(o.q,1),fx:o.fx?[o.fx]:[],pack:true,n:o.n}),o);console.log('    (stock complété pour',o.c,o.p,o.fx||'',')');}
  await tapAct(/Remettre/);await step(1);check('commande '+(n+1)+' livrée à '+o.c,await ev(id=>!G.save.labo.ord.some(x=>x.id===id),o.id),await ev(()=>G.save.labo.sale+' € sale'));await talk(0);}
 await step(1.5);check('étape « 3 commandes » validée',(await obj()).i>=1,(await obj()).texte);
 /* mélanger */
 await goDoor('cave');await tapAct(/Entrer/);await step(1);await p.tap('#lEdit');await sleep(100);await p.locator('#lbar button[data-k="melangeur"]').tap();await sleep(150);await p.locator('#lbar button[data-k="done"]').tap();await step(.5);
 await tapItem('couveuse');await p.locator('#pbody .row[data-p="nuage"] .btn').first().tap();await close();await step(25);await tapItem('couveuse');await close();
 await tapItem('melangeur');await h.shot('c21_melange');
 if(await p.locator('#pbody .row[data-a="piment"]').count()===0){await p.locator('#pbody .btn',{hasText:'Choisir'}).first().tap();await sleep(100);await h.shot('c21_melange');}
 await p.locator('#pbody .row[data-a="piment"] .btn').tap();await sleep(80);await close();await step(14);await tapItem('melangeur');await step(1.5);await close();
 check('étape « mélange » validée',(await obj()).i>=2,(await obj()).texte);
 check('effet ajouté',await ev(()=>G.save.labo.stock.some(s=>s.fx.includes('flotte'))));
 await tapItem('table');await p.locator('#pbody .btn',{hasText:'Emballer'}).first().tap();await close();await step(8);
 await h.shot('c22_cave_trois_machines');
 /* Nox */
 await p.tap('#lExit');await step(1);await goContact();await h.shot('c23_nox');await tapAct(/Nox/);await sleep(80);
 for(let k=0;k<10&&!await ev(()=>document.querySelectorAll('#dlg .ch button').length);k++){await p.tap('#dlg');await sleep(80);}await sleep(500);await h.shot('c24_choix');await talk(0);await step(1);await talk(0);await step(1);
 check('choix de Nox enregistré',await ev(()=>G.save.flags.c_nox==='associe'&&G.save.labo.i===3),(await obj()).texte);
 /* blanchir */
 await ev(()=>{if(G.save.labo.sale<170){console.log('complément argent sale');G.save.labo.sale=170;}});
 await phone('cash');await h.shot('c25_argent');await p.locator('#pbody .btn',{hasText:'Blanchir'}).first().tap();await sleep(80);await close();
 const before=await ev(()=>G.save.money);await h.run(33);await talk(0);await step(1);await talk(0);await step(1);await talk(0);
 check('argent blanchi',await ev(b=>G.save.money>b+100,before),await ev(()=>G.save.money+' €'));
 check('chapitre 2 terminé : histoire jouable finie',await ev(()=>G.save.combineFinie===true&&G.labo.storyDone()&&G.save.labo.ch===2&&!G.labo.objective()));
 await step(3);await h.shot('c26_jeu_libre');
 check('l’objectif principal reprend',await ev(()=>!/Combine/.test(document.querySelector('#obj').textContent)),await ev(()=>document.querySelector('#obj').textContent));
 await phone('story');await h.shot('c27_histoire');check('onglets entiers (844)',await ev(()=>[...document.querySelectorAll('.ltabs span')].every(s=>s.offsetWidth<=s.parentNode.clientWidth)),await ev(()=>innerWidth+' '+[...document.querySelectorAll('.ltabs span')].map(s=>s.offsetWidth+'/'+s.parentNode.clientWidth)));await phone('clients');await h.shot('c28_clients');await phone('stock');await h.shot('c29_stock');await phone('locals');await h.shot('c30_locaux');
 /* ---------- jeu libre : nouveau local, améliorations ---------- */
 await close();await ev(()=>{G.save.labo.blanch=[];G.save.money=6000;});/* le blanchiment en cours ajouterait des euros entre-temps */await phone('locals');await p.locator('#pbody .btn',{hasText:'Acheter'}).tap();await sleep(100);await close();
 check('atelier acheté (argent propre)',await ev(()=>!!G.save.labo.own.atelier&&G.save.money===2000),await ev(()=>G.save.money+' € '+Object.keys(G.save.labo.own)));
 await ev(()=>{G.labo.buyMachine('etagere');G.labo.buyMachine('lampe');G.labo.buyMachine('ventilo');G.labo.buyMachine('plante');G.labo.buyMachine('couveuse');});
 await goDoor('atelier');await h.shot('c31_porte_atelier');await tapAct(/Entrer/);await step(1);await p.tap('#lEdit');await sleep(100);
 for(const t of['couveuse','etagere','lampe','ventilo','plante']){await p.locator(`#lbar button[data-k="${t}"]`).tap();await sleep(120);}await p.locator('#lbar button[data-k="done"]').tap();await step(1);
 check('atelier aménagé',await ev(()=>G.save.labo.own.atelier.items.length===5&&G.labo.capacity()===120));
 await tapItem('couveuse');await p.locator('#pbody .lup .btn').tap();await sleep(150);check('couveuse améliorée',await ev(()=>G.save.labo.own.atelier.items.find(i=>i.type==='couveuse').lv===2));await h.shot('c32_amelioree');await close();await step(1);await h.shot('c33_atelier');
 /* marcher jusqu'à la porte au joystick */
 await ev(()=>{for(let i=0;i<150;i++){const P=G.laboInt.P,dx=(0)-P.x,dz=3.6-P.z,d=Math.hypot(dx,dz)||1;G.game.input.mx=dx/d;G.game.input.my=dz/d;G.debug.step(1/30);}G.game.input.mx=G.game.input.my=0;});
 check('à la porte, on peut sortir',/Sortir/.test(await act()),await act());await tapAct(/Sortir/);check('sorti',await ev(()=>!G.labo.inside));
 /* ---------- négociation, contrôle, arrestation ---------- */
 const risk=await ev(async()=>{const l=G.save.labo,sleep=ms=>new Promise(r=>setTimeout(r,ms)),out={};G.game.tp(400,663);for(let i=0;i<20;i++)G.debug.step(1/30);
  l.ord.length=0;const o=G.labo.newOrder();const before=o.price;G.labo.negotiate(o,.15,0);out.nego=o.st==='ok'&&o.price>before;
  G.labo.addLot(l.stock,{p:o.p,q:2,fx:o.fx?[o.fx]:[],pack:true,n:o.n});const n=G.labo.units(l.stock);out.controle=G.labo.control(true);await sleep(30);out.dlg=!document.querySelector('#dlg').classList.contains('off');
  for(let i=0;i<20;i++){const d=document.querySelector('#dlg');if(d.classList.contains('off'))break;const b=d.querySelectorAll('.ch button');if(b.length)b[0].click();else d.click();await sleep(10);}await sleep(30);
  out.saisi=G.labo.units(l.stock)===n-o.n&&!l.ord.includes(o);
  const o2=G.labo.newOrder();G.labo.accept(o2);G.labo.addLot(l.stock,{p:o2.p,q:2,fx:[],pack:true,n:o2.n});l.sale=1000;G.labo.busted();out.arret=l.sale===600&&!l.ord.includes(o2);
  G.save.money=0;l.sale=0;const s=l.stock.splice(0);for(const id in l.own)for(const it of l.own[id].items)it.job=null;l.ord.length=0;out.secours=G.labo.gratis('nuage',false);l.stock.push(...s);return out;});
 check('négociation réussie',risk.nego);check('contrôle : dialogue et saisie',risk.controle&&risk.dlg&&risk.saisi,JSON.stringify(risk));check('arrestation : argent sale et sac saisis',risk.arret);check('germe avancé quand on n’a plus rien',risk.secours);
 /* ---------- revenir demain : contrats, marché, absence, collection ---------- */
 const day=await ev(async()=>{const J=G.laboJour,l=G.save.labo,out={},base=new Date(2027,2,10,12).getTime();l.ord.length=0;
  J.clock=()=>base;l.jour=null;J.tick();const j=J.state();out.trois=j.list.length===3&&!!j.big;const a=JSON.stringify(j.list.map(q=>[q.c,q.n])),m=JSON.stringify(J.market().m)+J.market().fx;
  J.clock=()=>base+3600e3;out.stable=m===JSON.stringify(J.market().m)+J.market().fx;
  const q=j.list[0],money=G.save.money;out.pasAvant=!J.claim(q);l.n[q.c]+=q.n;out.paye=J.claim(q)&&G.save.money===money+q.pay&&!J.claim(q);
  const big=j.big;l.n[big.c]+=big.n;out.trophee=J.claim(big)&&j.tro.length===1;
  /* absence de 3 jours : ventes plafonnées, nouveaux contrats */
  l.stock.length=0;G.labo.addLot(l.stock,{p:'nuage',q:1,fx:[],pack:true,n:100});const sale=l.sale;J.clock=()=>base+3*86400e3;J.tick();
  out.plafond=G.labo.units(l.stock)===76&&l.sale>sale;out.neuf=j.day===J.dayKey(base+3*86400e3)&&a.length>0&&j.list.every(q=>!q.got);out.bilan=G.ui.panelOpen&&/absence/.test(document.querySelector('#ptitle').textContent);
  return out;});
 check('3 contrats du jour et 1 de la semaine',day.trois&&day.stable,JSON.stringify(day));check('récompense une seule fois, et objet de collection',day.pasAvant&&day.paye&&day.trophee);check('absence : ventes plafonnées à 24, nouveaux contrats, bilan',day.plafond&&day.neuf&&day.bilan);
 await h.shot('c34_absence');await p.locator('#pbody .btn',{hasText:'Voir'}).tap();await sleep(200);await h.shot('c35_du_jour');check('onglet du jour',await p.locator('#pbody .lday').count()===3&&await p.locator('#pbody .lbig').count()===1);
 await ev(()=>{document.querySelector('#pbody').scrollTop=9999;});await h.shot('c36_collection');await close();await ev(()=>{G.laboJour.clock=()=>Date.now();});
 /* ---------- la sauvegarde s'exporte toujours ---------- */
 check('sauvegarde relisible',await ev(()=>{G.persist();const o=JSON.parse(localStorage.getItem('vingt_balles_v1'));return o.labo.own.cave.items.length===3&&o.combineFinie===true;}));
 /* ---------- petit écran ---------- */
 /* vraie page en 568×320, avec la même sauvegarde */
 {const saved=await ev(()=>localStorage.getItem('vingt_balles_v1')),url=p.url(),ctx=await p.context().browser().newContext({viewport:{width:568,height:320},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  await ctx.addInitScript(s=>{if(!localStorage.getItem('vingt_balles_v1'))localStorage.setItem('vingt_balles_v1',s);},saved);await p.close();p=await ctx.newPage();p.on('pageerror',e=>h.errs.push(e.message));p.on('console',m=>{if(m.type()==='error')h.errs.push(m.text().slice(0,300));});
  await p.goto(url);await p.waitForSelector('#title:not(.off)',{timeout:200000});await p.click('#tplay');await sleep(800);
  const dir=require('path').join(__dirname,'shots')+'/';h.shot=n=>p.screenshot({path:dir+n+'.png'});h.run=sec=>ev(s=>{for(let i=0;i<s*30;i++)G.debug.step(1/30);},sec);}await goDoor('cave');await tapAct(/Entrer/);await step(1);await sleep(300);await h.shot('s01_cave_568');
 await p.tap('#lEdit');await sleep(200);await h.shot('s02_amenager_568');await p.locator('#lbar button[data-k="done"]').tap();await step(.5);
 await tapItem('couveuse');await h.shot('s03_couveuse_568');await close();await p.tap('#lExit');await step(1);await h.shot('s04_ville_568');
 await ev(()=>{G.save.labo.ord.length=0;G.labo.newOrder();});await phone('orders');await h.shot('s05_commandes_568');check('onglets entiers (568)',await ev(()=>innerWidth===568&&[...document.querySelectorAll('.ltabs span')].every(s=>s.offsetWidth<=s.parentNode.clientWidth)),await ev(()=>innerWidth+' px'));await phone('cash');await h.shot('s06_argent_568');await close();
 console.log(bad?bad+' ÉCHEC(S)':'TOUT PASSE');
},{money:20,debt:5000,story:0,time:13});
