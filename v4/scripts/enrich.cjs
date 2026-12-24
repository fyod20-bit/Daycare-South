'use strict'
const assert=require('node:assert/strict')
const check=require('./check-contacts.cjs')
const identity=d=>({name:d.name,city:d.city,owner:d.owner||'',website:d.website||''})
// Only public switchboards and network sites can follow an operator.
// Addresses always need the exact, separately reviewed branch identity.
function enrich(rows,raw=require('../listings/contacts.json'),pool=require('../listings/enrichment.json')){
 const book=JSON.parse(JSON.stringify(raw))
 const groups=new Map()
 const byId=new Map(rows.map(d=>[d.id,d]))
 for(const {owner,cities,only,...details} of pool.orgs){
  assert(owner&&cities.length&&!groups.has(owner)&&!details.address)
  assert(!only||/^p\d+$/.test(only))
  groups.set(owner,{cities,only,details})
 }
 for(const d of rows){
  if(!d.moe||d.kind==='family'||book.branches[d.id]||d.website)continue
  const g=groups.get(d.owner)
  if(!g||!g.cities.includes(d.city)||g.only&&g.only!==d.id)continue
  book.branches[d.id]={...identity(d),...g.details}
 }
 for(const {id,name,owner,city,website,address,reference} of pool.verified){
  const r=byId.get(id)
  assert(r&&r.moe&&book.branches[id]&&!book.branches[id].address,'Check address '+id)
  assert.deepEqual(identity(r),{name,city,owner,website})
  Object.assign(book.branches[id],{address,reference})
 }
 // National 5.6. Match the entire public identity, never substitute the
 // government export's raw contacts or a private residential address.
 if(raw===require('../listings/contacts.json'))for(const g of require('../listings/national.json')){
  if(g.scope!=='directory'&&g.scope!=='branch')continue
  const {address,website,phone,phoneLabel}=g.fields
  if(!address&&!website&&!phone)continue
  for(const [id,name,owner,moe,city] of g.members){
   if(!/^p[0-9]+$/.test(id))continue
   const d=byId.get(id)
   if(!d||!d.moe||d.moe!==moe||d.kind==='family'||d.name!==name||d.city!==city||(d.owner||'')!==owner)continue
   const previous=book.branches[id]
   const rec=previous||{...identity(d),url:d.website||website||g.source,
    webLabel:d.website?'אתר המסגרת':website?'פרטים במדריך':phone?'פורטל ההורים':'רשימת המסגרות ברשות',checked:g.checked}
   if(address&&!rec.address){rec.address=address;rec.reference=g.source}
   if(phone&&!rec.phone){rec.phone=phone;rec.label=phoneLabel;rec.reference=rec.reference||g.source}
   book.branches[id]=rec
  }
 }
 for(const [city,rec] of Object.entries(pool.cities)){
  assert(city&&rec.webLabel)
  check.verify(rec,['url','webLabel','phone','label','checked'])
  if(rec.phone)assert(/^(?:0[23489]|07\d)-\d{7}$/.test(rec.phone))
 }
 check(book,rows)
 return {contacts:book,municipal:pool.cities}
}
module.exports={enrich,identity}
