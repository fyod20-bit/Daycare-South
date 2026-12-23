'use strict'

// The generated page supplies only the current public center. No access to
// the map's saved profile, search terms, addresses or imported data is needed.
;(()=>{
 const $=s=>document.querySelector(s)
 const host=$('#centerCommunity')
 if(!host||!window.Community?.create)return
 const {center:id,name,address}=host.dataset
 const path='/daycares/'+id
 if(!/^\d+$/.test(id)||!name||![path,path+'/',path+'/index.html'].includes(location.pathname))return
 const center={id,name}
 const h=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
 const icons={
  family:'M15 21v-2a6.5 5 0 0 0-13 0v2M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4.4a3.5 3.5 0 0 1 0 6.4M22 21v-2a5.8 5 0 0 0-4.5-4.9',
  plus:'M12 4v16M4 12h16',check:'M4 12l5 5L20 6',close:'M6 6l12 12M6 18L18 6'
 }
 const icon=k=>`<svg class="i" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${icons[k]}"/></svg>`
 const modal=document.createElement('dialog')
 if(!modal.showModal)return // Leave the static link to the map in place.
 modal.id='centerReport'
 modal.setAttribute('aria-labelledby','centerReportTitle')
 document.body.append(modal)
 const close=()=>modal.close()
 modal.onclose=()=>{
  if(modal.open)return
  modal.replaceChildren()
  host.querySelector('[data-a="community-write"]')?.focus({preventScroll:true})
 }
 const view=window.Community.create({
  standalone:true,$,h,icon,
  eligible:d=>d===center,item:k=>k===id?center:null,key:d=>d.id,addr:()=>address,
  ages:['תינוקות','פעוטות','בוגרים'],age:-1,
  day:d=>new Date(d).toLocaleDateString('he-IL',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric'}),
  options:list=>list.map(([v,t])=>`<option value="${h(v)}">${h(t)}</option>`).join(''),
  button:(action,body,cls)=>`<button type="button" class="${cls}" data-a="${action}">${body}</button>`,
  link:(_,title)=>`<a href="/info#privacy" target="_blank" rel="noopener noreferrer">${h(title)}</a>`,
  backFor:()=>close,active:()=>modal.open,
  dialog(_,title,body){
   modal.innerHTML=`<div class="centerReportTitle"><h2 tabindex="-1" id="centerReportTitle">${h(title)}</h2>
    <button type="button" aria-label="סגירה">${icon('close')}</button></div>${body}`
   modal.querySelector('.centerReportTitle button').onclick=close
   if(!modal.open)modal.showModal()
   modal.scrollTop=0
   $('#centerReportTitle').focus({preventScroll:true})
  }
 })
 host.classList.add('communityPanel')
 host.setAttribute('aria-labelledby','communityHeading')
 host.innerHTML=view.panel(center)
 host.addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.a
  if(action==='community-write')view.compose(id)
  if(action==='community-retry')view.retry(id)
 })
 view.mount(center)
})()
