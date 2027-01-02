const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const JEU=path.join(__dirname,'..','..'),OUT=(process.env.PANO_TRAVAIL||'.')+'/pano_work/walls.json';
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:844,height:390},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{let v;window.__W=[];Object.defineProperty(window,'__hook',{value:()=>{}});});
/* sans les photos déjà posées, sinon leurs pans n'arriveraient pas jusqu'à facade() ; et sans les hauteurs qu'elles imposent */
await p.route('**/assets/pano.js',r=>r.fulfill({body:'G.PANO={taille:2048,pages:0,pans:[]};',contentType:'text/javascript'}));
await p.route('**/ville.js',async r=>{let s=fs.readFileSync(path.join(JEU,'ville.js'),'utf8');s=s.replace("function facade(K,s){","function facade(K,s){(window.__W=window.__W||[]).push([s.ax,s.az,s.bx,s.bz,s.h,s.y0,s.style,s.rue?1:0,s.habille?1:0,s.seed]);");await r.fulfill({body:s,contentType:'text/javascript'});});
await p.goto('http://127.0.0.1:8811/index.html');await p.waitForSelector('#title:not(.off)',{timeout:200000});
const w=await p.evaluate(()=>window.__W);fs.writeFileSync(OUT,JSON.stringify(w));console.log(w.length,errs);await b.close();})();
