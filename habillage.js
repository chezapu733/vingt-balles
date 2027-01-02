/* Habillage des murs sans photo, avec les éléments découpés dans les façades photographiées de Chambéry
   (assets/habit.js + habit.jpg, voir tools/pano/modules.py) : enduits, fenêtres, volets, portes, devantures.
   Loin : deux ou trois quadrilatères par mur, les fenêtres sont dessinées par le shader. Près : encadrements, appuis,
   volets, balcons, corniches, devantures et stores en vrai volume, construits autour du joueur et libérés ensuite.
   Chaque maison garde sa recette (couleur, fenêtre, volets) tirée de sa position et des façades relevées à côté. */
'use strict';
G.habit=(()=>{
const T=THREE,D=G.HABIT,S=D?D.taille:1,CASE=40;
const MODS=[],ID={};
for(const g of D?Object.keys(D.mods):[]){ID[g]=MODS.length;for(const v of D.mods[g])MODS.push(v);}
const id=(g,i)=>ID[g]+i,M=i=>MODS[i];
/* teintes (sRGB) : enduits par quartier, volets, relevés sur les façades de la ville */
const ENDUITS={
 centre:['#e3a95a','#d98a6a','#dc9f8c','#ecc98a','#e9d9b4','#c9a27c','#d8b49a','#b9ada0','#e6b878','#cf8f62','#e8c9b8','#d6cfbf'],
 quartier:['#e7c58c','#d9a06c','#e3d3b2','#cf9078','#c8b99c','#e8dcc0','#d6b487','#bfc0b4'],
 moderne:['#e4dfd2','#d6cfc0','#cbbfa9','#e3d0ae','#c3c3be','#dccbb4','#eae6da','#b9b0a2'],
 coteaux:['#e9d6ac','#dfae78','#e6e0d0','#cfa07c','#d8c39a','#c9cdbd']};
const VOLETS=['#7a4436','#8a3a2c','#5b4436','#e8e4d8','#b9bcb8','#4f6a58','#6c8494','#a9763f','#93959a','#704a52','#3f5348','#c9b48c'];
const PIERRES=['#b7b1a4','#c4bcaa','#a8a39a','#cdc4b0','#9f988c'],STORES=['#8f2f28','#24503f','#263a5c','#b98a34','#4b3a30','#2e3238'];
const h01=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
/* même hasard que dans le shader : entiers seulement */
const hc=(k,f,seed,sel)=>((k*37+f*91+seed*57+sel*23)%101)/101;

/* ---------- maillage ---------- */
function Lot(){this.p=[];this.n=[];this.u=[];this.c=[];this.a=[];this.g=[];this.s=[];this.i=[];}
const Z4=[0,0,0,0];
/* 4 sommets dans le sens direct vu de face */
Lot.prototype.quad=function(P,n,U,col,a,g,s){const i=this.p.length/3;for(let k=0;k<4;k++){this.p.push(P[k][0],P[k][1],P[k][2]);this.n.push(n[0]*127,n[1]*127,n[2]*127);this.u.push(U[k][0],U[k][1]);
 this.c.push(col.r*255,col.g*255,col.b*255);this.a.push(a[0],a[1],a[2],a[3]);const G_=g||Z4,S_=s||Z4;this.g.push(G_[0],G_[1],G_[2],G_[3]);this.s.push(S_[0],S_[1],S_[2],S_[3]);}
 this.i.push(i,i+1,i+2,i,i+2,i+3);};
Lot.prototype.geo=function(){const g=new T.BufferGeometry(),A=(n,t,arr,k,norm)=>g.setAttribute(n,new T.BufferAttribute(new t(arr),k,!!norm));
 A('position',Float32Array,this.p,3);A('normal',Int8Array,this.n,3,true);A('uv',Float32Array,this.u,2);A('color',Uint8Array,this.c,3,true);
 A('aA',Uint8Array,this.a,4);A('aG',Uint8Array,this.g,4,true);A('aS',Uint8Array,this.s,4);g.setIndex(this.i);g.computeBoundingSphere();return g;};
const COLS=new Map();const col=h=>{let c=COLS.get(h);if(!c)COLS.set(h,c=new T.Color(h));return c;};
const BLANC=new T.Color(1,1,1);

/* ---------- recette d'une maison ---------- */
const FAM=f=>(D?D.mods.f:[]).map((v,i)=>[v,i]).filter(([v])=>v[6]===f).map(([,i])=>i);
let FAMS=null,ARCHES=null,DROITES=null;
function voisine(x,z,F){if(!D)return null;const L=D.couleurs.map(c=>[Math.hypot(c[0]-x,c[1]-z),c]).filter(c=>c[0]<260);if(!L.length)return null;L.sort((a,b)=>a[0]-b[0]);return L[F()*Math.min(5,L.length)|0][1];}
/* une couleur relevée sur photo : ravivée (les photos à l'ombre grisent les enduits) et éclaircie si besoin */
function ravive(h){const c=new T.Color(h),hsl={};c.getHSL(hsl,T.SRGBColorSpace);c.setHSL(hsl.h,Math.min(.6,hsl.s*1.35+.04),Math.max(.62,Math.min(.84,hsl.l*1.06)),T.SRGBColorSpace);return'#'+c.getHexString(T.SRGBColorSpace);}
function recette(x,z,style,graine){
 if(!FAMS){FAMS=[0,1,2,3].map(FAM);ARCHES=D.mods.s.map((v,i)=>[v,i]).filter(([v])=>v[7]).map(([,i])=>i);DROITES=D.mods.s.map((v,i)=>[v,i]).filter(([v])=>!v[7]).map(([,i])=>i);}
 let n=graine*1000|0;const F=()=>h01(x*.37+(++n)*1.7,z*.53-n*.91),pick=a=>a[F()*a.length|0];
 const quartier=G.carte.district(x,z),
  genre=style===9||style===12?'public':style===2?'maison':quartier==='centre'?'vieux':quartier==='quartier'?(F()<.75?'vieux':'moderne'):quartier==='forest'?'maison':(style===0?F()<.6:F()<.25)?'vieux':'moderne';
 const palette=genre==='moderne'?ENDUITS.moderne:genre==='maison'?ENDUITS.coteaux:quartier==='quartier'?ENDUITS.quartier:ENDUITS.centre;
 /* relevé gardé s'il est chaud : les gris bleutés viennent de photos à l'ombre */
 const v=voisine(x,z,F),releve=v&&F()<.45&&parseInt(v[2].slice(1,3),16)>parseInt(v[2].slice(5,7),16)+12;
 const R={genre,graine:F()*97|0,enduit:col(releve?ravive(v[2]):pick(palette)),
  tuile:genre==='vieux'?(F()<.6?0:1):genre==='moderne'?(F()<.7?0:2):F()<.5?0:1,
  pierre:genre==='public'||genre==='vieux'&&F()<.55,socle:col(pick(PIERRES)),store:col(pick(STORES)),
  volet:genre==='vieux'?pick([0,0,1,2,3,3,4,5,8,9,11]):genre==='maison'?pick([0,2,3,5,6,10,7]):pick([3,4,8])};
 const fam=genre==='vieux'?(F()<.5?0:F()<.5?1:3):genre==='moderne'?2:genre==='public'?(F()<.5?1:3):0;
 R.fen=id('f',pick(FAMS[fam]));R.fam=fam;
 R.volets=genre==='vieux'?fam!==3&&F()<.8:genre==='maison'?F()<.85:false;
 R.roulants=genre==='moderne';
 R.bw=genre==='moderne'?2.9+F()*.9:genre==='public'?3:genre==='maison'?2.6+F()*.8:2.15+F()*.75;
 R.fh=genre==='public'?3.6:genre==='moderne'?2.95:genre==='maison'?2.8:3.05;
 R.balcons=genre==='moderne'?F()<.45:genre==='vieux'?F()<.22:false;
 R.portefen=genre==='vieux'&&fam!==3&&F()<.3?id('f',pick(FAMS[3])):255;
 R.arches=genre==='vieux'&&ARCHES.length>0&&F()<.35;
 R.porte=id('p',genre==='public'?7:F()*7|0);
 R.commerce=genre==='vieux'?.8:genre==='moderne'?.5:0;
 return R;}

/* cotes d'un étage : taille de la fenêtre dans la travée [largeur, hauteur, allège] en mètres */
function fenetre(R,bw,fh,m){const v=M(m);let l=v[4],h=v[5];const porte=v[6]===3;
 const hm=fh-(porte?.4:.75),lm=bw*(R.volets?.5:.74);
 let k=Math.min(1,hm/h,lm/l);if(R.genre==='moderne')k=Math.min(hm/h,lm/l,1.25);l*=k;h*=k;
 return[l,h,porte?.12:Math.max(.25,(fh-h)*.55)];}

/* ---------- pose d'un mur ---------- */
const lots=new Map(),cases=new Map(),murs=[];
function lotDe(x,z){const k=Math.floor(x/200)+','+Math.floor(z/200);let L=lots.get(k);if(!L)lots.set(k,L=new Lot());return L;}
function repere(ax,az,bx,bz,nx,nz,dy){const l=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/l,tz=(bz-az)/l;
 return{l,tx,tz,nx,nz,P:(u,y,d)=>[ax+tx*u+nx*d,y+dy,az+tz*u+nz*d],N:[nx,0,nz]};}
const rect=(W,u0,u1,y0,y1,d)=>[W.P(u0,y0,d),W.P(u1,y0,d),W.P(u1,y1,d),W.P(u0,y1,d)];
const UVM=(u0,u1,y0,y1)=>[[u0/4,y0/4],[u1/4,y0/4],[u1/4,y1/4],[u0/4,y1/4]];
const UV1=[[0,0],[1,0],[1,1],[0,1]];
/* enduit ou pierre nus */
function nu(L,W,u0,u1,y0,y1,tuile,c,d){if(y1-y0<.05||u1-u0<.02)return;L.quad(rect(W,u0,u1,y0,y1,d||0),W.N,UVM(u0,u1,y0,y1),c,[0,id('e',tuile),0,0]);}
/* élément photographié plaqué */
function photo(L,W,u0,u1,y0,y1,d,m,c,lum,graine){L.quad(rect(W,u0,u1,y0,y1,d),W.N,UV1,c||BLANC,[c?3:2,m,lum|0,graine|0]);}

/* s : {ax,az,bx,bz,nx,nz,l,y0,h,style,seed,rue,porte,R} */
function poser(s){const{ax,az,bx,bz,nx,nz,y0,h,rue,porte,R}=s,L=lotDe(ax,az),W=repere(ax,az,bx,bz,nx,nz,G.carte.dy(ax,az)),l=W.l;
 if(l<1.3||h-y0<1.7){nu(L,W,0,l,y0,h,R.tuile,R.enduit);return;}
 const base=G.carte.dy(ax,az),perche=base-Math.min(G.carte.alt(ax,az),G.carte.alt((ax+bx)/2,(az+bz)/2),G.carte.alt(bx,bz))>.5; /* rue en contrebas : ni porte ni vitrine en l'air */
 const gh=Math.min(R.genre==='maison'?2.9:R.genre==='public'?4:3.55,h),devant=rue&&y0<1&&l>2.4&&!porte&&!perche;
 const m={ax,az,bx,bz,nx,nz,dy:G.carte.dy(ax,az),l,y0,h,gh,R,rue:devant,nf:0,rdc:[]};
 /* rez-de-chaussée */
 let bas=y0;
 if(y0<gh-.05){const pierre=R.pierre,tu=pierre?(R.genre==='public'?3:4):R.tuile,c=pierre?R.socle:R.enduit,top=Math.min(gh,h);
  if(porte||gh-y0<2.4)nu(L,W,0,l,y0,top,tu,c);
  else{nu(L,W,0,l,y0,top,tu,c);
   if(y0<.3){const nb=Math.max(1,Math.round(l/(devant?3.4:R.bw))),bw=l/nb,portee=(R.graine*7+Math.round(l))%nb;
    for(let k=0;k<nb;k++){const u=(k+.5)*bw,hz=h01(u*3.1+ax,az+k*1.3),cle=R.graine+k*13+Math.round(ax);
     if(k===portee&&bw>1.3&&l>2.2&&!perche){const v=M(R.porte),hp=Math.min(gh-.25,v[5]>4?3.2:v[5]*1.15),lp=Math.min(bw-.3,hp*v[4]/v[5]);photo(L,W,u-lp/2,u+lp/2,.04,hp,.02,R.porte,null,3);m.rdc.push({g:'p',u0:u-lp/2,u1:u+lp/2,y1:hp});}
     else if(devant&&hz<R.commerce&&bw>2.1){const arc=R.arches&&ARCHES.length,lst=arc?ARCHES:DROITES,i=lst[(R.graine+k*3)%lst.length],ens=!arc&&gh>3.1;
      const ls=Math.min(bw-.34,4.2),hs=Math.min(gh-(ens?.86:.35),2.9),mi=id('s',i);photo(L,W,u-ls/2,u+ls/2,.05,hs,.02,mi,null,1,cle%97);
      const q={g:'s',u0:u-ls/2,u1:u+ls/2,y1:hs,arc};
      if(ens){const nom=id('n',(R.graine+k*5+Math.round(az))%D.mods.n.length),hn=Math.min(.52,ls*.17);photo(L,W,u-ls/2,u+ls/2,hs+.1,hs+.1+hn,.03,nom,null,2,cle%97);q.ens=[hs+.1,hs+.1+hn];q.store=h01(u,k*7+az)<.3;}
      m.rdc.push(q);}
     else if(bw>1.5){const mf=R.fen,v=M(mf),lf=Math.min(v[4],bw*.5,1.15),hf=Math.min(gh-1.25,1.5);if(hf>.7){photo(L,W,u-lf/2,u+lf/2,.95,.95+hf,.02,mf,null,0,cle%97);m.rdc.push({g:'f',u0:u-lf/2,u1:u+lf/2,y0:.95,y1:.95+hf});}}}}}
  bas=top;}
 /* étages */
 if(h-bas>1){const plein=h-gh,nf=Math.max(0,Math.round(plein/R.fh)||(plein>2?1:0)),fh=nf?plein/nf:0;
  if(nf&&fh>2.1){const prem=Math.max(0,Math.ceil((bas-gh)/fh-.04)),yb=gh+prem*fh;if(yb>bas+.02)nu(L,W,0,l,bas,Math.min(h,yb),R.tuile,R.enduit);
   if(prem<nf){const nb=Math.max(1,Math.round(l/R.bw)),bw=l/nb,[lf,hf,al]=fenetre(R,bw,fh,R.fen),graine=(R.graine+Math.round(ax+az*3))%101;
    const g=[(bw-lf)/2/bw,(bw+lf)/2/bw,al/fh,(al+hf)/fh].map(v=>Math.round(clamp(v,0,1)*255));
    const drap=(R.volets?1:0)|(h-y0>6?2:0)|(R.roulants?8:0),s4=[Math.min(255,Math.round(bw*20)),Math.round(fh*20),nf,R.volet+16*drap];
    L.quad(rect(W,0,l,yb,h,0),W.N,[[0,prem],[nb,prem],[nb,nf],[0,nf]],R.enduit,[16+R.tuile,R.fen,R.portefen===255?255:R.portefen,graine],g,s4);
    Object.assign(m,{nf,fh,nb,bw,lf,hf,al,prem,graine});}}
  else nu(L,W,0,l,bas,h,R.tuile,R.enduit);}
 else if(h>bas+.02)nu(L,W,0,l,bas,h,R.tuile,R.enduit);
 const mx=(ax+bx)/2,mz=(az+bz)/2,k=Math.floor(mx/CASE)+','+Math.floor(mz/CASE);
 let c=cases.get(k);if(!c)cases.set(k,c={x:(Math.floor(mx/CASE)+.5)*CASE,z:(Math.floor(mz/CASE)+.5)*CASE,murs:[],m:null});c.murs.push(m);murs.push(m);}

/* ---------- le relief, de près ---------- */
const FER=new T.Color(.012,.013,.016);
/* boîte posée sur le mur : face, joues, dessous et dessus */
function boite(L,W,u0,u1,y0,y1,d0,d1,c,a,o){const A=a||[1,id('e',0),0,0],uv=a?UV1:UVM(u0,u1,y0,y1),uc=a?[[0,0],[.12,0],[.12,1],[0,1]]:UVM(0,d1-d0,y0,y1);
 L.quad(rect(W,u0,u1,y0,y1,d1),W.N,uv,c,A);
 L.quad([W.P(u0,y0,d0),W.P(u0,y0,d1),W.P(u0,y1,d1),W.P(u0,y1,d0)],[-W.tx,0,-W.tz],uc,c,A);
 L.quad([W.P(u1,y0,d1),W.P(u1,y0,d0),W.P(u1,y1,d0),W.P(u1,y1,d1)],[W.tx,0,W.tz],uc,c,A);
 if(!(o&1))L.quad([W.P(u0,y0,d0),W.P(u1,y0,d0),W.P(u1,y0,d1),W.P(u0,y0,d1)],[0,-1,0],UVM(u0,u1,0,d1-d0),c,[1,id('e',0),0,0]);
 if(!(o&2))L.quad([W.P(u0,y1,d1),W.P(u1,y1,d1),W.P(u1,y1,d0),W.P(u0,y1,d0)],[0,1,0],UVM(u0,u1,0,d1-d0),c,[1,id('e',0),0,0]);}
/* garde-corps en fer : barreaux dessinés par le shader (découpe) */
function fer(L,W,u0,u1,y0,y1,d){const pas=(u1-u0)/.14,A=[4,0,0,0];
 L.quad(rect(W,u0,u1,y0,y1,d),W.N,[[0,0],[pas,0],[pas,1],[0,1]],FER,A);
 const p=d/.14,U=[[0,0],[p,0],[p,1],[0,1]];
 L.quad([W.P(u0,y0,0),W.P(u0,y0,d),W.P(u0,y1,d),W.P(u0,y1,0)],[-W.tx,0,-W.tz],U,FER,A);
 L.quad([W.P(u1,y0,d),W.P(u1,y0,0),W.P(u1,y1,0),W.P(u1,y1,d)],[W.tx,0,W.tz],U,FER,A);}
const clair=(c,k)=>new T.Color(Math.min(1,c.r*k),Math.min(1,c.g*k),Math.min(1,c.b*k));
const creme=new T.Color('#d9d2c1'),gres=new T.Color('#b5afa2');
function sculpter(L,m){const{R,l,y0,h,gh}=m,W=repere(m.ax,m.az,m.bx,m.bz,m.nx,m.nz,m.dy),cadre=R.genre==='vieux'&&R.pierre||R.genre==='public'?gres:R.genre==='moderne'?clair(R.enduit,1.12):creme;
 /* corniche sous le toit, bandeau sur le rez-de-chaussée */
 if(h-y0>6){if(R.genre==='moderne')boite(L,W,0,l,h-.3,h,0,.16,cadre,null,2);else{boite(L,W,0,l,h-.36,h-.24,0,.1,cadre);boite(L,W,0,l,h-.24,h-.02,0,.24,cadre,null,2);}}
 if(y0<.3&&h>gh+1.5)boite(L,W,0,l,gh-.08,gh+.1,0,R.genre==='moderne'?.07:.13,cadre);
 if(y0<.3){boite(L,W,0,l,-.35,.28,0,.035,R.socle,null,1);
  for(const q of m.rdc){const{u0,u1,y1}=q;
   if(q.g==='f'){for(const[a,b]of[[u0-.1,u0],[u1,u1+.1]])boite(L,W,a,b,q.y0,y1,0,.07,cadre,null,3);boite(L,W,u0-.12,u1+.12,y1,y1+.14,0,.1,cadre);boite(L,W,u0-.14,u1+.14,q.y0-.1,q.y0,0,.15,cadre);continue;}
   const ep=q.g==='s'?(q.arc?.1:.13):.12,lg=q.g==='s'?.14:.15,c=q.g==='s'&&!R.pierre&&!q.arc?clair(R.store,.9):cadre,haut=q.ens?q.ens[1]:y1;
   boite(L,W,u0-lg,u0,0,haut,0,ep,c,null,1);boite(L,W,u1,u1+lg,0,haut,0,ep,c,null,1);boite(L,W,u0-lg,u1+lg,haut,haut+.14,0,ep+.06,c);
   if(q.ens){boite(L,W,u0,u1,y1,q.ens[0],0,ep,c);
    if(q.store){const yh=q.ens[0]-.02,yb=yh-.5,d=.85,n=[W.nx*.5,.85,W.nz*.5],A=[1,id('e',0),0,0];
     L.quad([W.P(u0,yb,d),W.P(u1,yb,d),W.P(u1,yh,.04),W.P(u0,yh,.04)],n,UVM(u0,u1,0,1),R.store,A);
     L.quad([W.P(u0,yh,.04),W.P(u1,yh,.04),W.P(u1,yb,d),W.P(u0,yb,d)],[-n[0],-n[1],-n[2]],UVM(u0,u1,0,1),clair(R.store,.5),A);
     L.quad(rect(W,u0,u1,yb-.17,yb,d),W.N,UVM(u0,u1,0,.17),clair(R.store,.9),A);}}
   else if(q.g==='s'&&!q.arc)boite(L,W,u0,u1,y1,y1+.06,0,.1,c);}}
 if(!m.nf)return;
 /* étages : encadrements, appuis, volets, balcons ; mêmes tirages que le shader */
 const{fh,nb,bw,lf,hf,al,prem,nf,graine}=m,balcon=R.balcons&&nf>=2;
 const longF=balcon&&R.genre==='vieux'?0:-1;
 for(let f=prem;f<nf;f++){const yf=gh+f*fh;if(yf+al<y0)continue;
  const porteF=R.portefen!==255&&f===0;
  let v0=yf+al,v1=v0+hf,w=lf;
  if(porteF){v0=yf+.12;v1=yf+fh-.4;}
  if(longF===f){boite(L,W,.15,l-.15,yf-.02,yf+.12,0,.62,gres);fer(L,W,.15,l-.15,yf+.12,yf+1.08,.6);boite(L,W,.15,l-.15,yf+1.08,yf+1.13,.55,.62,FER);
   for(let k=0;k<=nb;k+=1){const u=clamp(k*bw,.35,l-.35);boite(L,W,u-.07,u+.07,yf-.3,yf-.02,0,.4,gres);}}
  for(let k=0;k<nb;k++){const u=(k+.5)*bw,u0=u-w/2,u1=u+w/2,clos=hc(k,f,graine,1)<(R.volets?.16:R.roulants?.24:0);
   boite(L,W,u0-.11,u0,v0,v1,0,.065,cadre,null,3);boite(L,W,u1,u1+.11,v0,v1,0,.065,cadre,null,3);
   boite(L,W,u0-.14,u1+.14,v1,v1+.15,0,.095,cadre);
   if(!porteF&&R.fam!==3)boite(L,W,u0-.15,u1+.15,v0-.1,v0,0,.17,cadre);
   if(R.volets&&!clos&&!porteF&&hc(k,f,graine,2)<.8){const lv=Math.min(w*.5,(bw-w)/2-.03),mv=id('v',(R.graine)%D.mods.v.length),vc=col(VOLETS[R.volet]);
    if(lv>.18){boite(L,W,u0-lv-.012,u0-.012,v0,v1,.012,.085,vc,[3,mv,0,0]);boite(L,W,u1+.012,u1+lv+.012,v0,v1,.012,.085,vc,[3,mv,0,0]);}}
   if(balcon&&R.genre==='moderne'&&(k+R.graine)%2===0&&f>0){const a=Math.max(.05,u0-.4),b=Math.min(l-.05,u1+.4);boite(L,W,a,b,yf-.04,yf+.1,0,.75,clair(R.enduit,1.1));fer(L,W,a,b,yf+.1,yf+1.02,.73);boite(L,W,a,b,yf+1.02,yf+1.07,.68,.75,FER);}
   else if(porteF||R.fam===3)fer(L,W,u0-.04,u1+.04,v0,v0+.95,.09);}}}

/* ---------- matière ---------- */
let mat=null,U=null;
function matiere(){if(mat)return mat;
 /* préchargé avec les autres images (assets.js) : pas de mur noir au démarrage */
 const img=G.assets.img('habit'),tex=img?new T.Texture(img):new T.TextureLoader().load('assets/habit.jpg');tex.needsUpdate=!!img;tex.flipY=false;tex.anisotropy=4;tex.colorSpace=T.NoColorSpace;
 const uMod=MODS.map(v=>new T.Vector4(v[0]/S,v[1]/S,v[2]/S,v[3]/S)),uVol=VOLETS.map(h=>new T.Color(h));
 mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0});
 mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uHab:{value:tex},uMod:{value:uMod},uVol:{value:uVol},uNight:U.uNight,uLight:U.uLight,uAlt:U.uAlt});
  sh.vertexShader='attribute vec4 aA,aG,aS;varying vec4 vA,vG,vS;varying vec2 vT;varying vec3 vW;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvA=aA;vG=aG;vS=aS;vT=uv;vW=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=`uniform sampler2D uHab,uLight,uAlt;uniform vec4 uMod[${MODS.length}];uniform vec3 uVol[${VOLETS.length}];uniform float uNight;varying vec4 vA,vG,vS;varying vec2 vT;varying vec3 vW;
