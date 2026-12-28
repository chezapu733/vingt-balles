/* Textures générées par code : sol, façades (une couche par style), eau. Aucune image téléchargée. */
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

/* sol : R asphalte, V dalles de trottoir, B herbe, A sable ; 128 = teinte neutre */
function ground(){const n=512,d=new Uint8ClampedArray(n*n*4),R=rng(91);
 const fine=noise(n,256,1),mid=noise(n,64,2),low=noise(n,8,3),blade=noise(n,128,4),clump=noise(n,24,5),warp=noise(n,12,6);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,o=i*4;
  let a=128+(fine[i]-.5)*56+(mid[i]-.5)*22+(low[i]-.5)*18;if(fine[i]>.83)a+=30;if(fine[i]<.14)a-=22;
  const s=n/4,cx=x%s,cy=y%s,tone=((Math.floor(x/s)*7+Math.floor(y/s)*13)%5-2)*4;let sl=136+tone+(mid[i]-.5)*24+(fine[i]-.5)*16;if(cx<3||cy<3)sl=82+(fine[i]-.5)*28;else if(cx<6||cy<6)sl+=12;
  d[o]=a;d[o+1]=sl;d[o+2]=128+(clump[i]-.5)*70+(blade[i]-.5)*50+(fine[i]-.5)*36;d[o+3]=132+Math.sin((y/n*22+warp[i]*3.2+x/n*2)*6.2832)*8+(fine[i]-.5)*32+(low[i]-.5)*20;}
 for(let k=0;k<16;k++){let x=R()*n,y=R()*n,a=R()*6.28;const len=40+R()*110;for(let s=0;s<len;s++){a+=(R()-.5)*.7;x=(x+Math.cos(a)+n)%n;y=(y+Math.sin(a)+n)%n;const o=((y|0)*n+(x|0))*4;d[o]-=36;}}
 return dataTex(new Uint8Array(d.buffer),n);}

