/* Histoire, choix, dette, missions, boulots, défis, argent, secrets */
'use strict';
G.story=(()=>{
const T=THREE,W=()=>G.world,GM=()=>G.game,S=()=>G.save,ui=()=>G.ui,PL=()=>G.world.PLACES;
const F=()=>G.save.flags;
const look=o=>Object.assign({g:'f',skin:1,hair:0,hairC:0,top:0,pants:0,shoes:0,acc:0,outfit:''},o);

/* ---------- personnages ---------- */
/* « at » : lieu où le personnage se trouve en ce moment (null : il n'est pas en ville) */
const KROSS_LOOK=look({g:'f',skin:0,hair:3,hairC:3,outfit:'suit'});
const PEOPLE={
 zo:{name:'Zo',role:'Meilleure amie, zéro limite',at:'chezzo',look:look({g:'f',skin:2,hair:6,hairC:6,top:4,pants:2,shoes:2})},
 malik:{name:'Malik',role:'Mécano et pilote',get at(){return F().malik==='ban'?null:'qg';},look:look({g:'m',skin:4,hair:5,hairC:0,outfit:'work',shoes:1})},
 yuki:{name:'Yuki',role:'Hackeuse de l\'arcade',get at(){return F().end==='take'&&!F().rendu?null:'arcade';},look:look({g:'f',skin:0,hair:1,hairC:7,top:6,pants:2,acc:4,shoes:0})},
 lou:{name:'Mamie Lou',role:'Épicière. Sait tout.',get at(){return ferme('epicerie')?null:'epicerie';},look:look({g:'f',skin:1,hair:3,hairC:5,top:8,pants:4,acc:1})},
 varga:{name:'M. Varga',role:'Ton créancier',get at(){return F().end==='expose'&&!F().libre?null:'banque';},look:look({g:'m',skin:0,hair:0,hairC:0,outfit:'suit',acc:1})},
 rico:{name:'Rico',role:'Chef des Scorpions',get at(){return F().accuse==='rico'?null:'entrepot';},look:look({g:'m',skin:2,hair:4,hairC:4,top:1,pants:2,acc:1})},
 nox:{name:'Capitaine Nox',role:'Contrebande en tout genre',at:'contrebande',look:look({g:'m',skin:3,hair:2,hairC:5,top:0,pants:3,acc:3})},
 vera:{name:'Madame V.',role:'Cliente généreuse',get at(){return attend('cliente')?'musee':null;},look:KROSS_LOOK},
 sami:{name:'Sami',role:'Ancien coursier de Varga',get at(){const c=chapter();return F().varga==='warn'&&c>=3||F().varga==='give'&&c>=5?'gare':null;},look:look({g:'m',skin:1,hair:1,hairC:1,top:3,pants:1})},
 kross:{name:'Vera Kross',role:'La femme en haut de la tour',get at(){return chapter()>=3&&F().end!=='expose'?'kross':null;},look:KROSS_LOOK},
 momo:{name:'Momo',role:'Coiffeur endetté, comme toi',look:look({g:'m',skin:3,hair:5,hairC:0,top:5,pants:4,acc:1})},
 recit:{name:'Épilogue',role:'',look:look({g:'f',skin:2,hair:2,hairC:5,top:0,pants:2})},
 moi:{name:'Toi',look:null}
};
const L=(who,text)=>({who,text});
/* ce que dit au téléphone celui qui a la mission suivante */
const APPELS={zo:L('zo','C’est moi. J’ai un truc pour toi, ramène-toi vite.'),malik:L('malik','Salut, c’est Malik. Passe au garage, j’ai besoin de toi.'),
 yuki:L('yuki','C’est Yuki. Viens à l’arcade, on ne parle pas de ça au téléphone.'),lou:L('lou','Allô, mon petit ? C’est Mamie Lou. Passe à l’épicerie, il faut qu’on parle.'),
 varga:L('varga','Monsieur Varga à l’appareil. Nous avons à parler, vous et moi.'),rico:L('rico','C’est Rico. Tu viens à l’entrepôt. Et tu viens seul.'),
 nox:L('nox','Capitaine Nox. J’ai une cargaison qui attend, et elle n’attendra pas longtemps.'),vera:L('vera','Bonsoir. J’aurais un service à vous demander, très bien payé.'),
 kross:L('kross','Vera Kross. Montez me voir, je vous offre la vue.'),sami:L('sami','C’est Sami. Retrouve-moi à la gare, je sais des choses.')};
const nom=()=>S().name||'toi';

/* ---------- jauges : Quartier (rep) et Milieu ---------- */
const borne=v=>clamp(v,-10,20);
function jauges(q,m){if(q)S().rep=borne(S().rep+q);if(m)S().milieu=borne((S().milieu||0)+m);const t=[];if(q)t.push(`Quartier ${q>0?'+':''}${q}`);if(m)t.push(`Milieu ${m>0?'+':''}${m}`);if(t.length)ui().toast('⭐ '+t.join(' · '),q<0?'bad':'good');}
const bonus=v=>clamp(v||0,0,10);
const gain=n=>{S().money+=n;};

/* ---------- missions principales ---------- */
/* Une mission peut avoir : si() pour n'exister que selon les choix, cache : personnages retirés du décor pendant la mission.
   « intro », « steps », « outro » et « reward » peuvent dépendre des choix (accesseurs). */
/* points de la ville (carte de Chambéry) */
const PT=G.CARTE.pts,SAMI_DEST=PT.sami_vers,plus=(a,dx,dz)=>[a[0]+dx,a[1]+dz];
const MAIN=[
 /* ===== chapitre 1 : Vingt balles ===== */
 {id:'arrivee',ch:1,title:'Vingt balles',giver:'zo',reward:40,
  intro:[L('zo','Te voilà ! Alors, cette grande arrivée ? T\'as combien sur toi ?'),L('moi','Vingt euros. Et une dette de cinq mille.'),L('zo','Cinq mille ?! Depuis quand tu dépenses, toi ?'),L('moi','C\'est pas moi. C\'est l\'oncle Dédé. Il a signé, il a disparu, et un certain Varga a racheté le papier. Avec mon nom dessus.'),L('zo','Ok. Ici on a une règle : on accepte TOUS les boulots. Mamie Lou a un colis qui attend à l\'épicerie.')],
  steps:[{t:'talk',at:'epicerie',who:'lou',text:'Va voir Mamie Lou à l\'épicerie',lines:[L('lou','Ah, l\'amie de Zo. Enfin, amie… elle me doit onze yaourts.'),L('lou','Porte ça au studio de la rue Basse. Ne le secoue pas. Il mord.')]},
   {t:'go',at:'studio',text:'Livre le colis au studio rue Basse'}],
  outro:[L('zo','Premier boulot, premier billet. Varga viendra réclamer : il fixe des échéances, regarde en haut de l\'écran.'),L('zo','Passe voir Slice City, ils cherchent quelqu\'un.')]},
 {id:'pizza1',ch:1,title:'Chaud devant',giver:'zo',reward:90,
  intro:[L('zo','Slice City. Trois pizzas, un scooter, un chrono. Tu peux garder le mien, l\'orange devant chez moi.')],
  steps:[{t:'go',at:'pizza',text:'Récupère les pizzas chez Slice City'},{t:'go',at:'chezzo',text:'Livraison 1 : chez Zo (elle a commandé, évidemment)',time:80,lend:'zig'},{t:'go',at:'hopital',text:'Livraison 2 : l\'hôpital',time:80},{t:'go',at:'police',text:'Livraison 3 : le commissariat. Reste calme.',time:75}],
  outro:[L('zo','Livrer les flics avec mon scooter sans assurance. Je suis fière.'),L('zo','Mamie Lou veut te voir. Ça parle de yaourts.')]},
 {id:'yaourts',ch:1,title:'Les onze yaourts',giver:'lou',reward:80,
  intro:[L('lou','Mon livreur a fait tomber la caisse. Onze yaourts à la fraise sur le trottoir.'),L('lou','Ramasse-les avant qu\'ils tournent. Zo me doit les mêmes, ça fera un précédent.')],
  steps:[{t:'pick',items:PT.yaourts,text:'Ramasse les yaourts',icon:'🥛',time:100},
   {t:'talk',at:'epicerie',who:'lou',text:'Rapporte les yaourts à Mamie Lou',lines:[L('lou','Onze. Personne ne m\'en avait jamais rendu onze.'),L('lou','Derrière la réserve, il y a une porte. Si la police te court après, tu entres et tu te tais.')]}],
  outro:[L('zo','Elle t\'a donné sa planque ?! Moi, en huit ans, j\'ai eu un calendrier.'),L('zo','Malik veut te voir au QG. Il a un « petit problème à plumes ».')],done:()=>{F().planque=1;jauges(1,0);}},
 {id:'poulet',ch:1,title:'Bernard s\'est échappé',giver:'malik',reward:150,
  intro:[L('malik','Bernard. Poulet de compétition. Trois fois champion du quartier.'),L('malik','Il s\'est barré avec ma clé de douze. Attrape-le, il traîne près du terrain de basket.')],
  steps:[{t:'chicken',at:'basket',text:'Attrape Bernard le poulet'},{t:'go',at:'qg',text:'Ramène Bernard au QG'}],
  outro:[L('malik','Mon champion ! Pour ça, je te bidouille tes moteurs. Tout ce que tu conduis ira plus vite.'),L('malik','Au fait, un huissier s\'est garé devant mon atelier. Enfin, « garé ».')],done:()=>{F().tuning=1;}},
 {id:'depanneuse',ch:1,title:'Dépanneuse sans permis',giver:'malik',reward:200,
  intro:[L('malik','L\'huissier a laissé sa voiture en travers de la rue pour venir compter mes outils.'),L('malik','On va la ranger. Au dépôt Zip!, par exemple. Sans une rayure : je suis mécano, pas un sauvage.')],
  steps:[{t:'steal',at:PT.huissier,car:'puce',text:'« Déplace » la voiture de l\'huissier'},{t:'go',at:'zip',veh:'mission',text:'Gare-la au dépôt Zip!'}],
  outro:[L('malik','Il va la chercher trois jours. J\'ai gagné trois jours. Et l\'atelier en a bien besoin, crois-moi.'),L('zo','Varga t\'attend devant la banque. Il a son sourire. Le mauvais.')]},
 /* ===== chapitre 2 : Les intérêts ===== */
 {id:'varga1',ch:2,title:'Des nouvelles de Varga',giver:'varga',reward:300,
  intro:[L('varga','Bonjour. Je viens prendre des nouvelles de mon argent. Votre oncle en prenait très peu.'),L('varga','Je peux être patient, si vous me rendez service. Sami, mon coursier, vient de quitter la banque en voiture. Suivez-le. Discrètement.')],
  steps:[{t:'follow',from:PT.varga_de,to:SAMI_DEST,text:'File la voiture verte sans te faire repérer (ni la perdre)'},
   {t:'talk',at:null,who:'moi',text:'Prends la photo',acteurs:[{id:'sami',at:plus(SAMI_DEST,2,3)},{id:'kross',at:plus(SAMI_DEST,4,3)}],
    lines:[L('moi','Sami descend. Il remet une clé USB à une femme en tailleur. Clic. J\'ai la photo.'),L('sami','Toi ?! T\'es la personne sur la liste de Varga. S\'il voit cette photo, je disparais.'),L('moi','Il n\'a pas l\'air dangereux. Il a l\'air terrifié. Je fais quoi ?')],
    choice:{key:'varga',options:[{label:'Donner la photo à Varga (+400 €)',val:'give',eff:()=>{gain(400);jauges(-1,2);}},{label:'Prévenir Sami et mentir à Varga',val:'warn',eff:()=>jauges(2,-1)}]}}],
  get outro(){return F().varga==='give'?[L('varga','Excellent. Vous voyez, quand vous voulez. Voici pour vous.'),L('lou','Sami n\'est pas rentré ce soir. Sa mère colle des affiches. Fais attention à qui tu rends service.')]:[L('varga','Une photo floue ? Décevant.'),L('lou','Sami est passé. Il dit merci, et qu\'il se souviendra. Il dit aussi : « Varga travaille pour la Tour ».')];}},
 {id:'filature2',ch:2,title:'Les Scorpions',giver:'malik',reward:400,
  intro:[L('malik','Les Scorpions ont tagué le QG. Et volé ma cafetière. Ça, c\'est la guerre.'),L('malik','Passe à l\'armurerie si tu veux une batte, sinon tes poings feront l\'affaire. Ils traînent au nord-ouest, derrière le parc du Verney.')],
  steps:[{t:'fight',at:PT.scorpions,n:3,text:'Mets les Scorpions au tapis'},{t:'pick',items:[plus(PT.scorpions,0,3)],text:'Récupère la cafetière',icon:'☕'},{t:'talk',at:null,who:'rico',text:'Rico veut parler',acteurs:[{id:'rico',at:plus(PT.scorpions,3,4)}],
   lines:[L('rico','Pas mal. Vraiment pas mal. Bosse avec nous : meilleures paies, moins de questions.'),L('moi','Et mes potes ?'),L('rico','Tes potes te rapportent des cafetières. Moi je te rapporte du cash.')],
   choice:{key:'gang',options:[{label:'Rester avec l\'équipe',val:'crew',eff:()=>jauges(2,0)},{label:'Travailler aussi pour les Scorpions (+600 €)',val:'scorp',eff:()=>{gain(600);jauges(-1,3);}}]}}],
  get outro(){return F().gang==='scorp'?[L('rico','Sage décision. Tes petits boulots « sensibles » paient mieux dès aujourd\'hui. On se reverra.'),L('zo','…T\'as signé avec les mecs à la cafetière ?')]:[L('zo','Je savais que tu nous lâcherais pas. Rico, lui, n\'oubliera pas.'),L('malik','La cafetière ! Tiens, elle fait un drôle de bruit. Sûrement le calcaire.')];}},
 {id:'recouvrement',ch:2,title:'Recouvrement',giver:'varga',reward:250,
  intro:[L('varga','Votre filature a plu. Voici un exercice de confiance.'),L('varga','Momo, le coiffeur, me doit trois cents euros. Allez les chercher. Ou ses fauteuils.')],
  steps:[{t:'go',at:PT.momo,text:'Va au salon de Momo',lend:'zig'},
   {t:'talk',at:null,who:'momo',text:'Parle à Momo',acteurs:[{id:'momo',at:plus(PT.momo,2,2)}],
    lines:[L('momo','Trois cents ? Hier c\'était deux cents. Il me reste un fauteuil et une photo de ma fille.'),L('moi','Lui aussi, il a signé sans lire les petites lignes. On se ressemble un peu trop.')],
    choice:{key:'momo',options:[{label:'Saisir les fauteuils (+500 €)',val:'saisir',eff:()=>{gain(500);jauges(-2,1);}},{label:'Mentir à Varga : « il est parti » (dette +200 €)',val:'mentir',eff:()=>{S().debt+=200;S().penal+=200;jauges(1,0);}},{label:'Payer pour lui (300 €)',val:'payer',cost:300,eff:()=>jauges(3,0)}]}}],
  get outro(){const v=F().momo;return v==='saisir'?[L('varga','Propre et rapide. Vous avez un avenir.'),L('lou','Momo a baissé le rideau ce matin. Je ne te dis rien. Je te regarde, c\'est tout.')]:v==='payer'?[L('momo','Personne n\'avait jamais payé pour moi. Si un jour il faut témoigner, je viens.'),L('varga','Payer la dette d\'un autre. Curieux placement.')]:[L('varga','Parti. Comme votre oncle. J\'ajoute les frais à votre compte.'),L('momo','Merci. Je vais me faire discret. Pour un coiffeur, c\'est un métier.')];}},
 {id:'cliente',ch:2,title:'Une cliente en or',giver:'vera',reward:700,
  intro:[L('vera','Vous êtes la personne qui accepte tous les boulots ? Charmant. Et si rare.'),L('vera','Un concurrent me fait des misères. Suivez sa camionnette, puis photographiez ses commerces. Je paie comptant, et avec le sourire.')],
  steps:[{t:'follow',from:PT.camionnette_de,to:PT.camionnette_vers,color:'#e9e9ee',text:'Suis la camionnette sans te faire remarquer'},
   {t:'spy',at:'kebab',guards:2,time:7,text:'Photographie les devantures sans être vu'}],
  outro:[L('vera','Magnifique travail. Vraiment. Le Quartier va beaucoup changer grâce à vous.'),L('moi','Elle a dit « le Quartier ». Pas « mon concurrent ».')],done:()=>{F().photos=1;}},
 /* ===== chapitre 3 : Le Quartier à vendre ===== */
 {id:'bateau',ch:3,title:'Caisses sans étiquette',giver:'nox',reward:700,
  intro:[L('nox','Trois caisses flottent sur la Leysse. Elles sont tombées… d\'un bateau. Pas le mien. Si on demande.'),L('nox','Prends le Têtard amarré au quai et rapporte-les. La garde côtière n\'a pas d\'humour.')],
  steps:[{t:'pick',items:PT.caisses,text:'Repêche les 3 caisses (en bateau)',icon:'📦'},{t:'heat',n:2,text:'La police arrive !'},{t:'escape',text:'Sème la police'},{t:'go',at:'contrebande',text:'Livre au Ponton 13'}],
  outro:[L('nox','T\'as le pied marin. Et la conscience légère. J\'adore.'),L('nox','Ces caisses ? Des affiches. « Projet Vitrine ». Yuki va vouloir lire ça.')],done:()=>jauges(0,1)},
 {id:'espion',ch:3,title:'Les oreilles de Yuki',giver:'yuki',reward:800,
  intro:[L('yuki','Des commerces ferment. Le kebab a reçu un avis d\'expulsion, avec TES photos agrafées dessus.'),L('yuki','Ta Madame V., c\'est Vera Kross. Et Varga lui recrute des endettés. Pose mon micro devant sa tour. S\'ils te voient, c\'est fini.')],
  steps:[{t:'spy',at:'kross',guards:3,time:9,text:'Pose le micro à la Tour Kross sans être vu'}],
  get outro(){return[L('yuki','Ça marche… « Projet Vitrine : racheter tout le Quartier et le raser. » Les premiers rideaux tombent lundi.'),L('moi','C\'est moi qui lui ai fait le repérage.'),L('zo','Alors c\'est toi qui vas le défaire. Et là, c\'est plus drôle.')].concat(F().varga==='warn'?[L('sami','Je traîne à la gare. Ta photo, je l\'ai pas oubliée : je connais les portes de la Tour.')]:[]);}},
 {id:'cartons',ch:3,title:'Cloche de bois',giver:'lou',reward:600,
  intro:[L('lou','La famille Benali est expulsée demain à l\'aube. Cet aube-là, ils seront déjà ailleurs.'),L('lou','Amène une voiture devant chez eux, charge les cartons avant l\'huissier, et file chez Zo.')],
  get steps(){return[{t:'park',at:PT.benali,lend:'puce',text:'Gare une voiture dans la rue des Benali, puis descends'},
   {t:'pick',items:PT.cartons,text:'Charge les cartons',icon:'📦',time:75},
   F().gang!=='scorp'?{t:'fight',at:PT.benali,n:3,text:'Les Scorpions se vengent pour la cafetière : repousse-les'}:{t:'talk',at:null,who:'rico',text:'Les Scorpions arrivent',acteurs:[{id:'rico',at:plus(PT.benali,3,1)}],lines:[L('rico','Kross nous paie pour vider la rue. Toi, t\'es de la maison : je n\'ai rien vu.'),L('moi','Ce « de la maison », il me reste en travers.')]},
   {t:'go',at:'chezzo',text:'Mets la famille à l\'abri chez Zo'}];},
  outro:[L('zo','Six cartons, quatre personnes, un hamster. Mon canapé est complet.'),L('yuki','Le maire signe les expulsions demain. Passe me voir : j\'ai une idée à base de perruques.')],done:()=>jauges(2,0)},
 {id:'perruque',ch:3,title:'Le maire et la perruque',giver:'yuki',reward:800,
  intro:[L('yuki','Le maire inaugure une expo au musée. Il ne sort jamais sans perruque de rechange.'),L('yuki','Trois se sont envolées de sa voiture. Rapporte-les : la sécurité te laissera entrer, et toi, tu photocopies son agenda.')],
  steps:[{t:'pick',items:PT.perruques,text:'Rattrape les perruques',icon:'💇',time:90},
   {t:'spy',at:'musee',guards:2,time:6,text:'Approche du bureau sans être vu'},
   {t:'hold',at:'musee',time:5,text:'Photocopie l\'agenda'}],
  outro:[L('yuki','« Mardi : déjeuner V.K. Jeudi : signature. Vendredi : perruque. » C\'est daté, c\'est signé. Première preuve.'),L('zo','Il nous faut maintenant du fric. J\'ai une idée. Très mauvaise. Parle d\'abord à Malik, il a un plan à plumes.')]},
 /* ===== chapitre 4 : Le casse ===== */
 {id:'piege',ch:4,title:'Opération Bernard',giver:'malik',reward:300,
  intro:[L('malik','Pour la bijouterie, il faut occuper le vigile. Et qui occupe mieux qu\'un champion ?'),L('malik','Rattrape Bernard, il est reparti. Ensuite on le lâche devant l\'Éclat et tu regardes qui court.')],
  steps:[{t:'chicken',at:'basket',text:'Rattrape Bernard'},{t:'go',at:'bijou',text:'Lâche Bernard devant la bijouterie',lend:'zig'}],
  outro:[L('malik','Un vigile à la poursuite d\'un poulet : il ne reviendra pas avant demain.'),L('malik','Zo vous attend. Moi je passe en vitesse à la banque, une histoire de facture.')],done:()=>{F().piege=1;}},
 {id:'casse',ch:4,title:'Le casse de l\'Éclat',giver:'zo',
  get reward(){return F().heist==='loud'?6500:4000;},
  intro:[L('zo','La bijouterie Éclat appartient à Kross. Ses diamants paient les bulldozers.'),L('zo','Un vrai plan : repérage, déguisement, voiture de fuite, puis on frappe. Le repérage d\'abord.')],
  get steps(){const fort=F().heist==='loud';return[{t:'spy',at:'bijou',guards:F().piege?1:2,time:7,text:'Repérage : observe la bijouterie sans te faire voir'},
   {t:'talk',at:'armurerie',who:'moi',text:'Achète les déguisements à l\'armurerie (300 €)',cost:300,lines:[L('moi','Deux cagoules, une combinaison et une fausse moustache. Pour le moral.'),L('moi','Discret : c\'est long, ça rapporte moins, personne ne tremble. Musclé : trois secondes, le double de bruit, le double de cailloux.')],
    choice:{key:'heist',options:[{label:'Discret : déguisé en livreur',val:'soft',eff:()=>jauges(1,0)},{label:'Musclé : masques et fracas',val:'loud',eff:()=>jauges(-1,2)}]}},
   {t:'park',at:PT.fuite,lend:'puce',text:'Gare le véhicule de fuite près de la bijouterie, puis descends'},
   {t:'hold',at:'bijou',time:fort?3:12,text:fort?'Brise les vitrines':'Vide les vitrines sans un bruit',disguise:true},
   {t:'heat',n:fort?3:1,text:fort?'ALARME ! Cours à la voiture !':'Une patrouille passe : file sans t\'affoler'},{t:'escape',text:'Sème la police'},{t:'go',at:'qg',text:'Rentre au QG avec le butin'}];},
  get outro(){const a=[L('malik','J\'ai jamais vu autant de cailloux brillants. Bernard non plus.'),L('zo','Champagne ! Enfin, limonade. On a gagné !'),L('recit','Quatre heures du matin. La police enfonce la porte du QG. Elle sait exactement quelle latte soulever.'),L('yuki',`Ils ont saisi ${euro(F().saisi||0)} et embarqué Zo pour la nuit. Quelqu\'un a parlé.`)];
   if(F().gang==='scorp')a.push(L('rico',`Et pendant que j\'y pense : ma part, ${euro(F().part||0)}. Entre associés.`));return a;},
  done(){const butin=this.reward;F().saisi=Math.min(S().money,Math.round(butin*.35));S().money-=F().saisi;if(F().gang==='scorp'){F().part=Math.min(S().money,Math.round(butin*.2));S().money-=F().part;}}},
 /* ===== chapitre 5 : Qui a parlé ===== */
 {id:'rideaux',ch:5,title:'La nuit des rideaux',giver:'zo',reward:800,nuit:true,
  intro:[L('zo','Ils m\'ont relâchée. Avec un bras en écharpe et une nouvelle : les expulsions, c\'est cette nuit.'),L('zo','Préviens les commerçants avant les hommes de Kross. Et cette fois, je ne rigole pas.')],
  get steps(){const a=[{t:'heat',n:2,text:'La police te surveille depuis la perquisition'},
   {t:'go',at:'epicerie',text:'Préviens Mamie Lou',time:110,lend:'ampere'},{t:'go',at:'armurerie',text:'Préviens l\'armurier',time:100},{t:'go',at:'dart',text:'Préviens le Bar des Flèches',time:100},{t:'go',at:'kebab',text:'Préviens le kebab de la Leysse',time:110},
   {t:'escape',text:'Sème la police'}];
   if(F().gang==='scorp')a.push({t:'fight',at:'chezzo',n:4,text:'Les hommes de Rico attaquent chez Zo : tes « associés »'});
   a.push({t:'talk',at:'chezzo',who:'zo',text:'Retrouve Zo',lines:[L('zo','Trois rideaux sauvés. Pas celui de la famille d\'à côté. On est arrivés trop tard.'),L('zo','Ils savaient pour le QG, pour le casse, pour cette nuit. C\'est quelqu\'un de chez nous.'),L('moi','Je sais. C\'est ça qui fait mal.')]});return a;},
  outro:[L('yuki','Trois suspects : Malik, Rico, et même Lou, qui sait tout. Viens. On va le prouver.')]},
 {id:'quiaparle',ch:5,title:'Qui a parlé ?',giver:'yuki',reward:1200,
  intro:[L('yuki','Indice un : la cafetière de Malik contenait un mouchard. Elle est passée par les Scorpions.'),L('yuki','Indice deux : Malik a un pont élévateur neuf. Indice trois : son « histoire de facture » à la banque, la veille de la descente.'),L('yuki','Des indices, pas des preuves. Il prend sa voiture : suis-le.')],
  steps:[{t:'follow',from:PT.malik_de,to:PT.malik_vers,color:'#ff8a3d',driver:'malik',text:'File la voiture de Malik'},
   {t:'spy',at:'banque',guards:2,time:7,text:'Espionne le rendez-vous à la banque'},
   {t:'hold',at:'qg',time:5,text:'Fouille l\'atelier du QG'},
   {t:'talk',at:null,who:'yuki',text:'Désigne le mouchard',lines:[L('yuki','Une enveloppe « Kross Immobilier », un reçu, un rendez-vous. À toi de dire le nom. Une accusation, ça ne se reprend pas.')],
    choice:{key:'accuse',options:[{label:'C\'est Malik',val:'malik',eff:()=>jauges(1,0)},{label:'C\'est Rico',val:'rico',eff:()=>jauges(0,-3)},{label:'C\'est Mamie Lou',val:'lou',eff:()=>{F().planque=0;jauges(-3,0);}}]}},
   {t:'talk',at:'qg',who:'malik',text:'Va parler à Malik',get lines(){const tort=F().accuse&&F().accuse!=='malik';return(tort?[L('yuki',F().accuse==='lou'?'Mamie Lou a fermé sa porte à clé. On s\'est trompés : le reçu est au nom de Malik.':'Rico a quitté la ville, furieux. On s\'est trompés : le reçu est au nom de Malik.')]:[]).concat([L('malik','Ils allaient saisir le garage. Trois générations. Kross a dit : « Une info, et on efface. »'),L('malik','Une info. Puis une autre. Puis c\'était le QG. J\'ai pas vu pour Zo, je le jure.'),L('moi','Varga m\'a fait le même numéro. Ça ne veut pas dire que ça passe.')]);},
    choice:{key:'malik',options:[{label:'Lui pardonner : il répare ça avec nous',val:'pardon',eff:()=>jauges(2,0)},{label:'Le bannir de l\'équipe (plus de réglages moteur)',val:'ban',eff:()=>{F().tuning=0;jauges(-1,2);}}]}}],
  get outro(){return F().malik==='ban'?[L('zo','Il a laissé la clé de douze sur l\'établi. Bernard dort dessus.'),L('yuki','Varga a récupéré nos preuves dans la saisie. Il part les livrer. Maintenant.')]:[L('malik','Je vous dois tout. Pour commencer : Varga a nos preuves et il file vers les entrepôts.'),L('zo','Un pardon, ça se mérite. Démarre.')];}},
 {id:'traitre',ch:5,title:'La voiture de Varga',giver:'yuki',reward:2000,cache:['varga'],
  intro:[L('yuki','Varga a chargé nos preuves dans sa voiture et il file vers les entrepôts, chez Kross Logistique.'),L('yuki','Rattrape-le. Percute-le autant qu\'il faut.')],
  get steps(){return[{t:'chase',from:PT.varga_fuit,to:PT.varga_vers,hits:5,text:'Rattrape Varga et percute sa voiture'},{t:'talk',at:null,who:'varga',text:'Fais parler Varga',
   lines:F().libre?[L('varga','Stop ! Vous ne me devez plus rien : je n\'ai aucune raison de me battre.'),L('varga','Elle me tient aussi. Prenez le dossier. Et s\'il faut un témoin, je sais tout des comptes.')]:[L('varga','Stop, stop ! Elle me tient aussi. Ma dette est plus grosse que la vôtre.'),L('varga','La vôtre court toujours, je n\'y peux rien : c\'est elle qui a le papier. Tenez, le dossier.')]}];},
  outro:[L('yuki','L\'agenda, les plans, les comptes. On a tout.'),L('zo','Il reste une chose : la Tour.')],done:()=>jauges(1,0)},
 /* ===== chapitre 6 : La Tour ===== */
 {id:'final',ch:6,title:'La Tour Kross',giver:'zo',reward:8000,cache:['kross'],
  get intro(){const a=[L('zo','Ce soir on finit ça. Ses gardes sont armés. Équipe-toi, mange un truc, et rejoins-moi devant la tour.')];
   if(F().varga==='warn')a.push(L('sami','La porte de service sera ouverte. Deux vigiles de moins. Je te devais bien ça.'));
   else if(F().varga==='give')a.push(L('sami','J\'ai passé des semaines dans une cave à cause de ta photo. Je ne viendrai pas.'));
   if(F().gang==='scorp'&&F().accuse!=='rico')a.push(L('rico','Kross m\'a payé en retard. Personne ne me paie en retard. Je t\'en occupe un.'));
   if(S().rep>=6)a.push(L('lou','Tout le Quartier tape sur des casseroles devant la tour. Ça distrait.'));
   if(F().libre)a.push(L('varga','J\'ai « égaré » le badge d\'un de ses agents.'));return a;},
  get steps(){return[{t:'fight',at:'kross',n:gardes(),gun:true,text:'Neutralise la sécurité de la Tour Kross'},{t:'hold',at:'kross',time:5,text:'Force le serveur central'},
   {t:'talk',at:null,who:'kross',text:'Face à Vera Kross',acteurs:[{id:'kross',at:'kross'}],lines:[L('kross','Vous êtes arrivé avec vingt euros. Je peux vous en faire gagner soixante mille ce soir, et cent fois plus ensuite.'),L('kross','Ou vous publiez, et une autre Kross viendra dans un an.'),L('moi','Peut-être. Mais elle trouvera des gens qui lisent les petites lignes.')],
    choice:{key:'end',options:[{label:'Tout publier : sauver le Quartier',val:'expose'},{label:'Prendre l\'argent et sa place',val:'take'}]}},
   {t:'heat',n:4,text:'La sécurité privée et la police débarquent'},{t:'escape',text:'Disparais'}];},
  get outro(){const bilan=[F().varga==='warn'?'Sami est resté.':F().varga==='give'?'Sami ne reparle à personne.':'',F().momo==='payer'?'Momo a témoigné à visage découvert.':F().momo==='saisir'?'Le salon de Momo n\'a jamais rouvert.':'',F().malik==='ban'?'L\'atelier du QG est resté fermé.':F().malik==='pardon'?'Malik travaille gratuitement pour tout le Quartier.':''].filter(Boolean).join(' ');
   return(F().end==='expose'?[L('lou','Tu passes à la télé, mon enfant. Le Quartier reste debout.'),L('recit',F().rendu_argent?`Le tribunal annule les créances de Varga et te rend les ${euro(F().rendu_argent)} déjà versés : c\'était de l\'usure.`:'Le tribunal annule les créances de Varga : c\'était de l\'usure.')]:[L('kross','Bienvenue au sommet.'),L('zo','La vue est belle. D\'ici, on voit le rideau baissé de Mamie Lou.'),L('recit','Kross solde tous tes comptes. Sur les affiches du Projet Vitrine, c\'est désormais ton nom.')]).concat(bilan?[L('recit',bilan)]:[],[L('recit','La ville respire. Il reste pourtant une question : où est passé l\'oncle Dédé ?')]);},
  done(){const rendu=Math.max(0,5000+S().penal-S().debt);if(F().end==='take'){S().money+=60000;jauges(-5,5);}else{F().rendu_argent=rendu;S().money+=rendu;jauges(8,0);}S().debt=0;}},
 {id:'epi_expose',ch:6,title:'La fête du Quartier',giver:'lou',reward:1500,si:()=>F().end==='expose',
  intro:[L('lou','On fait la fête. Il me faut des lampions, et les miens se sont envolés vers le terrain de basket.')],
  steps:[{t:'pick',items:PT.lampions,text:'Ramasse les lampions',icon:'🏮',time:90},{t:'go',at:'basket',text:'Installe-les au terrain de basket'},
   {t:'talk',at:'basket',who:'zo',text:'Trinque avec Zo',acteurs:[{id:'zo',at:'basket'}],lines:[L('zo','Tu te souviens ? Vingt balles.'),L('moi','Je les ai toujours. Enfin, l\'équivalent.'),L('zo','Demain, on livre des pizzas ?')]}],
  outro:[L('lou','Et tu me dois un yaourt. Un seul. Pour la tradition.')],done:()=>jauges(2,0)},
 {id:'epi_take',ch:6,title:'La vue d\'en haut',giver:'zo',reward:2000,si:()=>F().end==='take',
  intro:[L('zo','Patron. Patronne. Je sais plus. Viens voir ce que ça donne en bas.')],
  steps:[{t:'go',at:'epicerie',text:'Va voir l\'épicerie fermée',lend:'ampere'},
   {t:'talk',at:'epicerie',who:'zo',text:'Parle à Zo',acteurs:[{id:'zo',at:'epicerie'}],lines:[L('zo','Elle est partie avec sa caisse enregistreuse et onze yaourts.'),L('zo','Tu peux encore rouvrir ça. Ça coûte dix mille. Pour toi, c\'est une cravate.')],
    choice:{key:'epi',options:[{label:'Rouvrir l\'épicerie (10 000 €)',val:'rendre',cost:10000,eff:()=>{F().rendu=1;jauges(5,-1);}},{label:'Garder la tour telle quelle',val:'garder',eff:()=>jauges(-1,2)}]}}],
  get outro(){return F().rendu?[L('lou','Je reviens. Je ne pardonne pas, je reviens. C\'est différent.')]:[L('zo','Ok. Appelle-moi quand tu redescends.')];}}
];
const CHAPTERS=['','Vingt balles','Les intérêts','Le Quartier à vendre','Le casse','Qui a parlé','La Tour','Ville libre'];
function gardes(){return clamp(6-(F().varga==='warn'?2:0)-(F().gang==='scorp'&&F().accuse!=='rico'?1:0)-(S().rep>=6?1:0)-(F().libre?1:0),2,6);}
function mainIndex(){let i=S().story;while(MAIN[i]&&MAIN[i].si&&!MAIN[i].si())i++;return i;}
function nextMain(){return MAIN[mainIndex()]||null;}
function chapter(){const m=nextMain();return m?m.ch:CHAPTERS.length-1;}
function attend(id){const m=nextMain();return!!m&&m.id===id;}
function ferme(id){return id==='epicerie'&&F().end==='take'&&!F().rendu;}
const VEH_CH={zig:1,glisse:1,puce:1,cargo:2,tanto:2,ampere:2,tetard:2,bison:3,fauve:4,comete:4,eclair:4,raijin:5};

/* anciennes sauvegardes : l'index d'histoire désignait une liste de dix missions */
function migrate(){const s=S();
 if(s.carte!==2){s.carte=2;s.pos=null;for(const k in s.cp||{}){s.cp[k].x=PT.depart[0];s.cp[k].z=PT.depart[1];}G.persist();}
 if(s.sv>=2)return;const OLD=['arrivee','pizza1','poulet','varga1','filature2','bateau','espion','casse','traitre','final'];
 const n=s.story|0;if(n>0)s.story=n>=OLD.length?MAIN.findIndex(m=>m.id==='final')+1:MAIN.findIndex(m=>m.id===OLD[n]);
 if(n>2&&s.flags.planque===undefined)s.flags.planque=1;s.sv=2;G.persist();}

/* ---------- boulots répétables ---------- */
/* un point au bord d'une rue carrossable (ou près d'un point donné), à pied sec et hors des murs */
function degage(x,z){if(W().isWater(x,z))return false;const q={x,z};W().collide(q,.6,0);return Math.hypot(q.x-x,q.z-z)<.05;}
function bordDeRue(r,cx,cz,ray){const C=G.carte;for(let k=0;k<60;k++){let x,z;if(cx===undefined){const e=C.aretes[Math.floor(r()*C.aretes.length)];if(e.c>5||e.l<4||!C.principale.has(e.a))continue;const A=C.nodes[e.a],B=C.nodes[e.b],t=r();x=lerp(A.x,B.x,t);z=lerp(A.z,B.z,t);}else{x=cx+(r()-.5)*ray*2;z=cz+(r()-.5)*ray*2;}
  const p=C.proche(x,z);if(!p)continue;const dx=Math.cos(p.ang),dz=-Math.sin(p.ang),o=(r()<.5?1:-1)*Math.max(0,p.e.w/2-.8),qx=p.x+dx*o,qz=p.z+dz*o;if(degage(qx,qz))return[+qx.toFixed(1),+qz.toFixed(1)];}
 return[PT.depart[0],PT.depart[1]];}
const spot=r=>bordDeRue(r||Math.random);
const far=(from,min,r)=>{for(let k=0;k<40;k++){const s=spot(r);if(dist(s[0],s[1],from[0],from[1])>min)return s;}return spot(r);};
const pos=a=>typeof a==='string'?[PL()[a].x,PL()[a].z]:a;
function devant(p,u,v){const tx=Math.cos(p.ang),tz=-Math.sin(p.ang);for(const k of[1,.6,.3,0]){const x=p.x+tx*u*k+p.nx*v,z=p.z+tz*u*k+p.nz*v;if(degage(x,z))return[x,z];}return[p.x,p.z];}
function libre(x,z){const q={x,z};W().collide(q,.45,0);return[q.x,q.z];}
const JOBS={
 taxi:{name:'Taxi',icon:'🚕',legit:true,need:'Il te faut une voiture',make(){const a=spot(),b=far(a,250);const pay=Math.round(20+dist(...a,...b)*.22);return{title:'Course en taxi',reward:pay,steps:[{t:'pickup',at:a,text:'Va chercher le client (en voiture, arrête-toi à côté)'},{t:'go',at:b,veh:true,drop:true,text:'Dépose le client',time:Math.round(30+dist(...a,...b)/11)}]};}},
 pizza:{name:'Livreur de pizzas',icon:'🍕',legit:true,make(){let p=pos('pizza');const steps=[{t:'go',at:'pizza',text:'Récupère la commande chez Slice City'}];let total=0;for(let i=0;i<3;i++){const n=far(p,120);const d=dist(...p,...n);total+=d;steps.push({t:'go',at:n,text:`Livraison ${i+1}/3`,time:Math.round(25+d/8),lend:i?null:'zig'});p=n;}return{title:'Tournée de pizzas',reward:Math.round(30+total*.14),steps};}},
 colis:{name:'Livreur Zip!',icon:'📦',legit:true,make(){let p=pos('zip');const steps=[{t:'go',at:'zip',text:'Prends les colis au dépôt Zip!'}];let total=0;for(let i=0;i<4;i++){const n=far(p,90);total+=dist(...p,...n);steps.push({t:'go',at:n,text:`Colis ${i+1}/4`});p=n;}return{title:'Tournée de colis',reward:Math.round(30+total*.13),steps};}},
 discret:{name:'Marchandise discrète',icon:'🕶️',make(){const b=far(pos('contrebande'),420);return{title:'Marchandise discrète',reward:Math.round(260+dist(...pos('contrebande'),...b)*.3),steps:[{t:'go',at:'contrebande',text:'Charge la marchandise au Ponton 13'},{t:'heat',n:2,text:'Quelqu\'un a parlé : la police te cherche'},{t:'go',at:b,text:'Livre le client sans te faire prendre'},{t:'escape',text:'Sème la police'}]};}},
 volauto:{name:'Voiture sur commande',icon:'🚘',make(){const a=far(pos('contrebande'),350),m=pick(['fauve','ampere','bison','raijin']);return{title:'Voiture sur commande',reward:{fauve:650,ampere:420,bison:500,raijin:950}[m],steps:[{t:'steal',at:a,car:m,guards:2,text:`Emprunte la ${G.veh(m).brand} ${G.veh(m).name} signalée`},{t:'go',at:'contrebande',veh:'mission',text:'Amène-la au Ponton 13 sans trop l\'abîmer'}]};}},
 filature:{name:'Filature privée',icon:'📸',make(){const a=pick(PT.filatures),b=far(a,350);return{title:'Filature privée',reward:320,steps:[{t:'follow',from:a,to:b,text:'Suis la voiture verte à bonne distance'}]};}},
 bagarre:{name:'Contrat musclé',icon:'👊',make(){const a=pick(PT.bagarres);return{title:'Contrat musclé',reward:380,steps:[{t:'fight',at:a,n:4,gun:chapter()>3&&Math.random()<.4,text:'Fais déguerpir la bande'}]};}},
 allees:{name:'Course des allées',icon:'🏃',legit:true,make(){const l=PT.allees,n=l.length,d=Math.floor(Math.random()*n),sens=Math.random()<.5?1:-1,pts=[...Array(6)].map((_,i)=>l[((d+i*sens)%n+n)%n]);let total=0;for(let i=1;i<6;i++)total+=dist(...pts[i-1],...pts[i]);
  return{title:'Course des allées',reward:Math.round(60+total*.4),steps:[{t:'go',at:pts[0],text:'Rejoins la ligne de départ, à pied, dans le centre ancien'},...pts.slice(1).map((p,i)=>({t:'go',at:p,pied:true,time:Math.round(12+dist(...pts[i],...p)/3.2),text:`Traboules et ruelles : balise ${i+1}/5`}))]};}},
 halles:{name:'Cageots pour les halles',icon:'🥕',legit:true,make(){const a=PT.primeur,b=PT.halles;return{title:'Cageots pour les halles',reward:Math.round(50+dist(...a,...b)*.2),steps:[{t:'go',at:a,text:'Charge les légumes chez le primeur',lend:'puce'},{t:'go',at:b,veh:true,drop:true,time:Math.round(35+dist(...a,...b)/7),text:'Livre les cageots aux Halles avant l\'ouverture'},{t:'go',at:PT.saintleger,time:60,text:'Dernier panier : le café de la place Saint-Léger'}]};}},
 notable:{name:'Qui suit le notable ?',icon:'🎩',make(){return{title:'Qui suit le notable ?',reward:420,steps:[{t:'go',at:PT.elephants,text:'Retrouve ton contact à la fontaine des Éléphants'},{t:'follow',from:PT.notable_de,to:PT.notable_vers,color:'#3b3f4a',text:'Suis la berline jusqu\'au château sans te faire voir'},{t:'hold',at:PT.chateau,time:6,text:'Photographie le rendez-vous au pied du château'}]};}},
 perruque:{name:'Urgence capillaire',icon:'💇',legit:true,make(){const c=spot();return{title:'La perruque du maire',reward:210,steps:[{t:'pick',items:[0,1,2,3,4].map(()=>bordDeRue(Math.random,c[0],c[1],30)),icon:'💇',text:'Le vent a dispersé les perruques du maire',time:60},{t:'go',at:'police',text:'Rapporte-les discrètement au commissariat',time:90}]};}}
};
/* rang de boulot : un palier toutes les trois réussites, trois paliers */
const rang=id=>Math.min(3,Math.floor(((S().rangs||{})[id]||0)/3));
function paieBoulot(id,base){const legit=!!JOBS[id].legit;let k=1+.15*rang(id)+(legit?.03*bonus(S().rep):.05*bonus(S().milieu));if(!legit&&F().gang==='scorp')k+=.25;return Math.round(base*k);}

/* un véhicule prêté quand l'étape serait impossible à pied */
function lend(id){const g=GM(),P=g.P,v=G.veh(id),w=W();if(P.ride)return;if(P.car&&P.car.def.vmax>=v.vmax&&(v.type!=='car'||P.car.def.type==='car'))return;
 if(!P.car&&g.cars.some(c=>c.kind==='parked'&&(c.owned||c.free)&&c.def.vmax>=v.vmax&&(v.type!=='car'||c.def.type==='car')&&c.def.type!=='boat'&&dist(c.x,c.z,P.x,P.z)<25))return;
 const p=G.carte.proche(P.x,P.z),o=Math.max(0,p.e.w/2-1),x=p.x+Math.cos(p.ang)*o,z=p.z-Math.sin(p.ang)*o,a=p.ang;
 const c=g.addCar(id,x,z,a,{kind:'parked'});c.free=true;setTimeout(()=>ui().toast('🔑 Véhicule prêté juste à côté : '+v.brand+' '+v.name),900);}

/* ---------- moteur de mission ---------- */
let cur=null,beacon,arrow,chips=[],giverNpc={},eggs={},started=false,hudT=0,teamCp=null,invite=null,thugs=[],decos=[],lastBark={},waypoint=null;
const busy=()=>!!cur;
const drop=e=>{if(e.kind==='car'){if(GM().P.car===e.o){e.o.mission=false;e.o.kind='player';}else if(e.o.conduit&&GM().cars.includes(e.o)){e.o.mission=false;e.o.kind='parked';e.o.free=true;}else GM().removeCar(e.o);}else if(e.kind==='ped')GM().removePed(e.o);else GM().scene.remove(e.o);};
function cleanup(){if(!cur)return;ui().progress(0);if(cur.data&&cur.data.masked||cur.m.id==='casse'||cur.m.team)disguise(false);for(const e of cur.ents)drop(e);cur.ents=[];}
/* étape à laquelle on peut repartir : une fuite reprend à l'alerte, un véhicule à livrer reprend à son « emprunt » */
function rewind(m,i){const st=m.steps;while(i>0&&st[i]&&(st[i].t==='escape'||st[i].veh==='mission'))i--;return i;}
const story=m=>m&&!m.job&&!m.team;
function saveCp(){const m=cur.m;if(!story(m))return;const P=GM().P,i=rewind(m,cur.i),cp=S().cp[m.id]||(S().cp[m.id]={x:P.x,z:P.z});cp.i=i;S().active=m.id;
 if(i===cur.i&&P.y<1&&!W().isWater(P.x,P.z)){cp.x=+P.x.toFixed(1);cp.z=+P.z.toFixed(1);const s=cur.s;
  /* un repérage ne doit pas reprendre sous le nez du vigile */
  if(s.t==='spy'&&typeof s.at==='string'&&dist(cp.x,cp.z,PL()[s.at].x,PL()[s.at].z)<18){const q=bordDeRue(Math.random,PL()[s.at].x+PL()[s.at].nx*16,PL()[s.at].z+PL()[s.at].nz*16,5);cp.x=q[0];cp.z=q[1];}}
 G.persist();}
function fail(why,remote){if(!cur)return;const m=cur.m,i=cur.i;cleanup();cur=null;ui().objective('','');ui().banner('MISSION RATÉE',why,'bad');G.audio.play('lose');hudT=4;
 if(m.team){teamCp={id:m.id,i:rewind(m,i)};if(!remote&&G.net&&G.net.missionEnd)G.net.missionEnd(false,m.id,why);}
 else if(story(m)){S().active='';G.persist();setTimeout(()=>offrirReprise(m),2600);}
 refreshPeople();}
async function offrirReprise(m){if(cur||nextMain()!==m)return;
 const k=await ui().dialog([L(m.giver,S().cp[m.id]&&S().cp[m.id].i>0?'Raté. On reprend là où ça a coincé : rien à repayer.':'Raté. On remet ça ?')],['Reprendre au dernier point','Plus tard']);
 if(k===0&&!cur&&nextMain()===m)start(m,{skip:true});}
function abort(){if(!cur)return;const m=cur.m;cleanup();cur=null;if(story(m)){S().active='';G.persist();}ui().objective('','');hudT=2;refreshPeople();ui().toast(story(m)?'Mission mise de côté : ton point de reprise est gardé':'Mission abandonnée');}
async function start(m,opt){const o=opt||{};if(cur){ui().toast('Termine d\'abord la mission en cours');return false;}
 const cp=S().cp[m.id],reprise=!!cp&&!o.reset&&(cp.i>0||o.skip);
 if(!reprise&&!o.skip){if(story(m))await G.cine.chapitre(m);if(m.intro)await G.cine.dialogue('intro:'+m.id,m.intro);}if(cur)return false;
 if(reprise){const g=GM();g.setWanted(0);if(g.P.car)g.exitCar(true);g.tp(cp.x,cp.z);ui().banner('REPRISE',m.title,'good');}
 if(m.nuit)GM().state.time=23;
 cur={m,i:reprise?Math.min(cp.i,m.steps.length-1)-1:-1,ents:[],t:0,data:{}};advance(true);return true;}
function startJob(id){const J=JOBS[id];if(!J)return;if(cur){ui().toast('Termine d\'abord la mission en cours');return;}
 const m=J.make();m.job=id;if(rang(id))m.title+=' · rang '+rang(id);cur={m,i:-1,ents:[],t:0,data:{}};ui().toast(J.icon+' Nouveau boulot : '+m.title);advance(true);}
function advance(first,remote){if(!cur)return;if(!first){G.audio.play('pop');ui().progress(0);}
 /* on retire les objets de l'étape précédente */
 cur.ents=cur.ents.filter(e=>{if(!e.step)return true;drop(e);return false;});
 cur.i++;if(!remote&&!first&&cur.m.team&&G.net&&G.net.missionStep)G.net.missionStep(cur.i,cur.m.id);
 const s=cur.m.steps[cur.i];if(!s){finish(remote);return;}
 cur.t=s.t==='go'||s.t==='pick'?s.time||0:0;cur.data={};cur.s=s;refreshPeople();ui().objective(s.text,cur.m.title);setup(s);saveCp();}
async function finish(remote){const m=cur.m;cleanup();cur=null;ui().objective('','');let reward=m.reward||0;
 if(m.job){reward=paieBoulot(m.job,reward);const r=S().rangs,av=rang(m.job);r[m.job]=(r[m.job]||0)+1;if(rang(m.job)>av)setTimeout(()=>ui().toast(`🏅 ${JOBS[m.job].name} : rang ${rang(m.job)}, paie +15 %`,'good'),1800);}
 if(m.team){reward=Math.round(reward*1.2);teamCp=null;if(!remote&&G.net&&G.net.missionEnd)G.net.missionEnd(true,m.id);}
 S().jobs++;
 if(G.defis){G.defis.compte('mission');if(m.job){G.defis.compte('boulot');G.defis.compte('boulot:'+m.job);}if(m.team)G.defis.compte('duo');}
 if(story(m)){S().story=MAIN.indexOf(m)+1;delete S().cp[m.id];S().active='';}
 /* retard de paiement : Varga se sert à la source (l'argent réduit la dette, il n'est pas perdu) */
 let saisi=0;if(S().late>0&&S().debt>0){saisi=Math.min(S().debt,Math.round(reward*.25));S().debt-=saisi;}
 S().money+=reward-saisi;if(story(m)&&m.done)m.done();
 G.audio.play('win');GM().celebrate();ui().banner('MISSION RÉUSSIE','+ '+euro(reward-saisi)+(saisi?` · ${euro(saisi)} pour Varga`:''),'good');hudT=4;G.persist();refreshPeople();refreshWorld();
 if(m.outro)await G.cine.dialogue('outro:'+m.id,m.outro);
 refreshPeople();const nx=nextMain();if(story(m)&&nx)setTimeout(()=>ui().appel(APPELS[nx.giver]||{who:nx.giver,text:'J’ai un truc pour toi.'}),3500);}

function addEnt(kind,o,step){cur.ents.push({kind,o,step});return o;}
function prop(x,z,icon,y){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.font='88px system-ui';g.textAlign='center';g.textBaseline='middle';g.shadowColor='#ffd166';g.shadowBlur=24;g.fillText(icon,64,70);
 const sp=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));sp.scale.set(1.5,1.5,1);sp.position.set(x,y||1.1,z);GM().scene.add(G.relief.suivre(sp));return sp;}
