# 20 Balles : avis éditeur / producteur (vérifications web du 28/12/2026)

## 0. Verdict
Aujourd'hui : un **prototype jouable**, pas un produit vendable. La base est réelle (10 missions, 8 boulots, coop à 8, police, téléphone, PWA légère), mais au prix d'un jeu Steam il se ferait rembourser. L'atout n'est pas "GTA en petit" (perdu d'avance) mais : **la galère entre potes, en français, qui se lance sur un téléphone avec un code à 4 lettres**. Objectif réaliste d'un premier jeu solo : apprendre, sortir, quelques centaines à quelques milliers d'euros. Pas un revenu.

## 1. État face au marché
Vu dans les captures et le code :
- Image : rues vides et larges, façades répétées, sol plat, montagnes en cônes, personnage minuscule. Lecture "démo technique". C'est ce qui bloque en premier (capsule et bande-annonce).
- Son : entièrement synthétisé (oscillateurs). Aucun souci de droits, mais pauvre ; pas de voix ni de bruitages riches.
- Contrôles : tactile OK, clavier présent (ZQSD/WASD, E, T), **aucune manette**, pas de réassignation, HUD tactile pensé pour téléphone.
- Langue : français seul, textes écrits dans le code. Sans anglais, marché très réduit.
- Contenu : durée non mesurée. Si l'histoire tient en moins de 2 h, risque direct de remboursement Steam (règle des 2 h de jeu, rappel non revérifié ce jour).
- Jamais testé sur un vrai téléphone (NOTES.md).

Repères : Shakedown: Hawaii affiché 19,99 € (source tierce, à reconfirmer), American Fugitive 19,99 $ : ce sont des jeux d'équipes expérimentées, nettement plus finis. [wasdland](https://www.wasdland.com/game/shakedown-hawaii-598730), [SteamDB](https://steamdb.info/app/598730) (consultés 28/12/2026).

## 2. Ce qui manque pour vendre (par ordre)
1. Direction artistique cohérente et reconnaissable en une image (stylisé assumé, pas "réaliste" : un solo ne gagne pas sur le réalisme en WebGL mobile).
2. Sensations : conduite, coups, caméra, son.
3. 3 à 5 h de contenu avec de la variété, et une première demi-heure drôle.
4. Anglais.
5. Manette + clavier/souris, options (volume, qualité, touches, langue).
6. Stabilité et fluidité mesurées sur vrais appareils.
7. En ligne fiable (voir 3).
8. Bande-annonce, capsule, page boutique.

## 3. Chemin technique
| Sujet | Recommandation |
|---|---|
| Steam (Windows, Steam Deck) | **Electron** (+ steamworks.js). Tauri dépend du navigateur système ; sous Linux, WebRTC y est fragile (connaissance générale, à tester). Sortir les fichiers en local, sans service worker. |
| Android / iOS | **Capacitor**. Android : cibler l'API 36 ([Google](https://support.google.com/googleplay/android-developer/answer/11926878), échéance 31/08/2026). iOS : il faut un Mac avec Xcode (ou un service de compilation). |
| Refus Apple | Règle 4.2 : un site emballé peut être rejeté ([forum Apple](https://developer.apple.com/forums/thread/829592)). Tout embarquer, hors ligne, plein écran, manette, succès Game Center, vibrations. Pas garanti. |
| Manette | API Gamepad : conduite, caméra, menus navigables à la croix. Indispensable pour Steam Deck. |
| Souris/clavier | Capture du pointeur, réassignation, masquer le HUD tactile sur PC. |
| Serveurs | Aujourd'hui : serveur PeerJS public gratuit, sans garantie, + serveurs TURN de PeerJS. Pour vendre : son propre PeerServer (petit hébergement) + TURN Cloudflare, [1 000 Go/mois gratuits puis 0,05 $/Go](https://developers.cloudflare.com/realtime/turn/faq/) (identifiants à délivrer par un petit service). Relais Steam gratuit possible pour la version Steam ([doc](https://partner.steamgames.com/doc/features/multiplayer/steamdatagramrelay)), mais casse le jeu croisé si mal fait. Pas de matchmaking public : triche facile et modération. |
| Sauvegardes | localStorage seul : peut être effacé sur mobile. Passer à un fichier (Capacitor Filesystem/Preferences, fichier + Steam Cloud), avec numéro de version et copie de secours. |
| Succès | Aucun. 20 à 30, à partir des missions et objets cachés ; Steam, Play Games, Game Center. |
| Code | Dépôt **public** et sans licence : n'importe qui peut lire et copier (même si c'est illégal). Le passer privé avant de vendre. Ajouter les mentions MIT de three.js et PeerJS. |

## 4. Démarches et coûts
| Poste | Coût | Détail / source (consultée le 28/12/2026) |
|---|---|---|
| Steam Direct | 100 $ par jeu | Récupéré après 1 000 $ de revenu brut ajusté. [Valve](https://partner.steamgames.com/doc/gettingstarted/appfee). 30 jours entre paiement et sortie, page "Bientôt" au moins 2 semaines : [doc sortie](https://partner.steamgames.com/doc/store/releasing) |
| Google Play | 25 $ une fois | Compte personnel récent : test fermé **12 testeurs pendant 14 jours d'affilée**. [Google](https://support.google.com/googleplay/android-developer/answer/14151465) |
| Apple | 99 $/an (environ 99 €, montant France **non confirmé**) | [Apple](https://developer.apple.com/fr/help/account/membership/program-enrollment/) |
| Commissions | Steam 30 % (rappel, non revérifié) ; Google 15 % sur le 1er M$ ([Google](https://support.google.com/googleplay/android-developer/answer/112622), barème en cours de changement) ; Apple 15 % petites entreprises, conditions UE modifiées au 01/10/2026 ([Apple](https://www.apple.com/uk/newsroom/2026/08/apple-announces-changes-for-apps-in-the-european-union/)) |
| Micro-entreprise | Création gratuite (non revérifié) ; cotisations 12,3 % (vente), 21,2 % (services BIC), 25,6 % (BNC) ; franchise TVA services 37 500 € | [economie.gouv.fr](https://www.economie.gouv.fr/entreprises/gerer-sa-micro-entreprise/micro-entreprises-quel-est-le-montant-de-vos-cotisations-sociales). **BIC ou BNC pour un jeu vendu sur Steam : non tranché** ([forum, avis opposés](https://www.free-work.com/fr/tech-it/forum/t/vente-de-jeux-video-dematerialise-sur-steam-bic-ou-bnc)). Demander à l'Urssaf/impôts par écrit. |
| Adresse publique | 0 à quelques dizaines d'euros/mois (domiciliation, estimation) | Vendeur = "professionnel" au sens du DSA : **adresse, téléphone, e-mail affichés** dans l'UE chez Apple ([Apple](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements)) et chez Google ([compte](https://support.google.com/googleplay/android-developer/answer/13628312) ; déclaration avant le 01/02/2027, affichage mondial annoncé au 01/03/2027, [article](https://www.online-tech-tips.com/google-play-developer-address-disclosure-worldwide/)). À régler AVANT d'ouvrir les comptes. |
| Âge (PEGI) | 0 € sur mobile via IARC ; Steam : questionnaire Valve, PEGI non obligatoire | [note PEGI 06/2026](https://better-internet-for-kids.europa.eu/sites/default/files/2026-06/PEGI%2025th%20June.pdf). Violence, crimes, armes, "livraisons illicites" : viser 16 (estimation). Nouveaux critères liés au chat/en ligne et achats depuis juin 2026 ([détail](https://www.reedsmith.com/articles/pegi-launches-interactive-risk-categories-overhauls-age-ratings-for-loot-boxes-in-game-spending-and-communication-features/)). |
| Marque | 190 € une classe, +40 € par classe (classes 9 et 41 : 230 €) | [INPI](https://www.inpi.fr/tarifs). Facultatif au début. |
| Hébergement, domaine | environ 0 à 100 €/an | estimation |
| Capsule, bande-annonce, musique | 0 à 1 500 € | estimation. La capsule est la seule dépense que je conseillerais. |

**Budget plancher** : Steam seul environ 100 $ ; Steam + Android + iOS environ 225 $ la première année, hors Mac, adresse, art et comptable.

**RGPD** : politique de confidentialité obligatoire sur les boutiques. WebRTC expose l'adresse IP aux autres joueurs, au serveur PeerJS et au STUN Google : le dire, ou tout faire passer par le relais. Sans pub ni statistiques, pas de bandeau de consentement à prévoir. Pseudos libres : prévoir masquer/signaler si inconnus. (Analyse, non validée par un juriste.)

**Titre et noms** : aucune page Steam "20 Balles" trouvée par une recherche web ; **bases INPI, EUIPO et magasins mobiles NON consultées**. À l'international le titre ne dit rien : ajouter un sous-titre anglais. **Changer "Volt" et "Ampère"** : Chevrolet Volt, Opel Ampera, Ampere (filiale de Renault) (connaissance générale). Vérifier Marlin, Nyx. Ne jamais écrire "GTA" sur la page boutique. Formes de voitures inspirées : rester loin des modèles reconnaissables, jamais de logo.

**Licences et IA** : garder un fichier listant chaque ressource et sa licence (préférer CC0). Images générées par IA : déclaration demandée par Steam (rappel, non revérifié), droits d'auteur incertains, et mauvais accueil d'une partie du public ; éviter pour la capsule. Musique : maison ou CC0 ; pas de SACEM ni de "libre de droits" sans licence écrite.

**Fiscal plateformes (à confirmer, non vérifié)** : formulaire W-8BEN chez Valve ; n° de TVA intracommunautaire et déclaration européenne de services pour Apple/Google Irlande ; CA à déclarer = montant reversé ou prix public ?

## 5. Prix et monétisation
- **Steam** : 4,99 € après refonte (6,99 € max si 4 h de contenu et coop solide). Lancement -10 à -15 %. Pas d'accès anticipé tant que les mises à jour régulières ne sont pas assurées.
- **Mobile** : gratuit avec histoire limitée + **un seul achat** "jeu complet" à 3,99 €. Pas de pub au lancement, pas de monnaie payante, jamais de coffres aléatoires (PEGI 16, [source](https://wccftech.com/games-with-loot-boxes-now-get-pegi-16-rating-starting-june-2026-ea-sports-fc/amp/)). Les amis invités doivent pouvoir jouer gratuitement : c'est le moteur de bouche-à-oreille.
- **Web** : démo gratuite (itch.io, puis portails type CrazyGames/Poki avec partage pub ; conditions non vérifiées). C'est le canal le plus naturel pour ce jeu et le moins cher.
- **Calcul honnête** à 4,99 € : moins TVA, 30 %, remboursements et cotisations, il reste environ **2 € par vente**. 500 ventes = 1 000 €. Un jeu indé médian ferait 5 000 à 15 000 $ bruts sur toute sa vie ([source tierce, fragile](https://steampageanalyzer.com/blog/indie-game-revenue-data)).

## 6. Page boutique, wishlists, démo
- Accroche : "T'as 20 balles et 5 000 € de dettes. Tes potes ont des plans." (la dette est celle du jeu).
- Capsule illustrée lisible en petit ; 5 captures montrant 5 activités différentes ; bande-annonce de 45 s qui commence par un moment drôle à plusieurs, pas par un logo. FR + EN. Étiquettes : Open World, Co-op, Comedy, Crime, Driving.
- Ouvrir la page dès que les visuels sont bons (6 à 12 mois avant sortie). Un GIF ou clip vertical par semaine ; créateurs francophones petits et moyens (la coop se prête à la vidéo).
- Repères wishlists au lancement : moins de 6 000 = bas, 6 000 argent, 30 000 or ([How To Market A Game, maj 06/2026](https://howtomarketagame.com/benchmarks/)) ; la plupart des jeux sortent en dessous. Pour un premier jeu, 1 000 à 3 000 serait déjà correct.
- Démo : 30 à 45 min, coop incluse, progression conservée. Une seule participation au Next Fest par jeu : y aller avec la meilleure version. Juin 2027 : 14-21 juin, inscription avant le **25/04/2027** ([Valve](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027)) : trop tôt à mon avis. Viser octobre 2027 (dates non publiées). Février 2027 annoncé annulé par la presse ([source](https://www.keengamer.com/articles/news/valve-cancels-the-february-2027-steam-next-fest/), non confirmé chez Valve).

## 7. Feuille de route (durées pour un solo sur temps libre : estimations)
| Étape | Quand | Contenu | Critère de passage |
|---|---|---|---|
| 0. Vérité | 2 à 4 semaines | 10 personnes sur leurs téléphones, puis à deux à distance | 30 images/s sur Android moyen ; 0 blocage ; 7/10 finissent la mission 1 sans aide ; 8/10 connexions coop réussies (4G comprise) |
| 1. Tranche verticale | 2 à 4 mois | 1 quartier fini (image, conduite, coups, son), manette, anglais prévu | 15 min de session médiane ; 5/10 veulent rejouer ; une capture donne envie à des inconnus |
| 2. Démo web | +2 mois | itch.io, retours publics ; micro-entreprise, adresse, noms corrigés | 500 parties ; 25 % dépassent 20 min |
| 3. Page Steam | été 2027 | bande-annonce, capsule, Electron | 1 000 wishlists en 2 mois, sinon revoir image et accroche |
| 4. Démo Steam + Next Fest | octobre 2027 | 3 à 5 h de jeu complet en vue | 3 000 wishlists et temps de démo médian 30 min. Sous 1 000 : sortir à petit coût, sans investir plus |
| 5. Sortie Steam | début 2028 | succès, Cloud, FR+EN | 10 avis et 80 % positifs |
| 6. Android puis iOS | +2 à 4 mois | Android d'abord (moins cher) ; iOS seulement si Steam ou Android couvre ses frais | test fermé 12 x 14 j réussi ; peu de plantages |

## 8. Non vérifié
Prix Apple en France ; commission Steam 30 %, règle de remboursement, déclaration IA ; barèmes Apple/Google exacts après les changements de 2026 ; BIC/BNC ; TVA et W-8BEN ; disponibilité du titre et des noms (INPI, EUIPO, Play, App Store) ; comportement réel sous Electron/Capacitor et performances sur téléphone ; durée du jeu ; conditions des portails web. Les prix d'art, les délais et les seuils de la feuille de route sont mon jugement, pas des données. Plusieurs sources ci-dessus sont des résumés de recherche : relire les pages officielles avant de payer.
