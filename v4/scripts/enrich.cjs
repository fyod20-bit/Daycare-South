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
 for(const [city,rec] of Object.entries(pool.cities)){
  assert(city&&rec.webLabel)
  check.verify(rec,['url','webLabel','phone','label','checked'])
  if(rec.phone)assert(/^(?:0[23489]|07\d)-\d{7}$/.test(rec.phone))
 }
 check(book,rows)
 return {contacts:book,municipal:pool.cities}
}
module.exports={enrich,identity}
