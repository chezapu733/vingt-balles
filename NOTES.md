# Carnet de projet : 20 Balles

**Ce dépôt est public** : n'y mettre aucune donnée personnelle, aucun mot de passe ni clé.

## Langue
Répondre en français, tutoiement, ton simple. Le jeu se teste sur téléphone, à deux.

## Le projet
Monde ouvert « à la GTA, mais dans notre délire » : quartier mixte + ville cyberpunk, plusieurs biomes. On débarque avec 20 € et une grosse dette, des amis proposent des boulots.
(Un jeu de course plus ancien, « Turbo Circuit », a été mis de côté : « oublie TurboZip là ». Ne pas toucher à sa page publique.)

### Cahier des charges (demandé au départ)
- Création du personnage : fille/garçon, cheveux, coupes.
- Marcher, courir, sauter, grimper, nager.
- Voitures, scooters, motos, bateaux ; marques et prix inventés, débloqués avec l'histoire.
- Braquages (plan, déguisements, fuite), filatures, espionnage, courses-poursuites, gangs.
- Petits boulots réglo (taxi, pizza, livreur — pas pompier) et pas réglo (livraisons illicites), missions absurdes.
- Visuels et PNJ soignés. Téléphone dans le jeu. Indice de criminalité à la GTA. Les choix comptent.
- Solo (histoire) et en ligne entre amis, créer un gang, missions d'équipe.
- Jour/nuit, météo. Acheter/louer des appartements, commerces, créer le sien.
- Objets cachés, secrets, easter eggs. Mini-jeux (basket, fléchettes, karting).
- Armes et mains nues. Interface propre, boutons affichés seulement quand ils servent.
- Ton humoristique puis de plus en plus sérieux.

## État actuel (29/12/2026, 16 h 40 UTC)
- **Carte : le vrai centre de Chambéry** (1,6 km, données OpenStreetMap / Overture, ODbL). Rues, bâtiments, Leysse, voies ferrées, parcs, montagnes ; fontaine des Éléphants, château, cathédrale, arcades de la rue de Boigne (monuments simplifiés). Sol jouable plat. Anciennes sauvegardes : départ à la gare.
- Jouable : histoire en 6 chapitres, deux fins, 11 boulots, 3 missions d'équipe, la « Combine » (chapitres 1 et 2, contrats du jour et de la semaine), commerces, logements, mini-jeux, jeu libre après l'histoire, à deux en ligne (version réseau `20b-5`).
- Téléphone et PC (ZQSD / flèches, E agir, F frapper, T téléphone, M carte, Échap pause), menu Histoire / Jeu libre / Entre amis, qualité Auto / Fluide / Beau, sons et musiques MP3 synthétisés.
- Aspect : **pas encore celui de l'image cible** (façades génériques, voitures et passants simples). Chantier lot/cible en cours (worktree hors dépôt, branche locale) pour l'habillage de Chambéry.
- Cache PWA `vingt-balles-v13` (+ cache son séparé). Sauvegarde : localStorage `vingt_balles_v1`.
- Lien privé mis à jour le 29/12 avec Chambéry : version `1798562231-1a6d`. Zip Netlify refait (16 Mo) et envoyé.

