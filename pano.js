/* Façades photo : les vrais murs de Chambéry (assets/pano.js + assets/pano*.jpg, voir tools/pano/),
   avec leur relief (assets/pano_relief.js) : baies en retrait, encadrements, volets, balcons, corniches.
   La photo reste la texture de tout ; un maillage par page d'atlas et par carré de 200 m, pas d'appel de dessin de plus. */
'use strict';
G.pano=(()=>{
const T=THREE,D=G.PANO,cases=new Map(),lots=new Map(),mats=[];
const cle=(x,z)=>Math.round(x)+','+Math.round(z);
for(const p of(D?D.pans:[]))cases.set(cle(p[0],p[1]),p);
/* le pan de mur (ax,az)-(bx,bz) a-t-il sa photo ? */
function pan(ax,az,bx,bz){const x=(ax+bx)/2,z=(az+bz)/2;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const p=cases.get(cle(x+i,z+j));if(p&&Math.abs(p[0]-x)<.15&&Math.abs(p[1]-z)<.15)return p;}return null;}
/* hauteur vue sur les photos pour un bâtiment (anneaux de contour) ; 0 s'il n'en a pas */
function hauteur(anneaux){const h=[];for(const r of anneaux)for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,p=pan(r[i],r[i+1],r[j],r[j+1]);if(p)h.push(p[7]);}
 if(!h.length)return 0;h.sort((a,b)=>a-b);return h[h.length>>1];}

/* les pans photographiés d'un bâtiment */
function photos(anneaux){const L=[];for(const r of anneaux)for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,p=pan(r[i],r[i+1],r[j],r[j+1]);if(p)L.push(p);}return L;}
/* la travée à répéter sur les autres murs : celle de la façade photographiée, la plus proche des pans de ce bâtiment */
function travee(L){let m=null,d=1e9;for(const p of L)for(const t of G.PANO_TRAVEES||[])
 if(t[0]===p[2]&&Math.abs(t[2]-p[4])<1.5&&p[3]>t[5]-1.5&&p[5]<t[6]+1.5){const e=Math.abs((t[1]+t[3]-p[3]-p[5])/2)/Math.max(1,p[5]-p[3]);if(e<d){d=e;m={t,h:p[7]};}}
 return m;}
/* habille un mur sans photo en répétant la travée (le relief seulement là où on le voit de la rue) */
function habiller({t,h:H},ax,az,bx,bz,nx,nz,y0,h,relie){const len=Math.hypot(bx-ax,bz-az),ppm=(t[4]-t[2])/H,large=(t[3]-t[1])/ppm,n=Math.max(1,Math.round(len/large)),l=len/n;
 /* un mur plus étroit que la travée en prend un morceau, sans l'écraser */
 const droite=l<large*.75?t[1]+Math.max(4,l*ppm):t[3],q=[0,0,t[0],t[1],t[2],droite,t[4],H];
 for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n;poser(q,ax+(bx-ax)*u,az+(bz-az)*u,ax+(bx-ax)*v,az+(bz-az)*v,nx,nz,y0,h,!relie);}}

/* ---------- relief ---------- */
const relief=p=>(G.PANO_RELIEF||[]).find(f=>f[0]===p[2]&&f[2]===p[4]&&p[3]>f[1]-1.5&&p[5]<f[3]+1.5);
/* profondeur des baies (m) : fenêtre, baie nue, volets fermés, porte, vitrine, arcade */
const CREUX={f:.17,n:.17,h:.08,p:.24,s:.22,a:.36},FER=[.055,.06,.07];

