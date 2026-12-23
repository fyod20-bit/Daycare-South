'use strict'
// Only the public listing is loaded. No location, query, or personal tracking travels in this request.
;(() => {
  const el=id=>document.getElementById(id)
  const root=el('contactCenter'), call=el('callCenter')
  if(!call || !root)return
  const status=el('phoneStatus'), copy=el('copyNumber')
  function reveal(number){
    const digits=String(number).replace(/\D/g,'')
    call.href='tel:'+digits
    call.querySelector('bdi').textContent=number
    call.hidden=copy.hidden=false
    status.replaceChildren()
    copy.onclick=async()=>{
      try {
        await navigator.clipboard.writeText(digits)
        status.textContent='המספר הועתק'
      } catch {
        const field=document.createElement('input')
        field.value=digits
        field.dir='ltr'
        field.readOnly=true
        field.setAttribute('aria-label','מספר טלפון להעתקה ידנית')
        status.replaceChildren('להעתקה ידנית ',field)
        field.focus()
        field.select()
      }
    }
  }
  async function load(){
    status.textContent='טוענים את מספר הטלפון…'
    try{
      const res=await fetch('/listings.json',{credentials:'omit',cache:'no-cache',referrerPolicy:'no-referrer',
        signal:globalThis.AbortSignal?.timeout?.(12000)})
      if(!res.ok)throw Error('No listings')
      const row=MaonContact.resolve(await res.json(),root.dataset)
      if(!row || row.kind==='family' || row.city!==root.dataset.city ||
        row.name!==root.querySelector('h1').textContent || MaonContact.type(row)!=='mobile')throw Error('No match')
      reveal(row.phone)
    }catch{
      const retry=document.createElement('button')
      retry.type='button'
      retry.textContent='ניסיון נוסף'
      retry.onclick=load
      status.replaceChildren('לא ניתן להציג את מספר הטלפון כרגע. ',retry)
    }
  }
  if(call.hidden)load()
  else reveal(call.querySelector('bdi').textContent)
})()
