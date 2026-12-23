"use strict";

const version="9.8";
const prefix="entreno-3p1-static-";
const nameForCache=prefix+version;
const absolute=file=>new URL(file,self.registration.scope).href;
const shell=absolute("index.html");
const resources=["styles.css","insights.js","journal.js","debrief.js","mentor.js","readiness.js","direction.js","trainer.js","adaptive.js","review.js","interview.js","forecast.js","personal.js","companion.js","roadmap.js","lab.js","follow.js","monthly.js","patterns.js","strategy.js","weekplan.js","audit.js","dialog.js","live.js","equipment.js","progress.js","album.js","views.js","app.js"].map(file=>file+"?v="+version);
// Instalación como app: sin ?v= para no alterar la comprobación de versiones del HTML.
const appAssets=["manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/maskable-192.png","icons/maskable-512.png","icons/apple-touch-icon.png"];
const files=[shell,...resources.map(absolute),...appAssets.map(absolute)];

self.addEventListener("install",event=>event.waitUntil((async()=>{
  const responses=await Promise.all(files.map(url=>fetch(new Request(url,{cache:"reload"}))));
  if (responses.some(r=>!r.ok || r.redirected)) throw Error("Faltan archivos de Entreno");
  const html=await responses[0].clone().text();
  const links=[...html.matchAll(/(?:src|href)="([^"]+\?v=[^"]+)"/g)].map(m=>m[1]);
  if (JSON.stringify(links)!==JSON.stringify(resources)) throw Error("Versiones incompatibles");
  const cache=await caches.open(nameForCache);
  await Promise.all(files.map((file,i)=>cache.put(file,responses[i])));
})()));
// No skipWaiting: una pestaña abierta conserva su versión hasta que se cierre.
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  const old=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==nameForCache);
  await Promise.all(old.map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  const page=req.mode==="navigate" && [absolute("./"),shell].includes(url.origin+url.pathname);
  const key=page?shell:req.url;
  if(!files.includes(key))return;
  event.respondWith(caches.open(nameForCache).then(c=>c.match(key)).then(hit=>hit||fetch(req)));
});
