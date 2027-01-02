/* Images et modèles du jeu (Poly Haven CC0, préparés par tools/textures.py, facades.py et kit.py).
   Une ressource absente n'arrête rien : le moteur met un aplat ou se passe du détail. */
'use strict';
G.assets=(()=>{
const LISTE=['habit.jpg','sol_coul.jpg','sol_nor.jpg','facades_coul.jpg','facades_nor.jpg','facades_mas.png','interieurs.jpg','ciel_jour.jpg','ciel_soir.jpg','ciel_nuit.jpg','ciel_gris.jpg','env_jour.png','env_nuit.png','env_gris.png','env_soir.png','arbre.png','feuilles.png','mobilier.jpg','mobilier_nor.jpg','mobilier_rugo.jpg','colline.jpg','roche.jpg','roche_nor.jpg','kit.glb','bati.bin','bati_ao.jpg','bati_nor.jpg','bati_fer.png','bati_enduit.jpg','photo_facade.jpg','photo_masque.jpg','fontaine.bin','mont_alb.jpg','mont_nor.jpg','mont_omb.jpg'];
const IMG={};let kit=null;
function charger(progres){let fait=0;return Promise.all(LISTE.map(n=>new Promise(fin=>{let clos=false;
 const fini=ok=>{if(clos)return;clos=true;if(!ok)console.warn('ressource absente : '+n);progres&&progres(++fait/LISTE.length);fin();};
 setTimeout(()=>fini(false),30000);
 if(n.endsWith('.bin')){fetch('assets/'+n).then(r=>r.ok?r.arrayBuffer():null).then(b=>{if(b)(n==='fontaine.bin'?G.fontaine:G.bati).lire(b);fini(!!b);}).catch(()=>fini(false));return;}
 if(n.endsWith('.glb')){fetch('assets/'+n).then(r=>r.ok?r.arrayBuffer():null).then(b=>{if(b)kit=lireGLB(b);fini(!!b);}).catch(()=>fini(false));return;}
 const im=new Image();im.onload=()=>{IMG[n.split('.')[0]]=im;fini(true);};im.onerror=()=>fini(false);im.src='assets/'+n;})));}
/* lecteur GLB réduit à ce que kit.py écrit : un maillage par nom, positions, normales, UV, indices */
function lireGLB(buf){const dv=new DataView(buf),n=dv.getUint32(12,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,n))),bin=20+n+8,out={};
 const acc=i=>{const a=J.accessors[i],v=J.bufferViews[a.bufferView],k={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],C={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType],
  off=bin+(v.byteOffset||0)+(a.byteOffset||0),sz=C.BYTES_PER_ELEMENT*k,pas=v.byteStride||sz,o=new C(a.count*k);
  for(let j=0;j<a.count;j++)o.set(new C(buf.slice(off+j*pas,off+j*pas+sz)),j*k);return o;};
 for(const node of J.nodes){if(node.mesh===undefined)continue;const p=J.meshes[node.mesh].primitives[0];
  const u=acc(p.attributes.TEXCOORD_0);for(let k=1;k<u.length;k+=2)u[k]=1-u[k];/* repère des textures three.js */
  out[node.name]={p:acc(p.attributes.POSITION),n:acc(p.attributes.NORMAL),u,i:acc(p.indices)};}
 return out;}
/* pixels d'un morceau d'image, réduit à w x h ; null si l'image manque */
let cv=null;
function pixels(nom,sx,sy,sw,sh,w,h){const im=IMG[nom];if(!im)return null;cv=cv||document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(im,sx,sy,sw,sh,0,0,w,h);return g.getImageData(0,0,w,h).data;}
return{charger,pixels,img:n=>IMG[n]||null,get kit(){return kit;}};})();
