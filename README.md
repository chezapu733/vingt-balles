# 20 Balles

Jeu 3D en monde ouvert, en français, dans le navigateur (téléphone en paysage et PC). Three.js r160, sans étape de build.

## La carte de Chambéry
La ville du jeu est tirée du centre de Chambéry (carré de 1,6 km) : rues, emprises et hauteurs des bâtiments, Leysse,
voies ferrées, parcs. Les commerces, enseignes et personnages sont inventés.

- Données : **© contributeurs OpenStreetMap, Overture Maps Foundation**, licence
  [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/).
- Le fichier dérivé `assets/chambery.js`, produit par `tools/chambery.py`, est lui aussi distribué **sous licence ODbL**.
- Relief (montagnes) : [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (AWS Open Data, format Terrarium,
  Mapzen), d'après SRTM, EU-DEM et autres sources publiques.

Refaire la carte : télécharger les couches Overture (`building`, `segment`, `water`, `land_use`, `land`, `infrastructure`,
en GeoJSON, sur la zone 5.908,45.556,5.934,45.574), puis
`python -I tools/chambery.py <dossier des GeoJSON> <dossier cache des tuiles de relief>` (shapely et pillow).

## Images, matières et modèles
Les photos, matières, ciels et modèles du dossier `assets/` viennent de [Poly Haven](https://polyhaven.com), sous licence
[CC0](https://creativecommons.org/publicdomain/zero/1.0/), réduits et recomposés avec les scripts de `tools/`
(`facades.py`, `textures.py`, `kit.py`, avec Blender). Merci à leurs auteurs.
Le kit d'architecture et de mobilier (`assets/bati*`) est modélisé et cuit pour le jeu par `tools/bati.py`
(son seul emprunt est le grain de crépi, tiré de `painted_plaster_wall`).

- Matières : `asphalt_02`, `large_square_pattern_01`, `leafy_grass`, `coast_sand_01`, `concrete_floor_02`, `old_wooden_floor_02`,
  `red_brick_03`, `painted_plaster_wall`, `factory_wall`, `grey_plaster`, `concrete_wall_007`, `clay_roof_tiles_02`,
  `bark_brown_02`, `painted_metal_shutter`, `rock_face_03`, `aerial_grass_rock`.
- Ciels : `kloofendal_48d_partly_cloudy_puresky`, `qwantani_sunset_puresky`, `qwantani_dusk_2_puresky`,
  `qwantani_night_puresky`, `kloofendal_overcast_puresky`.
- Ambiances HDR (éclairage, reflets, intérieurs des vitrines) : `urban_street_04`, `urban_street_01`, `vignaioli_night`,
  et, pour les intérieurs vus derrière les vitres : `aft_lounge`, `artist_workshop`, `comfy_cafe`, `decor_shop`, `kiara_interior`, `large_corridor`, `wooden_lounge`.
- Modèles : `street_lamp_01`, `fire_hydrant`, `metal_trash_can`, `painted_wooden_bench`, `utility_box_02`,
  `planter_box_01`, `concrete_road_barrier`, `water_manhole_cover`, `tree_small_02` (image de l'arbre lointain).

## Crédits des modèles 3D

- Voiture de sport « Nyx Fauve GT » : d'après « CarConcept » (Eric Chadwick, Darmstadt Graphics Group GmbH), KhronosGroup glTF-Sample-Assets, licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modèle modifié : allégé, matériaux remplacés, logos et marques retirés.
- Corps des personnages : maillage, morphologies et poids de [MakeHuman / MPFB2](https://github.com/makehumancommunity/mpfb2), licence CC0 1.0. Vêtements, cheveux, visages peints et accessoires faits pour le jeu (`tools/personnages.py`).
- Autres véhicules : faits pour le jeu (`tools/voitures.py`).
