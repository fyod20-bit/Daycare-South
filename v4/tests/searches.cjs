'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {build}=require('../areas.js')
const {byTown}=require('../regions.json')
const rows=[
 {id:1,name:'א',city:'אשקלון',addr:'הגפן',pos:[31.66,34.56],available:[0,1,2],owner:'רשת'},
 {id:2,name:'ב',city:'שדרות',pos:[31.52,34.59],available:[1,1,2],owner:'רשת'},
 {id:3,name:'ג',city:'ניר עם',pos:[31.51,34.58],available:[0,1,2]},
 {id:4,name:'ד',city:'אשקלון',available:null,supplemental:true},
 {id:5,name:'ה',city:'ירושלים',available:[0,0,0]}
]
const towns=[...new Set(rows.map(d=>d.city))].map(name=>({name,rows:rows.filter(d=>d.city===name)}))
const index=build(towns,byTown,s=>s,(a,b)=>a.localeCompare(b))
const ctx={window:{},key:d=>String(d.id),terms:q=>q.split(/\s+/).filter(Boolean),norm:x=>String(x||''),
 hasSource:(d,src)=>src!=='address'||!!d.pos,validPoint:p=>Array.isArray(p)&&p.length===2,
 L:{latLng:([x,y])=>({distanceTo:([a,b])=>Math.hypot(x-a,y-b)*100000})},
 publicSnapshot:rows,publishedAreas:index}
vm.runInNewContext(fs.readFileSync(require.resolve('../searches.js'),'utf8'),ctx)
const searches=ctx.window.Searches
const plan=(...qs)=>JSON.parse(JSON.stringify(searches.plan(qs)))
const region={age:0,scope:['t:אשקלון','t:שדרות','r:שער הנגב'],vacant:true,change:'up'}
assert.deepEqual(plan(region),[['1',1],['2',1],['3',1]])
assert.deepEqual(plan(region,{age:1,scope:'אשקלון'}),[['1',3],['2',1],['3',1]])
assert.deepEqual(plan({...region,age:-1,owner:'רשת'}),[['1',7],['2',7]])
assert.deepEqual(plan({...region,origin:[31.66,34.56],radius:10}),[['1',1]])
assert.deepEqual(plan({...region,area:[31.515,34.57,31.525,34.6]}),[['2',1]])
assert.deepEqual(plan({...region,keyword:'הגפן'}),[['1',1]])
assert.deepEqual(plan({...region,scope:['x:unknown']}),[])
assert.deepEqual(plan({...region,radius:10}),[])
assert.deepEqual(plan({age:-1,scope:['d:הדרום']}),[['1',7],['2',7],['3',7]])
assert.deepEqual(plan({age:-1,scope:''}),[['1',7],['2',7],['3',7],['5',7]])
assert.deepEqual(plan({age:0,source:'address'}),[['1',1],['2',1],['3',1]])
const current=require('../snapshot.json')
const national=searches.plan([{age:-1,scope:''}],current,index)
assert.equal(national.length,current.length)
assert(national.length<=3200&&JSON.stringify(national).length<62000)
assert(national.every(([id,mask])=>/^\d+$/.test(id)&&mask===7))
console.log('Regional search subscriptions verified against location, age, empty seats, overlapping areas and national feed.')
