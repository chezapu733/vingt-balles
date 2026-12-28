# 20 Balles : audit direction artistique / technique 3D

## Verdict
Le jeu a aujourd'hui le niveau d'un prototype « boîtes colorées ». Seules les six voitures Blender sortent du lot. Le photoréalisme n'est pas atteignable sur téléphone, dans un navigateur, sans assets payants ni GPU. La cible honnête est un **réalisme stylisé cohérent** (lumière crédible, ombres, matières lisibles, silhouettes propres). Elle est atteignable, et l'essentiel du gain vient de la lumière et des personnages, pas du nombre de polygones.

Repères : NOTES annonce environ 210 appels de dessin et 150 000 triangles (15 voitures). Jamais mesuré sur un vrai téléphone. Budget proposé : moins de 150 appels, moins de 300 000 triangles, moins de 64 Mo de textures en mémoire GPU. Les coûts et gains ci-dessous sont des estimations, pas des mesures.

## Défauts

### D1. Ciel en mauvais espace colorimétrique (bug) : GRAVE, correction immédiate
Preuve : le ShaderMaterial du ciel (`world.js`, l. 263-265) écrit `gl_FragColor` sans `#include <colorspace_fragment>`. En r160, les couleurs `.set('#...')` sont linéaires et un ShaderMaterial n'est pas reconverti. Zénith bleu électrique, raccord brillant à l'horizon entre mer, brouillard et ciel (`09_mer.png`, `10_plage_est.png`).
Solution : ajouter `#include <tonemapping_fragment>` puis `#include <colorspace_fragment>` en fin de shader, et réaccorder le tableau `DAY`.
Gain : fort. Coût : nul.

### D2. Aucune ombre, aucune occlusion : CRITIQUE
Preuve : `04_centre_jour`, `05_carrefour`, `11_collines` : bâtiments, arbres, lampadaires posés sans contact ; `shadowMap` jamais activé ; seul un disque flou sous acteurs et véhicules. Faces au soleil et à l'ombre presque identiques (hémisphère 1.6 pour soleil 1.8).
Solution :
1. AO de sommets à la construction : assombrir le pied des murs (découper les murs en 2 bandes), dessous des corniches.
2. Décalques d'ombre au sol : par bâtiment/arbre, un polygone transparent fusionné par chunk (empreinte + projection selon le soleil, bord dégradé) ; opacité pilotée par l'heure. Direction fixe par tranche.
3. Mode « Beau » seulement : une shadow map 1024, caméra d'ombre de 40 m qui suit le joueur, projetée par personnages et véhicules, avec arrêt automatique si la fréquence chute.
4. Hémisphère vers 0.9, soleil vers 2.5.
Gain : énorme. Coût : 1+2 environ +1 appel par chunk ; 3 environ +30 à 40 % d'appels, optionnel.