function setup(s){const p=s.at?pos(s.at):null;
 if(s.lend&&(!partenaire()||cur.role==='A'))lend(s.lend);if(s.t==='follow')lend('zig');if(s.t==='chase')lend('ampere');if(s.t==='pickup')lend('ampere');
 for(const a of s.acteurs||[]){const q=typeof a.at==='string'?devant(PL()[a.at],2.5,0):libre(...a.at),who=PEOPLE[a.id];const n=GM().addPed(q[0],q[1],{role:'story',state:'stand',look:who.look,name:who.name});n.keep=true;n.qui=a.id;n.face=typeof a.at==='string'?PL()[a.at].ang:0;addEnt('ped',n,true);}
 if(s.t==='pick'){cur.data.items=s.items.map(([x,z])=>({x,z,sp:addEnt('obj',prop(x,z,s.icon||'📦',W().isWater(x,z)?-.2:1.1),true),got:false}));}
 else if(s.t==='chicken'){const q=libre(p[0]+3,p[1]-3),n=GM().addPed(q[0],q[1],{look:G.chars.random(),state:'run',speed:6.1,role:'story'});n.home={x:p[0],z:p[1]};n.keep=true;addEnt('ped',n,true);
   /* le corps humain reste caché : on n'affiche que le poulet, porté par le même groupe */
   n.ch.group.children.forEach(k=>k.visible=false);const b=chickenMesh();GM().scene.remove(b);n.ch.group.add(b);cur.data={n,b};}
 else if(s.t==='follow'){const f0=G.carte.proche(...s.from),r=W().route(f0.x,f0.z,s.to[0],s.to[1]);r.pop();const c=GM().addCar('ampere',f0.x,f0.z,r.length?Math.atan2(r[0].x-f0.x,r[0].z-f0.z):0,{kind:'mission',color:s.color||'#19b37a'});c.mission=true;const ch=G.chars.make(s.driver?PEOPLE[s.driver].look:G.chars.random());GM().seat(c,ch);addEnt('car',c,true);cur.data={c,path:r,lost:0,near:0,sus:0};}
 else if(s.t==='chase'){const n=W().nodes[W().nearestNode(s.from[0],s.from[1])];const c=GM().addCar('fauve',n.x,n.z,0,{kind:'mission',color:'#20222c'});c.mission=true;const ch=G.chars.make(PEOPLE.varga.look);GM().seat(c,ch);addEnt('car',c,true);cur.data={c,path:[],hits:0,from:W().nearestNode(s.from[0],s.from[1]),to:s.to,lost:0};c.flee=true;}
 else if(s.t==='fight'||s.t==='hold'&&s.gardes){const list=[],nb=s.t==='hold'?s.gardes:s.n;for(let i=0;i<nb;i++){const a=i/nb*6.283,x=p[0]+Math.cos(a)*5,z=p[1]+Math.sin(a)*5;const q={x,z};W().collide(q,.4,0);const n=GM().addPed(q.x,q.z,{role:'enemy',state:'stand',hp:s.hp||(s.gun?90:70),gun:!!s.gun&&i%2===0,speed:3.8+Math.random(),look:Object.assign(G.chars.random(),{top:s.gun?0:1,outfit:s.gun?'suit':'',acc:s.gun?1:3}),id:'m'+cur.i+'_'+i});n.keep=true; if(s.gardes)n.aggro=14;list.push(addEnt('ped',n,true));}cur.data.list=list;}
 else if(s.t==='franchir'){cur.data={vu:s.types.map(()=>0),dernier:GM().P.climb};}
 else if(s.t==='deux'){const pl=PL()[s.at],pts=[-1,1].map(k=>devant(pl,k*s.ecart,s.recul||5));cur.data={pts,fait:[0,0],t:0,sp:pts.map(q=>addEnt('obj',prop(q[0],q[1],'🔘',1.1),true))};}
 else if(s.t==='spy'){const guards=[];for(let i=0;i<s.guards;i++){const pl=typeof s.at==='string'?PL()[s.at]:null,g_=pl?devant(pl,-10+i*10,i%2?5:2.5):libre(p[0]-10+i*10,p[1]+(i%2?6:3)),n=GM().addPed(g_[0],g_[1],{role:'story',state:'stand',look:Object.assign(G.chars.random(),{g:'m',outfit:'suit',acc:1})});n.keep=true;n.face=0;addEnt('ped',n,true);
   const cone=new T.Mesh(new T.CircleGeometry(11,16,-.5,1),new T.MeshBasicMaterial({color:0xff3050,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide}));cone.rotation.x=-Math.PI/2;GM().scene.add(G.relief.suivre(cone));addEnt('obj',cone,true);guards.push({n,cone,base:(i*2.4)%6.28,phase:i*2});}cur.data={guards,prog:0};}
 else if(s.t==='steal'){const r_=G.carte.proche(p[0],p[1]),c=GM().addCar(s.car,r_.x,r_.z,r_.ang,{kind:'parked'});c.mission=true;c.free=true;addEnt('car',c,false);cur.data.c=c;cur.missionCar=c;
   for(let i=0;i<(s.guards||0);i++){const g_=libre(p[0]-4+i*8,p[1]),n=GM().addPed(g_[0],g_[1],{role:'enemy',state:'stand',hp:60,speed:4});n.aggro=11;n.keep=true;addEnt('ped',n,false);}}
 else if(s.t==='pickup'){const n=GM().addPed(p[0],p[1],{role:'story',state:'stand',look:s.who?PEOPLE[s.who].look:undefined});n.wants=true;n.face=0;n.keep=true;addEnt('ped',n,true);cur.data.n=n;}
 else if(s.t==='heat'){let n=s.n;if((S().milieu||0)>=5&&n>1){n--;ui().toast('🦂 Tes contacts du Milieu brouillent une patrouille : une étoile de moins','good');}GM().setWanted(0);GM().raise(n);ui().toast('🚨 '+s.text,'bad');const me=cur,i=cur.i;setTimeout(()=>{if(cur===me&&cur.i===i)advance();},300);}}
