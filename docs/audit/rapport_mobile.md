# Audit UX mobile — « 20 Balles » (téléphone, paysage, PWA)

Gravité : S1 bloquant, S2 grave, S3 moyen, S4 mineur. Effort : XS (<1 h), S (demi-journée), M (1-3 j), L (1 semaine et plus).
Mesures : Chromium headless (rendu logiciel SwiftShader), 844x390, DPR 1. La fluidité réelle sur téléphone n'est PAS mesurée.

## Mesures brutes
- Appels de dessin : 52 à 458 selon l'endroit et la direction (départ 259 ; centre jusqu'à 389). NOTES.md annonce « environ 210 ».
- Triangles : 25 000 à 248 000 par image. 12 à 53 piétons, 13 à 27 véhicules.
- Géométries en mémoire : 293 à 807 pendant un tour de la ville ; 101 à 122 textures.
- Poids : environ 1,7 Mo non compressé (HTML, CSS, JS), environ 560 Ko gzip. Chargement local 1,4 s. Poids : point fort.
- Simulation seule : 0,3 ms par pas sur la machine de test (le coût est dans le rendu).

Captures dans `audit/` (01-24) et `audit/mobile/`. Code : `/home/user/vingt-balles/`.

Points forts à garder : jeu très léger, démarre hors ligne (vérifié : 17 fichiers en cache, redémarrage sans réseau), joystick qui apparaît sous le pouce (zone de 354x257), saut + marche simultanés OK, boutons contextuels, aucun message d'erreur JS pendant les tests.

## Les 10 plus graves

### 1. S1 — Aucune pause : on meurt en lisant un menu
- Preuve : téléphone ouvert 8 s avec 3 ennemis armés : santé 100 -> 44, `paused=false`, chrono de mission 30 -> 21,3 s. `ui.js` `panel()` ne met jamais `state.paused` ; seuls dialogues et mini-jeux le font. Même chose sur l'écran « Tourne ton téléphone » (simple calque CSS) et pendant la carte, les réglages, les commerces.
- Correction : en solo, pause pour tout panneau, la carte, le portrait et `visibilitychange` ; en ligne, invulnérabilité ou mention « le jeu continue ». Ajouter un écran Pause.
- Effort : S.

### 2. S1 — Conduite par inclinaison activée par défaut, jamais annoncée
- Preuve : `save.steer` non défini + un seul événement capteur = les flèches disparaissent (vérifié). `ui.js` `tilting()`. Aucun message à l'entrée en voiture, pas de calibrage, pas de sensibilité, zone morte et gain fixes (`tiltFrom`). Sur iPhone, la demande système « mouvement et orientation » surgit dès « Jouer », sans explication.
- En plus, en mode inclinaison, accélérateur (24,200) et frein (124,290) restent tous deux sous le pouce gauche ; le pouce droit n'a plus que « Descendre ».
- Correction : flèches par défaut, choix illustré au premier volant (flèches / inclinaison / manette tactile), calibrage « position neutre » + sensibilité ; en inclinaison, accélérateur à droite, frein à gauche ; permission demandée seulement si l'inclinaison est choisie. Ajouter un frein à main.
- Effort : M.

### 3. S1 — Première minute : presque aucun tutoriel
- Preuve : après le dialogue, deux messages de 3,4 s (`main.js` `play`, `ui.js` `toast`) et c'est tout. Rien sur courir (pousser à fond), sauter/grimper, voiture, inclinaison, combat, carte, santé. Avant de jouer : écran de personnage à 8 rubriques. Capture `mobile/03_apres_intro.png`.
- Correction : tutoriel jouable en 5 étapes validées par l'action (bouger, regarder, aller à la balise, monter sur le scooter, conduire 100 m), bulles ancrées sur le bouton concerné, rejouable ; récompense et gag dans les 90 premières secondes ; création réduite à « Au hasard / C'est moi » avec détails plus tard chez Zo.
- Effort : M.

### 4. S2 — Sauvegarde fragile et incomplète
- Preuve : rechargement en pleine mission = mission perdue (`busy` true -> false, vérifié) ; santé, étoiles, véhicule et sa position non sauvegardés (recharger efface la police et soigne). Un seul emplacement localStorage, erreurs avalées (`core.js` `G.persist`), aucun export. Sur iPhone : Safari et l'icône d'écran d'accueil ont des stockages séparés (la partie « disparaît » à l'installation) et Safari peut purger après 7 jours sans visite (source tierce, à confirmer sur appareil).
- Correction : point de reprise (mission + étape), santé/étoiles/véhicule ; code d'export/import ou fichier ; `navigator.storage.persist()` ; `pagehide` ; alerte si l'écriture échoue ; inviter à installer AVANT de commencer. Plus tard : sauvegarde en ligne (comptes).
- Effort : M (cloud : L).