/* un pan : repère local (px le long du mur en pixels d'atlas, py depuis le haut, d en mètres vers la rue) */
function atelier(L,p,ax,az,bx,bz,nx,nz,y0,h){
 const S=D.taille,X0=p[3],X1=p[5],H=p[6]-p[4],len=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/len,tz=(bz-az)/len,k=len/(X1-X0),o=.03;
 const Y=py=>h-py*h/H,PY=y=>(h-y)*H/h,DY=G.carte.dy(ax,az),bas=PY(y0);
 const N=[nx,0,nz],GA=[-tx,0,-tz],DR=[tx,0,tz],HAUT=[0,1,0],BAS=[0,-1,0];
 /* 4 sommets [px,py,d,u,v,teinte] dans le sens direct vu de face ; u<0 : couleur pleine */
 function face(P,n,rgb){const i=L.n.length/3;for(const[px,py,d,u,v,c]of P){const s=(px-X0)*k;
   L.p.push(ax+tx*s+nx*(o+d),Y(py)+DY,az+tz*s+nz*(o+d));L.n.push(n[0],n[1],n[2]);L.u.push(u,v);
   if(rgb)L.c.push(rgb[0],rgb[1],rgb[2]);else L.c.push(c,c,c);}
  L.i.push(i,i+1,i+2,i,i+2,i+3);}
 const U=px=>px/S,V=py=>1-(p[4]+py)/S,ua=px=>U(Math.max(X0+.5,Math.min(X1-.5,px))),va=py=>V(Math.max(.5,Math.min(H-.5,py)));
 return{S,X0,X1,H,k,Y,PY,bas,face,U,V,ua,va,N,GA,DR,HAUT,BAS,len,ppm:H/h};}

