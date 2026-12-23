'use strict'
// Push only. The national app and its reports always use the network normally.
const scope = self.registration.scope
const branch = id => typeof id==='string' && /^[1-9]\d{0,8}$/.test(id)

self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',e=>{
  let p
  try { p=e.data?.json() } catch { return }
  const test=p?.kind==='test'
  if(!test && (p?.kind!=='open'||!Number.isInteger(p.count)||p.count<1||p.count>120))return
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
