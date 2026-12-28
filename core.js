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
 {id:'zig',brand:'Pico',name:'Zig 50',type:'scooter',price:300,vmax:17,acc:8,turn:2.6,color:'#23c4d8'},
 {id:'glisse',brand:'Volt',name:'Glisse S',type:'scooter',price:1200,vmax:22,acc:10,turn:2.7,color:'#f2f3f8'},
 {id:'puce',brand:'Pico',name:'Puce',type:'car',price:1800,vmax:25,acc:8,turn:2.1,color:'#ffb000',shape:{l:3.3,w:1.7,h:.75,cab:[-.5,1.9,.75]}},
 {id:'cargo',brand:'Brumo',name:'Cargo',type:'car',price:6000,vmax:27,acc:7,turn:1.8,color:'#e9e9ee',shape:{l:4.9,w:2,h:1,cab:[-.55,3.6,1.05]}},
 {id:'ampere',brand:'Volt',name:'Ampère',type:'car',price:14000,vmax:35,acc:11,turn:2,color:'#2f6bff',shape:{l:4.5,w:1.9,h:.7,cab:[-.35,2.3,.62]}},
 {id:'bison',brand:'Brumo',name:'Bison 4x4',type:'car',price:22000,vmax:33,acc:10,turn:1.9,color:'#3f6b46',shape:{l:4.7,w:2.15,h:1,cab:[-.6,2.6,.85],big:1}},
 {id:'fauve',brand:'Nyx',name:'Fauve GT',type:'car',price:38000,vmax:46,acc:16,turn:2.15,color:'#e8313f',shape:{l:4.5,w:2,h:.55,cab:[-.55,1.9,.5],spoiler:1}},
 {id:'raijin',brand:'Kaizo',name:'Raijin',type:'car',price:95000,vmax:56,acc:21,turn:2.2,color:'#8b5cf6',shape:{l:4.7,w:2.1,h:.48,cab:[-.3,1.8,.46],spoiler:1,neon:1}},
 {id:'tanto',brand:'Kaizo',name:'Tanto 400',type:'moto',price:4500,vmax:40,acc:17,turn:2.7,color:'#19b37a'},
 {id:'comete',brand:'Nyx',name:'Comète R',type:'moto',price:18000,vmax:52,acc:23,turn:2.8,color:'#ff4fa3'},
 {id:'tetard',brand:'Marlin',name:'Têtard',type:'boat',price:3000,vmax:16,acc:5,turn:1.5,color:'#e8313f'},
 {id:'eclair',brand:'Marlin',name:'Éclair 900',type:'boat',price:26000,vmax:34,acc:10,turn:1.7,color:'#f2f3f8'}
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
 sv:2,milieu:0,cp:{},active:'',ech:0,late:0,penal:0,incomeT:0,lastSeen:0,rangs:{},defis:{}});
G.save=(()=>{let s=null;try{s=JSON.parse(localStorage.getItem(KEY));}catch(e){}if(s&&typeof s==='object'&&!s.sv)s.sv=1;/* ancienne sauvegarde : migrée par story.js */
 return Object.assign(fresh(),s&&typeof s==='object'?s:{});})();
G.persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(G.save));}catch(e){}};
G.resetSave=()=>{try{localStorage.removeItem(KEY);}catch(e){}location.reload();};
G.crime=(label,n)=>{const r=G.save.record;r[label]=(r[label]||0)+(n||1);};

