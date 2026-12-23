'use strict'
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const path=require('node:path')
const js=fs.readFileSync(path.join(__dirname,'../metrics.js'),'utf8')
const key='maon-national-27:metrics49'
const origin='https://maon-karov.pages.dev'
let clock=Date.parse('2026-12-31T21:59:59Z'),draws=0
function tab(rows=new Map(),opts={}){
 const calls=[],events={},on=(event,fn)=>events[event]=fn
 const localStorage={
  getItem:k=>rows.get(k)??null,
  setItem:(k,v)=>rows.set(k,v),
  removeItem:k=>rows.delete(k)
 }
 const context=vm.createContext({
  localStorage,navigator:{onLine:true},location:{origin,href:origin+'/?secret=1#token'},
  document:{hidden:false,addEventListener:on,querySelector:q=>opts.meta?.[q]},
  addEventListener:on,Date:class extends Date{static now(){return clock}},
  crypto:{getRandomValues:bytes=>bytes.fill(++draws)},
  fetch:(url,init)=>{
   calls.push({url,init,event:JSON.parse(init.body)})
   return Promise.resolve()
  },
  ...opts
 })
 context.window=context
 const load=()=>vm.runInContext(js,context)
 load()
 return {calls,events,load,context,m:context.MaonMetrics,list:()=>calls.map(c=>c.event)}
}

const rows=new Map()
const a=tab(rows)
assert.equal(a.m.enabled(),false)
a.m.town('אשקלון');a.m.center(18648);a.m.error('history');a.m.page()
assert.equal(a.calls.length+rows.size+draws,0)
assert.equal(a.m.set('yes'),false)
assert.equal(a.m.set(true),true)
a.m.page();a.load();a.events.online();a.events.visibilitychange();a.m.set(true)
const first='01'.repeat(16)
assert.deepEqual(a.list(),[{type:'page',visitor:first}])
assert.deepEqual(JSON.parse(rows.get(key)),{allow:true,visitor:first,month:'2026-12'})
for(let i=0;i<2;i++){
 a.m.town('אשקלון');a.m.center(18648);a.m.center('18648');a.m.error('load',new Error('private'))
}
a.m.error('details');a.m.town('רחוב כלשהו 12');a.m.town('https://example.invalid')
a.m.center('123#token');a.m.center({toString:()=>'18649'});a.m.center(2.5)
assert.deepEqual(a.list().slice(1),[
 {type:'town',city:'אשקלון'},{type:'center',center:'18648'},{type:'error',kind:'load'}
])
for(const {url,init} of a.calls){
 assert.equal(url,'https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/metrics')
 assert.equal(init.method,'POST')
 assert.deepEqual(JSON.parse(JSON.stringify(init.headers)),{'Content-Type':'application/json'})
 assert.equal(init.referrerPolicy,'no-referrer')
 assert.equal(init.credentials,'omit')
 assert.equal(init.redirect,'error')
 assert.equal(init.cache,'no-store')
}
const b=tab(rows,{meta:{'meta[name="maon-city"]':{content:'תל אביב - יפו'}}})
b.m.page()
assert.deepEqual(b.list(),[{type:'page',visitor:first},{type:'town',city:'תל אביב - יפו'}])
// Midnight in Jerusalem changes the month even while the UTC date is unchanged.
clock+=1000
const c=tab(rows,{meta:{'meta[name="maon-center"]':{content:'18648'}}})
assert.deepEqual(c.list(),[{type:'page',visitor:'02'.repeat(16)},{type:'center',center:'18648'}])
assert.equal(JSON.parse(rows.get(key)).month,'2027-01')
clock+=298999
a.m.error('load')
assert.equal(a.calls.length,4)
clock++
a.m.error('load')
assert.equal(a.calls.length,5)

for(const opts of [
 {navigator:{globalPrivacyControl:true}}, {navigator:{doNotTrack:'1'}},
 {doNotTrack:'yes'}, {navigator:{msDoNotTrack:1}}, {location:{origin:'https://preview.invalid'}}
]){
 const d=tab(rows,opts)
 assert.equal(d.m.blocked(),true)
 assert.equal(d.m.set(true),false)
 d.m.error('map');d.m.page();d.m.town('אשקלון');d.m.center(18648)
 assert.equal(d.calls.length,0)
}
const offline=tab(rows,{navigator:{onLine:false}})
offline.m.error('refresh');offline.m.town('אשקלון')
assert.equal(offline.calls.length,0)
offline.context.navigator.onLine=true
offline.events.online()
assert.deepEqual(offline.list(),[{type:'page',visitor:'02'.repeat(16)}])
assert.equal(b.m.set(false),false)
assert.equal(rows.size,0)
assert.equal(a.m.enabled(),false)
a.m.error('push')
assert.equal(a.calls.length,5)
assert.equal(a.m.set(true),true)
assert.equal(a.calls.length,5)
const e=tab(rows)
assert.deepEqual(e.list(),[{type:'page',visitor:'03'.repeat(16)}])
const failing=tab(rows,{fetch:()=>Promise.reject(new Error('offline'))})
failing.m.error('community')
failing.context.fetch=()=>{throw Error('blocked')}
failing.m.error('map')
const denied=tab(rows,{localStorage:null})
assert.equal(denied.m.set(true),false)
assert.equal(denied.calls.length,0)
e.context.localStorage.removeItem=()=>{throw Error('denied')}
assert.equal(e.m.wipe(),false)
assert.equal(e.m.enabled(),false)
assert.equal(a.m.wipe(),true)
assert.equal(rows.size,0)
console.log('Optional usage metrics passed')