### 5. S2 — Jeu à deux : la connexion casse au moment de partager le code
- Preuve : code à 4 lettres à recopier à la main, aucun bouton Partager ni lien d'invitation (`net.js` `panel`). Envoyer le code oblige à quitter le jeu, or la page est alors suspendue (le jeu dit lui-même « écran allumé »). Aucun Wake Lock, aucune reconnexion du côté invité, l'hôte qui part ferme le groupe. Serveurs PeerJS publics et gratuits : la bibliothèque embarque STUN Google et TURN `eu-0/us-0.turn.peerjs.com`, sans aucune garantie de service.
- Correction : `navigator.share` avec lien `?g=CODE` qui rejoint tout seul, QR code ; Wake Lock ; reconnexion automatique avec message clair ; serveur de signalisation et TURN à soi avant commercialisation. Tester en 4G <-> Wi-Fi sur deux vrais téléphones.
- Effort : M (serveur : M de plus).

### 6. S2 — Performance non maîtrisée pour un téléphone moyen
- Preuve : jusqu'à 458 appels de dessin et 248 000 triangles (repère courant bas de gamme : 100-200 appels). `antialias:true` figé, DPR jusqu'à 1,75, aucune limite d'images/s (120 Hz = chauffe et batterie), titre et menus redessinés en continu. « Fluide » ne change que la résolution et la densité de foule/trafic. Jamais testé sur un vrai téléphone.
- Correction : compteur d'images/s et mesure sur 2 ou 3 téléphones ; fusion/instanciation des piétons et véhicules, niveaux de détail ; 30/60 i/s au choix ; résolution dynamique ; antialias coupé en « Fluide » ; qualité automatique au premier lancement. À faire AVANT d'ajouter images et modèles Blender (budget : moins de 200 appels, textures compressées).
- Effort : M à L.

