# 20 Balles : audit scénario et missions

## Verdict
Un bon début (yaourts de Lou, Bernard, livraison au commissariat, « elle a commandé, évidemment ») qui ne tient pas ses deux promesses. « Les choix comptent » : faux (4 choix, aucune conséquence jouable, l'option cynique gagne toujours). « Humoristique puis sérieux » : le virage est annoncé par une réplique (story.js:53, « Là, c'est plus drôle ») mais jamais vécu : personne ne perd rien. La dette, moteur du titre, ne fait rien. Note histoire actuelle : 4/10.

Preuves lues dans le code (story.js, ui.js, game.js) ; positions vérifiées en lançant le jeu. La difficulté réelle n'a pas été jouée à la main.

## Défauts (B = bloquant pour la vente, M = majeur, m = mineur ; effort S <2 h, M = 0,5 à 2 j, L > 2 j)

### Choix et fins
1. **B. Choix dominés.** varga « give » : +200 € et -1 rep ; « warn » : +2 rep (story.js:40). gang « scorp » : +600 € et +25 % sur les boulots pas réglo à vie (story.js:45, 119) ; « crew » : +2 rep. fin « take » : +80 000 € ; « expose » : +10 rep (story.js:72). Or `rep` n'est lue nulle part, seulement affichée (ui.js:103). Correction : faire de `rep` deux jauges utiles (Quartier / Milieu) qui ouvrent des remises, planques, alliés, missions ; chaque option donne un avantage différent. M.
2. **B. Plan musclé strictement perdant.** « loud » = 3 étoiles, « soft » = 2, même butin 6 000 € (story.js:60, 140). Correction : musclé = vitrines en 3 s, butin +50 %, pas de repérage obligatoire ; discret = long, butin moindre, aucune alerte si le timing est bon. S.
3. **B. Les fins ne changent rien.** `flags.end` n'est lu que dans l'outro (story.js:71-72). Après « take », Zo dit « Mamie Lou a fermé boutique » mais Lou est toujours là et vend ses sandwichs (ui.js:72). Kross reste plantée devant sa tour après les deux fins. `MENACE` (story.js:18) est du code mort. Correction : PNJ retirés ou déplacés, devantures fermées, nouveaux barks, 2 missions d'épilogue par fin. M.
4. **M. Aucun rappel.** Sami (« il n'est pas rentré ce soir », story.js:39) disparaît à jamais. `flags.varga` et `flags.gang` ne sont plus jamais mentionnés. Choisir les Scorpions n'a aucun coût narratif. Correction : un retour différé par choix (voir arche). M.
5. **M. Fin « expose » incohérente** : « On est fauchés » (story.js:71) alors que la mission verse 15 000 € et que le joueur garde tout. Correction : saisie des comptes, ou réplique adaptée à l'argent réel. S.
6. **m. « FIN. Merci d'avoir joué » dit par le héros** avec son portrait (story.js:71). Correction : écran de fin avec bilan des choix et générique. S.

### Dette et économie
7. **B. La dette est inerte.** Pas d'intérêts, pas d'échéance ; seulement un toast toutes les 15 min (story.js:229) alors que Varga dit « Les intérêts ne dorment jamais » (story.js:191). Correction : échéance en jours de jeu, 3 paliers de retard (hommes de main, véhicule saisi, Zo agressée), jamais de game over. M.
8. **B. Rembourser est une erreur de joueur.** `traitre` met la dette à 0 quoi qu'il arrive (story.js:65) ; la payer avant, c'est jeter jusqu'à 4 000 €. Et Zo dit « Ta dette est effacée. ENFIN » même si elle l'était. Correction : la dette ne s'efface jamais toute seule ; la payer en entier donne une vraie branche (Varga n'a plus de prise, il change de camp). S/M.
9. **M. Mur invisible à la mission 6** : `need:1000` remboursés (story.js:46, 108), annoncé seulement au moment d'accepter, par Varga quand on parle à Nox. Correction : l'afficher dès le début comme 1re échéance, objectif et jauge au HUD. S.
10. **M. L'origine de la dette n'est jamais dite** (story.js:23-24). On ne sait ni pourquoi on arrive, ni ce qu'on doit à qui. C'est le meilleur crochet dramatique disponible : la dette est celle d'un parent, rachetée par Varga. S.

