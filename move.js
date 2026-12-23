'use strict'
;(()=>{
 const $=id=>document.getElementById(id),prefix='maon-karov-27:'
 const api=window.SouthTransfer
 if(!api)return
 const route=api.allowedHash(location.hash)
 const home=api.national+'/'
 const named=location.hash==='#transfer'
 const go=$('continue')
 go.href=home+route
 // Never include query parameters, unknown fragments or arbitrary targets.
 if('serviceWorker' in navigator){
  navigator.serviceWorker.getRegistration('./').then(r=>{
   if(r?.scope===new URL('./',location.href).href&&r.active?.scriptURL.split('?')[0]===new URL('sw.js',location.href).href)return r.update()
  }).catch(()=>{})
 }
 // Existing public share links and private invite fragments already express
 // a target. Only a plain visit can pause for previously saved records.
 if(route&&route!=='#alerts'&&route!=='#saved'&&route!=='#compare'&&route!=='#family'){
  location.replace(go.href);return
 }
 let problem=false
 function read(k){
  try{return JSON.parse(localStorage.getItem(prefix+k))}
  catch{problem=true;return null}
 }
 const token=x=>typeof x==='string'&&/^[\w-]{43}$/.test(x)
 const editable=()=>api.collect(read('records'),read('compare'),$('profile').checked?read('profile'):null)
 const {data,omitted}=editable()
 const family=read('family'),sub=read('push')
 const board=token(family?.secret),push=token(sub?.key)
 const portableBoard=api.room(family)
 const tracked=Object.keys(data.records).length
 const present=!!(tracked||data.compare.length||data.profile)
 const privateLocation=read('recent')?.length>0
 const management=named||route==='#alerts'&&push
 if(!management&&!present&&!board&&!push&&!privateLocation&&!problem&&!omitted){
  location.replace(go.href);return
 }
 $('options').hidden=$('local').hidden=false
 $('moving').hidden=!present&&!portableBoard
 $('withBoard').hidden=$('boardNotice').hidden=!portableBoard
 $('backup').hidden=!present
 $('withProfile').hidden=!data.profile
 $('selection').textContent=(!tracked?'':'מועדפים או מעקב אישי ב־'+tracked+' כרטיסים. ')+
  (data.compare.length?'מעונות בהשוואה · '+data.compare.length:'')
 $('board').hidden=!board
 $('subscription').hidden=!push
 if(!present&&!board&&!push&&!problem&&!omitted)$('intro').textContent='לא נמצאו מועדפים או הערות להעברה בדפדפן הזה. אם שמרתם אותם במכשיר אחר, פתחו בו את הקישור הישן.'
 if(problem||omitted)$('problem').textContent='לא הצלחנו לקרוא חלק מהמידע הישן. הנתונים המקוריים נשארים במכשיר הזה. בדקו שהדפדפן מאפשר אחסון מקומי.'
 // The board secret is never written to markup or the backup.
 $('join').onclick=()=>{
  const current=read('family')
  if(token(current?.secret))location.assign(home+'#family='+current.secret)
  else $('problem').textContent='הלוח השתנה בלשונית אחרת. רעננו את העמוד.'
 }
 let child,waiting=false,timer
 function setResult(message){$('result').textContent=message}
 function fallback(){
  waiting=false
  setResult('אם ההעברה לא נפתחה, אפשר לעבור בעזרת קובץ גיבוי פרטי.')
  $('backup').open=true
 }
 function selected(allowRoom=false){
  const {data}=editable()
  if(!Object.keys(data.records).length&&!data.compare.length&&!data.profile&&!(allowRoom&&portableBoard&&$('carryBoard').checked)){
   setResult('אין נתונים להעברה בבחירה הזו.'+(allowRoom&&portableBoard?' כדי להעביר את הלוח, סמנו את האפשרות למעלה.':''))
   return null
  }
  return data
 }
 $('download').onclick=()=>{
  const pkg=selected()
  if(!pkg)return
  const blob=new Blob([JSON.stringify(pkg)],{type:'application/json'})
  const url=URL.createObjectURL(blob),link=document.createElement('a')
  link.download='maon-south-2026-27.json';link.href=url
  document.body.appendChild(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
  setResult('פתחו את הקובץ במסך הייבוא באתר הארצי.')
 }
 $('transfer').onclick=()=>{
  if(!selected(true))return
  clearTimeout(timer)
  child=window.open(home+'#transfer','_blank')
  if(!child)return fallback()
  waiting=true
  setResult('האתר הארצי נפתח בלשונית חדשה. עברו אליה כדי לאשר את הייבוא.')
  timer=setTimeout(fallback,45000)
 }
 window.addEventListener('message',e=>{
  if(!child||e.source!==child||e.origin!==api.national)return
  if(e.data?.type==='south-ready-v1'&&waiting){
   waiting=false;clearTimeout(timer)
   const value=selected(true)
   const current=$('carryBoard').checked&&api.room(read('family'))
   const board=current&&current.secret===portableBoard?.secret&&current.me===portableBoard.me?current:null
   if(value)child.postMessage({type:'south-data-v1',value,board},api.national)
  }else if(e.data?.type==='south-accepted-v1'){
   waiting=false;clearTimeout(timer);child=null
   setResult('הייבוא לאתר הארצי הושלם. העותק המקורי נשאר כאן.')
  }
 })
 async function cancelSubscription(confirmed=false){
  const old=read('push')
  if(!token(old?.key))return
  if(!confirmed&&!confirm('לבטל את מינוי ההתראות של גרסת הדרום בדפדפן הזה? ההתראות באתר הארצי ימשיכו לפעול.'))return
  const btn=$('cancel'),status=$('pushResult')
  btn.disabled=true;status.textContent='מבטלים את המינוי הישן…'
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000)
  try{
   try{localStorage.setItem(prefix+'push',JSON.stringify({mode:'deleting',key:old.key}))}catch{}
   // Revoke only the old installation, never a different GitHub project or a sub-scope.
   const remote=fetch('https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v3/push',{
    method:'DELETE',headers:{'X-Maon-Key':old.key},credentials:'omit',referrerPolicy:'no-referrer',
    signal:controller.signal,redirect:'error',cache:'no-store'
   }).then(r=>{if(!r.ok&&r.status!==404)throw Error()})
   const device=(async()=>{
    const reg=await navigator.serviceWorker?.getRegistration('./')
    if(reg?.scope!==new URL('./',location.href).href||reg.active?.scriptURL.split('?')[0]!==new URL('sw.js',location.href).href)return
    const active=await reg.pushManager?.getSubscription()
    if(active&&!await active.unsubscribe()&&await reg.pushManager.getSubscription())throw Error()
   })()
   const done=await Promise.allSettled([remote,device])
   if(done.some(v=>v.status==='rejected'))throw Error()
   if(read('push')?.key===old.key)localStorage.removeItem(prefix+'push')
   status.textContent='ההתראות הישנות בוטלו במכשיר הזה.'
   btn.hidden=true
  }catch{
   status.textContent='הביטול טרם הושלם. בדקו את החיבור ונסו שוב.'
   btn.disabled=false
  }finally{clearTimeout(timeout)}
 }
 $('cancel').onclick=()=>cancelSubscription()
 function retry(){if(read('push')?.mode==='deleting'&&!$('cancel').disabled)cancelSubscription(true)}
 window.addEventListener('online',retry)
 if(push&&sub.mode==='deleting')retry()
 $('erase').onclick=()=>{
  if(!confirm('למחוק את המידע האישי שנשמר בגרסת הדרום בדפדפן הזה? ודאו ששמרתם את קישור ההזמנה ללוח.'))return
  waiting=false;child=null;clearTimeout(timer)
  try{
   for(const k of ['profile','records','compare','recent','prefs','seen','history','family'])localStorage.removeItem(prefix+k)
   $('eraseResult').textContent='העותק הישן נמחק בדפדפן הזה.'
   $('erase').hidden=$('moving').hidden=$('board').hidden=true
  }catch{$('eraseResult').textContent='לא ניתן לאמת את המחיקה. בדקו את הגדרות האחסון בדפדפן.'}
 }
})()
