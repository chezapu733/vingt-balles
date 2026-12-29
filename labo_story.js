/* La Combine : personnages, chapitres, dialogues. Les chapitres 3 à 6 sont annoncés mais pas encore écrits. */
'use strict';
G.laboStory=(()=>{
const S=()=>G.save,F=()=>G.save.flags,LB=()=>G.labo;
const L=(who,text)=>({who,text});
const nom=()=>S().name||'toi';

/* personnages propres à la Combine (sans lieu : la Combine les place elle-même) */
Object.assign(G.story.PEOPLE,{
 agent:{name:'Agent Morose',role:'Brigade anti-fantaisie',look:{g:'m',skin:1,hair:5,hairC:0,top:0,pants:2,shoes:1,acc:0,outfit:'cop'}}
});
/* où retrouver un personnage absent de son lieu habituel : [lieu, dx, dz] */
const SPOTS={lou:['gare',-6,0],nox:['marina',6,0],zo:['gare',6,0]};

const intro=()=>[
 L('nox','Ici Nox. T’as vu l’affiche à la mairie ? Arrêté numéro 12 : « Toute fantaisie non déclarée est interdite. »'),
 L('moi','C’est une blague ?'),
 L('nox','Les blagues aussi sont interdites. Plus de billes lumineuses, plus de cheveux qui flottent. Le maire a signé. Avec sa perruque de cérémonie.'),
 L('nox','Avant, la meilleure fabricante du Quartier, c’était Mamie Lou. Va la voir. Dis-lui que la mer est calme.')];

const CHAPS=[
 /* ===== chapitre 1 ===== */
 {title:'L’arrêté numéro 12',reward:100,objs:[
  {t:'talk',who:'lou',text:'Va voir Mamie Lou à l’épicerie',done:'La cave est à toi',
   hint:'Suis la balise dorée, puis touche « Combine : Mamie Lou ».',
   lines:()=>[L('moi','La mer est calme.'),L('lou','Chut ! Ferme la porte. Il n’y a pas de porte, ferme-la quand même.'),
    L('lou','Quarante ans que je fabrique des billes de fantaisie. On en casse une entre les doigts, et hop : on rit comme un dauphin.'),
    L('lou','Mes genoux ne descendent plus à la cave. Prends-la. Il y a ma vieille couveuse, un établi, et un germe de Nuage. Le premier est offert.'),
    L('moi','Et le deuxième ?'),L('lou','Le deuxième, tu le paies. Je suis mamie, pas mécène.')],
   eff:()=>{LB().giveLocal('cave');LB().give('couveuse');LB().give('table');LB().L().bon=1;}},
  {t:'place',types:['couveuse','table'],text:'Installe la couveuse et l’établi dans la cave',done:'Atelier installé',
   hint:'La porte verte est à côté de l’épicerie. Dedans, touche « Aménager », puis une machine de ta réserve.'},
  {t:'count',c:'prod',n:4,text:'Fais éclore des Bulles de Nuage et récupère-les',done:'Première fournée',
   hint:'Touche la couveuse, choisis « Lancer », attends, puis « Récupérer ».'},
  {t:'count',c:'pack',n:4,text:'Emballe les billes à l’établi',done:'Pochettes prêtes',hint:'Touche l’établi, puis « Emballer ».'},
  {t:'talk',who:'zo',give:{p:'nuage',q:0,fx:null,n:2},text:'Apporte 2 Bulles de Nuage à Zo',done:'Première vente',
   hint:'Sors de la cave et va devant chez Zo.',
   missing:()=>[L('zo','Il me faut deux pochettes. Deux. En vrac, ça roule sous le canapé et le canapé se met à rire.')],
   lines:()=>[L('zo','C’est quoi ? Une bille ? Attends, je la casse…'),L('zo','OH. Mes cheveux. Mes cheveux tiennent tout seuls au plafond !'),
    L('moi','Ça dure dix minutes.'),L('zo','Dix minutes de cheveux verticaux. Je paie. Je repaie. Je veux un abonnement.')],
   eff:()=>{LB().L().sale+=40;LB().heat(3);LB().know('zo',30);}}],
  end:()=>[L('lou','Ta première vente. J’en ai presque la larme. Presque : la larme, c’est une fantaisie, c’est surveillé.'),
   L('lou','L’argent de la Combine est « sale » : il paie les germes, pas ton loyer. On le lavera plus tard.')]},
 /* ===== chapitre 2 ===== */
 {title:'Les habitués',reward:200,
  start:()=>{const l=LB().L();LB().give('melangeur');LB().know('lou',20);LB().know('gege',15);l.nextOrd=l.t+4;},
  intro:()=>[L('zo','Ton numéro circule. Regarde Affaires dans ton téléphone : les gens commandent par message.'),
   L('zo','Tu acceptes, ou tu demandes plus cher. Trop gourmand, ils te plantent.'),
   L('lou','Et j’ai retrouvé mon tambour. Il est dans ta réserve : un ingrédient, un effet de plus, un prix plus gras.')],
  objs:[
  {t:'count',c:'sold',n:3,text:'Sers 3 commandes',done:'Tu as des habitués',
   hint:'Téléphone, Affaires, Commandes : accepte, puis suis la balise. Il faut des pochettes en stock.'},
  {t:'count',c:'mix',n:1,text:'Pose le tambour et mélange un effet',done:'Recette maison',
   hint:'Mélange des billes en vrac (avant de les emballer), puis récupère-les.'},
  {t:'talk',who:'nox',text:'Le capitaine Nox veut te parler',done:'Marché conclu',
   lines:()=>[L('nox','Ça tourne, ta petite affaire. Je le sais : la mer entière rit en rimes.'),
    L('nox','Je te propose un associé. Moi. Mes germes à prix d’ami, et je prends dix pour cent sur tes ventes.'),
    L('nox','Ou tu restes en solo. Les clients aiment ça, le petit artisan. Mais tu paies plein pot.')],
   choice:{key:'c_nox',options:[
    {label:'Associés (germes −25 %, Nox prend 10 %)',val:'associe',eff:()=>{S().milieu=clamp((S().milieu||0)+1,-10,20);},
     lines:()=>[L('nox','Sage. Je te serre la main. Il manque un doigt, mais c’est le geste qui compte.')]},
    {label:'Rester en solo (clients plus fidèles)',val:'solo',eff:()=>{S().rep=clamp((S().rep||0)+1,-10,20);for(const c of LB().CLIENTS){const k=LB().cli(c.id);if(k.k)k.loy=Math.min(100,k.loy+15);}},
     lines:()=>[L('nox','Fier. J’aime bien les fiers. Ils reviennent toujours me demander un bateau.')]}]}},
  {t:'count',c:'blanch',n:100,text:'Blanchis 100 € chez Momo',done:'Argent tout propre',
   hint:'Téléphone, Affaires, Argent. Il faut vendre assez pour avoir de l’argent sale.'}],
  end:()=>[L('momo','Je lave, je coupe, je ne pose pas de questions. Surtout sur les billets qui sentent le nuage.'),
   L('lou','Regarde le Quartier, '+nom()+'. Les gens rient derrière leurs volets.'),
   L('zo',F().c_nox==='associe'?'Toi et Nox associés. Je surveille les comptes. Et ses doigts.':'Artisan indépendant. Je fais broder ça sur une casquette.'),
   L('lou','Mais ce matin, la mairie a reçu des caisses d’une certaine « Grisaille & Cie ». Des bouteilles grises. Gratuites.'),
   L('lou','Je n’aime pas quand le gris est gratuit.'),
   L('recit','La suite de l’histoire arrive bientôt. En attendant, ta Combine reste ouverte : clients, mélanges, améliorations et nouveau local.')]},
 /* ===== à venir ===== */
 {title:'Le réseau',soon:true},{title:'La guerre des trottoirs',soon:true},{title:'La Grisaille',soon:true},{title:'Le grand soir',soon:true}
];
return{CHAPS,SPOTS,intro};
})();
