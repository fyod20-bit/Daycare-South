'use strict'
// One cache per compatible UI build. Leave other GitHub Pages projects untouched.
const prefix='maon-karov-south-', cache=prefix+'3.1.0'
const scope=self.registration.scope
const resources=[
 './','index.html','manifest.webmanifest','Heebo.ttf','icon.svg','coast.svg','landscape.svg',
 'icon-192.png','icon-512.png','maskable-512.png',
 'lookout.webp','animals.webp','rubik-hebrew-wght-normal.woff2','rubik-latin-wght-normal.woff2',
 'garden.css','style.css','mapview.css','leaflet.css','profile.css','family.css','trends.css','push.css','v3.css',
 'leaflet.js','feed.js','map.js','icons.js','age.js','changes.js','mapview.js','address.js',
 'match.js','profile.js','family.js','trends.js','push.js','app.js',
 'centers.json','history.json','notes.json','facts.json','fixes.json','towns.json','city.json'
]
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
  const history=url.href===scope+'history.json'
  const dynamic=history||url.href===scope+'centers.json'
  if(hit&&!dynamic)return hit
  try{
   const res=await fetch(r,{signal:AbortSignal.timeout(4400),cache:'no-cache'})
   if(!res.ok)return hit||res
   if(dynamic){
    const a=await res.clone().json()
    const valid=history ? a?.v===1&&a.days&&typeof a.days==='object'&&!Array.isArray(a.days)
                        : Array.isArray(a)&&a.length>=75
    if(valid)await c.put(url.href,res.clone())
    else if(hit)return hit
   }
   return res
  }catch(err){if(hit)return hit;throw err}
 })())
})
self.addEventListener('push',e=>{
 let payload
 try{payload=e.data?.json()}catch{return}
 const test=payload?.kind==='test', count=payload?.count
 if(!test&&(payload?.kind!=='open'||!Number.isSafeInteger(count)||count<1))return
 // Only the type and a count belong on a locked screen. Never use payload text or URLs.
 const body=test?'התראת הבדיקה התקבלה. ההתראות פועלות במכשיר הזה.':
  count===1?'נוספו מקומות פנויים במעון אחד מהמועדפים שלכם.':
  'נוספו מקומות פנויים ב־'+count+' מעונות מהמועדפים שלכם.'
 e.waitUntil(self.registration.showNotification('מעון קרוב',{
  body,lang:'he',dir:'rtl',icon:scope+'icon-192.png',tag:prefix+payload.kind,renotify:true
 }))
})
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
  const pages=await self.clients.matchAll({type:'window'})
  const win=pages.find(w=>w.url.startsWith(scope))
  if(win){
   try{await win.focus();win.postMessage('updates');return}
   catch{/* The tab may have closed while gaining focus. */}
  }
  await self.clients.openWindow(scope+'#updates')
 })())
})

