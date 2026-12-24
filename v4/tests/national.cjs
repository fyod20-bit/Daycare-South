'use strict'
// Source contracts are stable across daily changes to the live vacancy feed.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const guide=require('../guide.js'),categories=require('../categories.js')
const groups=require('../listings/national.json')
const registry=require('../registered.js')
const index=new Map(fs.readdirSync(path.resolve(__dirname,'../listings')).filter(n=>/^education-\d+.json$/.test(n)).flatMap(n=>require('../listings/'+n)).map(d=>[d.id,d]))
for(const [id,entry]of Object.entries(registry)){
 const r=index.get(id)
 assert(r&&r.id==='p'+r.moe&&r.name===entry[1]&&r.city===entry[0])
 assert(['title','registry','directory'].includes(entry[3]))
 assert.equal(categories.id(r),entry[2])
 assert(!categories.evidence({...r,moe:'wrong'}))
 assert(!categories.evidence({...r,name:'שינוי'}))
 assert(!categories.evidence({...r,city:'שינוי'}))
 if(entry[3]==='registry')assert.equal(entry[2],'daycare')
}
const used=new Set()
for(const g of groups){
 assert(guide.safe(g.source)&&g.members.length&&Object.keys(g.fields).length)
 assert(['operator','branch','directory'].includes(g.scope))
 assert(/^\d{2}\.\d{2}\.\d{4}$/.test(g.checked))
 for(const [id,name,owner,code,city]of g.members){
  assert(name&&city&&code&&!id.startsWith('f'))
  if(id.startsWith('p')){
   const r=index.get(id)
   assert(r&&r.name===name&&r.city===city&&r.moe===code&&(r.owner||'')===owner)
   if(categories.id(r)==='family')assert(!g.fields.phone&&!g.fields.address)
  }
  for(const k of Object.keys(g.fields)){
   assert(!used.has(id+'|'+k),'Conflicting '+id+' '+k)
   used.add(id+'|'+k)
  }
 }
 if(g.fields.phone)assert(g.fields.phoneLabel&&/^0(?:[23489]|7\d)-\d{7}$/.test(g.fields.phone))
 if(g.fields.website)assert(guide.safe(g.fields.website))
 if(g.scope==='operator')assert(!g.fields.address)
}
const render=opts=>guide.panel({stamp:'a'.repeat(32),id:'example',base:[],...opts})
const family=render({family:true,family2027:true})
assert(family.includes('2,982')&&family.includes('תעריף כללי')&&!family.includes('tel:'))
assert(!render({family:true}).includes('2,982'))
assert(!render({}).includes('4,038'))
assert(render({regular:true}).includes('4,038'))
const source={scope:'branch',source:'https://example.org/',checked:'24.12.2026',fields:{price:'מחיר שפרסם הסניף'}}
const direct=render({regular:true,items:[source]})
assert(direct.includes('מחיר שפרסם הסניף')&&!direct.includes('4,038'))
console.log('National sources, registry identity, contact privacy and tuition scope passed.')