function sculpter(A,F,haut){
 const{X0,X1,H,k,face,ua,va,N,GA,DR,HAUT,BAS,ppm,bas}=A;
 const ox=F[1]; /* coin de la façade dans l'atlas */
 /* éléments en pixels d'atlas (x) et de façade (y), coupés au pan et à la partie visible du mur */
 const E=[];for(const e of F[5]){let[c,x0,y0,x1,y1,s]=e;x0+=ox;x1+=ox;
  if(c==='d'){if(x0<X0+2||x0>X1-2)continue;x1=x0;}
  else{x0=Math.max(x0,X0);x1=Math.min(x1,X1);if(x1-x0<3)continue;}
  if(y0>=bas-3)continue;y1=Math.min(y1,bas);E.push({c,x0,y0,x1,y1,s});}
 /* derrière les garde-corps, la photo est remplacée par le reflet de ce qui est au-dessus : les volets et portes descendent */
 const Z=E.filter(e=>e.c==='b'||e.c==='g').map(e=>({x0:e.x0,x1:e.x1,y0:e.y0,y1:e.y1,e}));
 for(const e of E)if(CREUX[e.c]||e.c==='v')for(const z of Z)
   if(e.x0<z.x1-3&&e.x1>z.x0+3&&e.y1>z.y0-10&&e.y1<z.y1&&e.y0<z.y0-12)e.y1=z.y1;
 const miroir=(px,py)=>{for(const z of Z)if(px>z.x0&&px<z.x1&&py>z.y0+.01&&py<z.y1-.01)return z;return null;};
 /* rectangle de photo plaqué à la profondeur d, coupé aux zones reflétées ; teinte en haut et en bas */
 function photo(x0,y0,x1,y1,d,c0,c1){if(x1-x0<.3||y1-y0<.3)return;
  const xs=[x0,x1],ys=[y0,y1];for(const z of Z){for(const v of[z.x0,z.x1])if(v>x0+.01&&v<x1-.01)xs.push(v);for(const v of[z.y0,z.y1])if(v>y0+.01&&v<y1-.01)ys.push(v);}
  xs.sort((a,b)=>a-b);ys.sort((a,b)=>a-b);const t=y=>c0+(c1-c0)*(y-y0)/(y1-y0);
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){const a=xs[i-1],b=xs[i],c=ys[j-1],e=ys[j];if(b-a<.05||e-c<.05)continue;
   const z=miroir((a+b)/2,(c+e)/2),w=y=>z?va(Math.max(0,2*z.y0-y)):va(y),u=px=>ua(px);
   face([[a,e,d,u(a),w(e),t(e)],[b,e,d,u(b),w(e),t(e)],[b,c,d,u(b),w(c),t(c)],[a,c,d,u(a),w(c),t(c)]],N);}}
 /* côtés d'une saillie ou d'un creux, entre les profondeurs d0<d1 ; texturés avec la bande de photo voisine */
 const m=6; /* largeur de bande, px */
 const cote=(x,y0,y1,d0,d1,vers,u0,u1,c)=>vers>0?
   face([[x,y1,d1,ua(u0),va(y1),c],[x,y1,d0,ua(u1),va(y1),c],[x,y0,d0,ua(u1),va(y0),c],[x,y0,d1,ua(u0),va(y0),c]],DR):
   face([[x,y1,d0,ua(u0),va(y1),c],[x,y1,d1,ua(u1),va(y1),c],[x,y0,d1,ua(u1),va(y0),c],[x,y0,d0,ua(u0),va(y0),c]],GA);
 const dessus=(x0,x1,y,d0,d1,v0,v1,c)=>face([[x0,y,d1,ua(x0),va(v0),c],[x1,y,d1,ua(x1),va(v0),c],[x1,y,d0,ua(x1),va(v1),c],[x0,y,d0,ua(x0),va(v1),c]],HAUT);
 const dessous=(x0,x1,y,d0,d1,v0,v1,c)=>face([[x0,y,d0,ua(x0),va(v0),c],[x1,y,d0,ua(x1),va(v0),c],[x1,y,d1,ua(x1),va(v1),c],[x0,y,d1,ua(x0),va(v1),c]],BAS);
 /* boîte saillante : devant en photo, quatre côtés */
 function boite(x0,y0,x1,y1,d0,d1,c){photo(x0,y0,x1,y1,d1,1,1);
  if(x0>X0+.5)cote(x0,y0,y1,d0,d1,-1,x0,x0+m,.68*c);if(x1<X1-.5)cote(x1,y0,y1,d0,d1,1,x1-m,x1,.68*c);
  if(A.Y(y0)<5)dessus(x0,x1,y0,d0,d1,y0,y0+m,1.04*c);dessous(x0,x1,y1,d0,d1,y1-m,y1,.48*c);}
 /* ombre de contact peinte sous une saillie */
 const ombre=(x0,x1,y,dy,force)=>{if(dy>1&&y<bas-2)photo(x0,y,x1,Math.min(bas,y+dy),.007,force,1);};

 /* trous dans le mur : les baies (avec leur encadrement) */
 const trous=[];
 for(const e of E){if(!CREUX[e.c])continue;
  const cadre=e.c==='f'||e.c==='h'?(e.s||5):e.c==='p'||e.c==='s'?3:0;
  e.o={x0:e.x0,x1:e.x1,y0:e.y0,y1:e.y1};
  e.x0=Math.max(X0,e.x0-cadre);e.x1=Math.min(X1,e.x1+cadre);e.y0=Math.max(0,e.y0-cadre);
  if(e.c==='f'||e.c==='h')e.y1=Math.min(bas,e.y1+Math.min(cadre,3));
  trous.push(e);}
 /* le mur, autour des trous */
 {const ys=[0,bas];for(const t of trous)ys.push(t.y0,t.y1);for(const z of Z)ys.push(z.y0,z.y1);
  const Ys=[...new Set(ys.filter(v=>v>=0&&v<=bas))].sort((a,b)=>a-b),ouverts=new Map(),fermer=q=>photo(q.x0,q.y0,q.x1,q.y1,0,1,1);
  for(let j=1;j<Ys.length;j++){const a=Ys[j-1],b=Ys[j],ym=(a+b)/2;if(b-a<.05)continue;
   const pris=trous.filter(t=>t.y0<ym&&t.y1>ym).sort((p,q)=>p.x0-q.x0),libres=[];let x=X0;
   for(const t of pris){if(t.x0>x+.05)libres.push([x,t.x0]);x=Math.max(x,t.x1);}if(X1>x+.05)libres.push([x,X1]);
   const vus=new Set();for(const[x0,x1]of libres){const c=x0.toFixed(1)+'/'+x1.toFixed(1),q=ouverts.get(c);vus.add(c);if(q&&Math.abs(q.y1-a)<.05)q.y1=b;else{if(q)fermer(q);ouverts.set(c,{x0,x1,y0:a,y1:b});}}
   for(const[c,q]of ouverts)if(!vus.has(c)){fermer(q);ouverts.delete(c);}}
  for(const q of ouverts.values())fermer(q);}

 for(const e of E){const{c,x0,y0,x1,y1,s}=e,w=x1-x0,ht=y1-y0;
  if(CREUX[c]&&c!=='a'){const o=e.o,r=CREUX[c],fd=c==='f'||c==='h'?.06:c==='n'?0:.035,bois=c==='h';
   /* encadrement : anneau en avant du mur */
   if(fd){photo(x0,y0,x1,o.y0,fd,1.03,1.03);photo(x0,o.y1,x1,y1,fd,1.03,1.03);photo(x0,o.y0,o.x0,o.y1,fd,1.03,1.03);photo(o.x1,o.y0,x1,o.y1,fd,1.03,1.03);
    if(x0>X0+.5)cote(x0,y0,y1,0,fd,-1,x0,x0+m,.66);if(x1<X1-.5)cote(x1,y0,y1,0,fd,1,x1-m,x1,.66);
    if(A.Y(y0)<5)dessus(x0,x1,y0,0,fd,y0,y0+3,1.05);dessous(x0,x1,y1,0,fd,y1-3,y1,.5);}
   /* tableaux, du fond à la face de l'encadrement */
   cote(o.x0,o.y0,o.y1,-r,fd,1,o.x0-m,o.x0,.55);cote(o.x1,o.y0,o.y1,-r,fd,-1,o.x1,o.x1+m,.68);
   dessous(o.x0,o.x1,o.y0,-r,fd,o.y0-m,o.y0,.42);dessus(o.x0,o.x1,o.y1,-r,fd,o.y1,o.y1+m,.88);
   /* le fond : vitrage ou vantail, assombri sous le linteau */
   photo(o.x0,o.y0,o.x1,o.y1,-r,bois?.75:.6,1);
   /* appui saillant sous les fenêtres */
   if((c==='f'||c==='h')&&y1<bas-6&&!miroir((x0+x1)/2,y1+2)){const a=Math.max(X0,x0-3),b=Math.min(X1,x1+3);boite(a,y1-1,b,y1+.14*ppm,0,.14,1.02);ombre(a,b,y1+.14*ppm,.2*ppm,.68);}}
  else if(c==='a'){ /* arcade creusée : cintre, voûte, fond en retrait */
   const r=CREUX.a,rise=Math.min(w/2,ht*.36),ys=y0+rise,n=6,X=i=>x0+w*i/n,C=i=>{const t=i/n*2-1;return ys-rise*Math.sqrt(Math.max(0,1-t*t));};
   for(let i=0;i<n;i++){const a=X(i),b=X(i+1),ca=C(i),cb=C(i+1),ma=(a+b)/2;
    /* écoinçon au nu du mur */
    face([[a,ca,0,ua(a),va(ca),1],[b,cb,0,ua(b),va(cb),1],[b,y0,0,ua(b),va(y0),1],[a,y0,0,ua(a),va(y0),1]],N);
    /* intrados */
    face([[a,ca,-r,ua(a),va(ca-m),.5],[b,cb,-r,ua(b),va(cb-m),.5],[b,cb,0,ua(b),va(cb),.62],[a,ca,0,ua(a),va(ca),.62]],BAS);
    /* fond */
    face([[a,y1,-r,ua(a),va(y1),1],[b,y1,-r,ua(b),va(y1),1],[b,cb,-r,ua(b),va(cb),.55],[a,ca,-r,ua(a),va(ca),.55]],N);
    /* archivolte : filet de pierre en saillie */
    const da=Math.min(7,rise*.3);face([[a,ca,.05,ua(a),va(ca),1.04],[b,cb,.05,ua(b),va(cb),1.04],[b,cb-da,.05,ua(b),va(cb-da),1.04],[a,ca-da,.05,ua(a),va(ca-da),1.04]],N);
    face([[a,ca-da,.05,ua(a),va(ca-da),1],[b,cb-da,.05,ua(b),va(cb-da),1],[b,cb-da,0,ua(b),va(cb-da-3),1],[a,ca-da,0,ua(a),va(ca-da-3),1]],HAUT);
    face([[a,ca,0,ua(a),va(ca),.5],[b,cb,0,ua(b),va(cb),.5],[b,cb,.05,ua(b),va(cb),.5],[a,ca,.05,ua(a),va(ca),.5]],BAS);}
   cote(x0,ys,y1,-r,0,1,x0-m,x0,.55);cote(x1,ys,y1,-r,0,-1,x1,x1+m,.7);dessus(x0,x1,y1,-r,0,y1,y1+m,.85);}
  else if(c==='v'){boite(x0,y0,x1,y1,0,.085,1);}
  else if(c==='c'){const dp=(s||12)/100,trou=trous.filter(t=>t.y0<y1-1&&t.y1>y0+1).sort((p,q)=>p.x0-q.x0);let x=x0;const bouts=[];
   for(const t of trou){if(t.x0>x+2&&t.x0<x1)bouts.push([x,t.x0]);x=Math.max(x,t.x1);}if(x1>x+2)bouts.push([x,x1]);
   for(const[a,b]of bouts){boite(a,y0,b,y1,0,dp,1);ombre(a,b,y1,Math.min(.5,dp*1.5)*ppm,.62);}}
  else if(c==='e'){boite(x0,y0,x1,y1,0,.07,1);ombre(x0,x1,y1,.15*ppm,.7);}
  else if(c==='d'){const a=x0-1.6,b=x0+1.6;photo(a,y0,b,y1,.11,1.08,1.08);cote(a,y0,y1,.02,.11,-1,a,b,.6);cote(b,y0,y1,.02,.11,1,a,b,.75);}
  else if(c==='m'){const dp=A.Y(y1)<2.5?.38:.62,lb=Math.min(.16*ppm,ht*.4),yb=y1-lb;
   /* toile inclinée, retombée, dessous et joues */
   face([[x0,yb,dp,ua(x0),va(yb),1.02],[x1,yb,dp,ua(x1),va(yb),1.02],[x1,y0,.04,ua(x1),va(y0),1.08],[x0,y0,.04,ua(x0),va(y0),1.08]],[N[0]*.6,.8,N[2]*.6]);
   photo(x0,yb,x1,y1,dp,.95,.95);
   face([[x0,y1,.02,ua(x0),va(y1),.35],[x1,y1,.02,ua(x1),va(y1),.35],[x1,y1,dp,ua(x1),va(y1),.55],[x0,y1,dp,ua(x0),va(y1),.55]],BAS);
   for(const[x,v]of[[x0,-1],[x1,1]]){const q=[[x,y1,.02],[x,y1,dp],[x,yb,dp],[x,y0,.04]];if(v>0)q.reverse();face(q.map(([px,py,d])=>[px,py,d,ua(px),va(py),.6]),v>0?DR:GA);}
   ombre(x0,x1,y1,.4*ppm,.55);}
  else if(c==='t'){const dp=.46; /* sous-face de l'avant-toit : la photo en pente, du mur vers le bord */
   face([[x0,y1,0,ua(x0),va(y1),1],[x1,y1,0,ua(x1),va(y1),1],[x1,y0,dp,ua(x1),va(y0),1],[x0,y0,dp,ua(x0),va(y0),1]],[N[0]*.7,-.7,N[2]*.7]);
   dessus(x0,x1,y0,0,dp,y0,y0+m,.9);
   for(const[x,v]of[[x0,-1],[x1,1]]){if(v<0?x0<=X0+.5:x1>=X1-.5)continue;const q=[[x,y1,0],[x,y0,dp],[x,y0,0],[x,y0,0]];if(v>0)q.reverse();face(q.map(([px,py,d])=>[px,py,d,ua(px),va(py),.6]),v>0?DR:GA);}
   ombre(x0,x1,y1,.35*ppm,.7);}
  else if(c==='b'&&s)balconRond(A,e);
  else if(c==='b'||c==='g')gardeCorps(A,e);
 }
}

