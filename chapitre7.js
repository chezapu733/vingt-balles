/* Chapitre 7, « Le dernier billet » : la conclusion. On retrouve l'oncle Dédé, celui qui a signé. */
'use strict';
(()=>{
const S=()=>G.save,F=()=>G.save.flags,PT=G.CARTE.pts,R=(u,v)=>G.rue.P(u,v),L=(who,text)=>({who,text});
const ST=G.story;
const louPartie=()=>F().end==='take'&&!F().rendu;

/* Dédé ne se montre en ville qu'une fois l'histoire bouclée */
ST.PEOPLE.dede={name:'Oncle Dédé',role:'Signataire professionnel',get at(){return F().fin?(F().dede==='boulot'?'pizza':'chezzo'):null;},
 look:{g:'m',skin:1,hair:2,hairC:5,top:3,pants:3,shoes:1,acc:1,outfit:''},
 barks:()=>F().dede==='boulot'?['Quarante-deux pizzas aujourd’hui. Je n’en ai mangé que trois.','Plus que quatre mille et quelques. Ça se voit à peine.','Ne signe jamais rien sur un capot.']:['Je dors sur le canapé de Zo. Elle dit que c’est provisoire. Moi aussi.','J’ai arrêté la tombola. Je fais du loto.','Tu as vu ? Je reste. C’est nouveau pour moi.']};

const destLou=()=>louPartie()?'chezzo':'epicerie';
ST.MAIN.push(
 {id:'dede1',ch:7,title:'La carte postale',giver:'zo',reward:600,
  intro:[L('zo','Tu te rappelles ton oncle Dédé ? Celui qui a signé et qui s’est évaporé ?'),L('moi','Vaguement. Il me doit cinq mille euros, une explication et un anniversaire sur deux.'),
   L('zo','Il vient de t’envoyer une carte postale chez moi. La fontaine des Éléphants. Postée hier. D’ici.'),L('zo','Au dos : « Suis les tickets de tombola. » Il n’a jamais su faire simple.')],
  steps:[{t:'go',at:PT.elephants,text:'Va à la fontaine des Éléphants',lend:'zig'},
   {t:'pick',items:[PT.allees[0],PT.allees[2],PT.allees[4],PT.allees[6]],text:'Ramasse les tickets de tombola dans le centre ancien',icon:'🎟'},
   {t:'talk',at:'dart',who:'moi',text:'Les tickets mènent au Bar des Flèches : renseigne-toi',
    lines:[L('recit','Le patron essuie un verre sans lever les yeux : « Dédé ? Il a laissé une ardoise de quarante-trois euros et un message. »'),
     L('recit','« Dis à la personne qui a la dette que je l’attends derrière les murs, du côté du départ. Faut passer par-dessus. »'),L('moi','Quarante-trois euros. Je suppose que c’est aussi pour moi.')]}],
  outro:[L('zo','Par-dessus. Évidemment. Cet homme n’a jamais utilisé une porte de sa vie.')]},
 {id:'dede2',ch:7,title:'Par-dessus les murs',giver:'zo',reward:700,
  intro:[L('zo','Il t’attend derrière le parcours. Moi je reste ici : j’ai un genou, et je compte le garder.')],
  steps:[{t:'go',at:R(-4,7),text:'Rejoins le parcours d’obstacles, derrière le départ',lend:'zig'},
   {t:'franchir',at:R(-13,7),r:16,types:['saut','passe','escalade'],text:'Franchis le muret, la clôture et le grand mur (bouton Sauter)'},
   {t:'talk',at:null,who:'dede',text:'Parle à Dédé',acteurs:[{id:'dede',at:R(-21,9)}],
    lines:[L('dede','Oh. Tu as grandi. Et tu escalades. C’est un choc sur les deux plans.'),L('moi','Cinq mille euros, Dédé.'),
     L('dede','Il y a des années, la Tour voulait déjà l’épicerie de Lou. La toiture fuyait, elle allait vendre.'),L('dede','J’ai emprunté à Varga, j’ai payé le couvreur et je lui ai dit que c’était la mairie.'),
     L('moi','La mairie n’a jamais rien payé à personne.'),L('dede','Elle y a cru. Elle croit aussi que les yaourts ne périment pas.'),
     L('moi','Et pourquoi mon nom sur le papier ?'),L('dede','Parce que dans cette famille, tu es la seule personne qui ne lâche jamais. Je comptais revenir avec l’argent. Et puis il y a eu la tombola.')],
    choice:{key:'dede_accueil',options:[{label:'Le serrer dans tes bras',val:'calin',eff:()=>{S().rep=Math.min(20,S().rep+1);}},{label:'Lui tendre la facture, avec les intérêts',val:'facture'}]}}],
  get outro(){return F().dede_accueil==='facture'?[L('dede','Douze pages. Tu as compté le café ?'),L('moi','Et le timbre.')]:[L('dede','Arrête, je vais pleurer, et je n’ai pas de mouchoir à mon nom.')];}},
 {id:'dede3',ch:7,title:'La toiture de Lou',giver:'zo',reward:900,
  intro:[L('zo','Il faut qu’il le dise à Lou. En face. Avec des mots.'),L('zo','Il a dit qu’il préférait mourir. Puis il a demandé si on pouvait venir le chercher au château. En voiture.')],
  get steps(){const partie=louPartie(),ici=destLou();return[
   {t:'pickup',at:PT.chateau,who:'dede',dit:'Roule lentement. Je répète mes excuses et j’en suis à la deuxième.',text:'Va chercher Dédé au pied du château (en voiture, arrête-toi à côté)'},
   {t:'go',at:ici,veh:true,drop:true,lend:'puce',text:partie?'Emmène Dédé chez Zo : il appellera Lou':'Conduis Dédé à l’épicerie'},
   {t:'talk',at:ici,who:partie?'zo':'lou',text:partie?'Appelez Mamie Lou':'Parlez à Mamie Lou',acteurs:[{id:partie?'zo':'lou',at:ici}],
    lines:partie?[L('recit','Au bout du fil, Lou écoute toute l’histoire sans un mot.'),L('lou','La mairie. J’ai envoyé une boîte de calissons au maire, Dédé. Chaque Noël.'),L('dede','Il les a mangés ?'),L('lou','Il a grossi. Rappelle-moi quand tu auras décidé d’être utile.')]
     :[L('lou','Toi.'),L('dede','Moi. La toiture, ce n’était pas la mairie.'),L('lou','La mairie. J’ai envoyé des calissons au maire à chaque Noël, andouille.'),L('lou','Cinq mille euros de toiture, et tu laisses la note à un enfant de la famille. Tu veux mon avis ?'),L('dede','Non.'),L('lou','Merci. Le voici.')],
    choice:{key:'dede',options:[{label:'Effacer l’ardoise : il reste, c’est tout ce qu’on demande',val:'pardon',eff:()=>{S().rep=Math.min(20,S().rep+3);}},{label:'Il rembourse en livrant des pizzas',val:'boulot',eff:()=>{S().money+=500;}}]}}];},
  get outro(){return F().dede==='boulot'?[L('dede','Des pizzas. À mon âge. Avec un casque.'),L('zo','Premier versement encaissé : cinq cents euros. Il les avait dans sa chaussette.')]:[L('dede','Personne ne m’a jamais laissé rester.'),L('zo','Le canapé est à toi. Le hamster des Benali l’a un peu entamé.')];}},
 {id:'dede4',ch:7,title:'Le dernier billet',giver:'zo',reward:2000,nuit:true,
  get intro(){return[L('zo','Ce soir, tout le monde se retrouve rue de Boigne. Là où tu es descendu du bus.'),L('zo',F().end==='expose'?'Ramasse d’abord les lampions. Oui, encore : ils se sont renvolés. Je n’organise plus rien avec du vent.':'Rallume d’abord les lampions de la rue. Oui, des lampions. Même les gens d’en haut ont le droit à une fête.')];},
  steps:[{t:'pick',items:[R(6,-3),R(10,4),R(15,-4),R(19,3),R(24,0)],text:'Rallume les cinq lampions de la rue de Boigne',icon:'🏮'},
   {t:'go',at:R(3,0),text:'Retrouve tout le monde là où tout a commencé'},
   {t:'talk',at:null,who:'zo',text:'Trinquez',acteurs:[{id:'zo',at:R(6,-2)},{id:'dede',at:R(6,2)}],
    get lines(){const a=[L('zo','Bon. Un discours. Vingt euros, cinq mille de dette, une tour, un casse, et un poulet.')];
     a.push(L('zo',F().end==='take'?'Tu es monté tout en haut. Tu es quand même redescendu ce soir. Je note.':'Tu as gardé le Quartier debout. Les gens t’appellent par ton prénom, même ceux qui te doivent des sous.'));
     if(F().malik==='pardon')a.push(L('malik','Et on m’a gardé. Bernard aussi, mais lui, personne n’a eu le choix.'));
     if(F().momo==='payer')a.push(L('momo','Coupe gratuite pour tout le monde. Enfin, une. On tire au sort.'));
     a.push(L('dede','Moi je voudrais rendre quelque chose. Le jour où j’ai disparu, j’ai trouvé ça dans ma poche.'),
      L('recit','Un billet de vingt euros, plié en huit, avec ton prénom au crayon.'),L('moi','C’était mon cadeau d’anniversaire ?'),L('dede','Avec du retard. Dis merci.'),
      L('zo','Alors ? Tu en fais quoi, de ces vingt balles-là ?'));return a;},
    choice:{key:'billet',options:[{label:'Les garder, encadrés au QG',val:'garder'},{label:'Les donner à la prochaine personne qui descend du bus',val:'donner',eff:()=>{S().rep=Math.min(20,S().rep+2);}}]}}],
  get outro(){return[L('recit',F().billet==='donner'?'Le lendemain, quelqu’un descend du bus les poches vides. Zo lui dit : « Ici, on accepte tous les boulots. »':'Le billet est au mur du QG, sous verre. Bernard le surveille. Personne n’approche.'),
    L('recit',F().dede==='boulot'?'Dédé livre des pizzas. Il se trompe de porte une fois sur trois et repart avec un pourboire à chaque fois.':'Dédé est resté. Il répare des toitures, et il envoie la facture à la bonne personne.'),
    L('zo','C’est fini, tu sais. Vraiment fini.'),L('moi','Demain, on fait quoi ?'),L('zo','Des pizzas. Évidemment.')];},
  done(){F().fin=1;setTimeout(()=>{G.ui.banner('FIN','Merci d’avoir joué. La ville reste à toi : défis chaque jour.','good');},4200);}}
);
ST.CHAPTERS.splice(7,0,'Le dernier billet');
})();