### 7. S2 — Réglages et accessibilité quasi absents
- Preuve : 6 lignes seulement (sons, musique, direction, graphismes, plein écran, recommencer), capture 23. Manquent : sensibilité et inversion caméra, sensibilité volant, volumes, taille du texte et des boutons, mode gaucher, vibrations on/off, réduction des secousses et flashs, sous-titres/vitesse du texte, repères non colorés (zone de police rouge/bleue), langue. `user-scalable=no` interdit le zoom. Textes à 11-12 px (heure, titre d'objectif, « Toucher pour continuer »).
- Correction : écran Réglages complet à onglets, accessible depuis le titre ; texte 14 px minimum ; curseurs.
- Effort : M.

### 8. S2 — Cibles tactiles trop petites et création tronquée
- Preuve (mesuré) : pastilles de couleur 30x30 px espacées de 6 px, flèches de coupe 42x32, « Fermer » 40x40, argent 63x36 (Apple 44 pt, Android 48 dp). Écran personnage : 246 px visibles sur 445, « Haut/Bas/Chaussures/Accessoire » cachés sans indice de défilement (`mobile/01_createur.png`).
- Correction : zones de 48x48 (le visuel peut rester petit), 8 px d'écart, onglets Visage/Tenue au lieu du défilement.
- Effort : S.

### 9. S2 — HUD : les messages recouvrent les informations vitales
- Preuve : à 667x375 et 568x320, l'objectif (3 lignes) + 2 messages cachent « La police arrive : cache-toi ou file » et mordent sur les étoiles (`mobile/10_se_jeu.png`, `10_petit_jeu.png`). Santé = barre de 8 px sans chiffre, aucune indication d'où viennent les tirs.
- Correction : objectif repliable en une ligne, un seul message à la fois placé en bas au centre, état de police réservé et prioritaire, indicateur de direction des dégâts.
- Effort : S.

### 10. S2 — Installation et plein écran sur iPhone non accompagnés
- Preuve : `fullscreen()` ne fait rien si l'API manque (iPhone) : le bouton « Activer » reste muet ; aucune invite « Ajouter à l'écran d'accueil » ni `beforeinstallprompt` ; verrouillage d'orientation indisponible. Dans Safari paysage, les barres mangent de la hauteur.
- Correction : écran d'installation illustré (iOS) et bouton Installer (Android), masquer « Plein écran » si non pris en charge ; pour les stores, emballage Capacitor (orientation, vibrations, sauvegarde natives).
- Effort : S (stores : L).

## Autres défauts

| # | Gravité | Défaut et preuve | Correction | Effort |
|---|---|---|---|---|
| 11 | S3 | « Descendre » à 117 km/h : arrêt net, aucune blessure (vérifié) ; une touche accidentelle casse la fuite | Refuser ou faire rouler au-dessus de 30 km/h, appui long | XS |
| 12 | S3 | Caméra : réalignement seulement en marchant après 1,2 s, pas de bouton recentrer, pas de zoom ; lampadaires et auvents masquent l'écran (`mobile/02_intro.png`, `03_apres_intro.png`) | Transparence des obstacles fins, bouton/double toucher pour recentrer, sensibilité | S-M |
| 13 | S3 | Carte : environ 265 px de côté, icônes minuscules superposées, pas de légende ni zoom ni noms ; un toucher place le GPS et ferme (`mobile/07_carte.png`) | Plein écran, pincer pour zoomer, légende, fiche du lieu avant GPS | M |
| 14 | S3 | En arrière-plan, l'audio n'est jamais suspendu (`main.js` `visibilitychange`) : moteur ou sirène peuvent continuer (code lu, à vérifier sur appareil) ; reprise audio iOS fragile | `audio.suspend()` en cachant, `resume()` au premier toucher | XS |
| 15 | S3 | Dialogues : pas de « Passer », pas de retour ; seul le cadre réagit ; double toucher = ligne sautée | Passer (appui long), toucher n'importe où avec anti-rebond, vitesse réglable | S |
| 16 | S3 | Zone de l'encoche : `#panel.side` (vestiaire) collé à droite sans `safe-area-inset-right` ; panneaux centrés sans marge de sécurité (lu dans le CSS, à vérifier sur iPhone) | `padding` avec `env(safe-area-inset-*)` | XS |
| 17 | S3 | Service worker « réseau d'abord » sans délai maximal : avec un réseau très faible, lancement bloqué avant d'utiliser le cache (déduit du code) | Délai de 3 s puis cache, ou cache d'abord + avis de mise à jour | S |
| 18 | S3 | Téléphone du jeu : 11 icônes sans pastille de notification ; « Réglages » est au fond, inaccessible depuis le titre ; liste des réglages coupée | Bouton engrenage sur titre et HUD, pastilles « nouvelle mission » | S |
| 19 | S4 | Vibrations seulement au corps à corps, non désactivables, inexistantes sur iOS | Retour sur chocs, argent, police ; interrupteur | XS |
| 20 | S4 | Chargement sans barre ; aujourd'hui court (1,4 s en local) mais le deviendra avec images et modèles | Barre de progression et chargement par zones | S |
| 21 | S4 | À surveiller : géométries 356 -> 403 sur 6 tours de ville à population stable ; fuite non démontrée | Test d'endurance de 30 min | S |

## Ordre conseillé
1. Lot express (1-2 jours) : 1, 11, 14, 16, flèches par défaut, 8, 9.
2. Lot première minute : 3, 2, 10.
3. Lot solidité : 4, 5, 6 (avant tout ajout graphique), 7.

## Non vérifié
Vrai téléphone (images/s, chauffe, encoche, permission capteurs iOS, audio), Safari, jeu à deux en réseau réel.

## Références
- Apple HIG, Game controls : https://developer.apple.com/design/human-interface-guidelines/game-controls (44x44 pt mini, stick qui apparaît sous le pouce)
- Apple HIG, Designing for games : https://developer.apple.com/design/human-interface-guidelines/designing-for-games
- Apple HIG, Layout (zones sûres) : https://developer.apple.com/design/human-interface-guidelines/layout
- Apple, Onboarding for games : https://developer.apple.com/app-store/onboarding-for-games/
- Android, taille des cibles tactiles (48 dp, 8 dp d'écart) : https://support.google.com/accessibility/android/answer/7101858
- Unity, 10 conseils première expérience : https://unity.com/how-to/10-first-time-user-experience-tips-games
- Game Accessibility Guidelines (basique) : https://gameaccessibilityguidelines.com/basic/
- PlayCanvas, optimisation (100-200 appels de dessin sur bas de gamme) : https://developer.playcanvas.com/user-manual/optimization/guidelines/
- MDN, WebGL best practices : https://developer.mozilla.org/docs/Web/API/WebGL_API/WebGL_best_practices
- Limites PWA iOS (source tierce) : https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide
- Stockage iOS au-delà de 7 jours (forum Apple) : https://developer.apple.com/forums/thread/710157
- TURN, pourquoi et quand (10 à 25 % des connexions, estimations de fournisseurs) : https://www.metered.ca/blog/what-is-a-turn-server/ et https://bloggeek.me/webrtcglossary/turn/
- Audio iOS après passage en arrière-plan : https://bugs.webkit.org/show_bug.cgi?id=276687
