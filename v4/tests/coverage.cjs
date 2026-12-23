'use strict'
// Exercises the merged, public country-wide snapshot without network access.
const assert=require('node:assert/strict')
const rows=require('../snapshot.json')
const geo=require('../towns.json')
const registry=require('../registry.json')
const branches=require('../branches.json')
const {applyLocationUpdates,validPoint}=require('../feed.js')
const byId=new Map(rows.map(d=>[String(d.id),d]))
const verify=url=>{
 const u=new URL(url)
 assert.equal(u.protocol,'https:')
 assert(!u.username&&!u.password)
}
const visit=x=>{
 if(typeof x==='string'&&x.startsWith('http'))verify(x)
 else if(x&&typeof x==='object')Object.values(x).forEach(visit)
}
visit(registry);visit(branches)
for(const [id,p] of Object.entries(geo.locations)){
 assert(validPoint(p.pos))
 assert(validPoint(geo.towns[p.city]))
 const [city,addr,pos,owner]=p.was
 const raw={id:+id,moe:p.moe,city,addr,pos,owner}
 const replay=applyLocationUpdates([{...raw}],geo)[0]
 assert.equal(replay.city,p.city)
 assert.deepEqual(replay.pos,p.pos)
 assert.equal(replay.level,p.level)
 for(const edit of [{owner:'שינוי מפעיל'},{addr:'כתובת חדשה'},{moe:'שינוי סמל'},{city:'יישוב חדש'},{pos:[32,35]}]){
  const changed={...raw,...edit}
  assert.deepEqual(applyLocationUpdates([{...changed}],geo)[0],changed)
 }
}
for(const row of rows){
 const k=String(row.id),m=registry.entries[k],b=branches.centers[k]
 if(m&&m.moe===row.moe){
  if(m.opened)assert(/^\d{4}-\d{2}-\d{2}$/.test(m.opened))
  if(row.corrected)assert(m.sources?.length>0)
 }
 if(b&&b.moe===row.moe&&b.owner===row.owner){
  if(b.website){verify(b.website);assert(!/\.pdf(?:$|[?#])/i.test(b.website))}
  for(const t of ['ratio','shelter','hours'])if(b[t]){
   assert(b[t].text&&b[t].by);verify(b[t].url)
  }
  for(const it of b.stories||[]){
   assert(it.by&&it.kind&&it.txt);verify(it.url)
   assert(!/0[5]\d[- ]?\d{3}[- ]?\d{4}|@/.test(it.txt))
  }
 }
}
const sample=byId.get('18648')
if(sample?.moe==='18648'){
 assert.equal(registry.entries['18648'].opened,'2024-11-27')
 assert.equal(branches.centers['18648'].website,'https://anael-ilay.co.il/ashkelon/')
}
console.log('Public data, source links and location guards verified for '+rows.length+' centers.')
