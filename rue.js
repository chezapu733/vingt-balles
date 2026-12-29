/* La rue de référence : la rue x = 380 au nord du canal, composée à la main avec le kit (bati.js), d'après
   l'image cible et l'esprit du centre ancien de Chambéry (arcades, enduits colorés, ardoise, tourelle).
   Routes, lieux et points de mission ne bougent pas. */
'use strict';
G.rue=(()=>{
/* emprises où le plan procédural ne pose plus rien */
const RESERVE=[[325,671,368,717],[392,671,470,717],[314,550,368,649],[392,550,448,649],[314,430,368,529],[392,430,448,529],[314,310,368,409],[392,310,448,409]];
const reserve=(x,z)=>RESERVE.some(r=>x>r[0]&&x<r[2]&&z>r[1]&&z<r[3]);
function decor(W){const K=G.bati,col=W.col;
 /* dallage sous et autour des maisons neuves : le plan procédural n'y pose plus rien */
 for(const[x0,z0,x1,z1]of RESERVE){const g=W.B((x0+x1)/2,(z0+z1)/2,'ground');g.flat(x0<380?x0:392.4,z0,x0<380?367.6:x1,z1,.055,col('#b9bcc4'));W.herbeNon.push([x0,z0,x1,z1]);}
 /* ---- côté ouest, avant le carrefour : portiques comme rue de Boigne ---- */
 K.rangee(371.7,716,371.7,672.6,15,[
  {l:14,style:'arcades',etages:3,couleur:'#d9ae72',couleur2:'#4c6b5a',graine:3},
  {l:15,style:'arcades',etages:4,couleur:'#dcc9a0',couleur2:'#241a15',graine:11},
  {style:'arcades',etages:3,couleur:'#d8a98a',couleur2:'#3f4f66',graine:21}]);
 /* ---- au-delà du carrefour, côté ouest ---- */
 K.rangee(368.6,647.5,368.6,552.6,15,[
  {l:18,style:'pierre',etages:4,graine:31,tourelle:undefined},{l:12,style:'italien',etages:4,couleur:'#d98a6c',graine:41},
  {l:15,style:'italien',etages:3,couleur:'#e2bd6f',graine:51},{l:21,style:'pierre',etages:4,couleur:'#dccca8',graine:61},{style:'italien',etages:4,couleur:'#c96f52',graine:71}]);
 K.ilot([[354,647.5],[368.6,647.5],[368.6,634],[354,634]],{style:'pierre',etages:5,tourelle:1,chaines:false,graine:5,faces:()=>0,toit:'aucun'});
 K.rangee(368.6,527.4,368.6,433.2,14,[{l:22,style:'italien',etages:4,graine:81},{l:25,style:'pierre',etages:4,graine:91},{l:20,style:'italien',etages:3,graine:101},{style:'pierre',etages:4,graine:111}]);
 K.rangee(368.6,407.4,368.6,312.6,14,[{l:30,style:'italien',etages:4,graine:121},{l:30,style:'pierre',etages:4,graine:131},{style:'italien',etages:3,graine:141}]);
 /* ---- côté est, au-delà du carrefour : immeuble d'angle en pierre, commerces éclairés ---- */
 K.ilot([[393.6,630],[420,630],[420,647.3],[393.6,647.3]],{style:'pierre',etages:4,couleur:'#d2b37f',graine:7,rdc:['rdc_boutique','rdc_boutique','rdc_porte_vitree'],stores:0});
 K.rangee(393.6,552.6,393.6,630,15,[{l:20,style:'italien',etages:4,couleur:'#e6cfa0',graine:151},{l:18,style:'pierre',etages:4,graine:161},{l:19,style:'italien',etages:3,couleur:'#d9a05b',graine:171},{style:'italien',etages:4,graine:181}]);
 K.rangee(393.6,433.2,393.6,527.4,14,[{l:30,style:'pierre',etages:4,graine:191},{l:28,style:'italien',etages:4,graine:201},{style:'pierre',etages:3,graine:211}]);
 K.rangee(393.6,312.6,393.6,407.4,14,[{l:30,style:'italien',etages:3,graine:221},{l:30,style:'pierre',etages:4,graine:231},{style:'italien',etages:4,graine:241}]);
 /* fond du parking : maisons colorées derrière une grille */
 K.rangee(434,672.6,434,716,13,[{l:14,style:'italien',etages:2,couleur:'#d9a05b',graine:251},{l:15,style:'pierre',etages:3,graine:261},{style:'italien',etages:3,couleur:'#d98a6c',graine:271}]);
 /* ---- parking à l'est du trottoir ---- */
 {const g=W.B(410,694,'ground'),m=W.B(410,694,'mark'),blanc=col('#e4e2da');
  g.flat(392.6,672.6,431,716.5,.07,col('#3c4152'),18);W.herbeNon.push([392.5,672.5,434,725]);
  for(let k=0;k<=9;k++){const z=700.6-k*3.3;m.flat(394.4,z-.06,400,z+.06,.09,blanc);m.flat(407.6,z-.06,413.2,z+.06,.09,blanc);}
  m.flat(399.95,670.9+3,400.1,700.6,.09,blanc);m.flat(407.5,674.5,407.65,700.6,.09,blanc);
  /* la rangée de devant, comme sur l'image de référence */
  const F=rng(515),rang=[['raijin','#5b6169',698.9,.06],['fauve','#e9eaec',695.6,-.05],['bison','#7a1a1c',692.3,.03],['puce','#e4e6ea',689,0],['ampere','#8d1f22',685.7,-.03],['cargo','#c8ccd2',679.1,0],['ampere','#1f3a5c',675.8,.02]];
  for(const[id,c,z,a]of rang)W.garee(397.1,z,Math.PI/2+a,F,id,c);
  for(const[z,id]of[[698.9,'ampere'],[692.3,'puce'],[689,'bison'],[682.4,'raijin'],[675.8,'puce']])W.garee(410.4,z,-Math.PI/2,F,id);
  for(const z of[697.4,679.4,676.9,674.4]){K.objet('barriere',393.45,z,{y:.06,ry:Math.PI/2,s:.85});W.addBox(393.2,z-.95,393.7,z+.95,.85);}
  /* grille basse au fond */
  for(let z=673;z<716;z+=2.2){K.objet('potelet',428,z,{y:.07});const p=W.B(428,z,'plain');p.box(427.97,.82,z,428.03,.87,z+2.2,col('#1d1f24'));}W.addBox(427.9,673,428.1,716,1.1);
  for(const[x,z]of[[422,678],[421,690],[423,703],[416,674],[429.5,712]])W.tree(x,z,1.05,'oak',rng(x*7+z));}
 /* ---- mobilier de rue ---- */
 for(const[x,z]of[[372.2,709],[372.2,694],[372.2,679],[372.2,650],[372.2,628],[372.2,606],[372.2,584],[372.2,562],[372.2,515],[372.2,470],[392.9,671],[392.9,648.6],[392.9,618],[392.9,588],[392.9,558],[392.9,500],[392.9,450],[415,686],[430,700]])W.lampadaire(x,z,x<380?Math.PI/2:-Math.PI/2);
 for(const[x,z,ry]of[[388.6,669.2,0],[371.4,650.8,Math.PI],[392.2,650.8,-Math.PI/2],[371.4,669.2,Math.PI/2]]){K.objet('feu',x,z,{y:.06,ry});W.addBox(x-.1,z-.1,x+.1,z+.1,3.3);}
 for(const[x0,z0,dx,dz,n]of[[392.3,648.2,1.8,0,9],[392.3,648.2,0,-2.6,5],[371.6,648.2,0,-2.6,6],[393,671,1.7,0,7]])for(let i=0;i<n;i++){const x=x0+dx*i,z=z0+dz*i;K.objet('potelet',x,z,{y:.06});W.addBox(x-.07,z-.07,x+.07,z+.07,1);}
 /* les deux grands arbres devant l'immeuble d'angle et celui du fond du parking */
 for(const[x,z,s]of[[394.6,649.6,1.2],[411,649.8,1.25],[405.5,675.5,1.3]])W.tree(x,z,s,'oak',rng(x+z));
 /* platanes alignés, au-delà du carrefour */
 for(const z of[640,618,596,574,515,492,468,445,396,372,348,322]){W.tree(391.4,z-3,.86+(z%7)*.02,'oak',rng(z));W.tree(370.9,z+5,.8+(z%5)*.03,'oak',rng(z+1));}
 /* terrasses de café sous les arcades et devant les vitrines */
 const R=rng(77);
 const terrasse=(x,z0,z1,pas)=>{for(let z=z0;z<z1;z+=pas){const dx=x+(R()-.5)*.4;K.objet('table',dx,z,{y:.06});for(const[u,v]of[[-.62,.1],[.55,-.35],[.3,.6]])if(R()<.8)K.objet('chaise',dx+u,z+v,{y:.06,ry:Math.atan2(-u,-v)+(R()-.5)*.6});W.addBox(dx-.4,z-.4,dx+.4,z+.4,.8);}};
 terrasse(370.6,674.5,686,2.1);terrasse(370.5,690,697,2.1);terrasse(370,606,626,2.3);terrasse(370,576,590,2.3);
 /* jardinières et poubelles */
 for(const z of[673.8,688,702])K.objet('potelet',388.35,z,{y:.06});}
/* plaques d'égout et avaloirs : dessinés, posés à fleur de sol */
function plaques(W){const T=THREE,dessin=(grille)=>W.canvas(256,256,g=>{g.clearRect(0,0,256,256);g.fillStyle='#3a3632';if(grille){g.fillRect(20,56,216,144);g.fillStyle='#0c0b0a';for(let x=34;x<226;x+=24)g.fillRect(x,66,12,124);}
  else{g.beginPath();g.arc(128,128,118,0,7);g.fill();g.strokeStyle='#14120f';g.lineWidth=7;g.beginPath();g.arc(128,128,106,0,7);g.stroke();g.lineWidth=5;g.save();g.beginPath();g.arc(128,128,96,0,7);g.clip();for(let k=-256;k<256;k+=26){g.beginPath();g.moveTo(k,0);g.lineTo(k+256,256);g.moveTo(k+256,0);g.lineTo(k,256);g.stroke();}g.restore();g.fillStyle='#4a453f';g.beginPath();g.arc(128,128,30,0,7);g.fill();}});
 const poser=(grille,liste,w,d)=>{const m=new T.MeshStandardMaterial({map:dessin(grille),transparent:false,alphaTest:.5,roughness:.45,metalness:.55,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),g=new T.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);
  const im=new T.InstancedMesh(g,G.render.suivre(m),liste.length),M=new T.Matrix4();liste.forEach((p,i)=>im.setMatrixAt(i,M.makeTranslation(p[0],p[1],p[2])));im.userData.ombre=false;im.receiveShadow=true;W.scene.add(im);};
 poser(false,[[383.6,.012,697],[376.2,.012,680],[384,.012,641],[377,.012,610],[386.5,.012,668],[390.9,.066,671],[396,.076,686],[382,.012,560]],.82,.82);
 poser(true,[[387.1,.014,699.3],[387.1,.014,684],[372.9,.014,690],[387.1,.014,640],[395,.076,697.3]],.62,.9);}
function poser(W){decor(W);plaques(W);}
return{reserve,poser,terrain:421};})();
