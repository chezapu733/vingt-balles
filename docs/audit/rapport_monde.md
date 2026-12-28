# Critique « monde ouvert » : 20 Balles

Point de vue : GTA, Saints Row, Yakuza, Watch Dogs. Basé sur la lecture du code (game.js, story.js, ui.js, world.js, net.js, core.js), les 24 captures de `audit/` et des mesures Playwright (scripts et journaux dans `audit/monde/` : a.js, b.js, c.js, d.js). Le téléphone réel n'a pas été testé. Aucun fichier du jeu modifié.

Effort : S = petit (une retouche localisée), M = moyen (un système à étendre), L = gros (nouveau système ou beaucoup de contenu). Gravité : B = bloquant, I = important, m = mineur. « Bloquant » veut dire : bloque une sortie commerciale, pas forcément le lancement du jeu.

## Verdict
Le squelette est complet (histoire, boulots, police, biens, en ligne), mais chaque système est une démo : on le comprend en une fois et il ne résiste pas à un joueur qui insiste. La police se sème en marchant, le monde ne réagit presque pas, les boulots sont des trajets, l'argent n'a plus de sens après l'histoire et le jeu à deux ne partage presque rien.

## A. Police et recherche

### A1 (B) La police ne fait rien à un joueur qui marche
- Preuve mesurée (a.js) : 3 étoiles, le joueur marche en rond : semée en 38 s, 0 agent à pied apparu, 100 PV. 5 étoiles : semée en 95 s, 100 PV. Immobile en revanche : arrêté en 15 à 25 s à 1 et 3 étoiles.
- Cause : les agents ne descendent que si la voiture roule à moins de 2 (game.js:99), la détection est courte (24 + 2 x étoiles m, game.js `policeSees`), le décompte avance même dans la zone (game.js:100-111).
- Correction : agents à pied qui descendent dès qu'ils ont repéré le joueur, patrouilles piétonnes déjà présentes, voitures qui coupent la route devant (anticiper la position), barrages à 3 étoiles, cône de vision affiché sur la mini-carte, décompte gelé tant qu'une patrouille est à moins de 40 m. Effort M.

### A2 (B) 5 étoiles est sans danger : aucun renfort
- Preuve mesurée (a.js) : joueur avec fusil à pompe, 5 étoiles pendant 150 s : 4 agents créés au total, au plus 1 debout, 4 voitures présentes, 100 PV.
- Cause : chaque voiture ne débarque qu'une fois (`c.dropped`, game.js:84 et 99) ; une voiture vidée reste comptée dans le quota (game.js:101).
- Correction : retirer ou recycler les voitures vidées, 2 à 4 agents par véhicule, vagues de renfort, fourgon d'intervention à 4 étoiles, hélicoptère à 5. Effort M.

### A3 (I) Aucun moyen actif de semer
- Preuve : la seule issue est le minuteur (game.js:100-111). Pas de garage de peinture, pas de changement de tenue qui compte, pas de cachette. Sur l'eau la police ne suit pas : fuite gratuite en bateau, semée en 46 s à 2 étoiles (c.js).
- Correction : garage « repeinture » payant, changer de vêtements ou de véhicule hors de vue réduit la zone, ruelles et parkings comme cachettes, vedette de police à partir de 2 étoiles. Effort M.

## B. Monde

### B1 (B) Des quartiers entiers sont totalement vides
- Preuve mesurée (c.js), après 20 s sur place, dans un rayon de 60 m (passants / véhicules) : plage 0/0, port 0/0, collines 0/0, marina 0/0, centre 8/1, quartier 2/1, zone industrielle 6/0. Captures 09_mer, 11_collines, 13_bord_ouest, 05_carrefour.
- Cause : passants créés seulement dans x 120-1360, z 300-1320 (game.js:27), trafic limité à la grille de rues ; quotas 22 passants et 13 véhicules (game.js, `populate`).
- Correction : points d'apparition propres à chaque biome (baigneurs, pêcheurs, dockers, randonneurs, bateaux qui circulent), densité concentrée devant la caméra, foule instanciée pour le lointain. Effort M.