function chickenMesh(){const B=new (W().Builder)(),m=W().mtx,c=W().col;const sp=new T.SphereGeometry(.5,10,8),bx=new T.BoxGeometry(1,1,1);
 B.geo(sp,m(0,.45,0,.5,.46,.6),c('#ffffff'));B.geo(sp,m(0,.75,.24,.28,.3,.28),c('#ffffff'));B.geo(bx,m(0,.93,.24,.05,.12,.16),c('#e8313f'));B.geo(bx,m(0,.73,.42,.09,.07,.12),c('#ffb000'));B.geo(sp,m(0,.62,-.3,.16,.34,.2),c('#f2e6d0'));for(const s of[-1,1]){B.geo(bx,m(s*.1,.12,0,.05,.24,.05),c('#ffb000'));B.geo(sp,m(s*.11,.79,.34,.04,.04,.04),c('#111111'));B.geo(sp,m(s*.25,.46,-.02,.1,.26,.4),c('#e9e9e9'));}
 const k=new T.Mesh(B.build(),new T.MeshLambertMaterial({vertexColors:true}));GM().scene.add(G.relief.suivre(k));return k;}
/* voitures pilotées par la mission */
function drive(c,dt){if(!cur||!cur.data||cur.data.c!==c)return;const d=cur.data,P=GM().P;let target=null,speed=0;
 if(c.flee){if(!d.path.length||dist(c.x,c.z,d.path[0].x,d.path[0].z)<5){const N=W().nodes,tous=W().adj[d.from],opts=tous.filter(n=>W().adj[n].length>1&&n!==d.prev).concat(tous).slice(0,Math.max(1,tous.filter(n=>W().adj[n].length>1&&n!==d.prev).length));let best=opts[0],bs=-1e9;
    /* il file vers sa destination tout en évitant le joueur */
    for(const n of opts){const s=dist(N[n].x,N[n].z,P.x,P.z)*(.5+Math.random()*.4)-(d.to?dist(N[n].x,N[n].z,d.to[0],d.to[1])*1.2:0)-(n===d.prev?250:0);if(s>bs){bs=s;best=n;}}
    d.prev=d.from;d.from=best;d.path=[N[best]];if(d.to&&dist(N[best].x,N[best].z,d.to[0],d.to[1])<90)d.to=null;}
  target=d.path[0];const far_=dist(c.x,c.z,P.x,P.z);speed=far_>110?5:far_>60?11:19-d.hits*2;if(dist(c.x,c.z,target.x,target.z)<8)speed=Math.min(speed,10);}
 else{while(d.path.length&&dist(c.x,c.z,d.path[0].x,d.path[0].z)<4)d.path.shift();target=d.path[0];const far_=dist(c.x,c.z,P.x,P.z);speed=!target||d.started!==true?0:far_>60?6:11.5;if(far_<45)d.started=true;}
 if(!target){c.speed=0;return;}c.speed+=clamp(speed-c.speed,-20*dt,9*dt);GM().rail(c,target.x,target.z,c.speed,dt);}

