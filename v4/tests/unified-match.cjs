'use strict'
const assert=require('node:assert/strict')
const U=require('../unified-match.js')
const M=require('../../match.js')
const T=require('../timeline.js')
const rows=require('../snapshot.json')
const archive=require('../timeline.json')

const base={age:1,entry:'2026-12-15',homeLabel:'home test',workLabel:'work test',home:[31.91,34.93],work:[31.98,34.9],radius:5,workRadius:10,start:'07:30',end:'16:00',orientation:'religious',shelter:true,reviews:true,recentOpen:true,birth:'2025-12-15',notes:'do not retain'}
const saved=U.portable(base)
assert(saved.refill)
assert.equal(saved.persistLocation,false)
for(const field of ['home','work','homeLabel','workLabel','notes','birth'])assert(!Object.hasOwn(saved,field))
assert.deepEqual(U.portable(saved),saved)
const optIn=U.portable({...base,persistLocation:true})
assert.deepEqual(optIn.home,base.home)
assert.deepEqual(optIn.work,base.work)
assert.equal(optIn.homeLabel,base.homeLabel)
assert.equal(optIn.workLabel,base.workLabel)
assert.equal(optIn.radius,5)
assert.equal(optIn.workRadius,10)
assert.deepEqual(U.portable(optIn),optIn)
assert.equal(U.portable({...optIn,persistLocation:false}).work,undefined)
assert.equal(U.portable({...base,persistLocation:true,home:[null,34.58],work:[0,0]}).persistLocation,false)
assert.equal(U.portable({...base,entry:'2027-02-31'}).entry,'')
assert.equal(U.portable({...base,entry:'2028-02-22'}).entry,'')
assert.equal(U.portable(null),null)

let recent=[]
for(let i=1;i<=6;i++)recent=U.remember(recent,{p:base.home,name:'address '+i,s:'a',notes:'hidden'})
assert.equal(recent.length,5)
assert.deepEqual(recent.map(it=>it.name),[6,5,4,3,2].map(i=>'address '+i))
assert(!JSON.stringify(recent).includes('hidden'))
recent=U.remember(recent,{p:base.work,name:'address 3'})
assert.equal(recent.length,5)
assert.deepEqual(recent[0],{p:base.work,name:'address 3',s:''})
assert.deepEqual(U.recent([{name:'bad',p:[-1,-2]},null]),[])

const pts=[{date:'2026-12-01',slots:[0,6,null]},{date:'2026-12-14',slots:[2,3,8]}]
const day='2026-12-14'
assert.deepEqual(U.gain(pts,-1,day),{n:2,from:'2026-12-01',to:day})
assert.equal(U.gain(pts,0,day).n,2)
assert.equal(U.gain(pts,1,day).n,0)
assert.equal(U.gain(pts,2,day),null)
assert.equal(U.gain(pts,-1,'2026-12-15'),null)
assert.equal(U.gain(pts,-1,'2026-12-13'),null)
assert.equal(U.gain(pts.slice(1),-1,day),null)
assert.equal(U.today(Date.parse('2026-12-13T22:01:00Z')),day)
const sample={pos:base.home,level:'exact',date:'15/12/2026',available:[2,3,5],total:[10,10,10]}
const positive={orientation:'religious',shelterStatus:'yes',opens:'07:30',closes:'16:00'}
const score=M.calculate(sample,optIn,{},[],positive,{n:2,from:'2026-12-08',to:'2026-12-15'})
assert.equal(score.score,100)
assert.equal(score.homeKm,0)
assert(score.workKm>0)
assert.equal(score.reasons.filter(r=>r.key==='reviews')[0].weight,0)
const missing=M.calculate({available:null,total:null},optIn)
assert.equal(missing.score,null)
assert(M.compare(score,missing)<0)
for(const row of rows){
 const s=M.calculate(row,optIn,{},[],{},U.gain(T.points(archive,row),1))
 assert(s.score===null||s.score>=0&&s.score<=100)
}
console.log('National preferences, private locations, recent addresses and two-week gains verified for '+rows.length+' centers.')
