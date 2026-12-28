const {chromium}=require('playwright');
const OUT='/tmp/claude-0/s/007186048996/scratchpad/vb/';
module.exports=async function(fn,save){const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
if(save!==null)await ctx.addInitScript(s=>{if(!localStorage.getItem('vingt_balles_v1'))localStorage.setItem('vingt_balles_v1',s);},JSON.stringify(Object.assign({look:{g:'m',skin:2,hair:0,hairC:0,top:2,pants:0,shoes:0,acc:2,outfit:''},name:'Sam',money:500,debt:5000,veh:[],homes:{},shops:{},own:null,weapons:['poings'],weapon:'poings',rep:0,story:0,flags:{},record:{},secrets:[],jobs:0,best:{},time:13,music:false,steer:'arrows'},save||{})));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+' | '+(e.stack||'').split('\n').slice(1,4).join(' ')));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300));});
await ctx.addInitScript(()=>{if(window.DeviceOrientationEvent)DeviceOrientationEvent.requestPermission=()=>Promise.resolve('granted');});
await p.goto('http://127.0.0.1:8765/index.html');await p.waitForSelector('#title:not(.off)',{timeout:60000});
const h={p,errs,shot:n=>p.screenshot({path:OUT+n+'.png'}),
 play:async()=>{await p.click('#tplay');await p.waitForTimeout(800);},
 /* avance la simulation sans attendre l'affichage */
 run:(sec,expr)=>p.evaluate(([s,e])=>{const f=e?new Function(e):null;for(let i=0;i<s*30;i++){f&&f();G.debug.step(1/30);}},[sec,expr||'']),
 look:(x,z,yaw,pitch)=>p.evaluate(([x,z,yaw,pitch])=>{const g=G.game;if(g.P.car)g.exitCar(true);g.tp(x,z);g.P.ang=yaw;g.cam.yaw=yaw;g.cam.pitch=pitch;g.cam.drag=0;for(let i=0;i<10;i++)g.spawnCivil(true);for(let i=0;i<5;i++)g.spawnTraffic(true);for(let i=0;i<20;i++){G.debug.step(1/30);g.cam.yaw=yaw;g.cam.pitch=pitch;g.cam.drag=0;}},[x,z,yaw,pitch])};
try{await fn(h);}catch(e){console.log('TEST ERROR',e.message);}console.log('ERREURS:',errs.slice(0,8).join('\n')||'aucune');await b.close();};