const COURSES=['Suivez cette mouette ! Non, je rigole.','Vite, j\'ai un mariage. Pas le mien.','Roulez doucement, je transporte un gâteau.','Au plus court, je paie au plus long.','Mon ex est au café d\'en face. Klaxonnez pas.','J\'ai oublié où j\'habite. Vous avez une préférence ?','Mettez la radio. Non, pas celle-là. Aucune.','Si on demande, je suis monté hier.'];
const sansRepeter=(cle,list)=>{let t=pick(list);for(let k=0;k<6&&list.length>1&&t===lastBark[cle];k++)t=pick(list);lastBark[cle]=t;return t;};
/* missions à deux : un partenaire est-il vraiment là ? Sinon on fait les deux rôles, sans impasse. */
const partenaire=()=>!!(cur&&cur.m.team&&G.net&&G.net.active&&G.net.active()&&G.net.players.size);
const texte=s=>partenaire()&&s[cur.role.toLowerCase()]||s.text;
const passagerAbord=()=>[...G.net.players.values()].some(o=>o.pass===G.net.id);
/* la pièce montée : la vitesse et les coups de frein l'abîment */
function gateau(d,max,dt){const P=GM().P,v=P.car||P.ride?Math.abs(P.speed):0;d.choc=d.choc||0;if(v>max)d.choc+=(v-max)*dt*5;if(d.v!==undefined&&d.v-v>5)d.choc+=25;d.v=v;return Math.max(0,Math.round(100-d.choc));}
function stepUpdate(dt){const s=cur.s,d=cur.data,P=GM().P,p=s.at?pos(s.at):null,w=W(),duo=partenaire();
 if(duo&&s.qui&&s.qui!==cur.role){ui().objective(texte(s),cur.m.title);ui().progress(0);return;}
 if(cur.m.team&&!['pick','fight','follow','chase','franchir','go'].includes(s.t))ui().objective(texte(s),cur.m.title);
 if(cur.t>0){cur.t-=dt;if(cur.t<=0){fail('Trop tard !');return;}}
 const near=(x,z,r)=>dist(P.x,P.z,x,z)<r;
 if(s.t==='go'){const chrono=cur.t>0?' · '+Math.ceil(cur.t)+' s':'';let etat='',bloque=false,roule=!!P.car;
   if(s.passager&&duo){roule=!!(P.car||P.ride);if(cur.role==='A'){if(!P.car||!passagerAbord()){bloque=true;etat=' · attends que ton partenaire soit à bord';}}else if(!P.ride){bloque=true;etat=' · monte avec ton pilote';}}
   if(s.gateau){const reste=gateau(d,s.gateau,dt);if(!duo||cur.role==='B')etat+=` · gâteau ${reste} %`;if(reste<=0&&(!duo||cur.role==='A'))return fail('La pièce montée a fini en crêpe');}
   ui().objective(texte(s)+chrono+etat,cur.m.title);
   const r=roule?7:4;if(!bloque&&near(p[0],p[1],s.at==='contrebande'&&P.car?14:r)&&!(s.pied&&P.car)&&(!(s.veh||s.passager)||roule)&&Math.abs(P.speed)<(s.drop?2:40)){
   if(s.veh==='mission'&&P.car!==cur.missionCar)return;advance();}}
 else if(s.t==='embarque'){if(!duo?P.car:cur.role==='A'?P.car&&passagerAbord():P.ride)advance();}
 else if(s.t==='franchir'){const k=P.climb;if(k&&k.mv&&k!==d.dernier){d.dernier=k;const i=s.types.indexOf(k.mv);if(i>=0&&!d.vu[i]&&near(p[0],p[1],s.r||40)){d.vu[i]=1;G.audio.play('pop');ui().toast({saut:'💨 Muret sauté',passe:'💨 Clôture passée',escalade:'💪 Grand mur escaladé'}[s.types[i]],'good');}}
   const n=d.vu.filter(Boolean).length;ui().objective(`${texte(s)} (${n}/${s.types.length})`,cur.m.title);if(!P.climb&&n>=s.types.length)advance();}
 else if(s.t==='deux'){const sur=q=>!P.car&&!P.ride&&near(q[0],q[1],2.4)||duo&&[...G.net.players.values()].some(o=>o.seen&&dist(o.x,o.z,q[0],q[1])<2.4);
   let actif=false;if(duo){if(sur(d.pts[0])&&sur(d.pts[1])){actif=true;d.t+=dt;if(d.t>=s.time){ui().progress(0);return advance();}}else d.t=0;}
   else{const i=d.pts.findIndex((q,k)=>!d.fait[k]&&sur(q));if(i>=0){actif=true;d.t+=dt;if(d.t>=s.time){d.fait[i]=1;d.sp[i].visible=false;d.t=0;G.audio.play('pop');if(d.fait[0]&&d.fait[1]){ui().progress(0);return advance();}ui().toast('✅ Un sur deux. À l\'autre !','good');}}else d.t=0;}
   ui().progress(actif?d.t/s.time:0,'Ne lâche pas…');}
 else if(s.t==='talk'){if(!s.at){talkStep(s);}}
 else if(s.t==='pickup'){if(P.car&&P.car.def.type==='car'&&near(p[0],p[1],8)&&Math.abs(P.speed)<1.5){ui().toast('🧍 « '+(s.dit||sansRepeter('taxi',COURSES))+' »');advance();}}
 else if(s.t==='pick'){let left=0;for(const it of d.items){if(it.got)continue;it.sp.position.y=(w.isWater(it.x,it.z)?-.2:1.1)+Math.sin(GM().state.clock*3+it.x)*.15;if(near(it.x,it.z,P.car?4.5:1.6)){it.got=true;it.sp.visible=false;G.audio.play('cash');}else left++;}if(!left)advance();else ui().objective(`${s.text} (${d.items.length-left}/${d.items.length})${cur.t>0?' · '+Math.ceil(cur.t)+' s':''}`,cur.m.title);}
 else if(s.t==='chicken'){const n=d.n;d.b.position.y=Math.abs(Math.sin(GM().state.clock*14))*.18;if(near(n.x,n.z,1.5)){G.audio.play('pop');ui().toast('🐔 Attrapé ! Cot cot.');advance();}}
 else if(s.t==='follow'){const c=d.c,dd=dist(c.x,c.z,P.x,P.z);if(!d.started){ui().objective('Approche-toi de la voiture à suivre pour commencer',cur.m.title);return;}
   d.sus=clamp(d.sus+(dd<13?dt*26:-dt*14),0,100);d.lost=dd>75?d.lost+dt:0;ui().objective(`${s.text} · soupçon ${Math.round(d.sus)} %`,cur.m.title);
   if(d.sus>=100)return fail('Tu t\'es fait repérer');if(d.lost>7)return fail('Tu l\'as perdu');if(!d.path.length&&dd<60)advance();}
 else if(s.t==='chase'){const c=d.c,dd=dist(c.x,c.z,P.x,P.z);d.lost=dd>230?d.lost+dt:0;if(d.lost>14)return fail('Il s\'est volatilisé');ui().objective(`${s.text} (${d.hits}/${s.hits})`,cur.m.title);if(d.hits>=s.hits){c.speed=0;c.flee=false;d.path=[];advance();}}
 else if(s.t==='fight'){const left=d.list.filter(n=>n.state!=='down').length;ui().objective(`${s.text} (${left} restant${left>1?'s':''})`,cur.m.title);if(near(p[0],p[1],22))d.list.forEach(n=>{if(n.state==='stand')n.state='chase';});if(!left)advance();}
 else if(s.t==='spy'){let seen=false;for(const g of d.guards){const n=g.n;if(n.state==='down'){g.cone.visible=false;continue;}g.cone.visible=true;const a=g.base+Math.sin(GM().state.clock*.55+g.phase)*1.6;n.ang=a;n.face=a;n.ch.group.rotation.y=a;g.cone.position.set(n.x,n.y+.12,n.z);g.cone.rotation.z=a-Math.PI/2;
     const dd=dist(n.x,n.z,P.x,P.z);if(dd<11&&Math.abs(wrap(Math.atan2(P.x-n.x,P.z-n.z)-a))<.5&&w.clear(n.x,n.z,P.x,P.z,P.y+1.5))seen=true;if(dd<1.6)seen=true;}
   if(seen){d.alert=(d.alert||0)+dt;if(d.alert>.6)return fail('Un vigile t\'a repéré');}else d.alert=Math.max(0,(d.alert||0)-dt);
   if(near(p[0],p[1],3.2)&&!P.car){d.prog+=dt;ui().progress(d.prog/s.time,seen?'⚠️ Tu es vu !':'Ne bouge plus…');if(d.prog>=s.time){ui().progress(0);advance();}}else ui().progress(0);}
 else if(s.t==='hold'){if(near(p[0],p[1],3.5)&&!P.car){d.prog=(d.prog||0)+dt;ui().progress(d.prog/s.time,s.text);if(s.disguise&&!d.masked){d.masked=true;disguise(true);}if(d.prog>=s.time){ui().progress(0);G.crime(cur.m.id==='casse'?'Braquage':'Effraction');advance();}}else{d.prog=Math.max(0,(d.prog||0)-dt);ui().progress(0);}}
 else if(s.t==='park'){if(!P.car&&GM().cars.some(c=>c.def.type!=='boat'&&c.kind==='parked'&&dist(c.x,c.z,p[0],p[1])<10)){advance();}}
 else if(s.t==='steal'){if(P.car===d.c){GM().crime(12,'Vol de véhicule',false);advance();}}
 /* à plusieurs, l'alerte arrive parfois avec un temps de retard : on l'attend avant de conclure qu'elle est semée */
 else if(s.t==='escape'){d.attente=(d.attente||0)+dt;d.vue=d.vue||GM().state.wanted>0;if(!GM().state.wanted&&(!cur.m.team||!duo||d.vue||d.attente>4)){disguise(false);advance();}}
}
function disguise(on){const l=Object.assign({},S().look);if(on)l.outfit=F().heist==='soft'?'work':'mask';S().tmpLook=on?l:null;const keep=S().look;S().look=l;GM().makeMe();S().look=keep;}
let talking=false;
async function talkStep(s){if(talking)return;talking=true;const me=cur,i=cur.i;
 try{const lines=s.lines,tous=s.choice&&s.choice.options,opts=tous&&tous.filter(o=>!o.cost||S().money>=o.cost);
  const trop=tous&&tous.find(o=>o.cost&&S().money<o.cost),plusTard=!!(trop&&s.at);
  if(s.cost&&S().money<s.cost)ui().toast('Il te manque '+euro(s.cost-S().money)+' : Zo avance le reste, pour cette fois.','good');
  if(trop)ui().toast('Pas assez d\'argent pour « '+trop.label+' »','bad');
  const labels=opts&&opts.map(o=>o.label).concat(plusTard?['Plus tard, le temps de gagner des sous']:[]);
  const k=await ui().dialog(lines,labels);
  if(cur!==me||cur.i!==i)return;
  if(s.cost)S().money=Math.max(0,S().money-s.cost);
  if(s.choice){const o=opts[k||0];if(!o)return;if(o.cost)S().money-=o.cost;
   F()[s.choice.key]=o.val;if(o.eff)o.eff();G.persist();refreshWorld();}
  advance();}finally{talking=false;}}

