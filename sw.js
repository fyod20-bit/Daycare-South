'use strict'
// Release the old offline shell while keeping this registration available
// for existing opted-in subscriptions. Do not intercept national requests.
const build='4.7.0',scope=self.registration.scope
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(/^maon-karov-south-\d+\.\d+\.\d+$/.test(k))await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('message',e=>{
 if(e.data==='maon:version')e.source?.postMessage({type:'maon:version',build})
})
self.addEventListener('push',e=>{
 let p
 try{p=e.data?.json()}catch{return}
 const test=p?.kind==='test'
 if(!test&&(p?.kind!=='open'||!Number.isSafeInteger(p.count)||p.count<1))return
 const body=test?'התראת הבדיקה התקבלה.':
  'נוספו מקומות במעונות שבחרתם בגרסת הדרום. לחצו לפרטים.'
 e.waitUntil(self.registration.showNotification('מעון קרוב',{
  body,lang:'he',dir:'rtl',icon:scope+'icon-192.png',tag:'maon-karov-south-'+p.kind,renotify:true
 }))
})
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil(self.clients.openWindow('https://maon-karov.pages.dev/#updates'))
})
