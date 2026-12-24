'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const guide=require('../guide.js'),categories=require('../categories.js')
const key=r=>String(r.id||r.name)
const stamp=r=>createHash('sha256').update(JSON.stringify([key(r),r.city,r.name,r.moe,r.symbol,r.owner,r.kind])).digest('hex').slice(0,32)
function compile(rows,sources,catalog,groups=[...require('../listings/ashkelon.json'),...require('../listings/national.json')]){
 const data={},index=[],docs=new Map(),dups=new Map()
 const byID=new Map(rows.map(r=>[key(r),r])),contacts=new Map(catalog.index.map(x=>[x.id,x]))
 assert.equal(byID.size,rows.length)
 for(const {scope,source,checked,fields,members}of groups){
  assert(Object.hasOwn(guide.scopes,scope)&&guide.safe(source)&&/^\d\d\.\d\d\.20\d\d$/.test(checked))
  for(const [k,v]of Object.entries(fields)){
   assert((Object.hasOwn(guide.labels,k)||k==='phoneLabel')&&typeof v==='string'&&v&&!/[<>@]/.test(v))
   if(k==='phone')assert(/^0(?:[23489]|7\d)-\d{7}$/.test(v))
   else if(k==='website')assert(guide.safe(v))
   else assert(!/05\d[- .]?\d{7}/.test(v))
  }
  for(const [id,name,owner,code,city='אשקלון']of members){
   const r=byID.get(id)
   if(!r||r.city!==city||r.name!==name||(r.owner||'')!==owner||(r.moe||r.symbol||'')!==code){console.warn('Guide identity requires review',id);continue}
   if(r.kind==='family')assert(!fields.phone&&!fields.address&&!fields.phoneLabel)
   if(fields.category)assert.equal(fields.category,categories.id(r))
   if(!docs.has(id))docs.set(id,[])
   docs.get(id).push({scope,source,checked,fields})
  }
 }
 for(const r of rows){
  if(!r.addr||r.addr==='כתובת לא מאומתת'||r.kind==='family')continue
  const k=[r.name,r.city,r.addr].join('|').replace(/[^\p{L}\p{N}|]/gu,'')
  if(!dups.has(k))dups.set(k,[])
  dups.get(k).push(key(r))
 }
 const reportDate=r=>{
  const [day,month,year]=String(r.date||'').split('/').map(Number)
  return Date.UTC(year,month-1,day)||0
 }
 const newest=Math.max(...rows.filter(r=>!r.kind&&!r.supplemental).map(reportDate))
 const repeat=new Set([...dups.values()].filter(a=>a.length>1).flat())
 const branch=require('../branches.json').centers,facts=require('../../facts.json')
 for(const r of rows){
  const id=key(r),ref=contacts.get(id),family=r.kind==='family',legacy=!!r.supplemental
  const office=family?sources.contacts.offices[r.owner]:sources.contacts.branches[id]||sources.reviewed?.[id]
  const category=categories.id(r),base=[],flags=[]
  if(category!=='unknown')base.push('category')
  if(!family&&(ref?.phone||office?.phone||r.phone))base.push('phone')
  if(!family&&(ref?.address||office?.address||r.addr&&r.addr!=='כתובת לא מאומתת'))base.push('address')
  if(ref?.website||r.contactUrl||office?.url||r.website)base.push('website')
  const ext=branch[id]?.moe===r.moe&&branch[id]?.owner===r.owner?branch[id]:null
  if(r.hours||ext?.hours||facts[id]?.hours)base.push('hours')
  if(ext?.shelter||facts[id]?.shelter)base.push('shelter')
  if(ext?.ratio||facts[id]?.ratio)base.push('staff')
  const g={id,stamp:stamp(r),base}
  if(family){
   g.family=true
   if(r.symbol&&r.date==='16.12.2026')g.family2027=true
  }
  if(!r.kind&&!legacy&&r.program==='רגיל'&&r.year==='תשפ״ז')g.regular=true
  const proof=categories.evidence(r)
  if(proof&&proof[3]!=='directory')g.registry=[proof[2],proof[3]]
  if(r.alsoMoe?.length){g.multi=true;flags.push('שמות וכתובות זהים בכמה סמלי מוסד')}
  if(!r.kind&&!legacy&&r.year==='תשפ״ז'&&r.date){
   if(reportDate(r)&&newest-reportDate(r)>90*86400000){g.stale=true;flags.push('דיווח ישן. יש לבדוק פעילות')}
  }
  if(legacy){g.legacy=true;flags.push('רשומה ישנה. יש לבדוק אם המסגרת עדיין פעילה')}
  if(repeat.has(id)){g.duplicate=true;flags.push('שם וכתובת זהים ברשומה נוספת')}
  if(r.caution||r.addressConflict||ext?.caution)flags.push('נדרש בירור כתובת')
  if(docs.has(id))g.items=docs.get(id)
  if(categories.inferred?.(r))flags.push('הסיווג מבוסס על השם בלבד')
  if(category==='unknown')flags.push('דרוש סיווג')
  data[id]=g
  const {missing}=guide.details(g)
  index.push({id,stamp:g.stamp,moe:r.moe||'',city:r.city,name:r.name,kind:r.kind||(legacy?'legacy':'official'),category,flags,missing,
   url:'https://maon-karov.pages.dev/'+(legacy?'#daycare='+encodeURIComponent(id):(r.kind?'care/':'daycares/')+id+'/')})
 }
 return {data,index}
}
module.exports={compile,stamp}