function emit(ev,x){if(!cur){return;}const s=cur.s;
 if(ev==='fail')return fail(x);
 if(ev==='ram'&&s.t==='chase'&&x===cur.data.c){cur.data.hits++;ui().toast('💥 '+cur.data.hits+'/'+s.hits);}
 if(ev==='sunk'&&cur.missionCar===x)fail('La voiture a coulé');}

/* ---------- personnages du monde ---------- */
function refreshPeople(){if(!GM()||!GM().scene)return;const m=nextMain();
 for(const id in PEOPLE){const p=PEOPLE[id];const masque=cur&&((cur.m.cache||[]).includes(id)||(cur.s&&(cur.s.acteurs||[]).some(a=>a.id===id)));
  const at=masque?null:p.at;let n=giverNpc[id];
  if(n&&(n.placeId!==at||!GM().peds.includes(n))){GM().removePed(n);delete giverNpc[id];n=null;}
  if(at&&!n){const pl=PL()[at],q=devant(pl,id==='zo'?-3:3,0);n=GM().addPed(q[0],q[1],{role:'story',state:'stand',look:p.look,name:p.name});n.keep=true;n.face=pl.ang;n.pid=id;n.placeId=at;giverNpc[id]=n;}
  if(n)n.wants=!cur&&!!m&&m.giver===id;}}
