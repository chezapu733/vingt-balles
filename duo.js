/* Missions à deux : chacun son rôle (celui qui lance est A, celui qui rejoint est B).
   Elles se jouent aussi en solo : sans partenaire, on fait les deux rôles (voir « partenaire » dans story.js).
   text : consigne en solo ; a / b : consigne de chaque rôle à deux ; qui : seul ce rôle valide l'étape. */
'use strict';
(()=>{
const L=(who,text)=>({who,text}),PT=G.CARTE.pts,R=(u,v)=>G.rue.P(u,v);
const brief=(who,lines)=>({t:'talk',at:null,who,text:'Écoute le plan',lines});
/* le parcours d'obstacles, juste derrière le point de départ */
const PARCOURS=R(-13,7);

G.story.TEAM.push(
 {id:'t_voltige',title:'Livraison haute voltige',reward:1100,duo:true,roles:{A:'le pilote',B:'l’acrobate'},
  desc:'L’un escalade, l’autre conduit à l’aveugle : le passager guide.',
  steps:[
   brief('zo',[L('zo','Un sac a atterri de l’autre côté des murs, derrière le départ. Ne me demandez pas comment. J’ai un bon lancer et zéro visée.'),
    L('zo','L’un de vous escalade, l’autre amène la voiture. Ensuite le grimpeur monte à côté : lui seul aura l’adresse.'),
    L('zo','Donc le pilote conduit, le passager guide. Et personne ne dit « à gauche » en montrant à droite.')]),
   {t:'go',at:R(-4,7),text:'Rejoins le parcours d’obstacles, derrière le départ'},
   {t:'franchir',at:PARCOURS,r:16,types:['saut','passe','escalade'],qui:'B',lend:'puce',
    text:'Franchis le muret, la clôture et le grand mur (bouton Sauter)',a:'Garde la voiture prête : ton acrobate escalade',b:'Franchis le muret, la clôture et le grand mur (bouton Sauter)'},
   {t:'embarque',lend:'puce',text:'Monte dans la voiture avec le sac',a:'Reste au volant : ton acrobate doit monter avec toi',b:'Approche de la voiture et touche « Monter avec… »'},
   {t:'go',at:PT.chateau,passager:true,time:160,aveugle:'A',lend:'puce',
    text:'Livre le sac au pied du château',a:'Conduis : seul ton passager voit la balise. Écoute-le !',b:'Guide ton pilote jusqu’à la balise, au pied du château'},
   {t:'heat',n:2,text:'Quelqu’un a reconnu le sac. La police arrive !'},
   {t:'escape',text:'Semez la police'},
   {t:'go',at:'qg',text:'Rentrez au QG'},
   {t:'talk',at:null,who:'zo',text:'Le compte rendu',lines:[L('zo','Vous l’avez ! Mon sac de sport !'),L('moi','Ton sac de sport ? On a semé la police pour des baskets ?'),L('zo','Des baskets collector. Et une banane. Surtout la banane, en fait.')]}]},
 {id:'t_courant',title:'Les deux interrupteurs',reward:1400,duo:true,roles:{A:'le technicien',B:'le garde du corps'},
  desc:'Deux interrupteurs à tenir en même temps, puis l’un télécharge pendant que l’autre le couvre.',
  steps:[
   brief('yuki',[L('yuki','L’Entrepôt 9 garde la liste des amendes « pour fantaisie ». Je veux la voir. Je veux surtout la perdre.'),
    L('yuki','Deux interrupteurs, de chaque côté. Il faut les tenir en même temps : à un seul, ça bipe et ça se vexe.'),
    L('yuki','Ensuite le technicien télécharge sans bouger, et le garde du corps empêche les vigiles de lui expliquer la vie.')]),
   {t:'go',at:'entrepot',text:'Approchez-vous de l’Entrepôt 9'},
   {t:'deux',at:'entrepot',ecart:13,recul:5,time:3,text:'Actionne les deux interrupteurs, l’un après l’autre',a:'Tiens ton interrupteur EN MÊME TEMPS que ton partenaire',b:'Tiens l’autre interrupteur EN MÊME TEMPS que ton partenaire'},
   {t:'hold',at:'entrepot',time:10,gardes:3,hp:45,qui:'A',text:'Télécharge la liste tout en repoussant les vigiles',a:'Ne bouge pas, ça télécharge : ton garde du corps s’occupe d’eux',b:'Couvre ton technicien : repousse les vigiles'},
   {t:'heat',n:3,text:'Alarme ! Toute la zone est bouclée'},
   {t:'escape',text:'Semez la police'},
   {t:'go',at:'contrebande',text:'Planquez la liste au Ponton 13'},
   {t:'talk',at:null,who:'yuki',text:'Le compte rendu',lines:[L('yuki','Quatre cents amendes. « Rire sans motif. » « Chaussettes dépareillées avec intention. »'),L('yuki','Et une à mon nom : « Sarcasme en récidive. » Celle-là, je l’encadre.')]}]},
 {id:'t_gateau',title:'La pièce montée',reward:1200,duo:true,roles:{A:'le chauffeur',B:'le pâtissier'},
  desc:'Une figurine à récupérer, un gâteau à trois étages, et un chauffeur qui doit rouler doux.',
  steps:[
   brief('lou',[L('lou','La petite Benali se marie. La pièce montée est chez Slice City : leur four est plus grand que le mien, et leur amour-propre aussi.'),
    L('lou','Les mariés en sucre ont roulé derrière les murs. Le pâtissier va les chercher.'),
    L('lou','Après, on roule doux. Au-dessus de cinquante, le troisième étage prend sa liberté.')]),
   {t:'go',at:'pizza',text:'Passez prendre la pièce montée chez Slice City'},
   {t:'franchir',at:PARCOURS,r:16,types:['saut','passe'],qui:'B',lend:'puce',
    text:'Récupère les mariés en sucre : franchis le muret et la clôture',a:'Charge le gâteau et attends ton pâtissier',b:'Récupère les mariés en sucre : franchis le muret et la clôture (derrière le départ)'},
   {t:'embarque',lend:'puce',text:'Monte en voiture avec le gâteau',a:'Au volant : attends que ton pâtissier monte',b:'Monte à côté du chauffeur : « Monter avec… »'},
   {t:'go',at:PT.verney,passager:true,gateau:14,lend:'puce',
    text:'Livre le gâteau au parc du Verney, sans dépasser 50 km/h',a:'Roule doux jusqu’au Verney : ton passager surveille le gâteau',b:'Surveille le gâteau et calme ton chauffeur'},
   {t:'talk',at:null,who:'lou',text:'La remise du gâteau',lines:[L('lou','Il penche. Il penche avec élégance. Posez-le là.'),L('moi','Le marié a perdu un bras en route.'),L('lou','Il lui en reste un pour signer. C’est tout ce qu’on lui demande.')]}]}
);
})();
