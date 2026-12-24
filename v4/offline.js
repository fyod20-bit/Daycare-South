'use strict'

// The search cache shares the national push worker. Registration must never
// prompt for notification permission or touch an existing push subscription.
;(()=>{
  const host=location.hostname
  if(!['maon-karov.pages.dev','localhost','127.0.0.1','[::1]'].includes(host) ||
     !['/','/index.html'].includes(location.pathname))return
  let status='מכינים את המפה והרשימה לשימוש ללא חיבור…'
  const version=document.querySelector('meta[name="maon-build"]')?.content
  const render=()=>{
    const output=document.getElementById('offlineStatus')
    if(output && output.textContent!==status)output.textContent=status
  }
  const set=s=>{status=s;render()}
  const panel=document.getElementById('modalBody')
  if(panel)new MutationObserver(render).observe(panel,{childList:true,subtree:true})
  const unavailable=()=>set('לשימוש באתר במכשיר הזה נדרש כרגע חיבור לאינטרנט.')
  if(!window.isSecureContext || !navigator.serviceWorker || !window.caches)return unavailable()
  const sw=navigator.serviceWorker
  const scope=new URL('/',location.href).href
  const script=scope+'alerts-sw.js'
  let ready=false
  const inspect=worker=>{
    if(worker?.scriptURL===script)worker.postMessage('maon:offline')
  }
  sw.addEventListener('message',e=>{
    if(e.source?.scriptURL!==script || e.data?.type!=='maon:offline')return
    ready=true
    if(e.data.ui!==version)return set('הגרסה השמורה שונה מהגרסה הפתוחה. כדאי לטעון את האתר מחדש עם חיבור לאינטרנט.')
    set('מפת הבסיס והרשימה זמינות גם ללא חיבור. לרענון, לסנכרון ולהצגת רחובות נדרש אינטרנט.')
  })
  sw.addEventListener('controllerchange',()=>inspect(sw.controller))
  const register=async()=>{
    try{
      inspect(sw.controller)
      const reg=await sw.register(script,{scope,updateViaCache:'none'})
      inspect(reg.active)
      const installing=reg.installing
      installing?.addEventListener('statechange',()=>{
        if(installing.state==='activated')inspect(installing)
        if(installing.state==='redundant'&&!ready)unavailable()
      })
    }catch{if(!ready)unavailable()}
  }
  window.addEventListener('online',register)
  if(document.readyState==='complete')register()
  else window.addEventListener('load',register,{once:true})
})()
