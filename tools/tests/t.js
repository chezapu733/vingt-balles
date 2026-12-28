const {chromium}=require('playwright');
const OUT='/tmp/claude-0/s/007186048996/scratchpad/vb/';
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+'\n'+(e.stack||'').split('\n').slice(0,4).join('\n')));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.text().slice(0,300));});
await p.goto('http://127.0.0.1:8765/index.html');await p.waitForSelector('#title:not(.off)',{timeout:60000});await p.waitForTimeout(1500);
await p.screenshot({path:OUT+'1title.png'});
await p.click('#tplay');await p.waitForTimeout(1500);await p.screenshot({path:OUT+'2creator.png'});
await p.fill('#cname','Sam');await p.click('#cgo');await p.waitForTimeout(1500);await p.screenshot({path:OUT+'3call.png'});
for(let i=0;i<6;i++){await p.click('#dlg',{timeout:2000}).catch(()=>{});await p.waitForTimeout(150);}
await p.waitForTimeout(1500);await p.screenshot({path:OUT+'4play.png'});
const info=await p.evaluate(()=>{const r=G.debug.renderer.info.render;return{calls:r.calls,tris:r.triangles,peds:G.game.peds.length,cars:G.game.cars.length,boxes:G.world.boxes.length,ladders:G.world.ladders.length,mode:G.debug.mode,paused:G.game.state.paused}});
console.log(JSON.stringify(info));console.log(errs.slice(0,12).join('\n'));await b.close();})();