/* balcon (dalle + garde-corps en fer) ou simple garde-corps de fenêtre */
function gardeCorps(A,{c,x0,y0,x1,y1}){
 const{k,face,ua,va,N,GA,DR,HAUT,BAS,ppm,Y}=A,plein=c==='b',prof=!plein?.11:Y(y1)<2.7?.36:.58,
  yf=plein?y1-.05*ppm:y1,yr=Math.min(y0+.06*ppm,yf-.8*ppm),e=.015/k,nul=[-1,-1];
 const q=(P,n)=>face(P.map(([px,py,d])=>[px,py,d,nul[0],nul[1],1]),n,FER);
 const barre=(px,a,b,d)=>q([[px-e,b,d],[px+e,b,d],[px+e,a,d],[px-e,a,d]],N);
 const lisse=(y,ep,d)=>{const h=ep*ppm;q([[x0,y+h,d],[x1,y+h,d],[x1,y,d],[x0,y,d]],N);if(Y(y)<5)q([[x0,y,d],[x1,y,d],[x1,y,d-.04],[x0,y,d-.04]],HAUT);q([[x0,y+h,d-.04],[x1,y+h,d-.04],[x1,y+h,d],[x0,y+h,d]],BAS);
  };
 const d=prof-.025,n=Math.max(3,Math.round((x1-x0)*k/.17));
 lisse(yr,.055,d);lisse(yr+.16*ppm,.025,d);lisse(yf-.1*ppm,.03,d);
 for(let i=0;i<=n;i++)barre(x0+e+(x1-x0-2*e)*i/n,yr,yf,d-.012);
 /* retours sur les côtés */
 for(const[x,v]of[[x0+e,-1],[x1-e,1]]){const nn=v>0?DR:GA,m=Math.max(1,Math.round(prof/.16));
  for(const[y,h]of[[yr,.055*ppm],[yf-.1*ppm,.03*ppm]]){q([[x,y+h,0],[x,y+h,d],[x,y,d],[x,y,0]],GA);q([[x,y+h,d],[x,y+h,0],[x,y,0],[x,y,d]],DR);}
  if(plein)for(let i=1;i<m;i++){const dd=d*i/m,f=.014;q(v>0?[[x,yf,dd+f],[x,yf,dd-f],[x,yr,dd-f],[x,yr,dd+f]]:[[x,yf,dd-f],[x,yf,dd+f],[x,yr,dd+f],[x,yr,dd-f]],nn);}}
 if(!plein)return;
 /* la dalle : chant en photo, dessous sombre, deux consoles */
 const yb=yf+.16*ppm,s=(px,py,dd,v,t)=>[px,py,dd,ua(px),va(v),t];
 face([s(x0,yb,prof,y1+5,1.05),s(x1,yb,prof,y1+5,1.05),s(x1,yf,prof,y1-1,1.05),s(x0,yf,prof,y1-1,1.05)],N);
 face([s(x0,yf,prof,y1-1,1),s(x1,yf,prof,y1-1,1),s(x1,yf,0,y1+5,1),s(x0,yf,0,y1+5,1)],HAUT);
 face([s(x0,yb,0,y1+2,.5),s(x1,yb,0,y1+2,.5),s(x1,yb,prof,y1+8,.62),s(x0,yb,prof,y1+8,.62)],BAS);
 face([s(x0,yb,0,y1+5,.7),s(x0,yb,prof,y1+5,.7),s(x0,yf,prof,y1,.7),s(x0,yf,0,y1,.7)],GA);
 face([s(x1,yb,prof,y1+5,.7),s(x1,yb,0,y1+5,.7),s(x1,yf,0,y1,.7),s(x1,yf,prof,y1,.7)],DR);
 for(const x of[x0+.22/k,x1-.22/k]){const a=x-.05/k,b=x+.05/k,yc=yb+.3*ppm,p=prof*.75;
  face([s(a,yc,.03,y1+12,.8),s(b,yc,.03,y1+12,.8),s(b,yb,p,y1+2,.95),s(a,yb,p,y1+2,.95)],[N[0]*.7,-.7,N[2]*.7]);
  face([s(a,yc,0,y1+12,.6),s(a,yc,.03,y1+12,.6),s(a,yb,p,y1+2,.6),s(a,yb,0,y1+2,.6)],GA);
  face([s(b,yc,.03,y1+12,.7),s(b,yc,0,y1+12,.7),s(b,yb,0,y1+2,.7),s(b,yb,p,y1+2,.7)],DR);}
}

