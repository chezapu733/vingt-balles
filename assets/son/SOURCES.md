# Sources du son

Les musiques, ambiances, bruitages et la sirène (`m_*`, `a_*`, `fx`, `v_sirene`) sont **fabriqués par `generer.py`** (synthèse, compositions originales).
Les **moteurs et les pneus (`r_*.mp3`) sont de vrais enregistrements** sous licence libre, découpés en boucles par `tools/sons_reels.py`.

| Préfixe | Contenu |
|---|---|
| `m_*.mp3` | musiques en boucle (menu, jour, nuit, poursuite, mission, radio « Boum 20 ») |
| `a_*.mp3` | ambiances en boucle |
| `v_sirene.mp3` | sirène (fabriquée) |
| `r_*.mp3` | moteurs enregistrés (une boucle par régime) et crissement de pneus |
| `fx.mp3` | bruitages à la suite ; positions dans `index.json` |
| `index.json` | points de boucle, positions des bruitages, fréquences de base des moteurs |

Refaire : `python3 generer.py` (ou `python3 generer.py musique|bruitages|ambiances|moteurs`). Penser à recopier la liste dans `sw.js` si un fichier est ajouté.

## Enregistrements (`r_*.mp3`)

Les originaux viennent de freesound.org (CC0 1.0 sauf mention), récupérés via des dépôts publics qui les publient avec leurs sources (freesound n'est pas joignable d'ici).

| Boucles | Enregistrement | Auteur | Licence |
|---|---|---|---|
| `r_car1` | Chevrolet Lacetti 1.4, ralenti (freesound 362942) | AlexanderChe | CC0 |
| `r_car2` | Peugeot 308, accélération (522221) | Nox_Sound | CC0 |
| `r_car3` | Scion FR-S au banc (183654) | dezoris | CC0 |
| `r_sport1` | BMW 320 six cylindres (173005) | ninebilly | CC0 |
| `r_sport2`, `r_sport3` | Toyota Supra turbo au banc (496171) | editboy23 | CC0 |
| `r_heavy1`, `r_heavy2` | Peugeot 3008 diesel (815853) | Mihacappy | CC0 |
| `r_moto*` | Harley-Davidson RoadKing (869327, 81068) | valeriocn, allencote | CC0 |
| `r_scooter*` | Vespa PX 200 (158891) | druki | CC0 |
| `r_kart*` | 125 cm³ deux-temps (887328, 148868) | FRSOUTHDEV, martian | CC0 |
| `r_boat1` | diesel marin Volvo Penta (264864) | AugustSandberg | CC0 |
| `r_pneus` | crissement de pneus Chrysler LHS (71739) | audible-edge (Tom Haigh) | CC0 |

Dépôts relais : github.com/AurumCarlos/mellow-road (voitures, pneus), github.com/arisros/betotgas (MIT ; motos, scooter, kart), github.com/dgreenheck/tidewater (MIT ; bateau), github.com/theworker02/car-engine-sound-library (MIT ; Supra et 3008).

Pas retenu : la bibliothèque Epidemic Sound du connecteur (un téléchargement ne vaut que pour une vidéo, pas pour être embarqué dans un jeu) ; Fish Audio (hôte non autorisé, surtout des voix).
Reste fabriqué faute d'enregistrement libre trouvé : sirène, klaxon, sifflement électrique.
