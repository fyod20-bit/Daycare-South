'use strict'
// One cache per compatible UI build. Leave other GitHub Pages projects untouched.
const build='3.1.1'
const prefix='maon-karov-south-', cache=prefix+build
const scope=self.registration.scope
const resources=[
 './','index.html','update.html','upgrade.js','manifest.webmanifest','Heebo.ttf','icon.svg','coast.svg','landscape.svg',
 'icon-192.png','icon-512.png','maskable-512.png',
 'lookout.webp','animals.webp','rubik-hebrew-wght-normal.woff2','rubik-latin-wght-normal.woff2',
 'garden.css','style.css','mapview.css','leaflet.css','profile.css','family.css','trends.css','push.css','v3.css',
 'leaflet.js','feed.js','map.js','icons.js','age.js','changes.js','mapview.js','address.js',
 'match.js','profile.js','family.js','trends.js','push.js','app.js',
 'centers.json','history.json','notes.json','facts.json','fixes.json','towns.json','city.json'
]
const local=new Set(resources.map(p=>new URL(p,scope).href))
const pages=new Set([scope,scope+'index.html',scope+'update.html'])
const cacheKey=url=>url.endsWith('.json')?url:url+'?ui='+build
const marker='<meta name="maon-build" content="'+build+'">'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cache)
 await c.addAll([...local].map(url=>new Request(cacheKey(url),{cache:'reload'})))
 // Don't activate an incomplete deployment or an older HTML file served by an edge cache.
 for(const url of pages){
  const doc=await c.match(cacheKey(url))
  if(!doc||!(await doc.text()).includes(marker))throw Error('Inconsistent app release')
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cache)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('message',e=>{
 if(e.data==='maon:version')e.source?.postMessage({type:'maon:version',build})
})
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(scope))return
 const url=new URL(r.url), requested=url.searchParams.get('ui')
 url.search='';url.hash=''
 if(!local.has(url.href))return
 // A newer document must not receive scripts from a previous release.
 if(requested&&requested!==build&&!pages.has(url.href))return
 e.respondWith((async()=>{
  const c=await caches.open(cache)
  const key=cacheKey(url.href), hit=await c.match(key)
  const page=pages.has(url.href)
  const history=url.href===scope+'history.json'
  const dynamic=history||url.href===scope+'centers.json'
  if(hit&&!dynamic&&!page)return hit
  try{
   const res=await fetch(r,{signal:AbortSignal.timeout(page?3000:4400),cache:'no-store'})
   if(!res.ok)return hit||res
   if(page){
    // Keep the last coherent offline shell. Ignore legacy, partial or stale HTML.
    const text=await res.clone().text()
    const next=text.match(/<meta name="maon-build" content="(\d+\.\d+\.\d+)">/)?.[1]
    if(hit&&(!next||next.localeCompare(build,'en',{numeric:true})<0||!text.includes('</html>')))return hit
   }
   if(dynamic){
    const a=await res.clone().json()
    const valid=history ? a?.v===1&&a.days&&typeof a.days==='object'&&!Array.isArray(a.days)
                        : Array.isArray(a)&&a.length>=75
    if(valid)await c.put(key,res.clone())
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

