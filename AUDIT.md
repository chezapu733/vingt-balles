# Audit de 20 Balles (28/12/2026)

Six critiques IA, chacun dans une spécialité, avec recherches web. Ce ne sont pas des personnes : leurs « 10 ans d'expérience » sont un rôle. Les détails (preuves, lignes de code, formules, liens) sont dans `docs/audit/`.

**Rien n'a été essayé sur un vrai téléphone, ni à deux en vrai réseau.** Les jugements viennent de captures, de mesures dans un navigateur sans écran et de la lecture du code.

## Verdict
Un **prototype jouable**, pas encore un jeu à vendre. L'humour, le code à 4 lettres pour jouer entre potes et le poids léger (environ 560 Ko) sont de vrais atouts. Le **photoréalisme n'est pas atteignable** sur téléphone avec nos moyens : la bonne cible est un **réalisme stylisé, soigné et cohérent**.

## 1. Ce qui est cassé (à réparer en premier)
| Problème | Pourquoi c'est grave | Correction |
|---|---|---|
| Aucun véhicule ne peut déraper (erreur de calcul dans la conduite) | La conduite physique demandée n'existe pas | Refaire le calcul de glisse |
| Un mur colle la voiture ; un bateau reste coincé à la rive | La partie est bloquée | Glisser le long du mur, pouvoir se dégager |
| Aucune pause : les ennemis tapent pendant qu'on lit son téléphone | Mort injuste | Pause en solo pour tout panneau |
| Rater une mission fait tout recommencer (et repayer) | On abandonne le jeu | Points de reprise |
| Recharger la page perd la mission en cours | Progression perdue | Sauvegarde plus complète, export |
| Les missions d'équipe annulent la mission solo de l'ami et ne se terminent pas pour les deux | Le jeu à deux déçoit | Gestion commune de l'échec et de la réussite |
| Les loyers et commerces ne paient jamais en sessions courtes | Acheter ne sert à rien sur téléphone | Compter le temps d'une partie à l'autre |
| Zo renversée reste au sol, un humain apparaît avec le poulet, Varga en double | Casse l'ambiance | Corrections ciblées |

## 2. Expérience joueur
### Conduite et son
- Freinage et accélération irréalistes (jusqu'à 5,6 g) : on ne « sent » pas le poids. → valeurs plausibles.
- Aucun retour : ni fumée, ni traces, ni crissement, ni sillage, peu de vibrations. → ce sont eux qui donnent le plaisir de conduire.
- Caméra qui pivote à 180° en marche arrière. → la garder derrière la voiture.
- Moteur à un seul son, trafic muet, musique de 9,6 s en boucle, son qui continue en pause. → rapports de boîte, ambiances (ville, pluie, mer), plusieurs musiques.

### Monde ouvert
- Police inoffensive à pied : 3 étoiles semées en 38 s ; aucun renfort à 5 étoiles. → agents à pied, renforts, barrages.
- Plage, port, collines, marina : 0 passant et 0 véhicule à 60 m. → une vie propre à chaque quartier.
- Rien entre deux destinations. → événements au hasard (vol à l'arraché, course, client paumé, bagarre).
- Plus de but après 10 missions (26 680 € gagnés pour environ 690 000 € d'achats). → défis, rang, économie rééquilibrée.
- Combat sans esquive ni blocage, ennemis en ligne droite. → parade, esquive, coups annoncés.
- À deux, police, passants et trafic sont différents chez chacun ; impossible de monter dans la voiture de l'autre. → monde partagé par l'hôte, siège passager.

### Histoire (note : 4/10)
- Les choix ne comptent pas : l'option cynique rapporte toujours plus, la réputation n'est jamais utilisée.
- La dette n'a ni échéance ni intérêts : aucune tension.
- Le ton ne devient pas plus sérieux ; le traître n'est jamais révélé, Kross n'arrive qu'à la fin.
- → arche en 6 chapitres, traître proche, conséquences visibles en ville, 12 missions neuves.

### Sur le téléphone
- Première minute sans vrai tutoriel. → 5 petites étapes jouables.
- Inclinaison activée sans explication ni réglage. → écran de choix au premier volant, calibrage, sensibilité (l'inclinaison reste proposée, c'est ton choix).
- Boutons trop petits, messages qui cachent l'alerte police, encoches. → tailles et marges revues.
- Seulement 6 réglages. → volumes, sensibilités, taille du texte, gaucher, vibrations.
- Jusqu'à 458 appels de dessin (repère bas de gamme : 100 à 200). → **à optimiser avant d'ajouter des images**.
- Jouer à deux oblige à recopier le code. → lien d'invitation à partager, reconnexion.

### Graphismes
1. Quasi gratuit : couleur du ciel fausse, caméra qui plonge près des murs, rendu des couleurs et reflets.
2. Ombres cuites, textures de sol, bordures de trottoir, eau avec vagues et reflets.
3. Personnages refaits dans Blender (plus beaux **et** plus légers : un seul appel de dessin au lieu de 10).
4. Façades avec vrais étages, fenêtres et relief ; mobilier urbain ; arbres et montagnes.
5. Motos, scooters, bateaux dans Blender ; icônes à la place des emojis.

## 3. Commercialisation
**Angle** : pas « GTA en petit », mais « la galère entre potes, en français, à deux avec un code à 4 lettres ». **Attente honnête** : de quelques centaines à quelques milliers d'euros.

**À faire avant de vendre** : style reconnaissable, sensations, 3 à 5 heures de contenu, anglais, manette et clavier, essais sur de vrais téléphones, serveur en ligne à nous, bande-annonce.

| Étape | Technique | Coût annoncé (à revérifier avant de payer) |
|---|---|---|
| Démo web gratuite | le jeu actuel | 0 € |
| Steam | emballage Electron + steamworks.js, succès, sauvegarde cloud | 100 $ par jeu |
| Google Play | Capacitor ; 12 testeurs pendant 14 jours | 25 $ une fois |
| App Store | Capacitor, un Mac nécessaire, refus possible (règle 4.2) | 99 $ par an |
| En ligne | notre serveur PeerJS + relais TURN | offre gratuite possible |
| Nom | dépôt de marque INPI (facultatif) | 190 à 230 € |

**Prix conseillé** : Steam 4,99 € ; mobile gratuit avec un seul achat « jeu complet » à 3,99 €, sans coffres au hasard.

**Calendrier proposé** : test avec 10 personnes → un quartier vraiment fini → démo web → page Steam à l'été 2027 (but : 1 000 listes de souhaits) → Next Fest d'octobre 2027 → sortie début 2028 → mobile.

**Alertes**
- En vendant, ton adresse et ton téléphone peuvent devoir être affichés (statut de professionnel dans l'UE). À régler avant d'ouvrir les comptes.
- « Volt » et « Ampère » ressemblent à des noms de vraies voitures : à renommer.
- Ce dépôt est public : le passer en privé avant de vendre.
- Non vérifié : disponibilité du nom « 20 Balles », statut fiscal, TVA, commission exacte de Steam, prix Apple en France.

## 4. Ordre de la refonte
1. Réparer (section 1).
2. Sensations : conduite, son, coups, pause, tutoriel.
3. Image : ciel, caméra, lumière, sol, eau, puis personnages et façades.
4. Vie et histoire : police, quartiers, événements, choix, dette, nouvelles missions.
5. Jeu à deux partagé.
6. Vente : manette, anglais, emballage, pages boutique.