### Intrigue et personnages
11. **B. « Le traître » sans traître.** « Quelqu'un a vendu le QG » (story.js:63) : jamais révélé ; Varga n'a jamais eu accès au QG. Correction : le traître est un proche (Malik, pour sauver son garage), planté par 3 indices, et dépend du choix gang. M.
12. **B. L'antagoniste arrive à la dernière scène.** Vera Kross n'a que 2 répliques avant le choix (story.js:69). Correction : la faire apparaître en acte 2 en cliente généreuse et aimable, le joueur travaille pour elle sans le savoir puis en le sachant. M.
13. **M. Enjeu abstrait.** « Racheter le Quartier et le raser » (story.js:53) : aucun lieu ne ferme, aucun bulldozer. Correction : un commerce muré par chapitre à partir du 3, affiches « Projet Vitrine ». M.
14. **M. Trois « preuves » qui se marchent dessus** : micro (espion), plans signés (casse, story.js:61), dossier (traitre, story.js:64), puis on « force le serveur » quand même. Correction : une preuve = une pièce d'un puzzle (qui, quoi, quand) ; le nombre réuni change la fin. S.
15. **M. PNJ en double** : Varga reste debout à la banque pendant qu'on le poursuit en voiture (spawnPeople, story.js:190) ; Kross est dehors pendant qu'on force sa tour. Correction : masquer le donneur quand il est acteur d'une mission. S.
16. **M. Texte contredit par le jeu** : « Sami quitte la banque » mais la voiture part à 239 m de la banque (story.js:37) ; « rue derrière la bijouterie » est à 113 m (story.js:59) ; « il file vers le port » mais l'IA fuit au hasard loin du joueur (story.js:147) ; réussir la filature sans être repéré mène à « Sami m'a vu » (story.js:37-38) ; aucun Sami ni échange n'apparaît à l'écran. Correction : recaler les points, faire descendre Sami et le contact. S/M.
17. **M. Personnages à une note, héros muet.** Malik = clé/poulet, Nox = caisses, Rico = cafetière ; aucun n'a de besoin, de peur ou d'évolution ; Zo n'a jamais de désaccord sérieux. « Toi » se tait au moment clé (« … », story.js:69). Correction : une mission personnelle par allié, un allié qui peut partir. M.
18. **M. Barks figés** : 1 à 3 phrases par PNJ, identiques du début à la fin (CHAT, story.js:191) ; 4 répliques de taxi (story.js:158). Correction : table CHAT par chapitre et par choix, 8 lignes minimum, sans répétition immédiate ; clients de taxi nommés avec mini-histoires. S/M.
19. **m. Gags abandonnés** : clé de douze, cafetière, onze yaourts n'ont pas de chute. Ils peuvent payer dans l'acte sérieux (la cafetière contient le mouchard ; les yaourts, c'est le code de la planque de Lou). S.
20. **m. Dialogues** : portraits fixes sans émotion, pas de « passer » ni d'historique (ui.js:29-37), un seul écran de choix possible en fin de tirade. Correction : bouton Passer (s'arrête sur les choix), 3 expressions, SMS dans Messages avec historique. M.

