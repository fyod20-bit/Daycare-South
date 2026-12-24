'use strict'
// No external requests. The points below are synthetic coordinates for geometric tests.
const assert=require('node:assert/strict')
const vm=require('node:vm')
const source=require('node:fs').readFileSync(require.resolve('../journey.js'),'utf8')
const {allowed,eligible,distanceToPath,parse,url,local,meters}=require('../journey.js')
const a=[31,35],b=[31,35.02],middle=[31.001,35.01],far=[31.01,35.01],points=[a,b]
const center={level:'exact',pos:middle,id:1}
assert(allowed(a)&&!allowed([31,999])&&!allowed([NaN,35])&&!allowed(null))
assert(eligible(center))
for(const change of [{level:'town'},{level:'near'},{level:'unknown'},{kind:'family'},{addressConflict:true},{caution:'x'},{pos:null}]){
 assert(!eligible({...center,...change}))
}
assert(Math.abs(distanceToPath(middle,points)-111.195)<.01)
assert(distanceToPath(far,points)>1000)
assert(distanceToPath(a,[a,a,b])===0)
assert(Math.abs(distanceToPath([31,34.99],points)-meters([31,34.99],a))<.01)
assert(distanceToPath(far,[a,far,b])<.01)
assert(url(points,'foot').startsWith('https://routing.openstreetmap.de/routed-foot/route/v1/driving/35.00000,31.00000;'))
assert(url(points,'car').includes('/routed-car/'))
for(const fn of [()=>url(points,'bad'),()=>url([a,a],'car'),()=>url([a,a,b],'car'),()=>url([a,[NaN,35]],'car')])assert.throws(fn)
const raw={code:'Ok',routes:[{distance:2150,duration:155,geometry:{type:'LineString',coordinates:[[35,31],[35.01,31.01],[35.02,31]]}}]}
const routed=parse(raw,points,'car')
assert(routed.seconds===155&&routed.distance===2150&&routed.line[1][0]===31.01)
assert.throws(()=>parse({code:'NoRoute'},points,'car'))
assert.throws(()=>parse(raw,[a,[31.5,35.2]],'car'))
assert.throws(()=>parse({code:'Ok',routes:[{...raw.routes[0],duration:-1}]},points,'car'))
const estimate=local(points,'foot')
assert(estimate.local&&Math.abs(estimate.seconds-estimate.distance*.75)<.01)
async function exercise(){
 const handlers={},controls={}
 const node={innerHTML:'',querySelector(selector){
  return controls[selector]??={value:'',disabled:false,focus(){}}
 }}
 const box={matches:()=>false,isConnected:true,querySelector:s=>node.querySelector(s)}
 const button={dataset:{jr:'send'},closest:()=>box,disabled:false}
 const press=code=>{button.dataset.jr=code;return handlers.click({target:{closest:()=>button}})}
 let count=0,changed=0,now=50000,offline=false
 const env={AbortController,setTimeout,clearTimeout,Date:{now:()=>now},document:{
  getElementById:id=>id==='journey'?node:null,addEventListener:(name,fn)=>{handlers[name]=fn}
 },fetch:async (u,opt)=>{
  count++
  assert(u===url(points,'car')&&opt.credentials==='omit'&&opt.cache==='no-store'&&opt.referrerPolicy==='origin')
  if(offline)throw Error('offline')
  return {ok:true,json:async()=>raw}
 }}
 vm.runInNewContext(source,env)
 const api=env.MaonJourney
 let state={home:a,work:b}
 api.init({points:()=>state,changed:()=>changed++})
 api.sync()
 assert(node.innerHTML.includes('FOSSGIS')&&node.innerHTML.includes('יומן השרת'))
 assert(!node.innerHTML.includes('35.02'))
 assert(api.panel({...center,kind:'family'})===''&&api.panel({...center,level:'town'})==='')
 assert(api.panel(center).includes('הליכה')&&api.matches(center)&&count===0)
 await press('local')
 assert(count===0&&changed===1&&api.geometry().local&&api.matches(center))
 assert(!api.matches({...center,level:'town'})&&!api.matches({...center,kind:'family'}))
 assert(!api.matches({...center,pos:far}))
 await press('send')
 assert(count===1&&!api.geometry().local&&api.matches({...center,pos:far}))
 assert(api.summary(center).includes('מהמסלול'))
 await press('send')
 assert(count===1)
 offline=true;now+=1500
 await press('send')
 assert(count===2&&api.geometry().local&&node.innerHTML.includes('אומדן מקומי'))
 state={home:a,work:b,workApprox:true}
 api.sync()
 assert(!api.geometry()&&!node.innerHTML.includes('data-jr="send"'))
 api.clear(false)
 assert(api.matches({...center,level:'town'})&&count===2)
}
exercise().then(()=>console.log('Journey geometry, precision, consent, rate limit, offline fallback and reset passed.')).catch(err=>{console.error(err);process.exitCode=1})
