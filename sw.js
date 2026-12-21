'use strict'
// One cache per compatible UI build. Leave other GitHub Pages projects untouched.
const prefix='maon-karov-south-', cache=prefix+'2.1.0'
const scope=self.registration.scope
const resources=['./','index.html','style.css','mapview.css','leaflet.css','Heebo.ttf','icon.svg','coast.svg','manifest.webmanifest','icon-192.png','icon-512.png','maskable-512.png','leaflet.js','feed.js','map.js','icons.js','age.js','changes.js','mapview.js','address.js','app.js','centers.json','notes.json','facts.json','fixes.json','towns.json','city.json']
const local=new Set(resources.map(p=>new URL(p,scope).href))
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cache)
 await c.addAll(resources.map(p=>new Request(new URL(p,scope),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cache)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(scope))return
 const url=new URL(r.url);url.search='';url.hash=''
 if(!local.has(url.href))return
 e.respondWith((async()=>{
  const c=await caches.open(cache)
  const hit=await c.match(url.href)
  if(hit&&url.href!==scope+'centers.json')return hit
  try{
   const res=await fetch(r,{signal:AbortSignal.timeout(4400),cache:'no-cache'})
   if(!res.ok)return hit||res
   if(url.href===scope+'centers.json'){
    const a=await res.clone().json()
    if(Array.isArray(a)&&a.length>=75)await c.put(url.href,res.clone())
    else if(hit)return hit
   }
   return res
  }catch(err){if(hit)return hit;throw err}
 })())
})
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
  const pages=await self.clients.matchAll({type:'window'})
  const win=pages.find(w=>w.url.startsWith(scope))
  if(win){await win.focus();win.postMessage('updates')}
  else await self.clients.openWindow(scope+'#updates')
 })())
})

