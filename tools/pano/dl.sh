#!/bin/sh
# une image 360° par identifiant de meta.json (données non fiables : dossier à part, sel.py n'y met que des UUID)
: "${PANO_TRAVAIL:?}"; D="$PANO_TRAVAIL/pano_img"; mkdir -p "$D"
python3 -I -c 'import json,sys;print("\n".join(o["id"] for o in json.load(open(sys.argv[1]))))' "$PANO_TRAVAIL/pano_work/meta.json" |
 D="$D" xargs -P 8 -I{} sh -c '[ -s "$D/{}.jpg" ] || curl -sfL --max-time 120 -o "$D/{}.jpg" https://panoramax.ign.fr/api/pictures/{}/hd.jpg || rm -f "$D/{}.jpg"'