const refreshGivers=refreshPeople;
/* un personnage de l'histoire renversé se relève, et le fait savoir */
function releverGens(){for(const id in giverNpc){const n=giverNpc[id];if(n.state==='down'&&n.t<=5){n.state='stand';n.hp=n.max;n.kx=n.kz=0;n.ch.play('getup');ui().toast(`😤 ${PEOPLE[id].name} : « ${pick(['Ça va pas, non ?!','Ton permis, il est où ?','Je le note. Je note tout.'])} »`,'bad');}}}

/* répliques : elles suivent le chapitre et les choix */
function barks(id){const c=chapter(),f=F(),a=[];const add=(...x)=>a.push(...x);
 switch(id){
 case'zo':if(c<3)add('On accepte tout. Sauf les lundis.','T\'as mangé ? Non ? Moi non plus.','Un jour on aura un immeuble à nous.','Mon scooter va bien ? Mens-moi.');else if(c<6)add('Je dors plus. Je compte les rideaux baissés.','Si ça tourne mal, tu fais pas le héros tout seul.','On rigolera après. Promis.');else add(f.end==='take'?'Joli costume. Il te va mal.':'On livre des pizzas et on est des légendes. Dans cet ordre.','Vingt balles. Quand j\'y pense…');if(f.gang==='scorp')add('Tes copains à la cafetière t\'ont payé, au moins ?');break;
 case'malik':if(c<3)add('Touche pas à la clé de douze.','Bernard s\'entraîne. Ne le regarde pas.','Un scooter, ça se respecte.','Le garage, c\'est trois générations. Faudra bien payer le toit.');else if(c<5)add('T\'as vu mon pont élévateur ? Neuf. Non, je l\'ai pas volé.','Vous cachez quoi, sous la latte du QG ? Comme ça, pour savoir.','Bernard me regarde bizarrement ces temps-ci.');else add('Je répare gratuit. Longtemps. C\'est le minimum.','Bernard m\'a reparlé. C\'est un début.');break;
 case'yuki':add('J\'ai piraté le distributeur. Il rend des compliments.','Il y a 20 puces dorées cachées en ville. J\'en cherche encore.','La nuit, regarde le ciel depuis le belvédère.');if(c>=3&&c<6)add('Kross achète par sociétés écrans. Sept à la même adresse.','Lis les petites lignes. Toujours.');break;
 case'lou':add('Il paraît qu\'un canard géant flotte sur la Leysse.','Onze yaourts, mon enfant. Onze.','Dors. Les affaires attendront.');if(c>=3&&c<6)add('La boulangère a vendu. Elle pleurait dans la farine.','Ton oncle Dédé achetait ses bonbons ici. À crédit, déjà.');if(S().rep>=6)add('Dans le Quartier, on dit ton nom comme un bon nom.');if(S().rep<0)add('Les gens changent de trottoir quand tu passes. Réfléchis.');if(f.momo==='payer')add('Momo coupe les cheveux à moitié prix à cause de toi. Moitié de coupe, moitié de prix.');break;
 case'varga':if(f.libre)add('Vous ne me devez rien. C\'est très inconfortable.','Entre nous : lisez les petites lignes de la Tour.');else add('Les intérêts ne dorment jamais.','Votre banque est dans votre téléphone.',`Il reste ${euro(S().debt)}. Je dis ça avec affection.`);break;
 case'rico':if(f.gang==='scorp')add('Associé ! Ma part, c\'est quand tu veux.','Quand ça chauffe, mes gars brouillent les patrouilles. Si t\'as du crédit.');else add('Passe quand tu veux cogner.','J\'ai pas oublié la cafetière.');break;
 case'nox':add('La rivière garde les secrets. Et mes caisses.','Un capitaine sans bateau, c\'est un monsieur avec une casquette.');if((S().milieu||0)>=4)add('Toi, on te connaît sur les quais. Une étoile de trop ? Passe me voir avec un billet.');break;
 case'vera':add('Je paie comptant. Je n\'oublie jamais un visage.');break;
 case'kross':add('Vous n\'avez pas rendez-vous.','Votre Quartier sera très joli. En parking.','J\'ai gardé vos photos. Excellent cadrage.');break;
 case'sami':add(...(f.varga==='warn'?['Tu m\'as sauvé la mise. Je l\'oublie pas.','La porte de service de la Tour ferme mal. Je dis ça…','Je dors à la gare. Les bus, ça ne pose pas de questions.']:['…Ne me prends pas en photo.','Des semaines dans une cave. Il y avait une seule chaise.','Va-t\'en.']));break;}
 if(PEOPLE[id]&&PEOPLE[id].barks)add(...PEOPLE[id].barks());
 return a.length?a:['…'];}

/* ---------- traces dans la ville ---------- */
function panneau(x,z,ry,titre,sous,fond,encre,lire,opt){const o=opt||{},w=o.w||2.6,h=w*.62,c=document.createElement('canvas');c.width=512;c.height=318;const g=c.getContext('2d');g.fillStyle=fond;g.fillRect(0,0,512,318);
 if(o.volet){g.fillStyle='rgba(0,0,0,.28)';for(let y=0;y<318;y+=26)g.fillRect(0,y,512,8);}
 g.strokeStyle=encre;g.lineWidth=10;g.strokeRect(14,14,484,290);g.fillStyle=encre;g.textAlign='center';g.textBaseline='middle';g.font='bold 56px system-ui';g.fillText(titre,256,120,460);g.font='34px system-ui';g.fillText(sous,256,214,460);
 const grp=new T.Group(),mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),geo=new T.PlaneGeometry(w,h);
 for(const k of[0,Math.PI]){const p=new T.Mesh(geo,mat);p.rotation.y=k;p.position.z=k?-.02:.02;grp.add(p);}
 if(!o.mur){const pm=new T.MeshLambertMaterial({color:0x4a4f62});for(const s of[-1,1]){const m=new T.Mesh(new T.BoxGeometry(.09,1.2,.09),pm);m.position.set(s*w*.35,-h/2-.55,0);grp.add(m);}}
 grp.position.set(x,o.mur?h/2+.15:1.1+h/2,z);grp.rotation.y=ry;GM().scene.add(G.relief.suivre(grp));decos.push({grp,x,z,lire,titre});}
