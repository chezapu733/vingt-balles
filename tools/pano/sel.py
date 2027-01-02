import json,math
import os
W=os.environ.get('PANO_TRAVAIL','.').rstrip('/')+'/'
d=json.load(open(W+'pano/ign.json'))
LAT,LON=45.5667,5.9205;KX,KZ=111320*math.cos(math.radians(LAT)),111132
out=[]
for f in d['features']:
    lo,la=f['geometry']['coordinates'];x,z=(lo-LON)*KX+800,800-(la-LAT)*KZ
    p=f['properties']
    if not(60<x<1540 and 60<z<1540) or p.get('view:azimuth') is None:continue
    i=f['id']
    if not all(c in '0123456789abcdef-' for c in i):continue
    pr=p.get('pers:pitch',0) or 0
    out.append(dict(id=i,x=x,z=z,az=float(p['view:azimuth']),pitch=float(pr),roll=float(p.get('pers:roll',0) or 0),seq=f['collection'][:8],rank=p.get('geovisio:rank_in_collection'),t=p['datetime'],producer=p.get('geovisio:producer'),cam=p['pers:interior_orientation'].get('camera_model')))
out.sort(key=lambda o:(o['seq'],o['rank']))
json.dump(out,open(W+'pano_work/meta.json','w'))
print(len(out))
import collections
print(collections.Counter((o['seq'],o['producer'],o['pitch'],o['roll']) for o in out).most_common(20))
