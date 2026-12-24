'use strict'
// Private replies are displayed only on demand, using a local capability per ticket.
;(()=>{
 const get=id=>document.getElementById(id)
 const url='https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/contact'
 const storage='maon-national-27:tickets',lifetime=30*86400000
 const reason=get('reason'),notice=get('answerStatus'),message=get('message'),consent=get('consent')
 let center='',busy=false
 function destination(){
  const match=location.hash.match(/^#contact\/([fp]?\d{1,9})(?:\/(review))?$/)
  if(match||location.hash==='#contact'){
   center=match?.[1]||''
   get('symbol').hidden=!center
   get('publicCorrection').hidden=!center||!!match?.[2]
   get('symbol').textContent=center?'מזהה מסגרת '+center:''
   reason.selectedIndex=match?(match[2]?5:1):0
   get('contact').focus({preventScroll:true})
   get('contact').scrollIntoView({block:'start'})
  }
 }
 function saved(){
  const rows=JSON.parse(localStorage.getItem(storage)||'[]')
  return rows.filter(r=>r&&/^[a-f0-9]{64}$/.test(r.device)&&Number.isFinite(r.at)&&r.at>Date.now()-lifetime)
 }
 function store(rows){
  if(rows.length)localStorage.setItem(storage,JSON.stringify(rows))
  else localStorage.removeItem(storage)
 }
 const remove=device=>store(saved().filter(t=>t.device!==device))
 function show(text){
  notice.textContent=text
  notice.focus()
 }
 async function request(task,device,fields={}){
  const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({task,device,...fields}),signal:AbortSignal.timeout(18000),
   cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
  if(!res.ok)throw Object.assign(Error('server'),{status:res.status})
  const data=await res.json()
  if(!data.ok)throw Error('network')
  return data
 }
 function error(e){
  if(e.status===429)return 'יש הרבה בקשות כרגע. נסו שוב מאוחר יותר.'
  if(e.status===400)return 'בדקו את תוכן הפנייה, הסירו מידע רגיש ונסו שוב.'
  return 'השירות אינו זמין כרגע. בדקו את החיבור ונסו שוב.'
 }
 function lock(value){
  busy=value
  for(const el of document.querySelectorAll('#contact button,#compose textarea,#compose select,#consent'))el.disabled=value
 }
 async function check(ticket,reply,erase){
  if(busy||erase&&!confirm('למחוק את הפנייה ואת התשובה מהשירות ומהמכשיר?'))return
  lock(true)
  try{
   const data=await request(erase?'remove':'status',ticket.device)
   if(erase){remove(ticket.device);render();show('הפנייה נמחקה.')}
   else if(saved().some(t=>t.device===ticket.device)){
    reply.textContent=data.reply||'עדיין אין תשובה. אפשר לחזור בהמשך.'
    reply.hidden=false
    reply.focus()
   }
  }catch(e){
   if(e.status===404){remove(ticket.device);render();show('הפנייה נמחקה, פג תוקפה או שהיא לא התקבלה בשירות.')}
   else show(error(e))
  }finally{lock(false)}
 }
 function render(){
  const container=get('tickets')
  container.replaceChildren()
  try{
   const tickets=saved()
   get('inbox').hidden=!tickets.length
   for(const t of tickets){
    const row=document.createElement('div'),time=document.createElement('strong'),reply=document.createElement('p')
    time.textContent=new Date(t.at).toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'})
    reply.tabIndex=-1
    reply.hidden=true
    row.className='write'
    row.append(time)
    for(const erase of [false,true]){
     const button=document.createElement('button')
     button.type='button'
     button.textContent=erase?'מחיקת הפנייה':'בדיקת תשובה'
     button.setAttribute('aria-label',button.textContent+' · '+time.textContent)
     button.onclick=()=>check(t,reply,erase)
     row.append(button)
    }
    row.append(reply)
    container.append(row)
   }
  }catch{notice.textContent='נדרשת שמירה מקומית בדפדפן כדי לשלוח פנייה ולצפות במענה.'}
 }
 get('send').onclick=async()=>{
  if(busy)return
  const body=message.value.trim()
  if(body.length<5||body.length>1000){show('יש לכתוב בין 5 ל־1,000 תווים.');message.focus();return}
  if(!consent.checked){show('כדי לשלוח פנייה יש לאשר את השמירה לצורך טיפול.');consent.focus();return}
  let device
  try{
   device=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
   store([{device,at:Date.now()},...saved()])
  }catch{return show('אין אפשרות לשמור מפתח מקומי. הפנייה לא נשלחה.')}
  lock(true)
  try{
   await request('create',device,{topic:reason.selectedIndex,center,body,consent:true})
   message.value='';consent.checked=false
   show('הפנייה התקבלה. תוכלו לבדוק כאן אם התקבלה תשובה במשך 30 יום.')
  }catch(e){
   if(e.status>=400&&e.status<500){remove(device);show(error(e))}
   else show('לא התקבל אישור. בדקו את מצב הפנייה לפני שליחה חוזרת.')
  }finally{render();lock(false)}
 }
 window.addEventListener('storage',e=>{if(!e.key||e.key===storage)render()})
 window.addEventListener('hashchange',destination)
 window.addEventListener('pageshow',render)
 get('compose').hidden=false
 destination()
 render()
})()
