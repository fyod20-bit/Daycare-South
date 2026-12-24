'use strict'
// Prevent stale contact links and accidental imports of unreviewed contact fields.
const assert=require('node:assert/strict')
const {lookup}=require('../listing-contact.js')
const listingFields=['phone','label','url','checked','contactUrl','officeHours','reference']
const branchFields=['name','city','owner','website','url','phone','label','address','checked','reference','webLabel','officeHours']
module.exports=function checkContacts(book,rows){
 const byId=new Map(rows.map(r=>[r.id,r]))
 assert.deepEqual(Object.keys(book).sort(),['branches','offices'])
 validateGroups(book,rows,byId)
}
function verify(rec,fields){
  assert(Object.keys(rec).every(k=>fields.includes(k)))
  assert(Object.values(rec).every(v=>typeof v==='string'&&!/[<>@\r\n]|(?:^|\D)(?:05|\+972-?5)\d[- ]?\d{3}[- ]?\d{4}(?!\d)/.test(v)))
  assert(/^\d\d\.\d\d\.\d{4}$/.test(rec.checked))
  assert(rec.url && (!rec.phone || rec.label))
  for(const raw of [rec.url,rec.reference,rec.contactUrl,rec.website].filter(Boolean)){
   const u=new URL(raw)
   assert(u.protocol==='https:'&&!u.username&&!u.password)
   for(const key of u.searchParams.keys())assert(!/^(?:key|token|email|phone|password|secret)$/i.test(key))
  }
 }
module.exports.verify=verify
function validateGroups(book,rows,byId){
 for(const [owner,rec] of Object.entries(book.offices)){
  verify(rec,listingFields)
  const group=rows.filter(r=>r.kind==='family'&&r.owner===owner)
  assert(group.length&&group.every(d=>lookup(d,book)===rec),'Review family office '+owner)
 }
 for(const [id,rec] of Object.entries(book.branches)){
  verify(rec,branchFields)
  assert(/^p\d+$/.test(id)&&byId.has(id)&&lookup(byId.get(id),book)===rec,'Review branch '+id)
  if(rec.address)assert(/\s[1-9]\d{0,3}[א-ת]?$/.test(rec.address),'Review address '+id)
 }
}