/* balcon arrondi (1930) : dalle et garde-corps en fer qui suivent une demi-ellipse */
function balconRond(A,{x0,y0,x1,y1}){
 const{k,face,ua,va,N,HAUT,BAS,ppm,Y}=A,n=8,yf=y1-.05*ppm,yr=Math.min(y0+.06*ppm,yf-.8*ppm),yb=yf+.16*ppm,
  prof=Math.min(Y(y1)<2.7?.36:.55,(x1-x0)*k*.45),e=.014/k,nul=(P,nn)=>face(P.map(([px,py,d])=>[px,py,d,-1,-1,1]),nn,FER);
 const pts=[];for(let i=0;i<=n;i++){const a=Math.PI*(1-i/n);pts.push([(x0+x1)/2+Math.cos(a)*(x1-x0)/2,Math.sin(a)*prof]);}
 const nor=(a,b)=>{const u=(b[0]-a[0])*k,v=b[1]-a[1],l=Math.hypot(u,v)||1;return[N[0]*u/l-A.DR[0]*v/l,0,N[2]*u/l-A.DR[2]*v/l];};
 for(let i=0;i<n;i++){const[a,da]=pts[i],[b,db]=pts[i+1],m=nor(pts[i],pts[i+1]),s=(px,py,d,v,t)=>[px,py,d,ua(px),va(v),t];
  face([s(a,yb,da,y1+5,1.05),s(b,yb,db,y1+5,1.05),s(b,yf,db,y1-1,1.05),s(a,yf,da,y1-1,1.05)],m);
  face([s(a,yf,da,y1-1,1),s(b,yf,db,y1-1,1),s(b,yf,0,y1+5,1),s(a,yf,0,y1+5,1)],HAUT);
  face([s(a,yb,0,y1+2,.5),s(b,yb,0,y1+2,.5),s(b,yb,db,y1+8,.62),s(a,yb,da,y1+8,.62)],BAS);
  for(const[y,h]of[[yr,.055*ppm],[yf-.1*ppm,.03*ppm]]){const r=d=>Math.max(0,d-.025);
   nul([[a,y+h,r(da)],[b,y+h,r(db)],[b,y,r(db)],[a,y,r(da)]],m);if(Y(y)<5)nul([[a,y,r(da)],[b,y,r(db)],[b,y,r(db)-.035],[a,y,r(da)-.035]],HAUT);nul([[a,y+h,r(da)-.035],[b,y+h,r(db)-.035],[b,y+h,r(db)],[a,y+h,r(da)]],BAS);}
  /* barreaux */
  const q=Math.max(2,Math.round(Math.hypot((b-a)*k,db-da)/.15));for(let j=0;j<q;j++){const t=(j+.5)/q,px=a+(b-a)*t,d=Math.max(0,da+(db-da)*t-.035);nul([[px-e,yf,d],[px+e,yf,d],[px+e,yr,d],[px-e,yr,d]],m);}}
}

