# La Combine

Deuxième histoire et activité de gestion, à côté des missions : fabriquer des « billes de fantaisie » (tout est inventé : produits, effets, ingrédients, machines), les vendre, laver l'argent, s'agrandir. Entrée : téléphone → **Affaires** → « J'en suis ».

## Fichiers
| Fichier | Rôle |
|---|---|
| `labo.js` | catalogue, stock, clients et commandes, blanchiment, machines, contrôles, moteur des chapitres, application « Affaires » |
| `labo_int.js` | intérieurs (scène Three.js à part), grille au doigt, boutique, panneaux des machines |
| `labo_story.js` | chapitres, dialogues, personnages |
| `labo_jour.js` | marché du jour, contrats, bilan d'absence, collection |
| `labo.css` | styles |

Crochets dans le jeu : `core.js` (champs `labo`, `combineFinie`), `game.js` (attache du rendu, mise à jour, arrestation), `story.js` (actions, consigne, balise), `ui.js` (application du téléphone), `index.html`, `sw.js`.

## Sauvegarde
- `save.labo` : tout l'état de la Combine (`null` tant qu'on n'a pas commencé ; les champs manquants sont complétés au chargement).
- **`save.combineFinie`** : `true` quand l'histoire jouable (chapitres 1 et 2) est terminée. C'est ce champ que le mode « jeu libre » doit lire (ou `G.labo.storyDone()`). Il ne couvre pas la campagne principale (`save.story`).

## Boucle
Couveuse (germe payé) → billes en vrac → tambour (facultatif : un ingrédient ajoute un effet, certaines paires donnent un effet rare) → établi (pochettes) → commandes reçues au téléphone (accepter, négocier) → remise en main propre → argent **sale** (paie germes et machines) → blanchiment → argent propre (locaux et le reste du jeu).

Jamais coincé : sans argent, sans stock et sans rien en cours, Mamie Lou avance un germe.

## Chapitres
1. **L'arrêté numéro 12** : Mamie Lou, la cave, poser couveuse et établi, produire, emballer, vendre à Zo.
2. **Les habitués** : 3 commandes, un mélange, choix avec Nox (`flags.c_nox` : `associe` ou `solo`), premier blanchiment.
3. à 6. annoncés « bientôt ».

## Revenir
Date réelle de l'appareil. Prix et effet à la mode changent chaque jour ; 3 contrats du jour et 1 de la semaine (récompense et objet de collection) ; après plus de 10 min d'absence, les machines ont fini et Mamie Lou a vendu au plus 24 pochettes (une par 20 min, à 70 %). Aucune série à tenir, aucune pénalité, aucun achat réel. Un contrat réussi et non encaissé est payé au changement de jour.

## Pas encore fait
Dealers, quartiers à conquérir, rivaux, chapitres 3 à 6, autres locaux (hangar, serre), descentes dans les locaux. Le contrat du jour et l'horloge se fient à l'appareil (on peut tricher en changeant la date).

## Tester
`tools/tests/t21.js` (à lancer à côté d'un `h.js`, serveur http local) : chapitres 1 et 2 avec les vrais boutons et un vrai glisser, reprise après rechargement, négociation, contrôle, arrestation, contrats, absence, écran 568×320.
