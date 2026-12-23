'use strict'

;(()=>{
  const $=id=>document.getElementById(id)
  const root=$('contactCenter')
  if(!root)return
  const id=root.dataset.center
  const call=$('callCenter'), status=$('phoneStatus'), copy=$('copyNumber')
  const map='/#daycare='+id
  function show(number) {
    const digits=number.replace(/\D/g,'')
    call.href='tel:'+digits
    call.querySelector('bdi').textContent=number
    call.hidden=copy.hidden=false
    status.replaceChildren()
    copy.setAttribute('aria-label','העתקה של מספר הטלפון')
    copy.onclick=async()=>{
      try{
        await navigator.clipboard.writeText(digits)
        status.textContent='המספר הועתק'
      }catch{
        const input=document.createElement('input')
        input.readOnly=true
        input.dir='ltr'
        input.setAttribute('aria-label','מספר טלפון להעתקה ידנית')
        input.value=digits
        status.replaceChildren('להעתקה ידנית ',input)
        input.focus()
        input.select()
      }
    }
  }
  const conflict=$('addressConflict'),mobile=root.dataset.mobile==='true'
  async function loadNumber() {
    if(mobile)status.textContent='טוענים את מספר הטלפון…'
    try {
      // The app already publishes this file. Do not generate a second list of mobile numbers.
      const ui=document.querySelector('meta[name="maon-build"]').content
      const res=await fetch('/snapshot.json?ui='+ui,{credentials:'omit',referrerPolicy:'no-referrer',
        cache:'no-cache',signal:globalThis.AbortSignal?.timeout?.(12000)})
      if(!res.ok)throw Error('snapshot')
      const item=MaonContact.resolve(await res.json(),root.dataset)
      if(!item)throw Error('branch')
      if(conflict&&item.addr&&item.addr!=='כתובת לא מאומתת'){
        conflict.textContent='כתובת לא מאומתת לפי המאגר · '+item.addr+'. '
      }
      if(!mobile)return
      if(MaonContact.type(item)!=='mobile')throw Error('number')
      show(item.phone)
    } catch {
      if(!mobile)return
      const retry=document.createElement('button'),link=document.createElement('a')
      retry.type='button'
      retry.textContent='ניסיון נוסף'
      retry.onclick=loadNumber
      link.href=map
      link.textContent='בדיקה בכרטיס המפה'
      status.replaceChildren('לא ניתן לטעון את הטלפון כרגע. ',retry,link)
    }
  }
  if(mobile||conflict)loadNumber()
  if(call&&!mobile)show(call.querySelector('bdi').textContent)

  // The map sends a distance label only when the user opens this profile.
  if(window.BroadcastChannel)try {
    const channel=new BroadcastChannel('maon-distance-'+id)
    channel.onmessage=e=>{
      if(typeof e.data?.text!=='string'||e.data.text.length>65)return
      $('fromMap').textContent=' · מנקודת המוצא בחיפוש '+e.data.text
      $('fromMap').hidden=false
      channel.close()
    }
    channel.postMessage('ready')
    setTimeout(()=>channel.close(),5000)
    window.addEventListener('pagehide',()=>{channel.close();$('fromMap').textContent=''})
  }catch{/* The profile also works when opened independently. */}

  // Display existing age choices without creating or updating a push subscription.
  const key='maon-national-27:push',caption=$('alertCaption')
  function readAlerts(){
    caption.textContent='התראה כשמתפנה מקום'
    try {
      const saved=JSON.parse(localStorage.getItem(key))
      if(!saved||!['active','stale'].includes(saved.mode))return
      const ages=['תינוקות','פעוטות','בוגרים'].filter((_,i)=>saved.watches.some(w=>w.id===id&&w.age===i))
      if(!ages.length)return
      const live=saved.mode==='active' && window.Notification?.permission==='granted' && Date.now()-saved.time<180*86400000
      caption.textContent=(live?'התראות פעילות':'התראות למעון')+' · '+ages.join(', ')
    }catch{/* Storage may be disabled. */}
  }
  window.addEventListener('pageshow',readAlerts)
  window.addEventListener('storage',e=>{if(!e.key||e.key===key)readAlerts()})
  readAlerts()
})()
