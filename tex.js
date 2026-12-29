/* Textures : sol et façades à partir des images de assets/ (voir tools/), eau générée. */
'use strict';
G.tex=(()=>{
const T=THREE;
/* bruit de valeur qui se répète sans couture : n x n points, « cells » cases par côté */
function noise(n,cells,seed){const R=rng(seed),g=new Float32Array(cells*cells),out=new Float32Array(n*n);for(let i=0;i<g.length;i++)g[i]=R();
 for(let y=0;y<n;y++){const fy=y/n*cells,j=Math.floor(fy),v=fy-j,sv=v*v*(3-2*v),j0=(j%cells)*cells,j1=((j+1)%cells)*cells;
  for(let x=0;x<n;x++){const fx=x/n*cells,i=Math.floor(fx),u=fx-i,su=u*u*(3-2*u),i0=i%cells,i1=(i+1)%cells,a=g[j0+i0],b=g[j0+i1],c=g[j1+i0],d=g[j1+i1],t=a+(b-a)*su;
   out[y*n+x]=t+(c+(d-c)*su-t)*sv;}}
 return out;}
function dataTex(data,n){const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;}

/* tableau de textures : n couches de px x px ; remplir(data, k) écrit la couche k */
function tableau(px,n,srgb,remplir){const d=new Uint8Array(px*px*4*n);for(let k=0;k<n;k++)remplir(d,k);
 const t=new T.DataArrayTexture(d,px,px,n);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;}

/* sol (atlas 2 x 3) : asphalte, dalles, herbe, sable, béton, planches.
   couleur ; normale (R,V) et rugosité (B) */
const SOL=[[96,96,100],[150,146,140],[92,112,62],[196,172,130],[128,126,122],[140,108,76]];
function ground(px){const A=G.assets,couche=(nom,srgb,repli)=>tableau(px,6,srgb,(d,k)=>{const s=A.pixels(nom,(k%2)*1024,(k>>1)*1024,1024,1024,px,px),o=k*px*px*4;
  if(s)d.set(s,o);else{const c=repli(k);for(let i=0;i<px*px*4;i+=4){d[o+i]=c[0];d[o+i+1]=c[1];d[o+i+2]=c[2];d[o+i+3]=255;}}});
 return{coul:couche('sol_coul',true,k=>SOL[k]),nor:couche('sol_nor',false,()=>[128,128,215])};}

/* façades : une couche = une travée x un étage (rendue dans Blender).
   couleur + A : part teintée par le bâtiment ; normale (R,V) + B : vitrage, A : rugosité */
const LAYERS=['plain','home','stone','brick','glass','office','indus','shop','gravel','tiles','container','planks','lobby','shop2','shutter','home2','tverre','tpierre','tbande'];
function facades(px){const A=G.assets;
 /* on retourne les lignes : le haut de l'image est en haut du mur */
 const cell=(nom,k,taille)=>A.pixels(nom,(k%4)*taille,(k>>2)*taille,taille,taille,px,px);
 const pose=(d,k,fn)=>{for(let y=0;y<px;y++){const src=(px-1-y)*px;for(let x=0;x<px;x++)fn(d,(k*px*px+y*px+x)*4,(src+x)*4);}};
 const coul=tableau(px,LAYERS.length,true,(d,k)=>{const c=cell('facades_coul',k,512),m0=c&&c.slice(),m=cell('facades_mas',k,256);
  pose(d,k,(d,o,i)=>{if(m0){d[o]=m0[i];d[o+1]=m0[i+1];d[o+2]=m0[i+2];}else d[o]=d[o+1]=d[o+2]=170;d[o+3]=m?m[i]:255;});});
 const nor=tableau(px,LAYERS.length,false,(d,k)=>{const c=cell('facades_nor',k,512),n0=c&&c.slice(),m=cell('facades_mas',k,256);
  pose(d,k,(d,o,i)=>{d[o]=n0?n0[i]:128;d[o+1]=n0?n0[i+1]:128;d[o+2]=m?m[i+1]:0;d[o+3]=m?m[i+2]:230;});});
 return{coul,nor};}

/* eau : pente des vagues (R,V) et hauteur (B), sans couture */
function water(){const n=256,d=new Uint8Array(n*n*4),a=noise(n,8,41),b=noise(n,17,42),c=noise(n,37,43),h=new Float32Array(n*n);
 for(let i=0;i<n*n;i++)h[i]=a[i]*.55+b[i]*.3+c[i]*.15;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,o=i*4,dx=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n],dy=h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x];
  d[o]=clamp(128+dx*1500,0,255);d[o+1]=clamp(128+dy*1500,0,255);d[o+2]=h[i]*255;d[o+3]=255;}
 return dataTex(d,n);}

return{noise,tableau,ground,facades,water,LAYERS};})();
