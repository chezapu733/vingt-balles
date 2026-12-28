# Audit conduite / game feel / son : 20 Balles

Méthode : lecture de game.js, core.js, ui.js, main.js, actors.js ; simulation Playwright (G.debug.step à 30 images/s, voiture replacée sur un point dégagé). Scripts : conduite/m.js, m2.js, m3.js. Non testé : vrai téléphone, écoute réelle du son, capteur d'inclinaison (jugés sur le code).
Gravité : B = bloquant, M = majeur, m = moyen. Effort : S < 2 h, M = 0,5-1 j, L > 1 j (estimations).

## Mesures
| Véhicule | 0-50 km/h | 0-100 | Vmax sim | g latéral en virage | angle de glisse max | freinage depuis Vmax | perte en 1 s sans gaz |
|---|---|---|---|---|---|---|---|
| puce | 2,0 s | - | 87 km/h | 3,1 g | 0° | 1,23 s / 15 m (2 g) | -31 km/h |
| ampere | 1,37 s | 3,6 s | 122 | 4,1 g | 0° | 1,27 s / 21 m (2,7 g) | -43 km/h |
| raijin | 0,7 s | 1,5 s | 196 | 7,2 g | 0° | 1,1 s / 29 m (5,1 g) | -69 km/h |
| comete | 0,63 s | 1,37 s | 183 | 8,6 g | 0° | 0,93 s / 23 m (5,6 g) | -65 km/h |
| zig | 2,5 s | - | 60 | 2,6 g | 0° | 0,83 s / 7 m | -21 km/h |
Éclair 900 en virage : angle de glisse 0°, tangage 0, roulis 0.

## Défauts

### 1. Aucun dérapage possible (B, effort M)
Preuve : 0,00° de glisse sur 5 véhicules + bateau, volant à fond à Vmax. Cause : drive() calcule vf/vl avec l'ancien cap, tourne, puis recompose avec l'ancien axe latéral : le volant ne crée jamais de vl. Le « grip 3,2 / 1,6 » ne sert à rien. La demande « dérapages issus de la physique » n'est pas remplie.
Correction (par sous-pas, dt ≤ 1/60) :
- d'abord cap ψ += r·dt, PUIS vf = v·n(ψ), vl = v·s(ψ) ;
- adhérence saturée : vl -= clamp(8·vl, -μg, +μg)·dt, μ = 1,7 (sportive), 1,4 (berline), 1,2 (4x4/fourgon) ; pluie ×0,75, herbe ×0,7, sable ×0,6 ;
- lacet : δmax = 0,6/(1+(v/14)²) ; r* = v·tan δ / (0,6·longueur), borné à 1,25·μg/v (le léger dépassement déclenche la glisse) ; r += (r*-r)·(1-exp(-10·dt)) ;
- entrée en glisse sans bouton : coup de frein avec |volant|>0,6 et v>12, ou plein gaz sur sportive en sortie → μ×0,6 tant que |β|>8° ;
- aide : β = atan2(vl,|vf|) ; r += 2,5·β (contre-braquage auto) ; |β| plafonné à 40°.

### 2. Un mur colle la voiture (B, effort M)
Preuve : ampère à 20 m/s, gaz enfoncé, mur à 10° : 23,9 → 13,5 → 2,6 → 0,4 m/s en 0,5 s et elle reste à 0,4 m/s. Même chose à 30°. Cause : vx,vz ×0,55 à chaque image de contact.
Correction : normale n = direction de la poussée ; vn = v·n ; si vn<0 : v -= 1,25·vn·n (rebond e=0,25), tangentiel ×(1-min(0,3 ; 0,015·|vn|)) une seule fois ; cap ramené vers la tangente de min(1,|vn|/15)·écart. Dégâts/son proportionnels à |vn|, pas à la vitesse totale. Sous-pas de 0,8 m max (raijin : 1,9 à 2,8 m par image, risque de traverser).