/* pose le pan : de la hauteur y0 à h, le haut de la photo au sommet du mur */
function poser(p,ax,az,bx,bz,nx,nz,y0,h,plat){if(h-y0<.3)return;const key=p[2]+':'+Math.floor(ax/200)+','+Math.floor(az/200);
 let L=lots.get(key);if(!L)lots.set(key,L={page:p[2],p:[],n:[],u:[],c:[],i:[]});
 const A=atelier(L,p,ax,az,bx,bz,nx,nz,y0,h),F=!plat&&relief(p);
 if(F){sculpter(A,F,h);return;}
 const{X0,X1,U,V,N}=A,b=A.bas;
 A.face([[X0,b,0,U(X0),V(b),1],[X1,b,0,U(X1),V(b),1],[X1,0,0,U(X1),V(0),1],[X0,0,0,U(X0),V(0),1]],N);}

/* mémoire : une page d'atlas n'est entière en mémoire graphique que près de ses façades ; loin, une copie en 256 px */
const PAGES=[],PRES=260,LOIN=340;
function texture(img){const t=new T.Texture(img);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;return t;}
function page(n){if(PAGES[n])return PAGES[n];
 const P=PAGES[n]={ou:D.pans.filter(q=>q[2]===n).map(q=>[q[0],q[1]]),img:null,petite:null,grande:null,pres:false};
 const vide=document.createElement('canvas');vide.width=vide.height=4;const c=vide.getContext('2d');c.fillStyle='#b9ad9c';c.fillRect(0,0,4,4);P.petite=texture(vide);
 new T.ImageLoader().load('assets/pano'+n+'.jpg',img=>{P.img=img;const c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d').drawImage(img,0,0,256,256);
  P.petite.dispose();P.petite=texture(c);poserTexture(n);});
 return P;}