vec2 gx,gy;
vec3 prise(vec4 r,vec2 q,vec2 taille){ /* q dans l'élément (0..1, origine en bas), taille en mètres */
 vec2 dx=gx/taille*r.zw,dy=gy/taille*r.zw;float k=min(1.,.0045/max(max(length(dx),length(dy)),1e-6));
 return textureGrad(uHab,r.xy+vec2(q.x,1.-q.y)*r.zw,vec2(dx.x,-dx.y)*k,vec2(dy.x,-dy.y)*k).rgb;}
vec3 tuile(int i,vec2 m){vec4 r=uMod[i];vec2 dx=gx/4.*r.zw,dy=gy/4.*r.zw;float k=min(1.,.0045/max(max(length(dx),length(dy)),1e-6));
 vec3 c=textureGrad(uHab,r.xy+fract(m/4.)*r.zw,dx*k,dy*k).rgb;return pow(c*1.275,vec3(2.2));}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float dans(vec2 p,vec4 r,vec2 f){ /* r = x0,x1,y0,y1 ; f = largeur d'un pixel */
 vec2 a=clamp((p-r.xz)/f+.5,0.,1.),b=clamp((r.yw-p)/f+.5,0.,1.);return a.x*a.y*b.x*b.y;}
float hc(float k,float f,float g,float s){return mod(k*37.+f*91.+g*57.+s*23.,101.)/101.;}
`+sh.fragmentShader.replace('#include <color_fragment>',`
 float mode=floor(vA.x+.5),verre=0.,eclaire=0.;vec3 teinte=vColor,c;
 if(mode>=16.){ /* mur d'étages : les fenêtres sont dessinées ici */
  vec2 b=vec2(floor(vS.x+.5),floor(vS.y+.5))/20.;float nf=floor(vS.z+.5),dr=floor(vS.w/16.+.001),vol=floor(vS.w-dr*16.+.5);
  vec2 m=vT*b;gx=dFdx(m);gy=dFdy(m);vec2 px=max(abs(gx)+abs(gy),vec2(.004));
  vec2 cel=floor(vT),p=fract(vT)*b;float k=cel.x,f=cel.y,g=floor(vA.w+.5),im=floor(vA.y+.5),im2=floor(vA.z+.5);
  c=tuile(int(mode)-16+${ID.e|0},m)*teinte;
  /* salissures : coulures sous la corniche, mur plus sombre en bas */
  float haut=(nf-vT.y)*b.y;
  vec4 r=vec4(vG.x*b.x,vG.y*b.x,vG.z*b.y,vG.w*b.y);bool porte=false;
  if(im2<254.&&f<.5){im=im2;porte=true;r.z=.12;r.w=b.y-.4;}
  float volets=mod(dr,2.),roul=step(8.,dr);
  float clos=step(hc(k,f,g,1.),volets>.5?.16:roul>.5?.24:0.)*(porte?0.:1.);
  vec3 cadre=mix(lin(vec3(.83,.8,.73)),min(teinte*1.35,vec3(1.)),roul*.75+.1);
  float mc=dans(p,r+vec4(-.11,.11,0.,.14),px);
  /* appui et son ombre */
  float ap=dans(p,vec4(r.x-.15,r.y+.15,r.z-.1,r.z),px),om=dans(p,vec4(r.x-.13,r.y+.13,r.z-.22,r.z-.1),px);
  if(!porte){c*=1.-.32*om;}
  c=mix(c,cadre,mc);if(!porte)c=mix(c,cadre*1.08,ap);
  float dw=dans(p,r,px);
  if(dw>0.){vec2 t=r.yw-r.xz,q=clamp((p-r.xz)/t,.004,.996);vec3 w;
   if(clos>.5){int h=${ID.h|0}+int(mod(g+k*3.,roul>.5?2.:8.));if(roul>.5)h=${ID.h|0}+9;w=lin(prise(uMod[h],q,t))*(roul>.5?vec3(.75):uVol[int(vol)]*1.9);}
   else{w=lin(prise(uMod[int(im)],q,t));verre=1.;eclaire=step(hc(k,f,g,3.),.3);}
   /* embrasure : ombre portée en haut et à gauche */
   w*=1.-.5*smoothstep(.16,0.,r.w-p.y)-.28*smoothstep(.09,0.,p.x-r.x);
   c=mix(c,w,dw);verre*=dw;}
  /* volets ouverts de part et d'autre */
  if(volets>.5&&clos<.5&&!porte&&hc(k,f,g,2.)<.8){float lv=min((r.y-r.x)*.5,(b.x-(r.y-r.x))*.5-.03);
   if(lv>.18){float d1=dans(p,vec4(r.x-lv-.012,r.x-.012,r.z,r.w),px),d2=dans(p,vec4(r.y+.012,r.y+lv+.012,r.z,r.w),px);
    float omv=max(dans(p,vec4(r.x-lv-.07,r.x,r.z-.07,r.w-.05),px),dans(p,vec4(r.y,r.y+lv+.07,r.z-.07,r.w-.05),px));c*=1.-.3*omv*(1.-max(d1,d2));
    if(d1+d2>0.){vec2 q=vec2(d1>d2?(p.x-r.x+lv+.012)/lv:(p.x-r.y-.012)/lv,(p.y-r.z)/(r.w-r.z));
     vec3 w=lin(prise(uMod[${ID.v|0}+int(mod(g,${D.mods.v.length}.))],clamp(q,.004,.996),vec2(lv,r.w-r.z)))*uVol[int(vol)]*1.9;c=mix(c,w,max(d1,d2));verre*=1.-max(d1,d2);}}}
  /* corniche */
  if(mod(floor(dr/2.),2.)>.5){float co=clamp((.26-haut)/px.y+.5,0.,1.);c*=1.-.35*smoothstep(.5,.27,haut)*(1.-co);c=mix(c,cadre*(haut<.14?1.1:.9),co);}
 }else if(mode>3.5){ /* fer : barreaux et lisses */
  float bar=step(fract(vT.x),.2),lisse=max(step(.9,vT.y),max(step(vT.y,.07),step(.74,vT.y)*step(vT.y,.79)));if(max(bar,lisse)<.5)discard;c=teinte;
 }else if(mode>1.5){ /* élément photo : tel quel (2) ou reteinté (3) */
  vec2 t=uMod[int(vA.y+.5)].zw*vec2(${(S/96).toFixed(2)});vec2 m=vT*t;gx=dFdx(m);gy=dFdy(m);
  c=lin(prise(uMod[int(vA.y+.5)],clamp(vT,.004,.996),t));float lum=floor(vA.z+.5),gr=floor(vA.w+.5);
  if(mode>2.5)c*=teinte*1.9;else{c*=teinte;verre=lum<1.5?1.:0.; /* 0 fenêtre, 1 vitrine, 2 enseigne, 3 porte */
    eclaire=lum<.5?.8*step(mod(gr,7.),1.):lum<1.5?.5*step(mod(gr,5.),3.):lum<2.5?.55:0.;verre=lum>1.5&&lum<2.5?1.:verre;}
  c*=1.-.25*smoothstep(.86,1.,vT.y)*(mode<2.5?1.:0.);
 }else{ /* enduit, pierre, ou volume peint (1) */
  vec2 m=vT*4.;gx=dFdx(m);gy=dFdy(m);c=tuile(int(vA.y+.5),m)*teinte;
 }
 /* crasse au pied des murs */
 float sol=vW.y-texture2D(uAlt,(vW.xz/10.+.5)/161.).r;
 c*=.86+.14*smoothstep(0.,.9,sol);
 vec3 plein=c;diffuseColor.rgb=c*.74;`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.28,verre*.8);')
   .replace('#include <emissivemap_fragment>',`
 totalEmissiveRadiance+=plein*.2*(1.-uNight);
 totalEmissiveRadiance+=plein*uNight*(vec3(.05,.065,.12)+vec3(.2,.13,.08)*exp(-max(0.,sol)/11.));
 totalEmissiveRadiance+=plein*texture2D(uLight,vW.xz/1600.).rgb*uNight*2.4*(1.-smoothstep(1.5,7.5,sol));
 totalEmissiveRadiance+=eclaire*verre*uNight*(plein*1.5+vec3(.16,.1,.045))*vec3(1.1,.88,.6);`);};
 mat.customProgramCacheKey=()=>'habit';return G.render.suivre(mat,.7);}

/* ---------- scène ---------- */
let scene=null;const loin=[],stats={loin:0,pres:0};
function finir(sc,uniformes){if(!D)return;scene=sc;U=uniformes;
 for(const L of lots.values()){if(!L.p.length)continue;const m=new T.Mesh(L.geo(),matiere());m.matrixAutoUpdate=false;m.userData.ombre=false;m.castShadow=true;m.receiveShadow=true;stats.loin+=L.i.length/3;scene.add(m);loin.push(m);}
 lots.clear();}
const PORTEE={low:28,mid:44,high:68};
let tic=0,vu=null;
/* construit le relief des quartiers proches (un par appel, tout d'un coup au premier passage) et libère les autres */
function maj(x,z){if(!scene)return;const saut=!vu||Math.hypot(x-vu[0],z-vu[1])>30;if(!saut&&tic++%4)return;vu=[x,z];const R=PORTEE[G.qualite.niveau]||44;let pres=[];
 for(const c of cases.values()){const d=Math.hypot(Math.max(Math.abs(c.x-x)-CASE/2,0),Math.max(Math.abs(c.z-z)-CASE/2,0));
  if(c.m){if(d>R+25){scene.remove(c.m);c.m.geometry.dispose();stats.pres-=c.tris;c.m=null;}else c.m.visible=d<R+6;}
  else if(d<R)pres.push([d,c]);}
 pres.sort((a,b)=>a[0]-b[0]);
 /* un quartier à la fois pendant qu'on avance ; tout d'un coup seulement à l'arrivée quelque part */
 for(const[,c]of pres.slice(0,saut?24:1)){const L=new Lot();for(const m of c.murs)G.carte.poser(m.dy,()=>sculpter(L,m));if(!L.p.length)continue;
  c.m=new T.Mesh(L.geo(),matiere());c.m.matrixAutoUpdate=false;c.m.userData.ombre=false;c.m.castShadow=G.qualite.niveau==='high';c.m.receiveShadow=true;c.tris=L.i.length/3;stats.pres+=c.tris;scene.add(c.m);}
 }
return{recette,poser,finir,maj,stats,murs,get pret(){return!!D;}};
})();
