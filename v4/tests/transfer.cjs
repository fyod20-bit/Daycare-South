'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const api=require('../transfer.js')
const {collect,clean,plan,allowedHash}=api
const make=()=>collect({'18648':{star:true,stage:2,checks:[1,2],notes:'שיחה\n🚲',visit:'2026-12-25',visitTime:'09:15',shelterStatus:'yes'},'אנאל שקדיה':{star:true},'כרמים':{star:true}},
 ['18648','כרמים'],{age:0,entry:'2027-01-01',persistLocation:true,home:[31,34],homeLabel:'SECRET',work:[32,34],workLabel:'PRIVATE',reviews:true,birth:'2026-11-01'}).data
const result=make()
const membership={secret:'A'.repeat(43),me:'M'.repeat(16),blob:'aB'.repeat(50),version:3}
assert.deepEqual(api.room({...membership,extra:'drop'}),membership)
for(const invalid of [{secret:'1'.repeat(43)},{me:'short'},{version:0},{blob:''}]){
 assert.equal(api.room({...membership,...invalid}),null)
}
assert.throws(()=>clean({...result,board:membership}))
assert.deepEqual(clean(result),result)
assert.deepEqual(result.profile,{age:0,entry:'2027-01-01',reviews:true,refill:true})
assert.doesNotMatch(JSON.stringify(result),/birth|home|work|PRIVATE|SECRET|2026-11-01|push|secret/)
const city=[...require('../snapshot.json'),...require('../supplement.json')]
const find=k=>city.find(d=>String(d.id||d.name)===k)
const original={'18648':{star:false,notes:'חשוב לשמור',checks:[0,2]},'2001':{star:true}}
const other=structuredClone(original)
const first=plan(result,original,['2001','2002','2003'],find)
assert.deepEqual(original,other)
assert.equal(first.changed,3)
assert.equal(first.conflicts,1)
assert.equal(first.added,1)
assert.equal(first.overflow,1)
assert.equal(first.merged[18648].notes,'חשוב לשמור')
assert.deepEqual(first.merged[18648].checks,[0,2,1])
assert.equal(first.merged[18648].star,true)
assert.equal(first.merged[18648].visitTime,'09:15')
assert.equal(first.merged['אנאל שקדיה'].star,true)
assert.equal(plan(result,first.merged,first.selected,find).changed,0)
assert.equal(plan(result,{},[],k=>({...find(k),moe:'different',available:[0,0,0]})).unavailable,3)
for(const props of [
 {format:'unknown'}, {v:2}, {compare:['__proto__']}, {compare:['18648','constructor']},
 {records:JSON.parse('{"__proto__":{"notes":"x"}}')}, {records:{'18648':JSON.parse('{"__proto__":{"a":1}}')}},
 {records:{'18648':{stage:5}}}, {records:{'18648':{notes:'s'.repeat(2601)}}},
 {records:{'18648':{visit:'2026-02-30'}}}, {records:{'18648':{visitTime:'25:00'}}},
 {records:{'18648':{checks:[-1]}}}, {records:{'18648':{star:'true'}}},
 {records:{'18648':{opens:'<script>'}}}, {records:{'18648':{shelterStatus:'1'}}},
 {records:{constructor:{star:true}}}, {records:{'18648':{checks:Array(20).fill(1)}}},
 {records:{invalid:{}}}, {profile:{home:[31,34]}}, {family:'private'},{push:{}}
])assert.throws(()=>clean({...make(),...props}))
assert.equal(collect({invalid:{star:true},18648:{star:true,unexpected:2}},['abc']).omitted,3)
const family='#family='+'a'.repeat(43)
assert.equal(allowedHash(family),family)
assert.equal(allowedHash('#daycare=18648'),'#daycare=18648')
const second='#list=18648,'+encodeURIComponent('אנאל שקדיה')
assert.equal(allowedHash(second),second)
assert.equal(allowedHash('#list=18648,18648'),'#list=18648')
for(const hash of ['#list=9999999','#list=18648&token=abc','#list=%','#list=<script>',family+'&q=1','#family=x','#daycare=constructor','#daycare=18648,8251','#https://other.test/','#notes=PRIVATE'])assert.equal(allowedHash(hash),'')
console.log('South transfer parser, supplemental IDs, profile exclusions, safe routes, deduplication and revision guards verified.')

// During rollout the national app is deployed first. The former GitHub entry
// points are replaced only after national import is live.
const root=path.resolve(__dirname,'../..')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
if(fs.existsSync(path.join(root,'move.js'))){
 for(const file of ['index.html','update.html']){
  const html=read(file)
  assert(html.includes('v4/transfer.js')&&html.includes('move.js')&&html.includes('no-referrer'))
  assert(!html.includes('src="app.js'))
 }
 const events={},deleted=[],windows=[]
 const self={
  registration:{scope:api.former,showNotification:async(_,d)=>assert(!JSON.stringify(d).includes('SECRET'))},
  clients:{claim:async()=>{},openWindow:url=>windows.push(url)},
  addEventListener:(event,fn)=>{events[event]=fn},skipWaiting:async()=>{}
 }
 const caches={
  keys:async()=>['maon-karov-south-3.1.1','maon-karov-south-2.9.0','maon-karov-south-personal','maon-national-4.7','unrelated'],
  delete:async k=>deleted.push(k)
 }
 function fire(event,props={}){
  let result
  events[event]({...props,waitUntil:p=>result=p})
  return result
 }
 vm.runInNewContext(read('sw.js'),{self,caches})
 ;(async()=>{
  await fire('install');await fire('activate')
  assert.deepEqual(deleted,['maon-karov-south-3.1.1','maon-karov-south-2.9.0'])
  assert.equal(events.fetch,undefined)
  let version
  fire('message',{data:'maon:version',source:{postMessage:m=>version=m.build}})
  assert.equal(version,'4.7.0')
  await fire('push',{data:{json:()=>({kind:'open',count:1,body:'SECRET'})}})
  await fire('notificationclick',{notification:{close(){}}})
  assert.equal(windows[0],api.national+'/#updates')
  console.log('Former origin worker retires only regional caches and retains private background subscriptions.')
 })().catch(e=>{console.error(e);process.exitCode=1})
}