/* ---------- sons (synthèse) ---------- */
G.audio=(()=>{let ctx=null,master=null,eng=null,engG=null,engF=null,sir=null,sirG=null,musicG=null,nextNote=0,step=0,noise=null;
 function init(){if(ctx){if(ctx.state==='suspended')ctx.resume();return;}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ctx=new C();
  master=ctx.createGain();master.gain.value=.7;const comp=ctx.createDynamicsCompressor();master.connect(comp);comp.connect(ctx.destination);
  engG=ctx.createGain();engG.gain.value=0;engF=ctx.createBiquadFilter();engF.type='lowpass';engF.frequency.value=500;eng=ctx.createOscillator();eng.type='sawtooth';eng.frequency.value=60;eng.connect(engF);engF.connect(engG);engG.connect(master);eng.start();
  sirG=ctx.createGain();sirG.gain.value=0;sir=ctx.createOscillator();sir.type='triangle';sir.frequency.value=600;sir.connect(sirG);sirG.connect(master);sir.start();
  musicG=ctx.createGain();musicG.gain.value=.16;musicG.connect(master);
  noise=ctx.createBuffer(1,ctx.sampleRate*.6,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
 function tone(f,dur,type,vol,to,when,out){const t=when||ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
  g.gain.setValueAtTime(vol||.2,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(out||master);o.start(t);o.stop(t+dur+.02);}
 function burst(dur,freq,vol,type,when,out){const t=when||ctx.currentTime,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type=type||'lowpass';f.frequency.value=freq;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(out||master);s.start(t);s.stop(t+dur);}
 const FX={punch(){burst(.12,900,.5);tone(120,.1,'sine',.4,50);},kick(){burst(.16,600,.7);tone(90,.18,'sine',.55,35);},whoosh(){burst(.12,1800,.16,'bandpass');},ko(){burst(.25,500,.7);tone(160,.35,'sawtooth',.2,40);burst(.2,300,.5,'lowpass',ctx.currentTime+.45);},oof(){tone(230,.14,'sawtooth',.13,110);},shot(){burst(.18,2600,.7);tone(220,.12,'square',.25,40);},pump(){burst(.35,1600,.9);tone(120,.25,'square',.35,30);},
  taser(){for(let i=0;i<6;i++)tone(900+Math.random()*900,.05,'square',.14,null,ctx.currentTime+i*.035);},cash(){tone(1200,.09,'square',.12);tone(1800,.22,'square',.12,null,ctx.currentTime+.08);},
  ring(){[0,.14,.28].forEach(d=>tone(1320,.11,'sine',.18,1760,ctx.currentTime+d));},win(){[523,659,784,1047].forEach((f,i)=>tone(f,.22,'triangle',.22,null,ctx.currentTime+i*.1));},
  lose(){[392,330,262].forEach((f,i)=>tone(f,.25,'sawtooth',.14,null,ctx.currentTime+i*.14));},step(){burst(.05,500,.12);},jump(){tone(260,.13,'sine',.14,520);},splash(){burst(.4,1400,.35,'highpass');},
  crash(){burst(.4,700,.6);tone(90,.3,'square',.2,35);},door(){burst(.09,400,.4);},horn(){tone(392,.35,'square',.14);tone(494,.35,'square',.14);},pop(){tone(700,.08,'sine',.18,1100);},click(){tone(880,.04,'square',.08);}};
 function update(o){if(!ctx)return;const t=ctx.currentTime,on=G.save.sound!==false;
  engG.gain.setTargetAtTime(on&&o.engine!=null?.05+Math.min(.09,o.engine*.1):0,t,.08);if(o.engine!=null){const base=o.electric?140:52;eng.frequency.setTargetAtTime(base+o.engine*(o.electric?420:150),t,.08);engF.frequency.setTargetAtTime(300+o.engine*1800,t,.1);}
  sirG.gain.setTargetAtTime(on&&o.siren>0?o.siren*.09:0,t,.1);sir.frequency.setTargetAtTime((t%1.1)<.55?620:470,t,.03);
  if(G.save.music!==false&&on){if(nextNote<t)nextNote=t;const BASS=[55,55,65.4,49],ARP=[[220,262,330,440],[220,262,330,392],[262,330,392,523],[196,247,294,392]];
   while(nextNote<t+.25){const bar=Math.floor(step/16)%4,s=step%16;if(s%4===0)tone(BASS[bar],.3,'sine',.6,null,nextNote,musicG);if(s%2===1)burst(.04,7000,.18,'highpass',nextNote,musicG);
    if(s===4||s===12)burst(.12,1800,.3,'bandpass',nextNote,musicG);if(s%2===0)tone(ARP[bar][(s/2)%4],.16,o.tense?'sawtooth':'triangle',.16,null,nextNote,musicG);step++;nextNote+=o.tense?.12:.15;}}}
 return{init,play(n){if(ctx&&G.save.sound!==false&&FX[n])FX[n]();},update};})();
