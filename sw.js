/* réseau d'abord : les mises à jour arrivent toutes seules ; la copie sert hors connexion */
const CACHE='vingt-balles-v10',FILES=['./','index.html','style.css','three.min.js','peerjs.min.js','core.js','audio.js','fx.js','conduite.js','models.js','sport.js','tex.js','world.js','persos.js','actors.js','foule.js','game.js','story.js','labo.js','labo_int.js','labo_story.js','labo_jour.js','labo.css','events.js','ui.js','mobile.js','net.js','main.js','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('vingt-balles')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(k=>k.put(e.request,c));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