## À faire / propositions
1. Fusionner lot/cible (rue de l'image cible : façades colorées à arcades, plein soleil, sol sec, terrasses, parking), comparer à la cible, livrer avec une courte animation.
2. Nouvelle passe qualité et direction artistique sur Chambéry (la précédente portait sur l'ancienne grille) ; tous les tests de `tools/tests` sont à adapter (seuls h, t3, t21, reach le sont, dans `tools/tests/chambery/`).
3. Images générées par l'utilisateur (`docs/prompts_images.md`) : à intégrer comme textures quand elles arrivent, après vérification des droits d'usage commercial.
4. **Essayer sur de vrais téléphones** (jamais fait) : fluidité (515 000 triangles mesurés à la gare, au-dessus des 500 000 visés), temps de chargement, son à l'oreille, jeu à deux sur Internet. Safari / iOS et manette jamais testés.
5. Monuments plus fidèles, garde-corps le long de la Leysse, croix du Nivolet visible.
6. Motos, scooters, bateaux dans Blender ; visage et morphologie au créateur ; Combine chapitres 3 à 6, dealers, rivaux, quartiers.
7. Plus tard : anglais, emballage Google Play et Steam, page boutique (voir `AUDIT.md`) ; Unity quand l'utilisateur aura préparé un dossier dédié sur son PC.

## Fichiers
- `index.html`, `style.css`, `labo.css`, `manifest.webmanifest`, `sw.js`, `icon-*.png`, `fonts/` (Barlow, OFL)
- `core.js` : G, véhicules, armes, logements, commerces, sauvegarde ; `main.js` : démarrage et boucle
- `carte.js` (géométrie, graphe, itinéraires), `ville.js` (volumes, arcades, `G.ville.facade(K, pan)`), `monuments.js`, `assets/chambery.js` (généré par `tools/chambery.py`, ODbL)
- `world.js`, `render.js`, `relief.js`, `assets.js`, `tex.js`, `assets/` : monde, rendu, textures (Poly Haven CC0, `tools/facades.py`, `kit.py`, `textures.py`)
- `models.js`, `persos.js`, `sport.js` : générés par Blender (`tools/voitures.py`, `personnages.py`, `sport.py`), ne pas modifier à la main ; `actors.js`, `foule.js` : personnages, véhicules, passants
- `game.js` : joueur, conduite, combat, police ; `conduite.js`, `fx.js` ; `story.js` : missions ; `labo*.js` : la Combine
- `ui.js`, `menu.js`, `pc.js`, `mobile.js`, `icones.js` : interface ; `audio.js`, `assets/son/` ; `net.js` ; `events.js`
- `AUDIT.md`, `docs/` : analyse, 12 points de rendu, prompts d'images
Le monde : unités en mètres, avant d'un cap a = (sin a, cos a), volant positif = droite.

## Modéliser (Blender)
`pip install bpy` dans un venv (5.3.1 avec Python 3.13), puis `python tools/voitures.py` : régénère `models.js` et `voitures.blend`. Contrôle intégré contre les passages de roues qui détruisent la carrosserie. Les ailes doivent monter au-dessus de 2,2 × le rayon de roue.

## Tester
Serveur : `python3 -m http.server <port> --bind 127.0.0.1` dans ce dossier. Playwright est préinstallé. `tools/tests/chambery/` : `h.js` (port et dossier `shots/` à adapter), `reach.js` (lieux accessibles), `t3.js` (histoire), `t21.js` (la Combine). Les anciens `tools/tests/t*.js` supposent l'ancienne grille. `G.debug.step(1/30)` avance la simulation. Les tests sont lents (rendu logiciel) : les lancer en arrière-plan.
Derniers résultats (29/12, Chambéry fusionné) : reach (159 cibles), t3 et t21 sans erreur ; chargement des fichiers livrés sans fichier manquant ni erreur.

## Livrer
1. Lien de test privé : https://claude.ai/artifact/1MFbNszAZ1ex7WZuGdfeDz (slug 02d3de54-8b59-4466-ad36-2066d43b77b5, dernière version 1798562231-1a6d). Mettre à jour avec publish_files + base_version, depuis une copie où `index.html` n'a pas `,viewport-fit=cover` et contient la balise `claude:search`. Fichiers : tout sauf `tools/`, `docs/`, les `.md`, `sw.js`, `voitures.blend`, `assets/son/generer.py`. Dire « mis à jour », pas « publié ». Si la page est partagée par lien public, `assets/kit.glb` n'est pas servi aux visiteurs.
2. Pour l'ami (sans compte Claude) : zip à glisser sur Netlify (https://app.netlify.com/drop).
   `rm -f 20-balles.zip ../20-balles.zip && zip -qr ../20-balles.zip . -x '*.zip' 'tools/*' 'voitures.blend*' 'docs/*' '.git/*' .gitignore README.md CLAUDE.md NOTES.md AUDIT.md && cp ../20-balles.zip .`
3. Sauvegarde complète (sources, carnet, outils, tests ; à ne pas mettre sur Netlify) :
   `rm -f ../20-balles-sauvegarde.zip && zip -qr ../20-balles-sauvegarde.zip . -x '*.zip' '.git/*' && mv ../20-balles-sauvegarde.zip .`

Le conteneur cloud est temporaire. La sauvegarde durable est le dépôt https://github.com/chezapu733/vingt-balles (branche `main`, public) : après chaque changement, commit puis `git push origin main`, sans pull request.

## Règles
- Ne créer un dépôt que si l'utilisateur le demande.
- Aucune donnée personnelle envoyée à des services externes. Pas d'identifiant de modèle dans le code ou les artifacts.

## Journal
### Première version
« lance toutes les étapes du plan, prépare tout. Et envoie-moi le lien quand je peux tester le jeu. » → jeu complet livré (artifact privé + zip).
### Police et coups
« faut que quand je tape, il y a des vraies animations et que les PNJ prennent l'animation de dégâts aussi [...] faut pas qu'il marche sur l'eau [...] Les étoiles de police montent un peu trop vite aussi. [...] pas que la police arrive directement sur nous. Il y a d'abord une zone où ils nous recherchent » → fait.
### Animations
« Je veut plus d animation sur les personnages » → postures, gestes, foule réactive, menu Gestes. Bug corrigé : « Repéré » restait affiché.
### Outils et voitures (28/12)
Capture de l'Epic Launcher (Unreal) : « ca pourrait m etre utile? » → non pour ce jeu. Puis « je pense que Unity ça peut être pas mal [...] J'ai aussi ajouté Blender sur mon PC [...] pourquoi pas commencer en retravaillant le jeu qu'on a déjà fait » → voitures refaites dans Blender.
### Carnet
« mais faut enregistrer et laisser des notes moins compaacts et automatiquement » (après avoir réglé /autocompact sur auto) → création de CLAUDE.md et NOTES.md, tests copiés dans tools/tests, sauvegarde complète.
### Dépôt et « comment jouer »
« Vas-y, mais du coup, maintenant, je fais comment pour jouer? » → accord pour le dépôt GitHub privé ; formulaire de création proposé (rien n'est créé tant qu'il n'est pas validé). Explication donnée : lien Claude pour jouer seul, Netlify (zip) pour jouer avec l'ami, car le mode en ligne ne marche pas dans la page Claude. Aucun changement de code.
### Dépôt créé
« I made the public GitHub repository chezapu733/vingt-balles [...] push to its default branch, with no pull request. » → sources, carnet, outils, tests et `voitures.blend` poussés sur `main` (zips exclus). Dépôt public et non privé comme proposé : carnet nettoyé avant envoi.

### Audit puis refonte (28/12, en cours)
« avant que je le teste, fais analyser le jeu par des critiques qui ont 10 ans d'expérience [...] Et derrière, fais-moi une liste argumentaire de comment pouvoir améliorer le jeu. Déjà pour l'expérience joueur et derrière pour la commercialisation [...] Steam et [...] applications pour téléphone mobile. [...] faudrait énormément retravailler le jeu sur tous les aspects, donc je te conseille de swarm [...] modéliser un maximum. N'hésite pas à modéliser mieux en générant notamment des images via la puissance de la carte graphique. [...] gratuitement [...] pour les voitures, pour les bâtiments, pour les animations, les personnages [...] l'eau [...] Les designs de Unity et créer des trucs avec Blender [...] T'as le droit à tous les outils [...] Sauf du coup générer avec des trucs payants. »
- Lancé : six critiques IA en parallèle (monde ouvert, direction artistique, mobile, conduite et son, scénario, commercialisation), avec 24 captures du jeu actuel. Aucun fichier du jeu modifié pour l'instant.
- Ensuite : synthèse priorisée, puis refonte par lots, chaque agent ayant ses propres fichiers.
- Carte graphique : la session cloud n'en a pas et n'a pas accès au PC (aucun dossier utilisable partagé). Aucun service payant utilisé.
- Sites de textures et modèles libres (Poly Haven, ambientCG, Kenney) et de modèles d'images (Hugging Face) : refusés par le réseau actuel ; autorisation à demander.
- Précision de l'utilisateur : « pour pouvoir faire des critiques de qualité, il faut qu'ils aient de l'expérience, ces agents-là [...] c'est pour qu'ils fassent des recherches [...] pour connaître et maîtriser un maximum leur sujet. Rapidement, quand même. » → consigne envoyée aux six : 8 à 12 recherches web, sources citées dans chaque rapport.
- Point d'étape (« ca ene est ou ») : les six critiques ont été arrêtés (par l'utilisateur ou par l'application) avant d'avoir écrit leur rapport. Aucun rapport enregistré, aucun fichier du jeu modifié. Les 24 captures du jeu actuel existent dans le dossier temporaire. Relance à confirmer avant de la faire ; si relance, chaque critique écrit son rapport au fur et à mesure.
- « Il faut reprendre alors. » → les six critiques arrêtés ne pouvaient pas redémarrer : six nouveaux lancés (mêmes spécialités), rapports écrits au fur et à mesure dans le dossier temporaire `audit/`. À faire ensuite : synthèse dans `AUDIT.md`, puis refonte par lots.
- Les six rapports sont rendus. Synthèse argumentée dans `AUDIT.md`, rapports complets dans `docs/audit/`. Bug majeur découvert : aucun véhicule ne peut déraper (vitesse latérale recomposée sur l'ancien axe dans `drive()`). Lancement de la refonte par lots (demandée : « faudrait énormément retravailler le jeu sur tous les aspects, donc je te conseille de swarm »).
- « Vas-y, produit, j'ai hâte de voir, il faut que je puisse tester rapidement. » → consigne aux six agents : boucler l'essentiel sous 10 minutes, puis fusion, tests et livraison.
- **Première livraison de la refonte** (lots police/monde vivant, téléphone, personnages, conduite/son, graphismes fusionnés ; histoire encore en cours). Tests t3, t5, t7, t10, t11, t12, t13 sans erreur, captures vérifiées. Pas testé : vrai téléphone, écoute du son, jeu à deux (t8). Nouveaux fichiers : `audio.js`, `fx.js`, `conduite.js`, `tex.js`, `persos.js` (généré par `tools/personnages.py`), `events.js` (encore vide d'événements), `mobile.js`. Cache PWA `vingt-balles-v7`. « Volt/Ampère » renommés « Ohmio/Torpille » (id inchangés).
- **Deuxième livraison** : lot histoire fusionné ; ajout de l'échéance et de la jauge Milieu dans le téléphone. Poussé sur `main`, page de test mise à jour.
### Retour sur la refonte : graphismes rejetés (28/12)
« Non, c'est quoi ça? Les graphismes n'ont pas été améliorés. Le jeu reste toujours de la même qualité [...] ça me plaît pas, c'est dégueulasse. Faut ajouter beaucoup plus de réalisme. Génère-moi des images de différents styles de réalisme que tu pourrais générer en code. Et pousse-les au maximum pour voir à quel point on peut aller le plus loin possible en partant d'une vraie image de 100% réaliste. »
- Décision à prendre par l'utilisateur sur la direction visuelle, à partir d'images comparatives (même rue) : photo réelle, rendu lent (Blender Cycles), temps réel jouable, styles, jeu actuel.
- Accès Poly Haven autorisé par l'utilisateur sur la carte (`api.polyhaven.com`, `dl.polyhaven.org`) : HDRI, textures et modèles sous licence CC0.
- « Ouais, je cherche [...] dans le truc installé sur Epic Launcher [...] J'ai ajouté plein de trucs dans la bibliothèque, il faut s'en servir pour pouvoir faire un jeu le plus beau possible. » → l'Epic Launcher contient Unreal Engine (pas Unity) et la bibliothèque Fab ; la session cloud n'a pas accès au PC (aucun dossier utilisable). Licence Fab : usage hors Unreal permis selon la page de licence, restrictions à relire sur fab.com/eula avant de mettre des fichiers Fab dans ce dépôt public.
- « ce serait bien que dans le jeu, on ait toutes les activités et les fonctionnements un petit peu de schedule [...] avoir des dealers, créer des produits, améliorer, [placer] des choses quand on achète des espaces [...] mais on aurait du coup aussi les autres missions. » puis « et toute une histoire à développer et à finir avec plusieurs chapitres. » → à faire : système original inspiré de Schedule I (produits inventés, aucune recette réelle), avec histoire en chapitres, en plus des missions existantes.
- « Est-ce que tu peux diviser les tâches en plusieurs parties pour avancer plus vite [...] J'ai envie de tester le jeu maintenant [...] tout soit refait d'une belle manière, à la façon [de Schedule] et tout. Entre mon jeu [Schedule] et GTA, bien réaliste, très beau, très fluide, pas de bugs, sur PC, sur téléphone, des beaux boutons, des beaux interfaces. Et pour l'instant, 1 ou 2 chapitres déjà jouables. [...] le mode histoire, et après, une fois qu'on a fini [...] on peut jouer comme ça, et [...] lancer des parties avec des amis. » → quatre chantiers en parallèle (branches lot/labo, lot/rendu, lot/interface, lot/persos2). Direction visuelle retenue : réaliste. Aussi : « les photos de nuit que j'ai vues, c'était pas parfait » → rendu de nuit refait.
- 29/12 — Les quatre chantiers ont été coupés par la limite d'utilisation ; l'utilisateur : « Veuillez reprendre là où vous vous étiez arrêté. » Relancés deux par deux (d'abord rendu et labo, puis interface et persos2). Images de comparaison envoyées (photo, rendu jour, rendu nuit, jeu actuel ; scripts hors dépôt). État des branches à la reprise : labo et interface non commitées dans leurs copies de travail, persos2 avec un premier commit (voitures), rendu à peine commencé. Rien de tout cela n'est encore fusionné dans main ni testé par moi.
- « pour les images 2 et 3, c'est pas mal, mais [...] quand on a Blender et Unity, on n'est pas obligé de faire full code. On peut créer des ressources dans Blender et derrière, bien les texturiser et bien les modéliser [...] aide-toi des deux pour faire le meilleur jeu possible. Visuellement, toujours en partant sur le même délire. » → tout de suite : ressources modélisées et texturées dans Blender, intégrées au jeu web (consigne transmise au chantier rendu). Unity : pas disponible dans la session cloud (éditeur absent, licence liée au compte de l'utilisateur) ; il faudrait l'accès à un dossier dédié du PC, et le jeu serait à réécrire en C#. Recommandé : livrer la version web d'abord, les modèles Blender restant réutilisables dans Unity. Décision Unity : en attente de l'utilisateur.
- « moi je vais préparer le jeu pour Unity, mais après s'il est sur Unity, je pourrais pas y jouer sur mobile, c'est ça ? [...] je veux un jeu magnifique visuellement [...] qui a des chances de marcher sur les plateformes dont Steam [...] On commercialiserait pas trop cher [...] après aussi il y aura l'accès anticipé [...] ludique et [...] de la rétention de joueurs [...] revenir dessus, quotidiennement. Ou hebdomadairement [...] des mécaniques très intéressantes, du réalisme. » + 12 points de rendu (voir `docs/rendu_12_points.md`). → Réponse : Unity exporte bien sur Android et iPhone (iPhone : Mac avec Xcode et compte Apple payant) et sur Steam. L'utilisateur prépare Unity sur son PC ; en attendant la version web continue (prototype jouable, modèles Blender réutilisables). 12 points transmis au chantier rendu, boucle quotidienne et hebdomadaire au chantier labo (après les chapitres).
- Décision : « déjà on mettra le jeu gratuitement pour voir s'il y a du potentiel et derrière s'il y a des joueurs et qui suscitent de l'intérêt [...] on le mettra en vente sur Google Play Android et sur Steam. » → À retenir : sur Google Play, une application publiée gratuite ne peut pas devenir payante (aide Play Console 6334373). Phase gratuite par lien web (et Steam Playtest ou démo), puis soit une application payante, soit gratuite avec achat unique de la version complète. Choix à faire avant toute mise en ligne sur Google Play.
- 29/12 — Chantier labo terminé et fusionné dans main (merge de lot/labo) : la « Combine » (téléphone → Affaires → « J'en suis »), chapitres 1 et 2, contrats du jour et de la semaine ; chapitres 3 à 6, dealers, quartiers, rivaux, hangar, serre et descentes non faits. Testé sur la version fusionnée : t3, t5, t7, t10, t11, t12, t14, t15, t16, t17, t18, t21 sans erreur ; push fait. Artefact privé mis à jour (version 1798542982-cfdd) et zip Netlify refait, avec les anciens graphismes. Non testé : vrai téléphone, PC, partie en ligne (t8 non relancé). À la fusion du rendu : vérifier l'intérieur des locaux (labo_int.js enveloppe renderer.render). Cache sw passé en v8. Interface relancée.
- Retour après essai : « Niveau des graphismes, rien n'a changé [...] la map en elle-même, c'est toujours dans un design assez moche, cubique, trop IA [...] je voudrais vraiment une vraie map, des vraies textures, des vrais trottoirs, des vrais PNJ, une vraie ambiance [...] » (la branche rendu n'était pas encore fusionnée). Puis : « des meilleurs bruitages [...] la musique du jeu non plus [...] Quand je te demande de swarm pour créer un studio qui va créer le jeu parfaitement, c'est qu'il faut vraiment tous les postes et que chacun travaille bien. » → studio : graphismes, interface, personnages et PNJ, son (nouveau, lot/son) ; ensuite, après fusion : level design (plan de la ville, moins en quadrillage), direction artistique, assurance qualité.
- 29/12 — Chantier interface terminé et fusionné (menu principal Histoire / Jeu libre / Entre amis, commandes PC, salon avec code et lien, HUD, icônes SVG, polices Barlow OFL, qualité Auto/Fluide/Beau ; réseau 20b-5 ; fichiers icones.js, menu.js, pc.js, fonts/). Jeu libre : `G.histoireFinie()` dans menu.js. Testé sur la version fusionnée : t3, t5, t7, t10, t11, t12, t14 à t18, t21 ; t8 passé par le chantier avant fusion. Non testé : vrai téléphone, vrai PC, Safari, manette, Internet réel. Pas encore livré (on attend le reste du studio).
- 29/12 — Chantier son terminé et fusionné (assets/son/ 5,5 Mo de MP3 entièrement synthétisés par assets/son/generer.py : musiques menu, jour, nuit, poursuite, mission, radio ; ambiances ; bruitages ; moteurs ; réglage Ambiance ; cache sw séparé). Conflits résolus dans mobile.js, ui.js, sw.js (cache v10). Retesté : t3, t5, t10, t11, t14, t16, t17, t18, t21. Jamais écouté : à juger à l'oreille par l'utilisateur (menu et clics, musiques, équilibre, moteurs/pas/coups/tirs, foule/pluie/mer). Mémoire audio estimée ~100 Mo, non mesurée.
- 29/12 — Chantiers personnages (persos2 : corps MakeHuman CC0, foule.js, voitures, sport.js avec CarConcept CC BY 4.0) et ville (rendu : render.js, assets.js, relief.js, assets/ 7,7 Mo Poly Haven CC0, tools/facades.py, kit.py, textures.py) terminés et fusionnés ; crédits ajoutés dans le jeu ; réglage de qualité corrigé (Auto/Fluide/Beau → G.qualite.regler). Testé après fusion : t3, t5, t10, t11, t14, t21 sans erreur. Aucune mesure d'images par seconde, aucun vrai téléphone. Poussé sur main. En cours : passe qualité et direction artistique. Non fait : refonte du plan de la ville (moins en quadrillage), motos/scooters/bateaux, choix du visage et de la morphologie au créateur.
- 29/12 — L'utilisateur envoie une image cible (maquette photoréaliste de la vue « Le Quartier » : lumière dorée, sol mouillé à flaques, immeubles haussmanniens à balcons et toits en zinc, terrasses de café, arbres, lampadaires, voitures réalistes, minicarte à points cardinaux) : « je veut que ca ressemble a ca ». → chantier lot/cible (cette rue d'abord, puis tout le quartier). L'image n'est pas dans le dépôt. Attendu honnête : on peut s'approcher de l'ambiance et de la composition, pas de ce niveau de détail sur un téléphone dans un navigateur.
- 29/12 — « Faudrait que la map soit inspirée de la ville de Chambéry en France. Et qu'on puisse se balader dedans et tout. Et qu'on ait des missions à faire. » → Données du vrai centre récupérées (Overture Maps 2026-12-16 sur le seau S3 officiel, ODbL « © contributeurs OpenStreetMap, Overture Maps Foundation » ; relief : tuiles terrarium AWS), 1,6 km de côté, soit la taille actuelle de la carte. Chantier lot/chambery : graphe de rues réel, lieux emblématiques, missions replacées et nouvelles ; aucun commerce ni personne réels. Le chantier lot/cible adapte son kit à l'architecture de Chambéry.
- 29/12, 16 h 27 UTC — Coupure par la limite d'utilisation (chantiers lot/cible et qualité), puis reprise au point de contrôle programmé. Chambéry terminé et fusionné dans main (carte.js, ville.js, monuments.js, assets/chambery.js ODbL, tools/chambery.py, 3 boulots, 1 secret ; anciennes sauvegardes repartent de la gare). lot/cible relancé pour habiller Chambéry avec son kit (bati.js, rue.js) via G.ville.facade. La passe qualité n'est pas relancée sur l'ancienne carte : une nouvelle aura lieu après le kit.
- 29/12 — Nouvelle image cible (fixe et animée) : rue de Chambéry en plein soleil, sol sec, immeubles jaunes, ocre et saumon à arcades, volets, balcons en fer, toits gris, terrasses à parasols, platanes, montagnes dans l'axe, parking à 4x4 rouge et coupés, même interface : « je veut que ca ressemble exactement a ca en gameplay ». Elle remplace la précédente (heure dorée, sol mouillé). Transmise à lot/cible. Dit à l'utilisateur : la composition, la lumière et l'architecture sont atteignables, pas la finesse exacte sur téléphone dans un navigateur.
- 29/12 — « donne-moi les prompts pour te donner ce dont tu as besoin en termes de visuel, vu que j'ai trouvé un moyen de générer » → prompts fournis (`docs/prompts_images.md`) : façades de face, devantures, montagnes, platane, fiches de voitures, passants. À intégrer comme textures quand les images arrivent ; vérifier les droits d'usage commercial de son outil.
- 29/12, 16 h 37 UTC — Livraison de la carte de Chambéry : lien privé mis à jour (version 1798562231-1a6d) et zip Netlify refait et envoyé. Testé : reach, t3, t21 sans erreur, puis chargement des fichiers exacts livrés (aucune erreur). Pas testé : vrai téléphone, PC, son, jeu à deux, autres tests. L'habillage visé par l'image cible n'est pas dedans (chantier en cours).
