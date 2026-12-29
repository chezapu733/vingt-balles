# Sources du son

Tous les fichiers de ce dossier (musiques, ambiances, bruitages, moteurs, sirène) sont **fabriqués par `generer.py`** (synthèse numpy, encodage MP3 par ffmpeg/LAME).
Aucun échantillon, aucune banque de sons, aucun fichier téléchargé, aucune mélodie existante : compositions et timbres originaux, propres à ce projet.

| Préfixe | Contenu |
|---|---|
| `m_*.mp3` | musiques en boucle (menu, jour, nuit, poursuite, mission, radio « Boum 20 ») |
| `a_*.mp3` | ambiances en boucle |
| `v_*.mp3` | moteurs (deux régimes par famille), sirène, pneus |
| `fx.mp3` | bruitages à la suite ; positions dans `index.json` |
| `index.json` | points de boucle, positions des bruitages, fréquences de base des moteurs |

Refaire : `python3 generer.py` (ou `python3 generer.py musique|bruitages|ambiances|moteurs`). Penser à recopier la liste dans `sw.js` si un fichier est ajouté.
