# Cahier des charges graphique (utilisateur, 02/01/2027)

Demandes, regroupées. S'ajoutent aux 12 points de `rendu_12_points.md`.

**Rendu général** : textures plus lisses, plus lumineuses, plus contrastées, « parfaites » ; post-traitement ; tone mapping ; étalonnage cinéma (ombres froides, lumières chaudes, léger halo, bords assombris) ; bloom pour que ce soit moins « plastique » ; léger flou de mouvement (le bord de route file, la voiture reste nette) ; ray tracing ou ce qui s'en approche.

**Matières** : normal maps (bitume, roche, troncs) ; rugosité propre à chaque matière (chrome presque lisse, peinture vernie, pneus et bitume mats) ; pierre, zinc et matières réelles des bâtiments.

**Lumière** : ciel HDR de fin de journée, soleil bas, avec une vraie impression de distance, lumière liée au ciel et à la météo ; ombres douces, longues, nettes au pied, floues au loin ; occlusion ambiante (creux, dessous des arbres et des voitures) ; translucidité des feuilles et contre-jour ; lumière volumétrique (faisceaux des phares, du soleil dans la brume, coupés par arbres et bâtiments) ; brouillard le matin et en montagne ; la nuit les lumières de la ville s'allument, lampadaires bien modélisés et bien placés.

**Eau et sol mouillé** : réflexion planaire (eau, voitures, sol mouillé), reflet déformé par les vagues ; eau réactive.

**Particules (GPU)** : poussière et feuilles sous chaque roue, plus à l'accélération et à la réception ; à pied ; bris de vitre et tôle abîmée ; supercars qui crachent des flammes au-delà d'une certaine vitesse.

**Vent** : selon la météo, arbres et petits éléments bougent, l'eau aussi.

**Relief et nature** : terrain déformé par bruit à plusieurs échelles (collines, rochers, bosses, plus de surface plate parfaite) ; rochers sculptés dans les parcs et surtout les montagnes : c'est à elles qu'on reconnaît Chambéry.

**Ville** : vrais bâtiments, modelés et colorés pour être identifiables par les Chambériens ; feux rouges, passages piétons ; maillages haute définition là où il le faut, surtout les voitures ; fontaine des Éléphants à sa vraie taille avec des éléphants réussis.

Limite à garder en tête : c'est un jeu dans le navigateur, sur téléphone aussi. Le ray tracing n'est pas réalisable ainsi ; réflexions, flou, volumétrie vont en qualité « Beau » (PC), en version allégée sur téléphone.