### B2 (B) Il n'y a rien à trouver entre deux destinations
- Preuve : aucun événement aléatoire dans `update` (game.js) ni `story.update` (story.js:227-231). Hors missions : 20 puces, 3 secrets (story.js:207-217). Les intérieurs sont des menus (ui.js, `PANELS`).
- Correction : 10 à 15 micro-événements (vol à l'arraché à rattraper, passager pressé, course sauvage, livraison tombée, PNJ absurde), style « sous-histoires » Yakuza : un personnage, une chute, une récompense. Cascades, sauts, défis de vitesse, photos. 3 intérieurs visitables (arcade, kebab, QG). Effort L.

### B3 (I) Le monde ne garde aucune trace et les personnages clés sont ridicules à malmener
- Preuve mesurée (a.js) : Zo renversée à pleine vitesse reste au sol (-32 PV) 60 s plus tard et propose toujours « Parler à Zo » ; 0 étoile. Aucune pénalité pour un personnage d'histoire (game.js:145, `knock` game.js:186-190, relèvement game.js:239).
- Correction : personnages d'histoire qui esquivent ou se relèvent avec une réplique fâchée, délit compté comme pour un civil. Effort S.

### B4 (m) Doublons et incohérences de personnages
- Preuve : pendant « Le traître », Varga est au volant alors que son double reste devant la banque (spawnPeople story.js:190, étape chase story.js, `setup`). Bernard le poulet : le corps humain caché est réaffiché par `place()` (game.js:231-238) ; capture `audit/monde/poulet.png` : on voit un humain avec le poulet.
- Correction : masquer le PNJ donneur pendant sa mission ; drapeau `n.hidden` respecté par `place()`. Effort S.

## C. Missions

### C1 (B) Échec = tout recommencer, et l'objectif reste affiché
- Preuve : `fail` supprime la mission sans point de reprise (story.js:105) et sans vider le bandeau : après « MISSION RATÉE », « Chaud devant / Récupère les pizzas » reste à l'écran (mesuré, capture `audit/monde/objectif_apres_echec.png`). « Le casse » a 7 étapes et repaie les 300 € à chaque essai (story.js:54-66, déduction dans `talkStep`).
- Correction : bouton « Reprendre au dernier point » et « Abandonner », points de contrôle par étape, dialogues d'intro sautables, coût non redébité, bandeau remis à jour. Effort M (bandeau seul : S).

### C2 (I) Une seule grammaire : aller au cercle jaune
- Preuve : 8 boulots (story.js:84-93) faits des mêmes briques go / pick / fight / heat. Le braquage consiste à rester immobile 6 s (story.js:170). Aucune prime de performance, aucune difficulté croissante ; colis sans chrono ni échec possible.
- Correction : objectifs bonus (sans choc, sous X s, sans être vu) avec note sur 3 étoiles, variantes aléatoires par boulot, niveaux de boulot à paliers (véhicule unique au palier 10), braquage jouable : alarme, gardes, choix du coffre, fuite préparée. Effort L.

### C3 (I) Filatures et espionnage : échec sec et peu lisible
- Preuve : soupçon à 100 ou distance > 75 m pendant 7 s = échec (story.js:163) ; vigile : 0,6 s de vue = échec (story.js:168). Les vigiles mis au sol par une voiture continuent de « voir » (aucun test de `n.state`).
- Correction : jauge visuelle avec seuil d'alerte et temps de rattrapage, cachettes, reprise immédiate ; vigile au sol = aveugle. Effort S à M.

### C4 (I) Les choix ne comptent presque pas
- Preuve : la « réputation » n'est qu'affichée (ui.js:103, aucune lecture ailleurs). Varga : +200 € ou +2 réputation (story.js:40). Gang : +600 € et +25 % ou +2 réputation (story.js:45, 122). Braquage « discret » strictement meilleur que « musclé » : 2 étoiles au lieu de 3 (story.js:140).
- Correction : réputation qui débloque des contacts, des prix et des réactions dans la rue ; Scorpions alliés ou hostiles sur la carte ; plan musclé plus rapide ou mieux payé ; épilogue différent. Effort M.

### C5 (m) Le GPS manuel est ignoré pendant une mission
- Preuve : `goal()` renvoie la cible de mission avant le point posé (story.js:232-236), mesuré (c.js), alors que « GPS placé » s'affiche.
- Correction : le point manuel prime jusqu'à son atteinte, ou deux marqueurs. Effort S.

## D. Combat et IA

### D1 (I) Combat à un seul bouton, sans défense
- Preuve : attaque = combo automatique avec visée assistée (game.js:192-205) ; ni blocage ni esquive ; les ennemis frappent avec 0,18 à 0,25 s d'avance et 7 dégâts (game.js, `pedUpdate`) ; la santé remonte seule après 7 s. Capture 16_combat.
- Correction : esquive (bouton saut en combat), télégraphe visible et plus long, garde ennemie à briser, 3 types d'ennemis (rapide, costaud, tireur), ralenti au dernier K.O. Effort M.

### D2 (I) IA sans navigation ni tactique
- Preuve : les ennemis et agents vont en ligne droite (`stepPed`, game.js:230) et ne contournent pas les murs ; les ennemis abandonnent au-delà de 60 m ; les tireurs restent à découvert à 14 m. La voiture est une arme sans risque contre eux (c.js : 2 gardes armés sur 5 écrasés, 0 étoile).
- Correction : graphe de points de passage piétons, mise à couvert, encerclement, fuite du dernier survivant, tir sur les véhicules. Effort M à L.

### D3 (I) Trafic et passants sommaires
- Preuve : la voiture civile freine derrière un obstacle puis force le passage après 6 s (game.js:45-52), sans feux ni priorités ; les passants tournent autour de leur pâté de maisons (game.js:27, `rect`). Voler une voiture : le conducteur ne riposte jamais (game.js:121).
- Correction : feux aux carrefours, dépassement, klaxon, conducteurs qui fuient ou se battent, passants qui traversent et entrent dans les bâtiments. Effort M.

## E. Progression, économie, récompenses

### E1 (B) Plus aucun but après l'histoire (10 missions)
- Preuve : story.js:36-73, puis « Ville libre ». Histoire : 26 680 € au total (+80 000 € avec une des deux fins), contre environ 690 000 € d'achats (véhicules 229 800, logements 195 500, commerces 259 000 ; c.js). Boulots : 170 à 630 € en moyenne (c.js). Estimation : des dizaines d'heures à répéter 8 boulots.
- Correction : arc de fin de jeu (guerre de territoires, commerces à défendre et à approvisionner), 100 % affiché avec récompenses, contrats du jour, chapitre 2 plus tard. Effort L.

### E2 (B pour le mobile) Les revenus passifs ne tombent jamais en sessions courtes
- Preuve : `incomeT=240` remis à zéro à chaque lancement et jamais sauvegardé (story.js:102, 228) : une session de moins de 4 min ne rapporte rien. Amortissement d'environ 2 h d'écran allumé (studio 1 500 € pour 45 €, kebab 4 000 € pour 130 €).
- Correction : sauvegarder l'horodatage, cagnotte hors ligne plafonnée à encaisser sur place, amortissement de 30 à 45 min au début. Effort S.

### E3 (I) Acheter une voiture ne sert presque à rien
- Preuve : le trafic contient puce, cargo, ampere, bison, fauve (game.js:39), volables pour 10 à 14 points, et les véhicules « prêtés » restent disponibles (`lend`, story.js:96-100).
- Correction : voler = véhicule temporaire recherché ; posséder = garage, peinture, tuning, performances supérieures, assurance ; véhicules haut de gamme absents du trafic. Effort M.

### E4 (I) Pas de montée en puissance du personnage
- Preuve : deux bonus seulement, « tuning » (histoire) et « cardio » après 25 boulots, jamais annoncé (story.js:254). Armes bloquées par chapitre (ui.js, `armurerie`).
- Correction : 4 compétences visibles (conduite, combat, discrétion, commerce) qui montent à l'usage, écran de paliers, notification de déblocage. Effort M.

### E5 (m) Récompenses plates, mini-jeux faciles à exploiter
- Preuve : fin de boulot = bannière et montant (story.js:119-123). Basket : trajectoire prévisualisée et 70 € pour 10 € misés (ui.js:133-145).
- Correction : écran de résultat (détail, prime, record, progression) ; mises plafonnées par jour, trajectoire raccourcie. Effort S.

## F. Rétention et prise en main

### F1 (B pour une sortie) Aucune raison de revenir demain
- Preuve : ni objectif quotidien, ni événement, ni classement, ni succès (core.js:60, structure de sauvegarde).
- Correction : 3 défis du jour intégrés à la boucle existante, succès (Steam et mobile), records entre amis, météo ou événement du week-end. Sans pression ni pénalité d'absence. Effort M.

### F2 (I) Les premières minutes sont pauvres
- Preuve : deux messages de 3,4 s en guise de tutoriel (main.js, `play`), puis la première mission est de la marche : environ 640 m à pied (gare, chez Zo, épicerie, studio : 108 + 246 + 285 m, d.js) pour 40 €. Captures 02 à 05 : rues vides.
- Correction : ouvrir sur une action (scooter prêté immédiatement, petite poursuite), tutoriel contextuel bouton par bouton, première grosse récompense et premier achat avant 10 minutes. Effort M.

## G. Multijoueur

### G1 (B) On ne joue pas vraiment ensemble
- Preuve (code) : passants, trafic, police et objets de mission sont créés chez chacun ; les civils n'ont pas d'identifiant, seuls les ennemis de mission reçoivent les coups (net.js:32, game.js:18, 26-44). Impossible de monter dans la voiture de l'ami (les véhicules distants ne sont pas dans `cars`, net.js, `apply`). Pas de ping ni de message.
- Correction : hôte maître des ennemis, de la police et des véhicules ; siège passager ; partage de l'alerte ; ping sur la carte et émoticônes rapides. Effort L (passager seul : M).

### G2 (B) Les missions d'équipe se désynchronisent et écrasent la partie de l'autre
- Preuve : lancer une mission d'équipe annule sans confirmation la mission solo de l'ami (story.js:248 ; mesuré c.js : « Chaud devant » remplacée). `net.missionEnd` n'existe pas (net.js:62) : celui qui meurt ou est arrêté sort définitivement de la mission pendant que l'autre continue. Un seul joueur fait avancer l'étape pour tous (story.js, `syncStep`).
- Correction : invitation à accepter, état de mission chez l'hôte, réapparition près de l'équipe, échec et réussite communs, compteurs d'objets partagés. Effort M.

### G3 (I) Rien à faire à deux hors 3 missions
- Preuve : story.js:241-247.
- Correction : courses avec départ synchronisé, bagarre amicale, chat perché, défis de cascade, boulots en duo (un conduit, un jette les colis). Effort M.

## Ordre conseillé
1. Correctifs rapides (S) : bandeau après échec, revenus sauvegardés, personnages d'histoire, doublons, GPS, vigiles au sol.
2. Police (A1, A2) et reprise de mission (C1).
3. Peuplement et micro-événements (B1, B2).
4. Première demi-heure (F2), puis fin de jeu et défis (E1, F1).
5. Multijoueur (G) avant toute promesse commerciale « entre amis ».

## Non vérifié
Fluidité et toucher sur téléphone réel ; deux joueurs réels (les points G viennent du code et d'un appel simulé) ; difficulté des filatures jouées à la main ; les durées de progression sont des estimations.

## Références
- Monde vide et répétition : https://gamingbolt.com/the-big-question-why-are-so-many-open-world-games-becoming-bland ; https://www.g2a.com/news/features/gaming-entries/why-huge-open-worlds-can-make-great-games-feel-like-work/ ; https://www.pcgamer.com/games/action/players-dont-explore-former-grand-theft-auto-6-and-red-dead-online-designer-lays-out-the-perils-of-open-world-fatigue
- Recherche policière : https://www.dexerto.com/wikis/gta-6/wanted-system-explained/ ; https://www.gtabase.com/articles/gta-6/gta-6-needs-to-reinvent-the-series-outdated-wanted-system
- Activités annexes (Yakuza) : https://www.pcgamer.com/games/rpg/like-a-dragon-series-director-sums-up-why-sidequests-are-essential-to-a-great-rpg-with-a-single-metaphor-a-good-main-dish-alone-will-not-earn-you-a-michelin-star ; https://www.thesixthaxis.com/2018/10/16/the-yakuza-series-greatest-strength-is-the-people-you-meet-on-the-street/
- Conception de missions : https://www.gamedeveloper.com/design/embracing-the-chaos-freedom-as-the-cornerstone-for-open-world-mission-design
- Combat : https://gamedeveloper.com/design/enemy-attacks-and-telegraphing ; https://gamedeveloper.com/design/enemy-design-and-enemy-ai-for-melee-combat-systems
- Économie : https://unity.com/resources/game-economy-design-guide
- Rétention : https://investgame.net/wp-content/uploads/2026/01/2026-01-20-Mobile_retention_benchmarks_2026.pdf ; https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game (médianes rapportées : J1 environ 22 %, J7 environ 4 % ; sources variables) ; https://deconstructoroffun.com/blog//2016/07/the-making-of-mechanic-daily-goals.html
- Coopération : https://www.pcgamer.com/the-past-present-and-future-of-rockstars-world-conquering-grand-theft-auto-online/