### 3. Bateau coincé définitivement à la rive (B, effort S-M)
Preuve (m3.js) : Éclair lancé vers la rive puis marche arrière + volant : bloqué en (610 ; 1465), poupe à z=1461,9 (terre) ; 5 s de gaz = 0 m. Cause : si un des 3 points touche terre, position annulée mais cap conservé et vitesse inversée.
Correction : pour chaque point à terre, pousser la coque vers l'eau (chercher la direction d'eau sur 8 angles, déplacement 0,15 m par sous-pas) et annuler seulement la composante normale de la vitesse ; refuser la rotation si elle met un point à terre. Ajouter collisions entre bateaux (la boucle n'existe que pour les véhicules terrestres).

### 4. Freinage et frein moteur irréalistes (M, effort S)
Preuve : tableau : 2 à 5,6 g au frein ; lâcher le gaz à 196 km/h enlève 69 km/h en 1 s (vf -= 0,45·vf·dt). On ne peut rien doser, les virages ne se préparent pas.
Correction : frein = 11 m/s² (moto 10, bateau 4) avec montée 0→1 en 0,15 s ; sans gaz : a = 0,8 + 0,0012·v² ; accélération a = acc·(1-(v/vmax)²) avec acc plafonnée à 12 (raijin 0-100 ≈ 2,8 s) ; marche arrière après 0,25 s à l'arrêt.

### 5. Son moteur : une seule dent de scie (M, effort M)
Preuve : core.js : 1 oscillateur, f = 52+150·v/vmax, linéaire ; pas de rapports, pas de différence gaz/pas gaz ni entre véhicules ; mesuré : gain 0,106, 136 Hz. « electric » = marques Volt ou Kaizo, donc la moto thermique Tanto 400 sonne électrique. Aucun son pour le trafic. Bateaux et voitures partagent le même timbre.
Correction : 5 rapports aux seuils vmax·[0 ; 0,18 ; 0,34 ; 0,52 ; 0,72 ; 1] ; rpm = 900 + (v-vbas)/(vhaut-vbas)·5600 (hystérésis 8 %) ; f0 = rpm/30 ; saw f0 + square f0/2 + bruit passe-bande à 3·f0 dans un WaveShaper ; filtre 400 + 2200·gaz + rpm·0,15 ; gain 0,05+0,06·gaz ; creux de 120 ms au changement. Profils par type (scooter f0×1,8, camion ×0,6, bateau + clapot), drapeau elec explicite. 3-4 voix pour le trafic proche (gain 1/(1+d/8), StereoPanner). Alternative : boucles libres superposées par régime (étude de cas Racer).

### 6. Le son continue en pause et en arrière-plan (M, effort S)
Preuve : 0 appel à G.audio.update sur 30 images en pause : moteur et sirène restent au dernier gain (téléphone, dialogue), musique coupée. visibilitychange ne fait jamais ctx.suspend() : le bourdonnement peut continuer onglet caché (non vérifié sur appareil). Game feel et notes de magasin désastreux.
Correction : appeler update à chaque image (main.step) avec engine=null/siren=0 en pause, garder la musique à -8 dB ; document.hidden → ctx.suspend(), retour → resume() (et sur pointerup, car iOS peut rester « interrupted »).

### 7. Aucun retour visuel ni haptique de conduite (M, effort M)
Preuve : aucune fumée, trace, gerbe, sillage, dégât ; navigator.vibrate seulement aux poings (game.js l.211) ; pas de crissement.
Correction : fumée : pool de 80 sprites aux roues arrière si |β|>8° ou frein à v>15, taux 25·clamp((|β|-8)/20)/s, vie 0,8 s, taille 0,5→2,2, alpha 0,35→0. Traces : tampon circulaire de 600 quads (InstancedMesh), largeur 0,22 m, alpha 0,5, fondu 12 s. Crissement : bruit → passe-bande 1,8-2,4 kHz Q=6, gain = 0,2·clamp((|β|-6)/20). Vibrations : choc min(80 ; 20+3·|vn|) ms, glisse 8 ms toutes les 120 ms (Android seulement, iOS ignore vibrate), réglage on/off. Poussière hors route, sillage et embruns bateau.

### 8. Caméra rigide qui fait demi-tour en marche arrière (M, effort S-M)
Preuve : marche arrière : écart caméra/cap 0 → 2,11 → 3,14 rad en ~1 s : la caméra pivote de 180°, les repères et le volant semblent inversés pour une simple manœuvre. Elle suit le cap (pas la trajectoire), donc une glisse ne se verrait pas ; pas d'anticipation en virage ; secousse en bruit blanc image par image.
Correction : pas de demi-tour (seulement après 2 s à v<-4, ou bouton rétro) ; cible = 0,4·cap + 0,6·direction de la vitesse (si v>4) ; yaw += écart·(1-exp(-4·dt)) ; distance = 4,5+1,1·L+0,04·v+clamp(0,12·a_long, -0,8, 0,8) lissée à 6/s ; regard décalé de 0,9·volant·min(1,v/20) m ; FOV = 60+18·(v/56)^1,3 lissé (vitesse absolue : aujourd'hui une Puce donne la même sensation qu'une Raijin) ; secousse par bruit lissé ~18 Hz, amplitude ∝ trauma².

### 9. Aucune ambiance, musique = boucle de 9,6 s (M, effort M-L)
Preuve : core.js : 4 mesures répétées à l'infini, mêmes accords partout, jour/nuit/à pied/en voiture ; aucun son de ville, pluie, eau, vent, foule, oiseaux ; bruitages sans position.
Correction : radio en voiture (3-4 stations, formes de 32-64 mesures, couches basse/batterie/mélodie, coupable, nom affiché) ; à pied, musique basse ou absente ; lits d'ambiance par quartier : bruit filtré ville (LP 500 Hz), pluie (HP 2 kHz, gain = intensité), ressac (LFO 0,12 Hz) près de la mer, grillons la nuit ; vent ∝ (v/vmax)²; bus séparés musique/effets/ambiance avec curseurs ; ducking -6 dB en dialogue.

### 10. Commandes tactiles de conduite (M, effort S-M)
Preuve : 15_conduite.png : pédales à GAUCHE, direction à DROITE (inverse de l'usage courant) ; gaz/frein tout ou rien ; inclinaison par défaut sans calibrage ni sensibilité ; lissage du volant `+=(cible-steer)*.25` par image : constante de temps ~2× plus longue à 30 qu'à 60 images/s (mesuré à 30 : 0,25 / 0,44 / 0,58 / 0,68).
Correction : direction à gauche par défaut + option d'inversion ; flèches par défaut ou choix au premier volant ; steer += (cible-steer)·(1-exp(-k·dt)), k=6 à la montée, 12 au retour ; inclinaison : bouton « recentrer », curseur pleine butée 15-45°, courbe x^1,3 ; zone de frein plus grande, glisser le pouce de gaz à frein.

### 11. Motos et scooters (m, effort S-M)
Preuve : inclinaison max 16° (steer·0,28) alors que la trajectoire simulée demanderait >80° ; dépend du volant et non du virage ; motos du trafic droites ; aucune chute ; se conduisent comme des voitures.
Correction : angle = clamp(atan(v·r/9,81), ±45°) lissé à 8/s (avec μg corrigé, cohérent) ; appliquer au trafic ; chute + pilote éjecté si |vn|>12 ; petit cabrage à l'accélération (rotation x jusqu'à 8°).

### 12. Bateaux sans sensation d'eau (m, effort M)
Preuve : glisse 0°, tangage/roulis 0, simple sinus vertical de 6 cm, pas de sillage ni son d'eau.
Correction : μ latéral faible (vl *= exp(-1,2·dt)), inertie de lacet r += (r*-r)·(1-exp(-1,5·dt)) ; tangage = -0,10·déjaugeage (smoothstep v/vmax 0,3→0,6) ; roulis = 0,22·volant·v/vmax ; hauteur + sin double fréquence ; sillage en V (sprites) et embruns.

### 13. Chocs entre véhicules et surfaces (m, effort M)
Preuve : code : « rel » = vitesse propre (pas relative) ; pas d'impulsion, la voiture percutée ne tourne pas et ne part pas ; aucune différence route/herbe/sable/pluie ; pas de relief (y=0), pas de dégâts véhicule. Klaxon sans effet sur piétons/trafic.
Correction : impulsion j = -(1,3)·(vrel·n)/(1/m1+1/m2), masses 250 (moto) / 1000 / 2000 ; couple = bras×j ; friction par surface (voir 1) ; klaxon → piétons s'écartent à 12 m.

## Ordre conseillé
2, 3, 6 (corrections rapides) → 1 + 4 (nouveau drive(), à tester ensemble) → 7 + 8 → 5 + 9 → 10, 11, 12, 13.

## Références
(consultées via les résumés de recherche, pages non ouvertes)
- Tenue de route / angle de dérive : https://gamedev.net/tutorials/programming/math-and-physics/the-physics-of-racing-part-10-grip-angle-r1619 ; https://gamedev.net/forums/topic/462784-simplified-pacejka-magic-formula/
- Choix de modèle arcade : https://gamedeveloper.com/design/implementing-racing-games-an-intro-to-different-approaches-and-their-game-design-trade-offs
- Caméra : https://discussions.unity.com/t/smooth-follow-camera-will-always-lag-behind/767100 ; https://www.beamng.com/resources/enhanced-chase-camera-fix-adaptive-height-refined-fov.37135/
- Son moteur : https://web.dev/case-studies/racer-sound
- Web Audio mobile : https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/resume ; https://playgama.com/blog/business-faqs/how-to-unlock-web-audio-api-on-user-interaction-in-mobile-br/
- Commandes mobiles : https://support.feralinteractive.com/en/mac-linux-games/gridautosport/faqs/ios_control_methods ; https://www.gamepressure.com/mario-kart-tour/controls/zccaa7 ; https://www.gamedeveloper.com/game-platforms/deep-dive-creating-the-touch-controls-for-descenders-on-mobile
- Retours de glisse : https://gamedesignskills.com/game-design/racing/
- Moto (inclinaison atan(v²/rg)) : https://en.wikipedia.com/wiki/Lean_angle
- Bateau : https://www.gamedeveloper.com/programming/water-interaction-model-for-boats-in-video-games-part-2
