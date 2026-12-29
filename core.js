/* 20 Balles : base commune (outils, données, sauvegarde, sons) */
'use strict';
const G={};
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,dist=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
const rng=seed=>{let s=(seed>>>0)||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};};
const pick=(a,r)=>a[Math.floor((r||Math.random)()*a.length)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const euro=n=>Math.round(n).toLocaleString('fr-FR')+' €';

G.LOOK={
 skin:['#f6d3b8','#e8b08a','#c98a62','#a56a45','#7a4a31','#53321f'],
 hairC:['#17121a','#4a2c17','#8a5a2b','#d9a441','#c1402b','#e9e9ee','#ff4fa3','#2fd5ff','#8b5cf6'],
 hair:['Court','Mi-long','Long','Chignon','Crête','Rasé','Couettes','Afro'],
 top:['#1d2233','#e8313f','#2f6bff','#19b37a','#ffb000','#f2f3f8','#8b5cf6','#ff4fa3','#23c4d8'],
 pants:['#20253a','#3a5bb0','#111318','#6b4f34','#5a6072','#d8d2c4','#3f6b46'],
 shoes:['#f4f4f6','#16171c','#e8313f','#ffb000','#23c4d8'],
 acc:['Aucun','Lunettes','Casquette','Bonnet','Casque audio']
};
G.VEHICLES=[
 {id:'zig',mass:180,grip:14,brand:'Pico',name:'Zig 50',type:'scooter',price:300,vmax:17,acc:8,turn:2.6,color:'#23c4d8'},
 {id:'glisse',mass:200,grip:15,elec:1,brand:'Ohmio',name:'Glisse S',type:'scooter',price:1200,vmax:22,acc:10,turn:2.7,color:'#f2f3f8'},
 {id:'puce',mass:850,grip:15,brand:'Pico',name:'Puce',type:'car',price:1800,vmax:25,acc:8,turn:2.1,color:'#ffb000',shape:{l:3.3,w:1.7,h:.75,cab:[-.5,1.9,.75]}},
 {id:'cargo',mass:2300,grip:13,brand:'Brumo',name:'Cargo',type:'car',price:6000,vmax:27,acc:7,turn:1.8,color:'#e9e9ee',shape:{l:4.9,w:2,h:1,cab:[-.55,3.6,1.05]}},
 {id:'ampere',mass:1600,grip:16,elec:1,brand:'Ohmio',name:'Torpille',type:'car',price:14000,vmax:35,acc:11,turn:2,color:'#2f6bff',shape:{l:4.5,w:1.9,h:.7,cab:[-.35,2.3,.62]}},
 {id:'bison',mass:2400,grip:14,brand:'Brumo',name:'Bison 4x4',type:'car',price:22000,vmax:33,acc:10,turn:1.9,color:'#3f6b46',shape:{l:4.7,w:2.15,h:1,cab:[-.6,2.6,.85],big:1}},
 {id:'fauve',mass:1450,grip:18,power:1,brand:'Nyx',name:'Fauve GT',type:'car',price:38000,vmax:46,acc:16,turn:2.15,color:'#e8313f',shape:{l:4.5,w:2,h:.55,cab:[-.55,1.9,.5],spoiler:1}},
 {id:'raijin',mass:1350,grip:19,power:1,brand:'Kaizo',name:'Raijin',type:'car',price:95000,vmax:56,acc:21,turn:2.2,color:'#8b5cf6',shape:{l:4.7,w:2.1,h:.48,cab:[-.3,1.8,.46],spoiler:1,neon:1}},
 {id:'tanto',mass:260,grip:16,brand:'Kaizo',name:'Tanto 400',type:'moto',price:4500,vmax:40,acc:17,turn:2.7,color:'#19b37a'},
 {id:'comete',mass:270,grip:18,brand:'Nyx',name:'Comète R',type:'moto',price:18000,vmax:52,acc:23,turn:2.8,color:'#ff4fa3'},
 {id:'tetard',mass:600,brand:'Marlin',name:'Têtard',type:'boat',price:3000,vmax:16,acc:5,turn:1.5,color:'#e8313f'},
 {id:'eclair',mass:1500,brand:'Marlin',name:'Éclair 900',type:'boat',price:26000,vmax:34,acc:10,turn:1.7,color:'#f2f3f8'}
];
G.veh=id=>G.VEHICLES.find(v=>v.id===id)||G.VEHICLES[2];
G.WEAPONS=[
 {id:'poings',name:'Poings',icon:'👊',price:0,dmg:14,range:2.1,cd:.42,melee:true},
 {id:'batte',name:'Batte',icon:'🏏',price:80,dmg:30,range:2.6,cd:.62,melee:true},
 {id:'taser',name:'Taser',icon:'⚡',price:400,dmg:60,range:9,cd:1.2,stun:true},
 {id:'pistolet',name:'Pistolet',icon:'🔫',price:900,dmg:34,range:34,cd:.45},
 {id:'pompe',name:'Fusil à pompe',icon:'💥',price:4000,dmg:80,range:18,cd:.95}
];
G.weapon=id=>G.WEAPONS.find(w=>w.id===id)||G.WEAPONS[0];
G.HOMES=[
 {id:'studio',name:'Studio rue Basse',price:1500,rent:150,place:'studio'},
 {id:'loft',name:'Loft des Néons',price:9000,rent:800,place:'loft'},
 {id:'villa',name:'Villa de la plage',price:45000,rent:3600,place:'villa'},
 {id:'penthouse',name:'Penthouse Zénith',price:140000,rent:10000,place:'penthouse'}
];
G.SHOPS=[
 {id:'kebab',name:'Kebab du canal',price:4000,income:420,place:'kebab'},
 {id:'arcade',name:'Salle d\'arcade Pixel',price:15000,income:1500,place:'arcade'},
 {id:'club',name:'Club Ultraviolet',price:60000,income:5500,place:'club'},
 {id:'concess',name:'Concession Kaizo',price:180000,income:15000,place:'concess'}
];
G.OWNBIZ=[{id:'truck',name:'Food-truck',cost:2500,income:250},{id:'fringues',name:'Boutique de fringues',cost:8000,income:750},{id:'bar',name:'Bar',cost:20000,income:1800},{id:'garage',name:'Garage de tuning',cost:50000,income:4200}];

/* ---------- sauvegarde ---------- */
const KEY='vingt_balles_v1';
const fresh=()=>({look:null,name:'',money:20,debt:5000,health:100,veh:[],homes:{},shops:{},own:null,weapons:['poings'],weapon:'poings',rep:0,story:0,flags:{},
 record:{},secrets:[],gang:'',jobs:0,best:{},veil:null,pos:null,time:9,sound:true,music:true,hint:0,
 /* histoire (version 2) : deuxième jauge, points de reprise, dette à échéances, revenus entre deux parties, rangs et défis */
 sv:2,milieu:0,cp:{},active:'',ech:0,late:0,penal:0,incomeT:0,lastSeen:0,rangs:{},defis:{},
 /* la Combine (labo.js) : son état, et « combineFinie » quand son histoire jouable est terminée (jeu libre) */
 labo:null,combineFinie:false});
G.save=(()=>{let s=null;try{s=JSON.parse(localStorage.getItem(KEY));}catch(e){}if(s&&typeof s==='object'&&!s.sv)s.sv=1;/* ancienne sauvegarde : migrée par story.js */
 return Object.assign(fresh(),s&&typeof s==='object'?s:{});})();
G.persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(G.save));}catch(e){}};
G.resetSave=()=>{try{localStorage.removeItem(KEY);}catch(e){}location.reload();};
G.crime=(label,n)=>{const r=G.save.record;r[label]=(r[label]||0)+(n||1);};
/* les sons sont dans audio.js */
