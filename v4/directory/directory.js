'use strict'
// Enhance existing HTML only. Searches stay in this page and never change its public URL.
const el = id => document.getElementById(id)
const share = el('share')
if (share) {
  share.hidden = false
  const url = document.querySelector('link[rel=canonical]').href
  share.addEventListener('click',async()=>{
    const status=el('shared')
    if (navigator.share) {
      try { await navigator.share({title:document.title,url}); return }
      catch(err) { if (err.name==='AbortError')return }
    }
    try {
      await navigator.clipboard.writeText(url)
      status.textContent='הקישור הועתק'
    } catch {
      const input=document.createElement('input')
      input.readOnly=true
      input.dir='ltr'
      input.setAttribute('aria-label','קישור להעתקה')
      input.value=url
      status.replaceChildren(input)
      input.select()
    }
  })
}
if (el('filter')) {
  const normalize = s => s.toLowerCase().replace(/[\u0591-\u05c7'"׳״]/g,'').replace(/[-־]/g,' ')
  const rows = [...document.querySelectorAll('[data-row]')].map(node=>({
    node, text:normalize(node.textContent+' '+(node.dataset.extra||'')),
    free:(node.dataset.free||'').split(',').map(Number)
  }))
  const blocks = [...document.querySelectorAll('.bucket')]
  const alphabet = document.querySelector('.alphabet')
  const input=el('find'), select=el('age')
  const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'})
  function matches(r,age,today){
    if(!age)return true
    if(age==='all')return r.free.some(Boolean)
    if(['0','1','2'].includes(age))return r.free[age]>0
    const {day,change}=r.node.dataset
    if(age==='changed')return !!change
    const ago=(today-Date.parse(day))/86400000
    return ago>=0 && ago<7 && (age==='more'?['opened','more'].includes(change):change==='filled')
  }
  function filter(){
    const terms = normalize(input.value).trim().split(/\s+/)
    const age = select?.value
    const today=Date.parse(calendar.format(new Date()))
    let n=0
    for(const r of rows){
      const match = matches(r,age,today)
      r.node.hidden=!(match && terms.every(t=>r.text.includes(t)))
      if(!r.node.hidden)n++
    }
    for(const block of blocks)block.hidden=!block.querySelector('[data-row]:not([hidden])')
    if(alphabet)alphabet.hidden=!!input.value
    el('clear').hidden=!input.value && !age
    el('status').textContent=n===0?'אין התאמות. נסו חיפוש רחב יותר.':n===1?'תוצאה אחת':n.toLocaleString('he-IL')+' תוצאות'
  }
  el('filter').hidden=false
  input.addEventListener('input',filter)
  select?.addEventListener('change',filter)
  el('clear').addEventListener('click',()=>{
    input.value=''
    if(select)select.value=''
    filter()
    input.focus()
  })
  window.addEventListener('pageshow',filter)
  filter()
}
