'use strict'
// Preserve the previous string for a single town. New choices use typed
// keys, so a town, district and council sharing a name remain distinct.
const DaycareAreas=(()=>{
 const fields={t:'town',d:'district',r:'council',n:'subdistrict'}
 const types={t:'יישובים',d:'מחוזות',r:'מועצות'}
 const label=(kind,name)=>({t:name,d:(name.includes('שומרון')?'אזור ':'מחוז ')+name,r:'מועצה אזורית '+name})[kind]
 function build(list,byTown,normalize,compare,popular=[]){
  const entries=new Map(),names=list.map(t=>t.name)
  function add(k,name,t){
   if(!name||typeof name!=='string')return
   const id=k+':'+name
   if(!entries.has(id)){
    const long=label(k,name),variants=[name,long]
    if(k==='r')variants.push('מועצת '+name,'מ.א. '+name,'מועצה '+name)
    if(name==='ערבות הירדן')variants.push('בקעת הירדן','מועצה אזורית בקעת הירדן')
    if(name==='כנרת')variants.push('כינרת')
    if(k==='r')variants.push(name.replace(/(^| )הגליל ה/,'$1גליל '))
    if(k==='d')variants.push(name.replace(/^ה/,''),'מחוז '+name.replace(/^ה/,''))
    entries.set(id,{id,k,name,label:long,terms:[...new Set([...variants.map(normalize),...(k==='t'?t.variants||[]:[])])],members:[],count:0})
   }
   const row=entries.get(id)
   row.members.push(t.name)
   row.count+=t.rows.length
  }
  // Expand links and profiles from 4.7.2 to their original constituent towns.
  // Subdistricts are never options and new links only contain visible filters.
  const legacy=new Map()
  for(const t of list){
   add('t',t.name,t)
   const data=byTown[t.name]
   if(!Array.isArray(data))continue
   add('d',data[0],t)
   add('r',data[2],t)
   if(data[1]){
    const id='n:'+data[1]
    if(!legacy.has(id))legacy.set(id,[])
    legacy.get(id).push('t:'+t.name)
   }
  }
  const rows=[...entries.values()]
  const rank=t=>t.k==='t'&&popular.includes(t.name)?popular.indexOf(t.name):popular.length
  function options(q='',kind=''){
   const term=normalize(q)
   const found=[]
   for(const row of rows){
    if(kind&&row.k!==kind)continue
    const score=term?Math.min(...row.terms.map(t=>t===term?0:t.startsWith(term)?1:t.includes(term)?2:3)):0
    if(score<3)found.push({row,score})
   }
   return found.sort((a,b)=>a.score-b.score||Number(a.row.k!=='t')-Number(b.row.k!=='t')||
    (!term&&rank(a.row)-rank(b.row))||compare(a.row.name,b.row.name)).map(f=>f.row)
  }
  const keys=scope=>[...new Set((Array.isArray(scope)?scope:typeof scope==='string'&&scope?['t:'+scope]:[]).flatMap(k=>legacy.get(k)||[k]).filter(k=>entries.has(k)))]
  function pack(selected){
   const clean=keys(selected)
   return clean.length===0?'':clean.length===1&&clean[0].startsWith('t:')?clean[0].slice(2):clean
  }
  function cities(scope){
   const ids=keys(scope)
   if(!ids.length)return null
   return new Set(ids.flatMap(id=>entries.get(id).members))
  }
  function title(scope,full=false){
   const ids=keys(scope)
   if(!ids.length)return 'כל הארץ'
   const first=entries.get(ids[0])
   if(ids.length===1)return first.k==='r'&&!full?'מ.א. '+first.name:first.label
   if(full&&ids.length<=3)return ids.map(id=>entries.get(id).label).join(', ')
   return ids.every(k=>k.startsWith('t:'))?ids.length+' יישובים':ids.length+' אזורים'
  }
  function append(params,scope){
   for(const id of keys(scope))params.append(fields[id[0]],id.slice(2))
  }
  function parse(params){
   const ids=[]
   for(const [kind,field] of Object.entries(fields))for(const value of params.getAll(field)){
    const id=kind+':'+value
    if(!entries.has(id)&&!legacy.has(id))return null
    ids.push(id)
   }
   return pack(ids)
  }
  return {keys,pack,cities,title,append,parse,entries,names,options}
 }

 // The draft belongs to this one modal. Closing without applying it never
 // writes the profile, including when the picker is nested in Filters.
 function picker(index,initial,{dialog,host,h,icon,countLabel,finish,cancel,applyText}){
  let kind='t',selected=new Set(index.keys(initial)),limit=60
  dialog('areas','יישובים ואזורים',`<div class="areaPicker">
   <div class="areaHead">
    <p>אפשר לשלב כמה יישובים ואזורים באותו חיפוש.</p>
    <div class="areaBox">${icon('search')}<input id="areaQuery" type="text" placeholder="יישוב, מחוז או מועצה" aria-label="חיפוש יישוב, מחוז או מועצה" enterkeyhint="search" autocomplete="off" spellcheck="false"><button type="button" id="areaErase" aria-label="ניקוי שדה החיפוש" hidden>${icon('close')}</button></div>
    <div class="areaKinds" role="group" aria-label="סוג אזור">${Object.entries(types).map(([k,name])=>'<button type="button" data-kind="'+k+'">'+name+'</button>').join('')}</div>
    <div id="areaSelected" aria-label="בחירות" role="group"></div>
    <div class="areaSummary"><span id="areaCount" role="status" aria-live="polite"></span><button id="areaClear" type="button">כל הארץ</button></div>
   </div>
   <div id="areaOptions" role="group" aria-label="אפשרויות לבחירה"></div>
   <div class="areaFoot">
    <button type="button" class="primary" id="areaApply">${h(applyText)}</button>
    <button type="button" class="soft" id="areaCancel">ביטול</button>
   </div>
  </div>`,'areaDialog')
  const el=id=>host.querySelector('#'+id),box=el('areaOptions'),input=el('areaQuery'),chips=el('areaSelected')
  const number=n=>n===1?'יישוב אחד':n.toLocaleString('he-IL')+' יישובים'
  const counts=set=>set.reduce((sum,t)=>sum+index.entries.get('t:'+t).count,0)
  function update(){
   const members=index.cities([...selected])
   chips.hidden=selected.size===0
   chips.innerHTML=Array.from(selected,k=>{
    const title=index.entries.get(k).label
    return `<button type="button" class="chip" data-drop="${h(k)}" aria-label="הסרת ${h(title)}">${h(title)} ${icon('close')}</button>`
   }).join('')
   const names=members?[...members]:index.names
   el('areaCount').textContent=(members?number(names.length):'כל הארץ')+' · '+countLabel(counts(names))+' לפני סינון'
   el('areaClear').textContent=members?'ניקוי הבחירה':'איפוס חיפוש'
   for(const c of box.querySelectorAll('input[data-area-key]'))c.checked=selected.has(c.dataset.areaKey)
  }
  function paint(keep=false){
   const term=input.value.trim()
   const results=index.options(term,term?'':kind)
   for(const btn of host.querySelectorAll('[data-kind]'))btn.setAttribute('aria-pressed',String(!term&&kind===btn.dataset.kind))
   el('areaErase').hidden=!input.value
   const prev=box.scrollTop
   const header=term?'תוצאות מכל האזורים':kind==='r'?'מועצות אזוריות':kind==='t'?'יישובים נפוצים ואחרים לפי א״ב':types[kind]
   box.innerHTML=`<div class="areaListTitle">${header} · ${results.length}</div>`+
    results.slice(0,limit).map(row=>{
     const group=row.k!=='t'
     return `<div class="areaRow"><label>
       <input type="checkbox" data-area-key="${h(row.id)}" value="${h(row.id)}" ${selected.has(row.id)?'checked':''}>
       <span class="areaName">${h(row.label)}${group?'<small>'+number(row.members.length)+' עם מעונות במאגר</small>':''}</span>
       <span class="areaN">${countLabel(row.count)}</span></label>
       ${group?'<details><summary>אילו יישובים כלולים?</summary><p>'+h(row.members.join(' · '))+'</p></details>':''}</div>`
    }).join('')+(results.length>limit?'<button type="button" id="areaMore" class="soft">הצגת יישובים נוספים</button>':'')+
    (!results.length?'<p class="areaEmpty" role="status">אין התאמה בין היישובים והאזורים שבמאגר. נסו שם אחר.</p>':'')
   box.scrollTop=keep?prev:0
   if(el('areaMore'))el('areaMore').onclick=()=>{
    const old=limit
    limit+=60;paint(true)
    box.querySelectorAll('[data-area-key]')[old]?.focus()
   }
  }
  box.onchange=e=>{
   const id=e.target.dataset.areaKey
   if(!id)return
   if(e.target.checked)selected.add(id)
   else selected.delete(id)
   update()
  }
  chips.onclick=e=>{
   const b=e.target.closest('[data-drop]')
   if(!b)return
   const i=[...chips.children].indexOf(b)
   selected.delete(b.dataset.drop);update()
   ;(chips.children[i]||chips.lastElementChild||input).focus()
  }
  for(const btn of host.querySelectorAll('[data-kind]'))btn.onclick=()=>{
   kind=btn.dataset.kind;input.value='';limit=60;paint()
  }
  input.oninput=()=>{limit=60;paint()}
  input.onkeydown=e=>{if((e.key==='Enter'||e.key==='ArrowDown')&&!e.isComposing){
   e.preventDefault();box.querySelector('input')?.focus()
  }}
  input.onfocus=()=>input.select()
  el('areaErase').onclick=()=>{input.value='';paint();input.focus()}
  el('areaClear').onclick=()=>{selected.clear();input.value='';limit=60;paint();update()}
  el('areaApply').onclick=()=>finish(index.pack([...selected]))
  el('areaCancel').onclick=cancel
  paint();update()
 }
 return {build,picker}
})()
if(typeof module!=='undefined'&&module.exports)module.exports=DaycareAreas
