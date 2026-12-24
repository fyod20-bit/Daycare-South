'use strict'
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const R=require('../review.js')
const {prepare}=require('../scripts/review.cjs')
const {lookup,panel,route,supplement}=require('../listing-contact.js')
const files=path.resolve(__dirname,'../listings')
const rows=fs.readdirSync(files).filter(f=>/^(families|education)-\d+\.json$/.test(f)).sort().flatMap(f=>require(path.join(files,f)))
const school=rows.find(r=>r.id==='p12180'),family=rows.find(r=>r.id==='f11001')
const official={id:17,moe:'21',name:'בדיקה',city:'אשדוד',owner:'בדיקה'}
function fixture(edits=[],inputs=rows,center=official){
 return prepare(inputs,inputs,[center],edits,[{id:17}])
}
const initial=fixture(), {targets}=initial.catalog
const fields={phone:'03-1234567',label:'משרד בדיקה',url:'https://example.org/office',address:'רחוב הבדיקה 17',officeHours:'08:00–16:00'}
function change(id,fields){
 const t=targets[id]
 return {id:t.target,stamp:t.stamp,version:1,date:'2026-12-24',fields}
}
const a=change(school.id,fields),t=targets[a.id]
assert.equal(R.filename(a),'p12180-00001.json')
for(const bad of [{url:'http://example.org'},{url:'https://example.org/?token=x'},{url:'https://example.org/%0Aunsafe'},
 {url:'https://example.org/%40private'},{phone:'050-1234567'},{label:'<script>'},{address:'ללא מספר'},{note:'private'},{phone:'1234'},
 {officeHours:'0501234567'},{label:'abc@example.org'},{reference:'javascript:void(0)'}])
 assert.throws(()=>R.validate({...a,fields:{...fields,...bad}},t))
for(const bad of [{stamp:'wrong'},{version:2},{date:'2026-02-30'},{restore:0},{private:true}]){
 assert.throws(()=>R.validate({...a,...bad},t))
}
const revised=fixture([a])
const get=state=>lookup(school,state.sources.contacts)
assert.equal(get(revised).address,fields.address)
assert(panel(school,get(revised)).includes('tel:031234567'))
assert(route(school,get(revised)).maps.includes(encodeURIComponent(fields.address)))
assert.deepEqual(get(initial),lookup(school,initial.sources.contacts))
assert.throws(()=>fixture([a,a]))
const {fields:omit,...key}=a
const revert={...key,version:2,restore:0}
assert.deepEqual(get(fixture([a,revert])),get(initial))
assert.deepEqual(get(fixture([a,revert,{...key,version:3,restore:1}])),get(revised))
assert.throws(()=>fixture([a,{...revert,restore:2}]))
const fam=change(targets[family.id]?.target||initial.catalog.index.find(x=>x.id===family.id).target,fields)
assert.throws(()=>fixture([fam]))
const {address,...office}=fields
const update=fixture([{...fam,fields:office}])
for(const r of rows.filter(x=>x.symbol)){
 const rec=lookup(r,update.sources.contacts)
 assert(rec&&!route(r,rec)&&!rec.address)
 if(r.owner===family.owner)assert.equal(rec.phone,fields.phone)
 else assert.deepEqual(rec,lookup(r,initial.sources.contacts))
}
const one=change('17',office)
assert(supplement(fixture([one]).sources.reviewed[17]).includes('tel:031234567'))
const replaced=fixture([one],rows,{...official,owner:'שינוי'})
assert(!replaced.sources.reviewed[17]&&replaced.catalog.skipped.includes(R.filename(one)))
const extra={...school,id:'p999999',moe:'999999',name:'בדיקה'}
const fromGroup=lookup(extra,fixture([],rows.concat(extra)).sources.contacts)
assert(fromGroup?.phone&&!fromGroup.address)
for(const record of [{...extra,owner:'אחר'},{...extra,city:'אחר'}]){
 assert(!lookup(record,fixture([],rows.concat(record)).sources.contacts))
}
const book=initial.sources.contacts,cities=initial.sources.municipal
const counts={networks:Object.keys(book.branches).length,lines:Object.values(book.branches).filter(x=>x.phone).length,
 addresses:Object.values(book.branches).filter(x=>x.address).length,municipal:rows.filter(x=>x.moe&&cities[x.city]).length,
 cityPhones:rows.filter(x=>x.moe&&cities[x.city]?.phone).length,hours:rows.filter(x=>x.symbol&&book.offices[x.owner]?.officeHours).length}
assert(counts.networks>0&&counts.lines>0&&counts.addresses>0&&counts.hours>0)
console.log('Contact coverage and review tests passed',JSON.stringify(counts))