### Missions, rythme, secrets
21. **B. Échec = tout refaire.** `fail` remet `cur=null` (story.js:105) ; relancer rejoue l'intro ; au casse (7 étapes) on refait le repérage et on repaie 300 € ; au final on refait le combat à 5 armés. Correction : point de reprise par étape, bouton « Réessayer », intro sautée. M.
22. **M. Variété faible et pics mal placés.** 10 missions, `espion` = 1 seule étape (story.js:52), 3 missions à 2 étapes ; « braquage » = rester 6 s sur le trottoir (`hold`, à la porte, sans intérieur). Acte final expédié. Correction : 3 à 5 temps par mission dont un retournement ; minimum un intérieur pour la bijouterie et la tour. L.
23. **M. Missions à deux sans « deux ».** 3 missions sans dialogue, sans donneur, mêmes objectifs pour les deux (story.js:243-249). Correction : champ `role:0|1` par étape (conducteur/perceur, guetteur/pickpocket), voir M9 et M10. M/L.
24. **M. Boulots sans progression** : même texte, même paie, aucun grade. Correction : 3 rangs par boulot, un client récurrent, une mission unique au rang 3. M.
25. **M. Gains qui tuent la tension** : casse 6 000 € > dette 5 000 € ; volauto jusqu'à 950 € répétable. Correction : dette portée à 25 000 € en tranches, butin du casse en partie confisqué. S.
26. **M. Après la fin, plus rien** : `nextMain()` vaut null, donneurs inertes, CHAT inchangé. Voir 3. M.
27. **m. Secrets décoratifs** : 20 puces = de l'argent ; bouteille sans aucun indice (story.js:223) ; canard et soucoupe sans suite. (Vérifié : les 20 puces existent bien, 65 échelles donc 8 toits.) Correction : puces = fragments du carnet du parent endetté, les 20 ouvrent une 3e fin. M.
28. **m. Bateau probablement trop facile** : la police ne va pas sur l'eau (NOTES.md) et on est au large quand l'étape `escape` commence. À jouer ; sinon vedette des douanes. M.

## Choix réels : règle à appliquer
Chaque choix a : un gain immédiat différent, une réaction dans l'heure (réplique qui nomme le fait), un retour 2 chapitres plus tard qui change une mission (étape ajoutée ou retirée), une trace visible en ville. Dans le code : `mission.steps` devient une fonction de `S().flags`, comme `outro` l'est déjà. Effort S pour la mécanique.

## Arche proposée (6 chapitres)
- **1. Vingt balles** (comédie) : arrivée, petits boulots, bande. Crochet : Varga connaît ton nom de famille.
- **2. Les intérêts** (comédie noire) : 1re échéance, Scorpions, filature de Sami. Choix Sami. Kross t'embauche, charmante.
- **3. Le Quartier à vendre** : premiers rideaux baissés ; la filature de chapitre 2 a servi à expulser quelqu'un. Rico devient allié possible. Choix gang.
- **4. Le casse** (sommet de fun, puis chute) : réussite, fête, puis le QG est perquisitionné la nuit même. Point de bascule.
- **5. Qui a parlé** (sérieux) : enquête sur le traître, Sami revient (vivant et allié si prévenu ; témoin brisé sinon), Zo arrêtée ou blessée. Choix : pardonner ou bannir Malik.
- **6. La Tour** : préparation à la carte selon les alliés gagnés, trois fins (Publier, Prendre sa place, Racheter le Quartier avec les 20 pages du carnet), épilogue jouable.