/* à côté de la porte d'un lieu, face à la rue */
function aCote(id,dx,...a){const p=PL()[id],tx=Math.cos(p.ang),tz=-Math.sin(p.ang),u=clamp(dx,-p.l/2-1,p.l/2+1);panneau(p.mx+tx*u+p.nx*.9,p.mz+tz*u+p.nz*.9,p.ang,...a);}
/* sur la devanture elle-même */
function devanture(id,titre,sous,lire){const p=PL()[id];panneau(p.mx+p.nx*.55,p.mz+p.nz*.55,p.ang,titre,sous,'#8a8f9f','#14151c',lire,{volet:true,mur:true,w:4});}
let monde='';
function refreshWorld(){if(!GM()||!GM().scene)return;const c=chapter(),f=F(),casse=S().story>MAIN.findIndex(m=>m.id==='casse');const cle=[c,f.varga,f.gang,f.momo,f.heist,f.malik,f.end,f.rendu,casse].join('|');if(cle===monde)return;monde=cle;
 for(const d of decos)GM().scene.remove(d.grp);decos=[];
 const fini=!!f.end;
 if(!fini){aCote('gare',7,'KROSS','Votre quartier, en mieux','#8b5cf6','#ffffff','« Kross Développement : votre quartier, en mieux. » La femme de l\'affiche sourit beaucoup.');
  if(c>=3){aCote('epicerie',-7,'PROJET VITRINE','Bientôt ici : un parking','#ffd166','#14151c','Projet Vitrine. En petit : « démolition prévue, relogement non prévu ».');aCote('chezzo',8,'À VENDRE','Vendu · Kross','#ffffff','#e8313f','La maison d\'à côté est partie. La famille aussi.');aCote('dart',-7,'EXPULSION','Avis · Projet Vitrine','#e8313f','#ffffff','Un avis d\'expulsion. Quelqu\'un a dessiné une moustache à Kross.');}
  if(c>=5)aCote('kebab',7,'FERMÉ','Décision Kross Immobilier','#14151c','#ffd166','Ta photo du kebab est agrafée à l\'arrêté. Cadrage impeccable.');}
 if(f.varga==='give'&&c<5){aCote('banque',-7,'DISPARU','Sami · 24 ans · appelez sa mère','#ffffff','#14151c','Sami. Vu pour la dernière fois près de la banque, le jour de ta photo.');aCote('epicerie',7,'DISPARU','Avez-vous vu Sami ?','#ffffff','#14151c','La mère de Sami en a collé partout.');}
 if(f.momo==='saisir')panneau(PT.momo[0]+3,PT.momo[1]+3,Math.PI,'MOMO COIFFURE','Fermé après saisie','#8a8f9f','#14151c','Le salon est vide. Il reste une marque par terre à la place des fauteuils.',{volet:true});
 else if(f.momo)panneau(PT.momo[0]+3,PT.momo[1]+3,Math.PI,'MOMO COIFFURE',f.momo==='payer'?'Ouvert · merci !':'Sur rendez-vous discret','#23c4d8','#14151c',f.momo==='payer'?'« Ici, une coupe offerte à qui tu sais. »':'Momo se cache derrière un rideau et un sèche-cheveux.');
 if(f.gang==='crew'&&!fini)aCote('qg',-7,'🦂 SCORPIONS','On n\'oublie pas','#1b1d26','#ffd166','Un tag des Scorpions. La faute d\'orthographe a été corrigée par Lou.');
 if(f.gang==='scorp'&&!fini)aCote('qg',-7,'🦂 SOUS PROTECTION','des Scorpions','#e8313f','#ffffff','Les voisins évitent ton trottoir.');
 if(f.heist==='loud'&&casse)aCote('police',7,'RECHERCHÉS','Braqueurs masqués · Éclat','#ffffff','#e8313f','Le portrait-robot a ta moustache. La fausse.');
 if(f.malik==='ban')aCote('qg',7,'ATELIER FERMÉ','La clé de douze est partie','#8a8f9f','#14151c','Plus de bruit de meuleuse. Bernard attend devant.');
 if(f.end==='expose'){for(const[id,dx]of[['gare',7],['epicerie',-7],['chezzo',8],['dart',-7]])aCote(id,dx,'LE QUARTIER RESTE','Merci à toi et aux potes','#19b37a','#ffffff','Des dizaines de signatures, et une empreinte de patte de poulet.');aCote('kross',7,'SCELLÉS','Enquête en cours','#ffd166','#14151c','La Tour est sous scellés. Les lumières sont éteintes.');}
 if(f.end==='take'){for(const[id,dx]of[['gare',7],['chezzo',8],['dart',-7]])aCote(id,dx,'PROJET VITRINE',`Direction : ${nom()}`,'#8b5cf6','#ffffff','C\'est ton nom, en grand. Quelqu\'un a craché à côté.');
  if(!f.rendu)devanture('epicerie','FERMÉ','Mamie Lou est partie','Sur le rideau, à la craie : « Tu me dois toujours un yaourt. »');}}

/* ---------- interactions proposées ---------- */
function context(){const P=GM().P,out=[];if(P.dead)return out;
 if(G.labo&&G.labo.inside)return G.laboInt.context();
 if(P.car||P.ride){out.push({label:'Descendre',icon:'🚪',d:9,run:()=>GM().exitCar()});}
 else{
  G.monde&&G.monde.actions(out);
  for(const c of GM().cars){const d=dist(c.x,c.z,P.x,P.z);const reach=c.def.type==='boat'?5.5:c.v.len/2+1.6;if(d<reach&&P.y<1&&!c.pris&&c!==(cur&&cur.data&&(cur.s.t==='follow'||cur.s.t==='chase')&&cur.data.c)&&Math.abs(c.speed)<4)out.push({label:c.owned||c.free?'Monter : '+c.def.name:'Emprunter',icon:c.def.type==='boat'?'⛵':c.def.type==='car'?'🚗':'🛵',d:d-1,run:()=>GM().enterCar(c)});}
  for(const l of W().ladders){if(dist(l.x,l.z,P.x,P.z)<1.5&&P.y<1)out.push({label:'Grimper',icon:'🪜',d:.2,run:()=>{P.climb={phase:'up',x:l.x,z:l.z,top:l.top,tx:l.tx,tz:l.tz,t:0};P.ang=-Math.PI/2;}});
    else if(P.y>l.top-1&&dist(l.tx,l.tz,P.x,P.z)<2.6)out.push({label:'Descendre',icon:'🪜',d:.2,run:()=>{P.climb={phase:'down',x:l.x,z:l.z,top:l.top,t:0};P.y=l.top;P.ang=-Math.PI/2;}});}
  const m=nextMain(),wanted=GM().state.wanted;
  for(const id in giverNpc){const n=giverNpc[id],d=dist(n.x,n.z,P.x,P.z);if(d<3){const has=!cur&&m&&m.giver===id,cp=has&&S().cp[m.id]&&S().cp[m.id].i>0;out.push({label:has?(cp?'Reprendre : ':'Mission : ')+m.title:'Parler à '+PEOPLE[id].name,icon:has?'❗':'💬',d:d-2,run:()=>{if(has)start(m);else ui().dialog([L(id,sansRepeter(id,barks(id)))]);}});
     if(id==='lou'&&F().planque&&wanted)out.push({label:'Se planquer dans la réserve',icon:'🚪',d:-4,run:()=>{GM().setWanted(0);ui().toast('🤫 Mamie Lou n\'a rien vu. Les agents non plus.','good');}});
     if(id==='nox'&&(S().milieu||0)>=4&&wanted)out.push({label:'Faire étouffer l\'affaire (300 €)',icon:'🤝',d:-4,run:()=>{if(S().money<300)return ui().toast('Il te faut 300 €','bad');S().money-=300;GM().setWanted(0);ui().toast('🤝 Nox passe un coup de fil. Plus rien.','good');}});
     const du=reste();if(id==='varga'&&du>0)out.push({label:'Payer l\'échéance ('+euro(du)+')',icon:'💶',d:d-1.5,run:()=>{if(S().money<du)return ui().toast('Il te manque '+euro(du-S().money),'bad');S().money-=du;S().debt-=du;G.audio.play('cash');ui().toast('💶 Varga empoche. « Toujours un plaisir. »','good');G.persist();}});}}
  if(cur&&cur.s.t==='talk'&&cur.s.at){const p=pos(cur.s.at);if(dist(P.x,P.z,p[0],p[1])<5)out.push({label:'Parler',icon:'💬',d:-5,run:()=>talkStep(cur.s)});}
  for(const d of decos){const k=dist(P.x,P.z,d.x,d.z);if(k<2.8)out.push({label:'Regarder : '+d.titre,icon:'👀',d:k+1.5,run:()=>ui().dialog([L('moi',d.lire)])});}
  if(F().end&&dist(P.x,P.z,PL().qg.x,PL().qg.z)<6)out.push({label:'Le tableau des défis',icon:'🏆',d:.5,run:()=>ui().dialog([L('zo',DEFIS.map(d=>(S().defis[d.id]?'✅ ':'⬜ ')+d.nom).join(' · '))])});
  for(const id in PL()){const pl=PL()[id];if(dist(P.x,P.z,pl.x,pl.z)<3.4&&P.y<1&&ui().hasPanel(id)&&!ferme(id))out.push({label:pl.name,icon:pl.icon,d:1,run:()=>ui().openPlace(id)});}
 }
 G.labo&&G.labo.actions(out);
 return out.sort((a,b)=>a.d-b.d);}

/* ---------- objets cachés et secrets ---------- */
function setupSecrets(){const spots=PT.puces;
 const roofs=W().ladders.filter((l,i)=>i%5===2).slice(0,8).map(l=>[l.tx,l.tz,l.top]);
 [...spots,...roofs].forEach((s,i)=>{if(S().secrets.includes('p'+i))return;const sp=prop(s[0],s[1],'🪙',(s[2]||0)+1.1);sp.scale.set(1,1,1);chips.push({id:'p'+i,x:s[0],z:s[1],y:s[2]||0,sp});});
 /* canard géant */
 {const B=new (W().Builder)(),m=W().mtx,c=W().col,sp=new T.SphereGeometry(.5,16,12);B.geo(sp,m(0,2,0,11,7,13),c('#ffd91f'));B.geo(sp,m(0,7,3.5,6,6,6),c('#ffd91f'));B.geo(sp,m(0,6.4,6.8,3.4,1.3,3),c('#ff8a1f'));for(const s of[-1,1]){B.geo(sp,m(s*1.7,8,5.6,.9,1.1,.9),c('#14151c'));B.geo(sp,m(s*5,2.4,-.5,1.6,3.6,7),c('#ffc400'));}B.geo(sp,m(0,4,-6,3,4,3),c('#ffd91f'));
  eggs.duck=new T.Mesh(B.build(),new T.MeshLambertMaterial({vertexColors:true}));eggs.duck.scale.setScalar(.42);eggs.duck.position.set(PT.canard[0],-1.6,PT.canard[1]);GM().scene.add(G.relief.suivre(eggs.duck));}
 /* soucoupe */
 {const B=new (W().Builder)(),m=W().mtx,c=W().col,sp=new T.SphereGeometry(.5,16,10);B.geo(sp,m(0,0,0,9,1.6,9),c('#c9d2e8'));B.geo(sp,m(0,.8,0,3.6,2.4,3.6),c('#7fffd4'));for(let i=0;i<8;i++)B.geo(sp,m(Math.cos(i*.785)*3.8,-.3,Math.sin(i*.785)*3.8,.6,.6,.6),c('#ff2fa0'));
  eggs.ufo=new T.Mesh(B.build(),new T.MeshBasicMaterial({vertexColors:true}));eggs.ufo.visible=false;GM().scene.add(G.relief.suivre(eggs.ufo));
  eggs.beam=new T.Mesh(new T.CylinderGeometry(1,3.5,9,20,1,true),new T.MeshBasicMaterial({color:0x9affd8,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide}));eggs.beam.visible=false;GM().scene.add(G.relief.suivre(eggs.beam));}}
function found(id,name,money){if(S().secrets.includes(id))return false;S().secrets.push(id);S().money+=money;G.audio.play('win');ui().banner('SECRET TROUVÉ',name+' · +'+euro(money),'good');G.persist();return true;}
function secretsUpdate(dt){const P=GM().P,t=GM().state.clock,time=GM().state.time;
 for(const c of chips){if(c.got)continue;c.sp.position.y=c.y+1.1+Math.sin(t*2.5+c.x)*.15;if(dist(P.x,P.z,c.x,c.z)<1.6&&Math.abs(P.y-c.y)<2){c.got=true;c.sp.visible=false;S().secrets.push(c.id);S().money+=60;const n=S().secrets.filter(x=>x[0]==='p').length;G.audio.play('cash');ui().toast(`🪙 Puce dorée ${n}/20 · +60 €`);if(n>=20){S().money+=5000;ui().banner('COLLECTION COMPLÈTE','+ 5 000 €','good');}G.persist();}}
 eggs.duck.position.y=-1.6+Math.sin(t*.8)*.2;eggs.duck.rotation.y=t*.08;if(dist(P.x,P.z,PT.canard[0],PT.canard[1])<9)found('duck','Le Canard Suprême',300);
 const night=time<4||time>23;const u=eggs.ufo;u.visible=eggs.beam.visible=night&&!S().secrets.includes('ufo');if(u.visible){u.position.set(PT.ovni[0]+Math.sin(t*.4)*2,13+Math.sin(t*1.3),PT.ovni[1]);u.rotation.y=t;eggs.beam.position.set(u.position.x,8,PT.ovni[1]);if(dist(P.x,P.z,PT.ovni[0],PT.ovni[1])<3.5)found('ufo','Rencontre du troisième type',700);}
 if(W().eauBateau(P.x,P.z)&&dist(P.x,P.z,PT.bouteille[0],PT.bouteille[1])<6&&!(P.car&&P.car.def.type!=='boat'))found('note','Une bouteille sous le pont, avec 20 € et un mot : « Désolé. Dédé. »',20);
 /* le secret du château : au pied des tours, la nuit */
 if(night&&!P.car&&dist(P.x,P.z,PT.chateau[0],PT.chateau[1])<7)found('chateau','Le passage des ducs : une bourse oubliée depuis 1416',500);}

/* ---------- dette : des échéances, jamais de fin de partie ---------- */
const ECHEANCES=[500,1200,2200,3500,5000],DELAI=1200;
const verse=()=>5000+(S().penal||0)-S().debt;
/* ce qu'il manque pour la prochaine échéance */
function reste(){const k=S().ech||0;if(S().debt<=0||S().story<1)return 0;return k<ECHEANCES.length?Math.max(0,Math.min(S().debt,ECHEANCES[k]-verse())):S().debt;}
function dette(dt){const s=S();
 if(s.debt<=0){if(!F().libre&&s.story>0&&!F().end){F().libre=1;s.late=0;ui().toast('🕊️ Dette réglée : Varga n\'a plus de prise sur toi','good');G.persist();}return;}
 if(s.story<1||F().end||s.ech>=ECHEANCES.length)return;
 if(verse()>=ECHEANCES[s.ech]){while(s.ech<ECHEANCES.length&&verse()>=ECHEANCES[s.ech])s.ech++;s.late=0;s.echT=Math.max(s.echT||0,0)+DELAI;ui().toast('✅ Échéance réglée. Varga est presque déçu.','good');G.persist();return;}
 s.echT=(s.echT===undefined?DELAI:s.echT)-dt;if(s.echT>0||cur)return;
 s.late++;s.echT=DELAI/2;G.audio.play('ring');
 if(s.penal<600){s.penal+=150;s.debt+=150;}
 if(s.late===1)ui().appel(L('varga','En retard. Cent cinquante euros de plus, et je me sers sur vos prochaines paies.'));
 else{ui().appel(L('varga','Mes collaborateurs passent vous dire bonjour.'));hommesDeMain();}
 G.persist();}