### D3. Rendu « plastique » : Lambert partout, pas de tone mapping ni d'environnement : CRITIQUE
Preuve : `main.js` ne règle ni `toneMapping` ni `scene.environment` ; `mats` = MeshLambert ; couleurs pastel saturées (`07_pluie`, façades orange vif / gris).
Solution : `ACESFilmicToneMapping` (ou `AgXToneMapping`, présent dans votre three.min.js) + exposition par heure. Environnement généré par code (le ciel rendu dans un PMREM 64/128, rafraîchi quand l'heure change de tranche). MeshStandard uniquement pour voitures, verre, eau, sol mouillé ; Lambert conservé ailleurs. Palette désaturée de 25 à 35 %. Vérifier les matériaux « neon » avec `toneMapped:false`.
Gain : fort. Coût : tone mapping quasi nul ; PBR ciblé 10 à 20 % de temps fragment.

### D4. Personnages : mannequins en capsules : CRITIQUE
Preuve : `24_personnages.png` : bras et jambes en tubes avec boules aux jointures, pas de mains, yeux globuleux, même corps pour tous, chaussures en boîtes. Et environ **10 à 11 appels de dessin par personnage** (`actors.js` l. 106-118 : corps, tête, 8 segments, ombre) : la foule consomme probablement la majorité du budget.
Solution : modéliser dans Blender (`tools/persos.py`) un corps homme et un femme à SkinnedMesh (1 500 à 2 500 triangles, environ 18 os, mains moufles avec pouce, visage modelé, coiffures et vêtements en pièces interchangeables), export au format maison ou glTF. **Nommer les os comme les groupes actuels** (body, head, armL, foreL, legL, shinL...) : les THREE.Bone sont des Object3D, donc `ch.anim` et `ACTIONS` continuent de marcher. Fusionner les pièces par personnage (couleurs de sommets) = 1 appel. Variation : taille, carrure, 3 ou 4 têtes. Loin : mise à jour d'animation à 15 Hz. Visages : atlas 512 généré par PIL.
Gain : énorme visuellement ET en performance (environ 10 appels vers 1 à 2). Coût : skinning GPU léger. C'est le chantier le plus long.

### D5. Façades répétitives, nuit en damier multicolore : CRITIQUE
Preuve : `06_nuit`, `extra/neon_nuit` : grandes cases rose/cyan/crème allumées à 34 %, effet tableur. Jour (`04`, `02`) : une seule fenêtre répétée, texture 256 px, pas de rez-de-chaussée, pas de relief ; les portes sont des rectangles noirs.
Solution :
1. Modéliser dans Blender une dizaine de modules (fenêtre haussmannienne, HLM à balcon, mur-rideau, hangar tôle, vitrines) et les rendre en orthographique avec Cycles CPU en un atlas 2048 (couleur avec AO intégrée + masque de nuit). Ou numpy/PIL.
2. Découper chaque mur en rez-de-chaussée / étages / couronnement avec UV d'atlas.
3. Relief géométrique bon marché : corniches, appuis, balcons, climatiseurs en InstancedMesh.
4. Nuit : 10 à 18 % allumé, palette chaude, quelques froides, tirage par bâtiment et non par tuile.
5. Option « Beau » : interior mapping sur les seules vitrines et tours proches.
Gain : énorme (la ville = 70 % de l'écran). Coût : même nombre d'appels ; +20 000 à 50 000 triangles ; atlas environ 22 Mo GPU avec mipmaps (1024 en mode Fluide).

### D6. Sol : bouillie floue, routes vides sans relief : GRAVE
Preuve : `05_carrefour`, `12_haut` : asphalte en taches grises (256 px étalés sur 24 m, environ 10 px/m), trottoir sans bordure (plat à y=.06), aucune ligne de rive, aucune usure.
Solution : textures tileables 1024 générées par numpy (grain d'asphalte, fissures, rapiéçages ; dalles de trottoir ; herbe ; sable avec ondulations), tuile de 6 à 8 m + seconde couche basse fréquence en coordonnées monde via `onBeforeCompile` pour casser la répétition ; `anisotropy` = min(8, max). Bordures en vraie géométrie (12 cm), caniveaux, plaques d'égout et taches en décalques fusionnés.
Gain : fort. Coût : quasi nul (+ quelques milliers de triangles, environ 8 Mo GPU).

### D7. Eau : aplat bleu avec des virgules peintes : GRAVE
Preuve : `09_mer`, `08_canal` : traits courbes visibles, aucun reflet, pas d'écume ; la mer touche le sable sur une ligne droite (`10_plage_est`).
Solution : ShaderMaterial sans passe de réflexion : 2 normal maps 512 (numpy) défilantes, Fresnel entre couleur profonde et couleurs du ciel (uniformes partagés), éclat du soleil, écume par distance analytique à la côte (`inSea` est une formule, donc gratuit). Plage en pente descendant sous l'eau avec sable mouillé. Canal : reflet plus sombre et parois de quai avec ligne d'humidité.
Gain : très fort. Coût : 1 appel, fragment modéré.

### D8. Végétation : icosaèdres et cônes : GRAVE
Preuve : `08_canal` (arbre = boule verte à facettes), `11_collines`.
Solution : 3 ou 4 essences Blender (tronc ramifié + bouquets de cartes de feuilles en `alphaTest`, texture PIL, normales arrondies, AO en sommets), InstancedMesh avec teinte par instance, vent dans le vertex shader ; au-delà de 80 m, imposteur en 2 plans croisés. Touffes d'herbe instanciées près du joueur en mode Beau.
Gain : fort. Coût : surdessin des feuilles à surveiller ; appels en baisse par chunk ou +1 par essence.

### D9. Montagnes et horizon en carton : MOYEN à GRAVE
Preuve : `11_collines`, `01_titre` : cônes identiques à chapeau blanc, sans brume (`fog:false`), bases visibles sur l'eau.
Solution : une chaîne continue Blender (grille déplacée par bruit, 5 000 triangles, couleurs par pente/altitude), mélange atmosphérique vers la couleur d'horizon dans le matériau ; silhouettes de ville lointaine.
Gain : fort sur la profondeur. Coût : 1 appel.

### D10. Caméra qui plonge à la verticale : GRAVE
Preuve : `12_haut`, `extra/facade` : on ne voit que le crâne et le sol ; près des murs le décor disparaît. En marche, le héros est minuscule au centre (`05`).
Solution : quand un mur gêne, raccourcir la distance au lieu de monter (rayon contre les boîtes), angle limité à environ 35°, épaule légèrement décalée, FOV 55 à pied, caméra plus basse.
Gain : très fort (tout le travail artistique devient visible). Coût : nul.

### D11. Rue sans mobilier ni vie : GRAVE
Preuve : `04`, `05`, `14` : 16 m d'asphalte nu, lampadaires = poteaux carrés ; pas de feux, bancs, poubelles, bornes, voitures garées.
Solution : kit Blender d'une quinzaine d'objets (200 à 600 triangles), InstancedMesh, densité par quartier, affiches et enseignes en atlas PIL.
Gain : fort. Coût : environ +15 appels, +50 000 triangles avec distance d'affichage de 120 m.

### D12. Autres véhicules et conteneurs : MOYEN
Preuve : `extra/vehicules_anciens`, `02_dialogue_intro` (bus = boîte, roues en disques noirs), `14` (conteneurs en aplats).
Solution : motos, scooters, bateaux, bus, police, grues dans Blender avec le pipeline `voitures.py`.
Gain : moyen à fort. Coût : voisin de l'actuel.

### D13. Voitures Blender : bonnes, à pousser : MOYEN
Preuve : `15_conduite` : lecture faible, vitres opaques, pas d'ombre de contact, reflet = dégradé 256x128 ; 4 roues = 4 à 8 appels par voiture.
Solution : ombre de contact rendue par Cycles par modèle, AO cuite dans les couleurs de sommets (export), environnement du D3, vitres semi-transparentes avec habitacle simple, plaques, feux stop, roues en InstancedMesh partagé, LOD à 300 triangles au loin.
Gain : moyen. Coût : appels en baisse.

### D14. Animations : MOYEN
Constat (code, pas vu en mouvement) : poses procédurales riches, mais marche en sinus sans ancrage des pieds, pas de transfert de poids ni d'inclinaison en virage.
Solution : après D4, cadence liée à la vitesse réelle, rebond du bassin, contre-rotation, départ/arrêt ; éventuellement quelques clips keyframés dans Blender via AnimationMixer.
Gain : moyen à fort. Coût : faible.

### D15. Effets : pluie, nuit, lumière : MOYEN
Preuve : `07_pluie` : traits blancs, sol sec ; `06_nuit` : sol bleu uniforme, lampadaires sans flaque de lumière.
Solution : flaques de lumière en décalques additifs sous lampadaires et vitrines ; sol mouillé (assombri + spéculaire/environnement, masque de flaques) ; éclaboussures en points ; halos sur enseignes. Pas de bloom plein écran sur mobile par défaut.
Gain : fort de nuit. Coût : faible à moyen (surdessin).

### D16. Interface : emojis : MOYEN
Preuve : boutons 📱 👊 ⤒ 🏊 🚪 : rendu différent selon l'OS, aspect amateur.
Solution : icônes SVG maison cohérentes, portraits des dialogues rendus depuis les nouveaux modèles.
Gain : moyen (important pour un store). Coût : nul.

### D17. Performance non garantie : GRAVE (risque)
Solution, à faire avant d'enrichir : compteur `renderer.info`, résolution dynamique (ratio 1 à 1.75 selon la fréquence), test sur un vrai téléphone, 3 niveaux de qualité, distance d'affichage par type d'objet, précharger les textures et les ajouter à `sw.js` et au zip. KTX2 seulement si la mémoire pose problème.

## Plan priorisé (gain / effort)
Durées : estimation de travail pour des agents, très approximative, hors tes allers-retours de test.

**Lot 0, socle (quick wins)** : D1, D10, D3 (tone mapping + environnement + palette), mesure de performance et résolution dynamique (D17). Gain très fort, effort faible.
**Lot 1, lumière et sol** : D2 (AO + décalques), D6, D7. Gain énorme, effort moyen.
**Lot 2, personnages** : D4 (commencer par un seul modèle validé par toi), puis D14. Gain énorme visuel et performance, effort élevé.
**Lot 3, ville** : D5, puis D11. Gain énorme, effort élevé.
**Lot 4, nature et horizon** : D8, D9. Effort moyen.
**Lot 5, finitions** : D13, D12, D15, D16, shadow map optionnelle.

Répartition possible en parallèle : lumière/caméra (`main.js`, `game.js`), textures (`tools/textures.py`), persos (`tools/persos.py`, `actors.js`), ville (`world.js`, à confier à un seul agent à la fois).

## Ressources gratuites CC0 à autoriser (séparé, rien n'est téléchargé)
| Domaine | Usage | Licence |
|---|---|---|
| polyhaven.com (et dl.polyhaven.org) | textures PBR, ciels HDRI | CC0 |
| ambientcg.com | asphalte, béton, brique, sable | CC0 |
| kenney.nl | mobilier urbain, sons, icônes (style low poly) | CC0 |
| quaternius.com | personnages riggés et animations, végétation | CC0 |

Ce serait le plus gros raccourci pour D4, D6 et D8. Vérifier la licence de chaque pack au téléchargement. Mixamo n'est pas CC0 (conditions Adobe à relire) : à écarter par défaut. Les noms de domaines de téléchargement exacts sont à confirmer au moment de la demande.

Images par IA : la session cloud n'a pas de GPU. Une génération locale gratuite (type ComfyUI) sur ton PC est envisageable pour des affiches, visages et matières, si tu l'installes et la lances ; licence du modèle à vérifier avant commercialisation. Aucun service payant.

## Unity : ce qui est transposable, honnêtement
Transposable (les méthodes) : matériaux PBR, éclairage précalculé, LOD, instancing, atlas, kits modulaires, masquage à distance, qualité par paliers, caméra qui évite les murs. Les modèles et textures produits dans Blender sont réutilisables partout.
Non transposable : les shaders Shader Graph/URP, le lightmapper (remplacé par Cycles), Mecanim, le terrain et les prefabs Unity, les scripts C#. Pour les assets de l'Asset Store, lire la licence avant tout usage.
Passer à Unity = réécrire le jeu ; l'export web est plus lourd à charger sur mobile. Recommandation : rester sur Three.js ; pour les stores, emballer l'app (Capacitor pour mobile, Electron ou Tauri pour Steam), à évaluer à part.

## Références
- https://www.utsubo.com/blog/threejs-best-practices-100-tips
- https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775
- https://threejs.org/docs/pages/PMREMGenerator.html
- https://threejs.org/docs/pages/Water.html
- https://discourse.threejs.org/t/cheap-interactive-water/73305
- https://kristian-dixon.github.io//2025/02/27/InteriorMapping.html
- https://threejs.org/manual/en/shadows
- https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928
- https://discourse.threejs.org/t/optimization-of-large-amounts-100-1000-of-skinned-meshes-cpu-bottlenecks/58196
- https://docs.blender.org/manual/en/4.2/render/cycles/baking.html
- https://docs.unity3d.com/Manual/webgl-browsercompatibility
- https://docs.unity.com/en-us/engine/6000.5/manual/platform-specific/webgl/building-distribution/web-optimization-mobile
- https://polyhaven.com/license
- https://app.cinevva.com/guides/game-asset-licenses

## Limites de cet audit
Basé sur les captures et la lecture du code ; animations non vues en mouvement, aucune mesure sur téléphone.