function poserTexture(n){const P=PAGES[n],m=mats[n];if(!m)return;
 if(P.pres&&P.img&&!P.grande)P.grande=texture(P.img);
 if(!P.pres&&P.grande){P.grande.dispose();P.grande=null;}
 m.map=m.bumpMap=P.grande||P.petite;}
let tic=0;
function maj(x,z){if(tic++%20)return;PAGES.forEach((P,n)=>{let d=1e9;for(const[px,pz]of P.ou)d=Math.min(d,Math.hypot(px-x,pz-z));
  const pres=P.pres?d<LOIN:d<PRES;if(pres!==P.pres){P.pres=pres;poserTexture(n);}});}

function matiere(page_){if(mats[page_])return mats[page_];
 const t=page(page_).petite;
 /* bumpMap : la luminance de la photo donne un grain de relief (joints, lames des volets, moulures) */
 const m=new T.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:1.6,roughness:.93,metalness:0,vertexColors:true});
 /* la photo porte déjà sa lumière : on la laisse un peu parler d'elle-même, surtout à l'ombre ;
    les sommets portent l'ombrage des creux (tableaux, sous-faces) ; u<0 : fer peint, sans photo */
 m.onBeforeCompile=sh=>{sh.uniforms.uNight=G.render.U.uNight;
  sh.fragmentShader='uniform float uNight;\n'+sh.fragmentShader
   .replace('#include <map_fragment>','#ifdef USE_MAP\nif(vMapUv.x>=0.)diffuseColor*=texture2D(map,vMapUv);\n#endif')
   .replace('#include <color_fragment>','#include <color_fragment>\nvec3 photo=diffuseColor.rgb;diffuseColor.rgb*=.64;')
   .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=photo*(.31*(1.-uNight)+vec3(.035,.045,.08)*uNight);');};
 m.customProgramCacheKey=()=>'pano';G.render.suivre(m,.7);return mats[page_]=m;}
const meshes=[];
function finir(scene){for(const L of lots.values()){const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(L.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(L.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(L.u,2));g.setAttribute('color',new T.Float32BufferAttribute(L.c,3));g.setIndex(L.i);g.computeBoundingSphere();
  const m=new T.Mesh(g,matiere(L.page));m.matrixAutoUpdate=false;m.userData.ombre=false;/* réglé ici : le relief porte et reçoit les ombres du soleil */m.castShadow=true;m.receiveShadow=true;scene.add(m);meshes.push(m);}
 lots.clear();}
return{pan,photos,travee,habiller,hauteur,poser,finir,meshes,maj,pages:PAGES};
})();
