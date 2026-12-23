'use strict'
// When deployed at the national root, the build includes a list of approved,
// hash-pinned public resources. A direct source preview stays push-only.
const scope = self.registration.scope
const branch = id => typeof id==='string' && /^[1-9]\d{0,8}$/.test(id)
const release = /* MAON_OFFLINE */null

if(release && new URL(scope).pathname==='/' && self.caches) offline(release)
else {
  self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
  self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
}

function offline({files,revision,ui}) {
  const prefix='maon-national-public-'
  const current=prefix+revision
  // Cache keys are generated from build output, never from a visitor's URL.
  const key=path=>scope+path+'?release='+files[path]
  const previous=async()=> (await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==current)
  const cached=async(cache,path)=>cache.match(key(path),{ignoreVary:true})
  const digest=async response=>{
    const bytes=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer())
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  }
  async function install() {
    const prior=await Promise.all((await previous()).map(k=>caches.open(k)))
    const cache=await caches.open(current)
    const paths=Object.keys(files)
    async function prepare(path) {
      // Only the changed assets need downloading on a daily update.
      for(const old of prior){
        const hit=await cached(old,path)
        if(hit){await cache.put(key(path),hit);return}
      }
      const response=await fetch(scope+path,{
        credentials:'omit',cache:'reload',referrerPolicy:'no-referrer',redirect:'error',
        signal:AbortSignal.timeout(45000)
      })
      if(!response.ok || await digest(response)!==files[path])throw Error('Incomplete national release')
      await cache.put(key(path),response)
    }
    try{
      for(let i=0;i<paths.length;i+=6){
        const batch=await Promise.allSettled(paths.slice(i,i+6).map(prepare))
        if(batch.some(r=>r.status==='rejected'))throw Error('Offline installation interrupted')
      }
    }catch(e){
      // A failed update must never discard the last complete installation.
      await caches.delete(current)
      throw e
    }
    await self.skipWaiting()
  }
  self.addEventListener('install',e=>e.waitUntil(install()))
  self.addEventListener('activate',e=>e.waitUntil((async()=>{
    await self.clients.claim()
    for(const name of await previous())await caches.delete(name)
  })()))
  self.addEventListener('message',e=>{
    if(e.data==='maon:offline')e.source?.postMessage({type:'maon:offline',ui,revision})
  })

  async function respond(req,path) {
    const hit=await caches.open(current).then(c=>cached(c,path)).catch(()=>null)
    if(!hit)return fetch(req)
    if(path!=='' && path!=='snapshot.json' && path!=='timeline.json')return hit
    // Get the latest published reports when connected. Never replace a file
    // within a verified offline bundle. A new install swaps the entire set.
    try{
      const res=await fetch(req,{cache:'no-store',signal:AbortSignal.timeout(path?7500:4500)})
      if(!res.ok || res.redirected)return hit
      if(path){
        const value=await res.clone().json()
        if(path==='snapshot.json'?Array.isArray(value)&&value.length>0:value?.v===1&&value.days&&value.moe)return res
      }else{
        const doc=await res.clone().text()
        const version=doc.match(/<meta name="maon-build" content="([\d.]+)">/)?.[1]
        if(version && version.localeCompare(ui,'en',{numeric:true})>=0 && doc.includes('</html>'))return res
      }
    }catch{/* The verified national release is usable without connectivity. */}
    return hit
  }
  self.addEventListener('fetch',event=>{
    const req=event.request
    if(req.method!=='GET'||!req.url.startsWith(scope)||req.headers.has('Authorization')||req.headers.has('Range'))return
    const url=new URL(req.url)
    let path=url.pathname.slice(1)
    if(path==='index.html')path=''
    if(!Object.hasOwn(files,path))return
    // Never reply to a newer document's versioned requests with old code.
    if(path && url.search && url.search!=='?ui='+ui &&
      !(path.startsWith('addr-')&&url.search==='?ui=4.3.0'))return
    if(path==='' && req.mode!=='navigate')return
    event.respondWith(respond(req,path))
  })
}

self.addEventListener('push',e=>{
  let p
  try { p=e.data?.json() } catch { return }
  const test=p?.kind==='test'
  if(!test && (p?.kind!=='open'||!Number.isInteger(p.count)||p.count<1||p.count>9720))return
  // Keep names, age groups and locations off the lock screen. Never use
  // message-supplied links, HTML, titles or text, even for notification clicks.
  const id=!test&&p.count===1&&branch(p.id)?p.id:''
  const body=test?'התראת הבדיקה התקבלה. ההתראות פועלות במכשיר הזה.':
    p.count===1?'דווח על מקומות פנויים נוספים בקבוצה שבחרתם. לחצו לפרטים.':
    'דווח על מקומות פנויים נוספים ב־'+p.count+' קבוצות שבחרתם. לחצו לפרטים.'
  e.waitUntil(self.registration.showNotification('מעון קרוב',{
    body,lang:'he',dir:'rtl',icon:scope+'shared/icon-192.png',
    tag:'maon-national-'+p.kind,renotify:true,data:{id}
  }))
})
self.addEventListener('notificationclick',e=>{
  e.notification.close()
  const id=e.notification.data?.id
  const target=scope+(branch(id)?'#daycare='+id:'#alerts')
  e.waitUntil(self.clients.openWindow(target))
})