## Douze missions neuves
Types existants : talk, go, pickup, pick, follow, chase, fight, spy, hold, park, steal, heat, escape. Petit réglage commun (S) : couleur et apparence du conducteur de `follow`/`chase` en paramètres (aujourd'hui vert et Varga en dur, story.js:132-134).

1. **Onze yaourts** (ch1, Lou) : `pick` 11 yaourts chrono, `go` livraison, `talk`. Lou te donne sa planque. Gag planté qui paie au ch5. S.
2. **Dépanneuse sans permis** (ch1, Malik) : `steal` la voiture mal garée d'un huissier, `go` à la fourrière sans l'abîmer, `talk`. S.
3. **Le mariage de la mouette** (ch1, client) : `pickup` marié, `go` chrono, `pickup` témoin, `chase` la fiancée partie avec les alliances. S.
4. **Recouvrement** (ch2, Varga) : `go` chez un endetté comme toi, `talk` choix saisir / mentir / payer pour lui. Il revient témoigner au ch6. S.
5. **Cliente en or** (ch2, Kross anonyme) : `follow`, `spy` 2 gardes, `talk`. Tu découvres au ch3 que tes photos ont fait fermer le kebab. S.
6. **Déménagement à la cloche de bois** (ch3, Lou) : `park` camion, `pick` 6 cartons chrono avant l'huissier, `fight` ou fuir selon choix, `go`. S.
7. **Le maire et la perruque** (ch3, Yuki) : `pick` perruques, `go` à la mairie, `spy`, `hold` photocopier l'agenda ; le gag devient preuve. S.
8. **Poulet piégé** (ch4, préparation du casse, optionnelle) : `chicken` Bernard, `go` bijouterie, `spy` pendant qu'il occupe le vigile. Bonus : un garde en moins au casse (`guards` lu dans les flags). S.
9. **Deux places à l'avant** (à deux) : J1 `park` puis conduit ; J2 `spy` puis `hold` ; les deux `escape`. Repli solo : PNJ conducteur. Mécanique : rôle par étape. M.
10. **L'oreille et le volant** (à deux) : J1 `follow` la voiture ; J2 `go` en scooter à un point d'interception et `hold` pour poser le mouchard. Même mécanique. M.
11. **La nuit des rideaux** (ch5) : `heat` d'entrée, `go` prévenir 4 commerçants sous chrono en restant hors des cônes, `escape`, `talk` Zo. Premier moment grave sans blague. S.
12. **Qui a parlé ?** (ch5) : `follow` Malik puis Rico (au choix du joueur), `spy`, `hold` fouiller, `talk` accuser. Accuser à tort fait perdre un allié au final. Mécanique : choix à 3 options qui modifie la suite (le dialogue gère déjà N boutons, ui.js:35). M.

### Mécaniques à coder, par rentabilité
1. Points de reprise (M). 2. Étapes et répliques conditionnées par flags (S). 3. Échéances de dette (M). 4. Jauges Quartier/Milieu (M). 5. Masquer/retirer des PNJ et fermer des commerces (S). 6. Rôles à deux (M/L). 7. Intérieurs bijouterie et tour (L). 8. Jauge de déguisement dans `spy` (M).

## Commercialisation (angle histoire)
- Accroche Steam/mobile claire : « Arrive avec 20 €. Dois 5 000. Choisis qui tu trahis. » Elle exige que les défauts 1, 3, 7 soient réglés, sinon avis négatifs sur les « faux choix ».
- Textes sortis du code dans un fichier par langue avant de grossir (anglais indispensable). M.
- Classification : braquage, armes à feu, trafic ; prévoir un classement ado et ne montrer ni drogue nommée ni exécution. Éviter « à la GTA » et tout nom de marque dans la fiche.

## Ordre conseillé
Semaine 1 : 2, 5, 8, 9, 15, 16, 18, 21. Semaine 2 : 1, 3, 4, 7, 10. Ensuite : arche (11, 12, 13), missions neuves, co-op.

## Références (recherches rapides : surtout articles de praticiens, peu d'études ; liens non ouverts un par un, lus via les résumés de recherche)
- Choix significatifs : https://gamedeveloper.com/design/meaningful-choice-in-games-practical-guide-case-studies
- Conséquences : https://gamesbeat.com/consequences-are-what-count-not-choices/
- Quêtes CD Projekt : https://www.gamedeveloper.com/marketing/10-key-takeaways-from-the-quest-design-of-cyberpunk-2077-and-the-witcher-3
- Liberté en monde ouvert : https://www.gamedeveloper.com/design/embracing-the-chaos-freedom-as-the-cornerstone-for-open-world-mission-design
- Casses : https://www.gamedeveloper.com/design/a-big-score-a-payday-the-heist-analysis
- Préparation d'un casse : https://www.gamespot.com/features/grand-theft-auto-v-the-making-of-a-great-heist-sequence-6407826/
- Escorte et filature : https://gamedeveloper.com/design/can-we-fix-escort-mission-game-design-
- Humour : https://gamedeveloper.com/design/6-tips-for-writing-video-game-dialogue-that-s-actually-funny
- Changement de ton : https://writing.codidact.com/posts/29217
- Dette comme pression : https://www.designer-notes.com/otc-designer-notes-5-debt/
- Échecs et reprises : https://www.gamedeveloper.com/design/the-hierarchy-of-fail-states
- Coopération, éviter le joueur figurant : https://gamedeveloper.com/design/tagalong-trap-part-2-creating-co-op-experiences
- Branches à petit budget : https://gamedeveloper.com/design/how-to-build-branching-narrative-when-you-don-t-have-a-big-budget-