function hommesDeMain(){const P=GM().P;if(P.car||P.y>1)return;for(let i=0;i<2;i++){const q={x:P.x+(i?9:-9),z:P.z+7};if(W().isWater(q.x,q.z))continue;W().collide(q,.4,0);const n=GM().addPed(q.x,q.z,{role:'enemy',state:'chase',hp:55,speed:3.6,look:Object.assign(G.chars.random(),{g:'m',outfit:'suit',acc:1})});thugs.push(n);}}
function rappelDette(){const du=reste();if(!du||F().end)return'';const t=Math.max(1,Math.ceil((S().echT===undefined?DELAI:S().echT)/60));return`${S().late?'⚠️ En retard · ':''}Varga : ${euro(du)} dans ${t} min`;}

/* ---------- argent ---------- */
function income(){let n=0;for(const h of G.HOMES){const o=S().homes[h.id];if(o&&o.rented)n+=h.rent;}for(const s of G.SHOPS)if(S().shops[s.id])n+=s.income;const o=S().own;if(o){const b=G.OWNBIZ.find(x=>x.id===o.type);if(b)n+=Math.round(b.income*(1+(o.level-1)*.6));}return Math.round(n*(1+.02*bonus(S().rep)));}
function encaisse(n,label){if(!n)return;let saisi=0;if(S().late>1&&S().debt>0){saisi=Math.min(S().debt,Math.round(n/2));S().debt-=saisi;}S().money+=n-saisi;G.audio.play('cash');ui().toast(label+' : +'+euro(n-saisi)+(saisi?` (${euro(saisi)} pour Varga)`:''),'good');}
/* loyers et recettes : le temps de jeu s'additionne d'une partie à l'autre, plus une petite cagnotte pendant l'absence */
function revenus(dt){const s=S();s.incomeT=(s.incomeT||0)+dt;if(s.incomeT>=240){s.incomeT-=240;const n=income();if(n){encaisse(n,'🏦 Loyers et commerces');G.persist();}}s.lastSeen=Date.now();}
function retour(){const s=S();if(!s.lastSeen)return;const periodes=Math.min(12,Math.floor((Date.now()-s.lastSeen)/1000/1200));s.lastSeen=Date.now();const n=income();if(periodes>0&&n){encaisse(n*periodes,'🏦 Pendant ton absence');G.persist();}}

/* ---------- défis (après la fin) ---------- */
const DEFIS=[
 {id:'puces',nom:'Trouver les 20 puces dorées',r:3000,ok:()=>S().secrets.filter(x=>x[0]==='p').length>=20},
 {id:'boulots',nom:'Réussir 40 boulots et missions',r:4000,ok:()=>S().jobs>=40},
 {id:'metier',nom:'Atteindre le rang 3 dans trois boulots',r:6000,ok:()=>Object.keys(JOBS).filter(id=>rang(id)>=3).length>=3},
 {id:'toits',nom:'Posséder deux logements',r:3000,ok:()=>Object.keys(S().homes).length>=2},
 {id:'patron',nom:'Posséder les quatre commerces',r:20000,ok:()=>G.SHOPS.every(x=>S().shops[x.id])},
 {id:'garage',nom:'Avoir cinq véhicules à toi',r:5000,ok:()=>S().veh.length>=5},
 {id:'nom',nom:'Se faire un nom : Quartier ou Milieu à 12',r:5000,ok:()=>S().rep>=12||(S().milieu||0)>=12},
 {id:'kart',nom:'Passer sous les 23 s au karting',r:2000,ok:()=>!!S().best.kart&&S().best.kart<23}
];
function defis(){if(!F().end)return;for(const d of DEFIS)if(!S().defis[d.id]&&d.ok()){S().defis[d.id]=1;S().money+=d.r;G.audio.play('win');ui().banner('DÉFI RELEVÉ',d.nom+' · +'+euro(d.r),'good');if(DEFIS.every(x=>S().defis[x.id])){S().money+=50000;ui().banner('LÉGENDE DE LA VILLE','Tous les défis · +50 000 €','good');}G.persist();return;}}

/* ---------- boucle ---------- */
function consigne(){const P=GM().P;if(cur||P.car&&P.car.def.type==='kart'||G.labo&&G.labo.consigne())return;const m=nextMain();
 if(m){const cp=S().cp[m.id]&&S().cp[m.id].i>0;ui().objective(`${cp?'Reprends « '+m.title+' » : va':'Va'} voir ${PEOPLE[m.giver].name} (❗)`,rappelDette()||CHAPTERS[m.ch]);}
 else{const d=DEFIS.find(x=>!S().defis[x.id]),n=DEFIS.filter(x=>S().defis[x.id]).length;ui().objective(d?'Défi : '+d.nom:G.defis&&G.defis.resume()||'Tu as tout réussi. La ville est à toi.',`Ville libre · ${n}/${DEFIS.length} défis`);}}
function reprendreSauvegarde(){const m=nextMain();if(m&&S().active===m.id&&S().cp[m.id])start(m,{skip:true});}
function update(dt){if(!GM())return;
 if(!started){started=true;retour();refreshPeople();refreshWorld();reprendreSauvegarde();}
 revenus(dt);dette(dt);releverGens();G.defis&&G.defis.tick(dt);
 for(let i=thugs.length-1;i>=0;i--){const n=thugs[i];if(!GM().peds.includes(n)){thugs.splice(i,1);continue;}if(dist(n.x,n.z,GM().P.x,GM().P.z)>90){GM().removePed(n);thugs.splice(i,1);}}
 if(cur)stepUpdate(dt);
 hudT-=dt;if(hudT<=0){hudT=2;consigne();refreshPeople();refreshWorld();defis();}
 secretsUpdate(dt);updateBeacon(dt);}
/* le point posé à la main passe avant la cible de la mission, jusqu'à ce qu'on l'atteigne ou qu'on l'annule */
function goal(){const P=GM().P;if(waypoint)return waypoint;
 if(!cur&&G.labo){const q=G.labo.goal();if(q)return q;}
 if(cur){const s=cur.s,d=cur.data,duo=partenaire();
  /* le copilote seul voit la balise : à lui de guider */
  if(duo&&s.aveugle===cur.role)return null;
  if(s.t==='deux'&&d.pts){const l=d.pts.filter((q,k)=>!d.fait[k]).sort((a,b)=>dist(a[0],a[1],P.x,P.z)-dist(b[0],b[1],P.x,P.z));return l[duo&&cur.role==='B'?l.length-1:0]||null;}
  if(s.t==='chicken'&&d.n)return[d.n.x,d.n.z];if((s.t==='follow'||s.t==='chase')&&d.c)return[d.c.x,d.c.z];
  if(s.t==='pick'&&d.items){if(W().isWater(d.items[0].x,d.items[0].z)&&!(P.car&&P.car.def.type==='boat')){const bt=GM().cars.filter(c=>c.def.type==='boat').sort((a,b)=>dist(a.x,a.z,P.x,P.z)-dist(b.x,b.z,P.x,P.z))[0];if(bt)return[bt.x,bt.z];}const l=d.items.filter(i=>!i.got).sort((a,b)=>dist(a.x,a.z,P.x,P.z)-dist(b.x,b.z,P.x,P.z))[0];return l?[l.x,l.z]:null;}
  if(s.t==='escape'||s.t==='heat')return null;if(s.at)return pos(s.at);return null;}
 const m=nextMain(),n=m&&giverNpc[m.giver];return n?[n.x,n.z]:null;}
function setWaypoint(p){waypoint=p;}
/* pendant une cinématique, ni colonne de lumière ni flèche */
function sansBalise(){if(beacon)beacon.visible=false;if(eggs.beam)eggs.beam.visible=false;}
function updateBeacon(){if(!beacon){beacon=new T.Group();const c=new T.Mesh(new T.CylinderGeometry(1.1,1.1,60,16,1,true),new T.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:.11,depthWrite:false,side:T.DoubleSide,fog:false}));c.position.y=30;beacon.add(c);
  arrow=new T.Mesh(new T.OctahedronGeometry(.45),new T.MeshBasicMaterial({color:0xffd166,fog:false}));beacon.add(arrow);GM().scene.add(G.relief.suivre(beacon));}
 const P=GM().P;if(waypoint&&dist(P.x,P.z,waypoint[0],waypoint[1])<6)waypoint=null;const g=goal();beacon.visible=!!g;if(!g)return;const d=dist(P.x,P.z,g[0],g[1]);beacon.position.set(g[0],0,g[1]);beacon.children[0].visible=d>8;arrow.position.y=3+Math.sin(GM().state.clock*4)*.25;arrow.rotation.y+=.05;}

/* ---------- missions d'équipe ---------- */
const TEAM=[
 {id:'t_entrepot',title:'Raid sur l\'entrepôt',reward:1200,steps:[{t:'go',at:'entrepot',text:'Regroupement à l\'Entrepôt 9'},{t:'fight',at:'entrepot',n:6,text:'Nettoyez l\'entrepôt'},{t:'hold',at:'entrepot',time:5,text:'Chargez la marchandise'},{t:'heat',n:3,text:'La police encercle la zone'},{t:'escape',text:'Semez la police'},{t:'go',at:'qg',text:'Retour au QG'}]},
 {id:'t_banque',title:'Le coup de la banque',reward:2600,steps:[{t:'go',at:'armurerie',text:'Équipement à l\'armurerie'},{t:'go',at:'banque',text:'Rendez-vous devant la banque'},{t:'hold',at:'banque',time:12,text:'Percez le coffre',disguise:true},{t:'heat',n:4,text:'Alarme générale !'},{t:'escape',text:'Semez la police'},{t:'go',at:'contrebande',text:'Planquez le butin au Ponton 13'}]},
 {id:'t_caisses',title:'Pêche en bande',reward:900,steps:[{t:'go',at:'marina',text:'Rendez-vous à la marina'},{t:'pick',items:PT.peche,text:'Repêchez les caisses',icon:'📦',time:240},{t:'go',at:'contrebande',text:'Livrez au Ponton 13'}]}
];
/* celui qui lance a le rôle A, ceux qui rejoignent le rôle B */
function lancerEquipe(m,i,remote){cur={m:Object.assign({team:true},m),i:i-1,ents:[],t:0,data:{},role:remote?'B':'A'};
 const role=partenaire()&&m.roles&&m.roles[cur.role];ui().banner(m.roles?'MISSION À DEUX':'MISSION D\'ÉQUIPE',m.title+(role?' · tu es '+role:'')+(i?' · reprise':''),'good');advance(true);}
async function startTeam(id,remote,step){const m=TEAM.find(x=>x.id===id);if(!m)return;
 let i=clamp(step|0,0,m.steps.length-1);if(!remote&&teamCp&&teamCp.id===id)i=teamCp.i;
 if(cur){if(!remote){ui().toast('Termine d\'abord la mission en cours');return;}
  if(cur.m.team){if(cur.m.id===id)return;abort();}
  else{/* on ne remplace jamais la mission solo sans demander */
   const inv=invite={id,step:i},perte=cur.m.job?'Ton boulot en cours sera perdu.':'Ta mission « '+cur.m.title+' » sera mise de côté, avec son point de reprise.';
   const k=await ui().dialog([L('zo',`Une mission d\'équipe démarre : « ${m.title} ». ${perte}`)],['Rejoindre l\'équipe','Rester sur ma mission']);
   if(invite!==inv)return;invite=null;if(k!==0)return;abort();i=inv.step;}}
 lancerEquipe(m,i,remote);if(!remote&&G.net)G.net.team(id,i);}
function syncStep(i,id){if(invite&&(!id||invite.id===id)){invite.step=Math.max(invite.step,i);return;}
 if(!cur||!cur.m.team||(id&&cur.m.id!==id))return;while(cur&&cur.m.team&&cur.i<i)advance(false,true);}
/* un équipier a réussi ou raté : c'est pareil pour tout le monde */
function teamEnd(id,ok,why,name){if(invite&&invite.id===id){invite=null;ui().toast(ok?'L\'équipe a déjà fini':'La mission d\'équipe a échoué');}
 if(!cur||!cur.m.team||cur.m.id!==id)return;if(ok)finish(true);else fail((name?name+' : ':'')+(why||'échec de l\'équipe'),true);}

function init(){migrate();const s=S();if(!s.cp)s.cp={};if(!s.rangs)s.rangs={};if(!s.defis)s.defis={};monde='';refreshPeople();setupSecrets();refreshWorld();const m=nextMain();ui().objective(m?`Va voir ${PEOPLE[m.giver].name} (❗)`:'Ville libre : ouvre ton téléphone',m?CHAPTERS[m.ch]:'Fin');}
return{init,update,emit,drive,context,start,startJob,startTeam,syncStep,teamEnd,abort,busy,goal,setWaypoint,refreshGivers,nextMain,chapter,income,found,barks,rappelDette,
 sansBalise,PEOPLE,MAIN,JOBS,TEAM,CHAPTERS,DEFIS,VEH_CH,get cur(){return cur},get role(){return cur&&cur.role},partenaire,hasPerk:k=>!!F()[k]||(k==='cardio'&&S().jobs>=25)};
})();
