'use strict'

// Public report dates only. Days with no new source report are not measurements.
// Symbols identify branches, while the institution code guards against re-use.
const Timeline = (()=>{
 const calendar = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'})
 const dateCache = new WeakMap()
 const allowedYears = /^202[67]-\d{2}-\d{2}$/
 const dayOK = s=>allowedYears.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s
 const idOK = s=>/^[1-9]\d{0,8}$/.test(s)
 const slotsOK = s=>Array.isArray(s) && s.length===3 && s.every(n=>n===null || (Number.isSafeInteger(n)&& n>=0 && n<=9999))
 const record = x=>x!==null && typeof x==='object' && !Array.isArray(x)
 const dayOf = raw=>{
  const parts=String(raw).split(/[.\/]/)
  const day=parts.length===3 ? parts[2]+'-'+parts[1].padStart(2,'0')+'-'+parts[0].padStart(2,'0') : raw
  return dayOK(day)?day:''
 }
 function fromRow(d) {
  const date=dayOf(d?.date)
  if(!date || !Array.isArray(d?.total)||!Array.isArray(d?.available))return null
  const slots=d.available.map((n,i)=>d.total[i]>0?n:null)
  return slotsOK(slots)?{date,slots}:null
 }
 function valid(archive){
  if(!record(archive) || Object.keys(archive).length!==5 || archive.v!==1 || archive.year!=='2026-27' || !record(archive.days) ||
     !record(archive.moe) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(archive.checkedAt) ||
     !Number.isFinite(Date.parse(archive.checkedAt)) || new Date(archive.checkedAt).toISOString()!==archive.checkedAt) return false
  if(!Object.entries(archive.moe).every(([k,m])=>idOK(k)&&typeof m==='string'&&/^\d{1,10}$/.test(m)))return false
  const checkedDay=calendar.format(Date.parse(archive.checkedAt))
  const entries=Object.entries(archive.days)
  if(!entries.length || entries.length>731)return false
  return entries.every(([date,map])=>dayOK(date) && date<=checkedDay && record(map) &&
    Object.keys(map).length>0 && Object.entries(map).every(([k,s])=>Object.hasOwn(archive.moe,k)&&slotsOK(s)))
 }
 function days(archive){
  if(!dateCache.has(archive))dateCache.set(archive,Object.keys(archive.days).sort())
  return dateCache.get(archive)
 }
 // A local import or a fresher browser refresh is a view, never a public archive write.
 function points(archive,d) {
  const now=fromRow(d), out=[]
  if(archive?.days && archive.moe?.[d.id]===String(d.moe??'')){
   for(const date of days(archive)){
    if(now && date>=now.date)break
    const slots=archive.days[date][d.id]
    if(slots)out.push({date,slots})
   }
  }
  if(now)out.push(now)
  return out
 }
 function value(p,age=-1){
  if(!p)return null
  if(age!==-1)return p.slots[age]??null
  return p.slots.every(n=>n===null) ? null : p.slots.reduce((s,n)=>s+(n??0),0)
 }
 function delta(prev,p,age){
  const before=value(prev,age), after=value(p,age)
  let kind
  if(age===-1 && prev.slots.some((n,i)=>(n===null)!==(p.slots[i]===null)))kind='coverage'
  else if(before!==after){
   if(before===null || after===null)kind='coverage'
   else if(before===0)kind='opened'
   else if(after===0)kind='filled'
   else kind=after>before?'more':'less'
  } else if(age===-1 && prev.slots.some((n,i)=>n!==p.slots[i]))kind='mix'
  return kind?{date:p.date,previousDate:prev.date,before,after,age,kind}:null
 }
 function events(list,age=-1){
  const changes=[]
  for(let i=1;i<list.length;i++){
   const event=delta(list[i-1],list[i],age)
   if(event)changes.push(event)
  }
  return changes
 }
 function last(list,age=-1){
  for(let i=list.length-1;i>0;i--){
   const event=delta(list[i-1],list[i],age)
   if(event)return event
  }
  return null
 }
 let cachedTime, cachedDay
 function recent(list,age=-1,now=Date.now()){
  const changed=last(list,age)
  if(!changed)return null
  const minute=Math.floor(now/60000)
  if(minute!==cachedTime){
   cachedTime=minute
   cachedDay=Date.parse(calendar.format(now))
  }
  const daysAgo=(cachedDay-Date.parse(changed.date))/86400000
  return daysAgo>=0&&daysAgo<7?changed:null
 }
 return {valid,fromRow,dayOf,points,value,events,last,recent}
})()
if(typeof module!=='undefined')module.exports=Timeline