/* façades : une couche = une travée x un étage. Alpha : 0 mur (teinté), 128 couleur fixe, 255 vitre */
const LAYERS=['plain','home','stone','brick','glass','office','indus','shop','gravel','tiles','container','planks','lobby'];
function facades(){const n=256,L=LAYERS.length,data=new Uint8Array(n*n*4*L);
 const cc=document.createElement('canvas'),cm=document.createElement('canvas');cc.width=cc.height=cm.width=cm.height=n;
 const g=cc.getContext('2d',{willReadFrequently:true}),m=cm.getContext('2d',{willReadFrequently:true});
 const r=(x,y,w,h,col,k)=>{g.fillStyle=col;g.fillRect(x,y,w,h);if(k!==undefined){m.fillStyle=k===2?'#fff':k===1?'#808080':'#000';m.fillRect(x,y,w,h);}};
 const shade=(x,y,w,h,a)=>r(x,y,w,h,'rgba(10,12,25,'+a+')');
 const pane=(x,y,w,h,c0,c1)=>{const gr=g.createLinearGradient(x,y,x+w*.4,y+h);gr.addColorStop(0,c0||'#7990a8');gr.addColorStop(.55,c1||'#2c3a4e');gr.addColorStop(1,'#1c2636');r(x,y,w,h,gr,2);
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='rgba(255,255,255,.10)';g.beginPath();g.moveTo(x,y+h*.8);g.lineTo(x+w*.6,y);g.lineTo(x+w*.85,y);g.lineTo(x,y+h*1.1);g.fill();g.restore();shade(x,y,w,7,.38);shade(x,y,5,h,.22);};
 const win=(x,y,w,h,frame,cross)=>{r(x-7,y-7,w+14,h+14,frame,1);pane(x,y,w,h);r(x+w/2-2,y,4,h,frame,1);if(cross)r(x,y+h*.34,w,4,frame,1);};
 const draw={
  plain(){r(0,0,n,n,'#f4f4f4',0);},
  home(){r(0,0,n,n,'#e6e3de',0);r(0,n-5,n,5,'#f6f4f0',0);for(const x of[38,182]){r(x,58,36,128,'#8d8a86',0);for(let y=66;y<180;y+=11)shade(x+4,y,28,4,.28);shade(x,186,36,7,.25);}
   win(84,62,88,122,'#efeae2',true);r(72,192,112,12,'#f4f1ea',1);shade(76,204,104,10,.3);r(80,42,96,9,'#f8f6f2',0);shade(80,51,96,5,.25);},
  stone(){r(0,0,n,n,'#e4ded2',0);for(let y=0;y<n;y+=32){shade(0,y,n,2,.16);for(let x=(y/32%2)*32;x<n;x+=64)shade(x,y,2,32,.13);}
   r(66,34,124,190,'#f3efe6',0);shade(66,34,124,6,.2);win(80,50,96,166,'#d8d2c6',true);r(64,168,128,5,'#2a2c33',1);r(64,218,128,6,'#2a2c33',1);for(let x=68;x<192;x+=12)r(x,170,3,50,'#2a2c33',1);r(0,240,n,16,'#efeae0',0);shade(0,232,n,8,.22);},
  brick(){r(0,0,n,n,'#c9c2ba',0);const R=rng(5);for(let j=0;j<16;j++)for(let i=-1;i<8;i++){const v=200+R()*55|0;r(i*32+(j%2)*16+1,j*16+1,30,14,'rgb('+v+','+(v-6)+','+(v-10)+')',0);}
   r(58,44,140,18,'#cfcac0',1);shade(58,62,140,5,.3);win(68,68,120,116,'#e9e5dc',false);r(100,68,4,116,'#e9e5dc',1);r(152,68,4,116,'#e9e5dc',1);r(58,190,140,14,'#d9d4ca',1);shade(58,204,140,9,.3);},
  glass(){r(0,0,n,n,'#aab2bd',0);pane(5,6,120,192,'#a8c4dd','#3b5d80');pane(131,6,120,192,'#9ab8d4','#34547a');r(0,0,n,6,'#d5dbe2',0);r(5,200,246,52,'#5d6b7e',0);shade(5,200,246,8,.3);r(0,252,n,4,'#cfd5dd',0);r(125,0,6,n,'#c3cad3',0);},
  office(){r(0,0,n,n,'#dbd9d5',0);for(let x=0;x<n;x+=64)shade(x,0,2,n,.08);r(0,58,n,130,'#8a8f98',1);for(const x of[4,90,176])pane(x,66,76,114);r(0,188,n,10,'#f1efeb',0);shade(0,198,n,12,.24);shade(0,46,n,12,.2);},
  indus(){for(let x=0;x<n;x+=16){r(x,0,8,n,'#e2e2e2',0);r(x+8,0,8,n,'#b9b9b9',0);r(x+14,0,2,n,'#989898',0);}shade(0,126,n,3,.3);const R=rng(8);for(let k=0;k<30;k++){g.fillStyle='rgba(120,70,40,'+(.05+R()*.12)+')';g.fillRect(R()*n,130+R()*40,2+R()*4,30+R()*80);}
   r(48,30,160,50,'#70757e',1);pane(54,36,70,38,'#8fa2b4','#41505f');pane(132,36,70,38,'#8fa2b4','#41505f');},
  shop(){r(0,0,n,n,'#d9d4cc',0);r(0,0,n,44,'#f2f2f2',0);shade(0,40,n,10,.35);r(8,54,166,168,'#2b2f38',1);pane(14,60,154,156,'#93aac0','#4a5563');const R=rng(17);
   for(let s=0;s<3;s++){const y=112+s*36;r(18,y,146,4,'rgba(220,200,170,.55)');for(let x=24;x<156;x+=14+R()*10){const h=10+R()*20;r(x,y-h,8+R()*6,h,['rgba(200,90,80,.75)','rgba(90,150,200,.7)','rgba(230,190,90,.75)','rgba(120,180,130,.7)'][R()*4|0]);}}
   r(88,60,4,156,'#2b2f38',1);r(186,54,62,184,'#2b2f38',1);pane(192,62,50,150,'#8aa0b6','#323d4d');r(232,140,5,22,'#e8d9a8',1);r(0,222,n,34,'#77736e',1);shade(0,222,n,4,.4);},
  gravel(){r(0,0,n,n,'#c6c6c6',0);const R=rng(21);for(let k=0;k<2600;k++){const v=120+R()*130|0;r(R()*n,R()*n,2+R()*3,2+R()*3,'rgb('+v+','+v+','+v+')');}for(let x=0;x<n;x+=128){shade(x,0,3,n,.25);shade(0,x,n,3,.25);}},
  tiles(){r(0,0,n,n,'#d0d0d0',0);const R=rng(29);for(let j=0;j<8;j++)for(let i=-1;i<8;i++){const x=i*32+(j%2)*16,y=j*32,v=190+R()*60|0;g.fillStyle='rgb('+v+','+v+','+v+')';g.beginPath();g.moveTo(x+1,y);g.lineTo(x+31,y);g.lineTo(x+31,y+22);g.quadraticCurveTo(x+16,y+38,x+1,y+22);g.fill();shade(x+28,y,3,26,.18);}for(let j=0;j<8;j++)shade(0,j*32,n,6,.3);},
  container(){r(0,0,n,n,'#e8e8e8',0);for(let x=14;x<n-14;x+=28){r(x,12,12,232,'#c4c4c4',0);r(x,12,4,232,'#9a9a9a',0);r(x+12,12,3,232,'#ffffff',0);}r(0,0,n,12,'#b0b0b0',0);r(0,244,n,12,'#8a8a8a',0);r(0,0,8,n,'#a8a8a8',0);r(248,0,8,n,'#a8a8a8',0);},
  planks(){const R=rng(37);for(let y=0;y<n;y+=32){const v=195+R()*55|0;r(0,y,n,32,'rgb('+v+','+v+','+v+')',0);shade(0,y,n,3,.4);for(let k=0;k<14;k++)shade(R()*n,y+4+R()*24,20+R()*60,1,.18);shade(R()*n,y,3,32,.35);}},
  lobby(){r(0,0,n,n,'#c9ccd2',0);r(0,0,n,30,'#e8e8ea',0);shade(0,30,n,8,.35);for(const x of[10,92,174])pane(x,40,72,196,'#a3bdd4','#3a4c62');r(0,236,n,20,'#6e7078',1);}};
 const grain=noise(n,128,12),stain=noise(n,6,13);
 for(let k=0;k<L;k++){g.clearRect(0,0,n,n);m.fillStyle='#000';m.fillRect(0,0,n,n);draw[LAYERS[k]]();
  const c=g.getImageData(0,0,n,n).data,a=m.getImageData(0,0,n,n).data;
  for(let y=0;y<n;y++){const src=(n-1-y)*n;for(let x=0;x<n;x++){const s=(src+x)*4,o=(k*n*n+y*n+x)*4,f=a[s]>200?1:1+(grain[y*n+x]-.5)*.14+(stain[y*n+x]-.5)*.08;
    data[o]=Math.min(255,c[s]*f);data[o+1]=Math.min(255,c[s+1]*f);data[o+2]=Math.min(255,c[s+2]*f);data[o+3]=a[s];}}}
 const t=new T.DataArrayTexture(data,n,n,L);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;
 return t;}

/* eau : pente des vagues (R,V) et hauteur (B), sans couture */
function water(){const n=256,d=new Uint8Array(n*n*4),a=noise(n,8,41),b=noise(n,17,42),c=noise(n,37,43),h=new Float32Array(n*n);
 for(let i=0;i<n*n;i++)h[i]=a[i]*.55+b[i]*.3+c[i]*.15;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,o=i*4,dx=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n],dy=h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x];
  d[o]=clamp(128+dx*1500,0,255);d[o+1]=clamp(128+dy*1500,0,255);d[o+2]=h[i]*255;d[o+3]=255;}
 return dataTex(d,n);}

return{noise,ground,facades,water,LAYERS};})();
