/* Les franchissements en images clés : muret sauté, mur passé avec les mains, mur haut escaladé.
   Chaque mouvement est une suite de poses (élan, appel, pose des mains, passage des jambes, réception, amorti, reprise)
   reliées par des courbes ; le bassin, la colonne, la tête, les pieds et les mains sont placés par rapport à l'obstacle
   (jambes et bras par IK, genoux et coudes orientables). mouvement.js décide quand ; ici on dit comment.
   Repère d'un mouvement : d = avancée depuis le départ, y = hauteur au-dessus du sol de départ, l = côté (x local). */
'use strict';
G.franchir=(()=>{
const T=THREE,CHEV=.085;

/* ---------- courbes : cubique monotone (un pied posé reste posé : pas de dépassement entre deux valeurs égales) ---------- */
function courbe(p,libre){const n=p.length,m=new Array(n).fill(0),s=[];
 for(let i=0;i<n-1;i++)s.push((p[i+1][1]-p[i][1])/Math.max(1e-4,p[i+1][0]-p[i][0]));
 for(let i=1;i<n-1;i++)m[i]=s[i-1]*s[i]<=0?0:(s[i-1]+s[i])/2;
 /* l'avancée garde de l'élan au départ et à l'arrivée */
 if(libre&&n>1){m[0]=s[0];m[n-1]=s[n-2];}
 for(let i=0;i<n-1;i++){if(!s[i]){m[i]=m[i+1]=0;continue;}const a=m[i]/s[i],b=m[i+1]/s[i],q=a*a+b*b;if(q>9){const t=3/Math.sqrt(q);m[i]=t*a*s[i];m[i+1]=t*b*s[i];}}
 return t=>{if(t<=p[0][0])return p[0][1];if(t>=p[n-1][0])return p[n-1][1];let i=0;while(t>p[i+1][0])i++;const h=p[i+1][0]-p[i][0],u=(t-p[i][0])/h,u2=u*u,u3=u2*u;
  return p[i][1]*(2*u3-3*u2+1)+m[i]*h*(u3-2*u2+u)+p[i+1][1]*(-2*u3+3*u2)+m[i+1]*h*(u3-u2);};}
/* images clés [[temps,{canal:valeur}]] -> une courbe par canal */
function pistes(cles){const c={};for(const[t,o]of cles)for(const k in o)(c[k]||(c[k]=[])).push([t,o[k]]);
 const r={};for(const k in c)r[k]=courbe(c[k],k==='d'||k==='R');return{r,dur:cles[cles.length-1][0]};}
const val=(P,k,t,def)=>P.r[k]?P.r[k](t):def||0;

/* un membre en une ligne : pied [d,y,l,pointe], main [d,y,l,poids], bras libre [épaule, écart, coude] */
const F=(i,d,y,l,t)=>({['f'+i+'d']:d,['f'+i+'y']:y,['f'+i+'l']:l,['f'+i+'t']:t||0});
const M=(i,d,y,l,w)=>({['h'+i+'d']:d,['h'+i+'y']:y,['h'+i+'l']:l,['h'+i+'w']:w===undefined?1:w});
const A=(i,x,z,e)=>({['a'+i+'x']:x,['a'+i+'z']:z,['a'+i+'e']:e,['h'+i+'w']:0});
const K=(t,...o)=>[t,Object.assign({},...o)];
/* tronc : avancée et hauteur du bassin, inclinaison du corps (r) et de la poitrine (c), tête (n) */
const C=(d,ph,pl,rx,ry,rz,cx,cy,cz,hx,hy)=>({d,ph,pl,rx,ry,rz,cx,cy,cz,hx,hy});

/* ---------- 1. muret : saut enjambé (course, appel sur une jambe, l'autre passe tendue, réception, amorti, reprise) ---------- */
function saut(e){const{f,b,H,D,J}=e,T0=Math.max(0,f-.62),W=.11,sol=CHEV,haut=H+.2,mid=(f+b)/2,L=Math.min(D-.08,b+.5);
 return pistes([
 K(0,   C(0,J-.03,0,.08,0,0,.02,0,0,0,0),F(0,0,sol,-W),F(1,0,sol,W),A(0,.15,.12,-.5),A(1,-.15,.12,-.5),{R:0,Y:0}),
 /* élan : un dernier grand pas */
 K(.1,  C(T0*.55,J-.08,0,.16,.08,0,.06,.06,0,-.05,0),F(0,T0*.9,sol+.14,-W,.2),F(1,T0*.2,sol,W,.25),A(0,.55,.16,-.8),A(1,-.5,.14,-.9),{R:T0*.55,Y:0}),
 /* appel : le pied d'appui se pose, le bassin s'abaisse, les bras reculent */
 K(.2,  C(T0+.08,J-.15,0,.22,0,0,.12,0,0,-.1,0),F(0,T0+.12,sol,-W,-.2),F(1,T0-.22,sol+.3,W,.7),A(0,.75,.22,-.55),A(1,.6,.22,-.6),{R:T0+.08,Y:0}),
 /* impulsion : poussée sur la pointe, genou opposé lancé haut, bras qui montent */
 K(.31, C(Math.max(T0+.26,f-.3),J+.05,0,.14,-.1,0,.08,-.08,0,0,0),F(0,T0+.12,sol+.07,-W,.9),F(1,f-.16,haut+.02,W,-.1),A(0,-.85,.28,-.9),A(1,-.2,.4,-1),{R:Math.max(T0+.26,f-.3),Y:0}),
 /* envol : jambe avant tendue au-dessus, jambe d'appel repliée sur le côté */
 K(.43, C(mid-.14,H+.68,0,.36,-.2,.04,.16,-.14,0,-.22,.12),F(0,f-.38,H*.7+.16,-W-.18,.6),F(1,b+.16,H+.34,W,-.3),A(0,-1.6,.34,-.5),A(1,.35,.8,-.4),{R:mid-.14,Y:0}),
 K(.54, C(b+.05,Math.max(H+.64,J-.02),-.02,.4,.16,.1,.14,.1,0,-.24,-.08),F(0,mid-.14,H+.34,-W-.3,.5),F(1,b+.5,H*.5+.22,W,-.2),A(0,-1.15,.55,-.6),A(1,.5,.85,-.45),{R:b+.02,Y:0}),
 /* réception sur la jambe avant, la jambe arrière suit */
 K(.66, C(b+.27,J-.08,0,.24,.1,0,.1,.04,0,-.1,0),F(0,b+.14,H*.6+.22,-W-.14,.7),F(1,L,sol,W,.1),A(0,-.55,.55,-.8),A(1,-.2,.7,-.6),{R:b+.27,Y:e.Y1*.6}),
 /* amorti : genoux fléchis, buste en avant, bras devant */
 K(.79, C(Math.min(D-.12,b+.46),J-.27,0,.42,0,0,.2,0,0,-.35,0),F(0,Math.min(D-.06,b+.46),sol+.2,-W-.04,.5),F(1,L,sol,W,0),A(0,-.85,.3,-.9),A(1,-.7,.3,-1),{R:Math.min(D-.12,b+.46),Y:e.Y1}),
 /* reprise : le second pied se pose devant, on repart */
 K(.92, C(D-.08,J-.12,0,.2,0,0,.08,0,0,-.08,0),F(0,D+.16,sol,-W,-.2),F(1,L,sol+.02,W,.6),A(0,.2,.14,-.6),A(1,-.55,.14,-.8),{R:D-.08,Y:e.Y1}),
 K(1.04,C(D,J-.04,0,.08,0,0,.02,0,0,0,0),F(0,D+.12,sol,-W),F(1,D-.1,sol,W,.1),A(0,.08,.1,-.35),A(1,-.1,.1,-.35),{R:D,Y:e.Y1}),
 ]);}

/* ---------- 2. mur moyen : passement d'une main (élan, appel, pose de la main, hanches qui montent, jambes de côté, réception) ----------
   s = côté de la main d'appui ; les jambes passent de l'autre côté (o = -s) */
function passe(e){const{f,b,H,D,J,s}=e,o=-s,i=s>0?1:0,j=1-i,T0=Math.max(0,f-.55),sol=CHEV,mid=(f+b)/2,main=f+Math.min(.1,(b-f)/2),mh=H+.09,W=.11;
 const Pm=(d,y,l,w)=>M(i,d,y,l,w),Pf=(k,d,y,l,t)=>F(k,d,y,l,t),G2=(a,c)=>({['g'+i]:a,['g'+j]:c});
 return pistes([
 K(0,   C(0,J-.03,0,.08,0,0,.02,0,0,0,0),Pf(i,0,sol,s*W),Pf(j,0,sol,o*W),A(0,.1,.12,-.5),A(1,-.1,.12,-.5),Pm(f-.2,H+.3,s*.3,0),G2(0,0),{R:0,Y:0}),
 K(.14, C(T0*.6,J-.1,0,.2,0,0,.08,0,0,-.08,0),Pf(i,T0*.9,sol+.15,s*W,.2),Pf(j,T0*.25,sol,o*W,.3),A(0,.35,.18,-.8),A(1,.25,.18,-.8),{R:T0*.6,Y:0}),
 /* appel : les deux jambes chargent, la main cherche le mur par le haut */
 K(.3,  C(T0+.02,J-.22,o*.02,.38,s*.1,0,.16,0,0,-.35,0),Pf(i,T0+.08,sol,s*W,-.2),Pf(j,T0-.08,sol,o*.14,.1),A(i,-.5,.5,-1.7),A(j,.6,.3,-.6),Pm(f-.16,H+.42,s*.34,.5),G2(.1,.25),{R:T0+.02,Y:0}),
 /* la main arrive par-dessus l'arête, jamais à travers */
 K(.37, Pm(f-.04,H+.26,s*.32),A(j,-.5,.8,-2)),
 /* la main se pose à plat, le buste se penche sur elle, la jambe extérieure s'écarte : le bassin reste bas */
 K(.43, C(f-.36,H-.12,o*.05,.5,s*.1,o*.22,.16,0,o*.1,-.4,s*.08),Pf(i,T0+.16,sol+.08,s*W,.85),Pf(j,f-.5,H*.98,o*.52,.2),Pm(main,mh,s*.3),A(j,-1.25,.85,-.9),G2(.2,.9),{R:f-.34,Y:0}),
 /* les hanches rasent le dessus du mur, le poids sur le bras, les jambes passent ensemble sur le côté */
 K(.55, C(f-.1,H+.17,o*.14,.55,s*.14,o*.55,.1,s*.08,s*.16,-.3,s*.1),Pf(i,f-.46,H*.76,o*.24,.7),Pf(j,f+.06,H+.36,o*.66,.1),Pm(main,mh,s*.31),A(j,-.9,.75,-.4),G2(.7,1.3),{R:f-.14,Y:0}),
 K(.61, Pf(i,f-.2,H+.28,o*.46,.4)),
 K(.66, C(mid+.02,H+.23,o*.18,.45,s*.12,o*.66,.08,s*.08,s*.2,-.2,s*.1),Pf(i,f+.16,H+.2,o*.52,.15),Pf(j,b+.42,H+.2,o*.64,0),Pm(main,mh,s*.31),A(j,-.7,.85,-.35),G2(1.5,1),{R:mid,Y:0}),
 /* la main pousse, les jambes descendent de l'autre côté */
 K(.78, C(b+.2,H+.08,o*.12,.3,0,o*.4,.05,0,s*.1,-.15,0),Pf(i,b+.26,H*.6+.12,o*.38,.2),Pf(j,b+.58,H*.3+.12,o*.3,.1),Pm(main,mh,s*.31),A(j,-.7,.7,-.4),G2(1,.4),{R:b+.2,Y:e.Y1*.3}),
 K(.9,  C(b+.38,J-.06,o*.03,.24,0,o*.12,.1,0,0,-.18,0),Pf(i,b+.42,H*.2+.12,o*.16,.15),Pf(j,b+.56,sol,o*.13,0),Pm(main,mh,s*.31,0),A(i,-.5,.65,-.5),A(j,-.7,.4,-.8),G2(.3,.1),{R:b+.38,Y:e.Y1}),
 /* amorti puis reprise */
 K(1.02,C(Math.min(D-.1,b+.5),J-.3,0,.46,0,0,.2,0,0,-.38,0),Pf(i,Math.min(D-.04,b+.56),sol+.18,s*W,.4),Pf(j,b+.56,sol,o*.13,0),A(0,-.85,.3,-.9),A(1,-.85,.3,-.9),G2(0,0),{R:Math.min(D-.1,b+.5),Y:e.Y1}),
 K(1.16,C(D-.08,J-.13,0,.2,0,0,.08,0,0,-.08,0),Pf(i,D+.12,sol,s*W,-.15),Pf(j,b+.56,sol+.02,o*.12,.5),A(0,-.2,.16,-.6),A(1,.15,.16,-.6),{R:D-.08,Y:e.Y1}),
 K(1.3, C(D,J-.04,0,.08,0,0,.02,0,0,0,0),Pf(i,D+.08,sol,s*W),Pf(j,D-.08,sol,o*W),A(0,.06,.1,-.3),A(1,-.06,.1,-.3),{R:D,Y:e.Y1}),
 ]);}

/* ---------- 3. mur haut : escalade (élan, appel, saisie de l'arête, pieds au mur, traction, rétablissement, genou, debout, saut de l'autre côté) ---------- */
function escalade(e){const{f,b,H,D,J,reste,Y1}=e,sol=CHEV,W=.12,
 P1=Math.max(J+.08,H-.94),pres=Math.max(0,f-.5),ed=f+Math.min(.06,(b-f)/2),
 mains=(w,y,d)=>Object.assign(M(0,d===undefined?f-.02:d,y===undefined?H+.07:y,-.23,w),M(1,d===undefined?f-.02:d,y===undefined?H+.07:y,.23,w)),
 coudes=(k)=>({c0:k,c1:k}),genoux=(a,c)=>({g0:a,g1:c}),
 sur=f+Math.min((b-f)*.5,.22),
 l=[
 K(0,   C(0,J-.03,0,.06,0,0,.02,0,0,0,0),F(0,0,sol,-W),F(1,0,sol,W),A(0,.1,.12,-.4),A(1,-.1,.12,-.4),mains(0),coudes(0),genoux(0,0),{R:0,Y:0}),
 /* élan */
 K(.18, C(pres*.65,J-.09,0,.18,0,0,.08,0,0,-.2,0),F(0,pres*.95,sol+.14,-W,.2),F(1,pres*.25,sol,W,.3),A(0,.5,.16,-.8),A(1,-.45,.16,-.8),{R:pres*.65,Y:0}),
 /* appel : bien plié, bras en arrière, regard sur l'arête */
 K(.34, C(pres,J-.3,0,.34,0,0,.14,0,0,-.55,0),F(0,pres+.04,sol,-W-.02),F(1,pres-.04,sol,W+.02),A(0,.95,.25,-.6),A(1,.95,.25,-.6),genoux(.15,.15),{R:pres,Y:0}),
 /* les bras montent repliés, au plus près du corps (le mur est juste devant) */
 K(.41, A(0,-.7,.3,-2.1),A(1,-.7,.3,-2.1)),
 /* impulsion : extension complète, bras lancés vers le haut */
 K(.48, C(f-.44,J+.1,0,.06,0,0,-.04,0,0,-.6,0),F(0,pres+.04,sol+.09,-W,.85),F(1,pres,sol+.09,W,.85),A(0,-2.5,.2,-.3),A(1,-2.5,.2,-.3),mains(.35),{R:f-.42,Y:0}),
 /* les mains saisissent l'arête, le corps arrive contre le mur */
 K(.64, C(f-.37,P1,0,.08,0,0,.04,0,0,-.55,0),F(0,f-.24,Math.max(sol+.12,P1-.86),-W,.3),F(1,f-.2,Math.max(sol+.16,P1-.74),W,.2),mains(1),coudes(.3),genoux(.35,.35),{R:f-.36,Y:0}),
 /* on encaisse : suspendu, pieds en appui sur la façade */
 K(.84, C(f-.42,P1-.08,0,.16,0,0,.08,0,0,-.4,0),F(0,f-.14,Math.max(sol+.05,P1-.82),-W-.04,-.35),F(1,f-.13,Math.max(sol+.25,P1-.52),W+.04,-.35),mains(1),coudes(.45),genoux(.7,.75),{R:f-.4,Y:0}),
 /* un pied monte, puis l'autre : on marche sur le mur en tirant */
 K(1.04,C(f-.44,P1+.14,.03,.18,.06,-.04,.1,0,0,-.45,.08),F(0,f-.13,Math.max(sol+.4,P1-.5),-W-.08,-.3),F(1,f-.13,Math.max(sol+.25,P1-.52),W+.04,-.3),mains(1),coudes(.7),genoux(.9,.6),{R:f-.4,Y:Math.max(0,P1+.14-J)*.5}),
 K(1.24,C(f-.42,Math.max(P1+.1,H-.42),-.03,.2,-.06,.04,.12,0,0,-.4,-.08),F(0,f-.13,Math.max(sol+.4,P1-.5),-W-.08,-.3),F(1,f-.13,Math.max(sol+.7,H-.86),W+.08,-.25),mains(1),coudes(.85),genoux(.65,1),{R:f-.38,Y:Math.max(0,H-1.6)*.75}),
 /* la poitrine passe l'arête : les coudes se mettent au-dessus des mains */
 K(1.44,C(f-.37,H-.04,0,.42,0,0,.24,0,0,-.35,0),F(0,f-.16,Math.max(sol+.5,H-.92),-W-.08,-.1),F(1,f-.15,Math.max(sol+.8,H-.62),W+.1,-.1),mains(1,H+.08,ed),coudes(.95),genoux(.8,.9),{R:f-.32,Y:Math.max(0,H-1.2)}),
 /* rétablissement : les bras poussent */
 K(1.64,C(f-.27,H+.3,.02,.52,0,0,.22,0,0,-.42,0),F(0,f-.24,H-.62,-W-.04,.3),F(1,f-.16,H+.02,W+.22,.4),mains(1,H+.085,ed),coudes(.35),genoux(.5,1.35),{R:f-.24,Y:H-.7}),
 /* un pied se pose sur le mur, sur le côté */
 K(1.82,C(f-.14,H+.46,.08,.6,-.08,-.14,.22,0,.08,-.48,0),F(0,f-.24,H-.28,-W-.06,.55),F(1,sur,H+sol,W+.18,0),mains(1,H+.085,ed),coudes(.2),genoux(.4,.85),{R:f-.14,Y:H-.4}),
 /* on passe le poids dessus, les mains lâchent */
 K(2.02,C(f+.04,H+.56,.07,.52,0,-.06,.2,0,0,-.42,0),F(0,f-.12,H+.3,-W-.1,.5),F(1,sur,H+sol,W+.14,0),mains(0,H+.085,ed),A(0,-.5,.5,-.7),A(1,-.4,.35,-.6),coudes(0),genoux(.35,.5),{R:f+.02,Y:H-.14}),
 /* accroupi sur le mur */
 K(2.22,C(sur-.08,H+.55,0,.5,0,0,.2,0,0,-.38,0),F(0,sur-.08,H+sol,-W-.06,0),F(1,sur+.1,H+sol,W+.06,.1),A(0,-.75,.45,-.75),A(1,-.75,.45,-.75),genoux(.3,.3),{R:sur-.06,Y:H}),
 ];
 if(reste){l.push(
 K(2.5, C(D-.02,H+J-.22,0,.24,0,0,.1,0,0,-.12,0),F(0,D-.08,H+sol,-W,0),F(1,D+.1,H+sol,W,0),A(0,-.35,.25,-.5),A(1,-.3,.22,-.5),genoux(0,0),{R:D-.02,Y:H}),
 K(2.76,C(D,H+J-.04,0,.06,0,0,.02,0,0,0,0),F(0,D-.08,H+sol,-W,0),F(1,D+.08,H+sol,W,0),A(0,.05,.1,-.25),A(1,-.05,.1,-.25),{R:D,Y:H}));}
 else{const ch=H-Y1,sortie=b+.46;l.push(
 /* appui sur le bord, on bascule de l'autre côté */
 K(2.4, C(Math.max(sur+.02,mi(f,b)+.02),H+.62,0,.4,0,0,.16,0,0,-.3,0),F(0,sur-.04,H+sol,-W-.04,.4),F(1,b+.2,H+.24,W,-.2),A(0,-1.15,.6,-.5),A(1,-1.1,.6,-.5),genoux(.2,.2),{R:mi(f,b),Y:H}),
 /* saut : jambes groupées puis tendues vers le sol, bras en balancier */
 K(2.56,C(b+.22,H+.66,0,.28,0,0,.1,0,0,-.1,0),F(0,b+.22,H+.16,-W-.03,.35),F(1,b+.52,H*.86+Y1*.14,W+.03,.25),A(0,-1.55,.85,-.45),A(1,-1.5,.85,-.45),{R:b+.22,Y:H}),
 K(2.7, C(b+.34,Y1+J+ch*.46,0,.1,0,0,.02,0,0,.15,0),F(0,b+.4,Y1+ch*.4,-W-.03,.55),F(1,b+.56,Y1+ch*.28,W+.03,.5),A(0,-1.9,1,-.35),A(1,-1.85,1,-.35),genoux(.1,.1),{R:b+.34,Y:Y1+ch*.5}),
 /* impact sur la pointe puis grand amorti */
 K(2.86,C(b+.44,Y1+J-.18,0,.28,0,0,.14,0,0,-.05,0),F(0,b+.44,Y1+sol,-W-.05,.35),F(1,b+.62,Y1+sol,W+.05,.3),A(0,-1.1,.6,-.6),A(1,-1.1,.6,-.6),{R:b+.44,Y:Y1}),
 K(3.02,C(sortie,Y1+J-.46,0,.6,0,0,.28,0,0,-.5,0),F(0,b+.44,Y1+sol,-W-.06,0),F(1,b+.62,Y1+sol,W+.06,0),A(0,-.9,.35,-.4),A(1,-.9,.35,-.4),genoux(.35,.35),{R:sortie,Y:Y1}),
 K(3.2, C(D-.12,Y1+J-.2,0,.3,0,0,.14,0,0,-.18,0),F(0,D+.1,Y1+sol,-W,-.1),F(1,b+.62,Y1+sol,W,.4),A(0,.2,.18,-.7),A(1,-.45,.18,-.7),genoux(.1,.1),{R:D-.12,Y:Y1}),
 K(3.38,C(D,Y1+J-.04,0,.08,0,0,.02,0,0,0,0),F(0,D+.1,Y1+sol,-W),F(1,D-.06,Y1+sol,W,.1),A(0,.06,.1,-.3),A(1,-.06,.1,-.3),genoux(0,0),{R:D,Y:Y1}));}
 return pistes(l);}
const mi=(f,b)=>(f+b)/2;

/* durée jouée (les temps des images clés sont ramenés à celle-ci) */
const DUREE={saut:.95,passe:1.18,escalade:2.45};
/* k : le franchissement décidé par mouvement.js ; J : hauteur du bassin debout */
function preparer(k,J){const f=k.f,b=k.b,e={f,b,H:k.h,D:k.D,J,Y1:k.y1-k.y,s:k.s,reste:!k.passe};
 const p=k.mv==='saut'?saut(e):k.mv==='passe'?passe(e):escalade(e);
 k.pistes=p;k.J=J;
 /* un mur plus bas se passe plus vite */
 k.dur=k.mv==='escalade'?clamp(1.6+(k.h-1.35)*.75,1.6,DUREE.escalade)-(k.passe?0:.4):DUREE[k.mv];
 /* lancé en pleine course : plus vif */
 if(k.elan>4&&k.mv!=='escalade')k.dur*=.86;
 return p;}
/* temps des images clés correspondant à l'instant courant */
const temps=k=>clamp(k.t/k.dur,0,1)*k.pistes.dur;
/* où est le joueur (base du corps) à cet instant */
function base(k){const t=temps(k);return{d:val(k.pistes,'R',t),y:val(k.pistes,'Y',t)};}

/* ---------- poser le squelette ---------- */
const V=new T.Vector3(),V2=new T.Vector3(),MI=new T.Matrix4(),MC=new T.Matrix4(),Q=new T.Quaternion(),Q2=new T.Quaternion(),X=new T.Vector3(1,0,0),E=new T.Euler();
/* tourner le genou ou le coude autour de l'axe épaule-main : la main ne bouge pas */
function pivoter(os,cible,angle){if(!angle)return;V2.copy(cible).normalize();os.quaternion.premultiply(Q.setFromAxisAngle(V2,angle));}
/* sq : squelette lu par mouvement.js ; local(o,x,y,z) : point (x,z du monde, y au-dessus du sol) dans le repère du groupe */
function poser(ch,sq,k,local,ik){const P=k.pistes,t=temps(k),v=(n,d)=>val(P,n,t,d),b=sq.body,J=k.J;
 const pt=(o,d,y,l)=>local(o,k.x+k.fx*d+k.fz*l,k.y+y,k.z+k.fz*d-k.fx*l);
 b.rotation.set(v('rx'),v('ry'),v('rz'));ch.courber(v('cx'),v('cy'),v('cz'));
 /* le bassin est placé là où l'image clé le veut, quelle que soit l'inclinaison du corps */
 pt(b.position,v('d'),v('ph'),v('pl'));V.set(0,sq.hy,0).multiply(b.scale).applyQuaternion(b.quaternion);b.position.sub(V);b.updateMatrix();MI.copy(b.matrix).invert();
 ch.chest.updateMatrix();MC.copy(ch.chest.matrix).invert();
 sq.head.rotation.set(v('hx'),v('hy'),0);
 for(const j of sq.jambes){const i=j.cote<0?0:1,n='f'+i,tg=v(n+'t');
  /* la cible est la cheville : pointe posée, le talon se lève */
  const lev=Math.max(0,Math.sin(tg))*.07*b.scale.y;
  pt(V,v(n+'d'),v(n+'y')+lev,v(n+'l')).applyMatrix4(MI).sub(j.haut.position);const cx=V.x,cy=V.y,cz=V.z;
  ik(j.haut,j.bas,j.s1,j.s2,cx,cy,cz,1,1);pivoter(j.haut,V.set(cx,cy,cz),-j.cote*v('g'+i));
  /* le pied garde son angle par rapport au sol, quelle que soit la jambe */
  Q2.copy(b.quaternion).multiply(j.haut.quaternion).multiply(j.bas.quaternion).invert();j.pied.quaternion.copy(Q2).multiply(Q.setFromAxisAngle(X,tg));}
 for(const br of sq.bras){const i=br.cote<0?0:1,n='h'+i,w=clamp(v(n+'w'),0,1),a='a'+i;
  br.haut.rotation.set(v(a+'x'),0,br.cote*v(a+'z'));br.bas.rotation.set(v(a+'e'),0,0);
  if(w>0){pt(V,v(n+'d'),v(n+'y'),v(n+'l')).applyMatrix4(MI).applyMatrix4(MC).sub(br.haut.position);const cx=V.x,cy=V.y,cz=V.z;
   ik(br.haut,br.bas,br.s1,br.s2,cx,cy,cz,-1,w);pivoter(br.haut,V.set(cx,cy,cz),br.cote*v('c'+i)*w);}}
 b.updateMatrix();}

return{preparer,poser,base,temps,courbe,pistes};
})();
