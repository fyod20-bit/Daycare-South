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
let queued,providerState='busy'
const calls=[],listeners={}
const device={enabled:true,searchIds:['north','south'],regions:[['1',1],['2',1],['5',1]]}
const window={addEventListener:(k,fn)=>{listeners[k]=fn},Providers:{status:()=>providerState},
 VacancyAlerts:{state:()=>device,saveRegions:async(regions,ids)=>{calls.push([regions,ids]);return true}}}
const ctx={window,key:d=>String(d.id),terms:q=>q.split(/\s+/).filter(Boolean),norm:x=>String(x||''),
 clearTimeout(){},setTimeout:fn=>{queued=fn},navigator:{onLine:true},document:{addEventListener(){}},
 ready:true,epoch:1,localFile:false,syncPersonal:()=>false,
 prefs:{searches:[{id:'north',age:0,scope:'ירושלים',source:'verified'},{id:'south',age:1,scope:'שדרות'}]},
 hasSource:(d,src)=>src!=='address'||!!d.pos,validPoint:p=>Array.isArray(p)&&p.length===2,
 L:{latLng:([x,y])=>({distanceTo:([a,b])=>Math.hypot(x-a,y-b)*100000})},
 publicSnapshot:rows,publishedAreas:index}
vm.createContext(ctx)
for(const name of ['categories','listing-ui','searches'])vm.runInContext(fs.readFileSync(require.resolve('../'+name+'.js'),'utf8'),ctx)
vm.runInContext("extraSources.owners['1']={owner:'רשת'}",ctx)
const searches=ctx.window.Searches
const messages=[]
Object.assign(ctx,{areaIndex:index,toast:msg=>messages.push(msg),
 dob:'',age:-1,changeFilter:'',keyword:'',area:null,origin:null,originLabel:'',originHint:'',radius:0,
 defaults:{},query:{},page:'search',mode:'map',closeDialog(){},clearQuery(){},remember(){},draw(){},focusOn(){},$(){},
 showMap(){messages.push('map')}})
ctx.prefs.recentFilters=[{frame:'family',scope:['t:שדרות','t:חסר'],age:-1},{frame:'private',scope:'שדרות',source:'gallery',age:1}]
searches.actions['run-recent'](0)
assert.match(messages[0],/אינם זמינים/)
assert.equal(ctx.prefs.scope,undefined)
searches.actions['run-recent'](1)
assert.equal(ctx.prefs.frame,'private')
assert.equal(ctx.prefs.source,'gallery')
assert.equal(ctx.prefs.scope,'שדרות')
assert.equal(messages[1],'map')
const plan=(...qs)=>JSON.parse(JSON.stringify(searches.plan(qs)))
const region={age:0,scope:['t:אשקלון','t:שדרות','r:שער הנגב'],vacant:true,change:'up'}
assert.deepEqual(plan(region),[['1',1],['2',1],['3',1]])
assert.deepEqual(plan(region,{age:1,scope:'אשקלון'}),[['1',3],['2',1],['3',1]])
assert.deepEqual(plan({...region,age:-1,owner:'רשת'}),[['1',7],['2',7]])
assert.deepEqual(plan({...region,origin:[31.66,34.56],radius:10}),[['1',1]])
assert.deepEqual(plan({...region,area:[31.515,34.57,31.525,34.6]}),[['2',1]])
assert.deepEqual(plan({...region,keyword:'הגפן'}),[['1',1]])
assert.deepEqual(plan({...region,scope:['x:unknown']}),[])
assert.deepEqual(plan({...region,scope:'רק משפחתונים'}),[])
assert.deepEqual(plan({...region,scope:['t:רק משפחתונים','t:שדרות']}),[['2',1]])
assert.deepEqual(plan({...region,frame:'private'}),[['1',1]])
assert.deepEqual(plan({...region,keyword:'מעון פרטי'}),[['1',1]])
assert.deepEqual(plan({...region,frame:'official'}),plan(region))
assert.deepEqual(plan({...region,category:'daycare',frame:'private',reportOnly:true}),[['1',1]])
for(const category of ['garden','family','nursery','unknown'])assert.deepEqual(plan({...region,category}),[])
const filtered=searches.predicate({category:'garden',frame:'private'},index)
assert(filtered({kind:'private',name:'גן בדיקה',id:'p1'}))
assert(!filtered({kind:'private',name:'משפחתון בדיקה',id:'p2'}))
assert(!filtered({kind:'other',name:'גן בדיקה',id:'p3'}))
assert(!searches.predicate({category:'garden',reportOnly:true},index)({kind:'private',name:'גן בדיקה'}))
ctx.prefs.recentFilters=[{category:'garden',frame:'other',scope:'אשקלון',age:-1}]
searches.actions['run-recent'](0)
assert.equal(ctx.prefs.category,'garden')
assert.equal(ctx.prefs.frame,'other')
assert.equal(searches.current().category,'garden')
for(const frame of ['family','other','south'])assert.deepEqual(plan({...region,frame}),[])
assert(searches.searchFields({kind:'family',symbol:'14000'}).includes('משפחתון'))
assert(searches.searchFields({kind:'other',alsoMoe:['13763']}).includes('13763'))
assert.deepEqual(plan({...region,radius:10}),[])
assert.deepEqual(plan({age:-1,scope:['d:הדרום']}),[['1',7],['2',7],['3',7]])
assert.deepEqual(plan({age:-1,scope:''}),[['1',7],['2',7],['3',7],['5',7]])
assert.deepEqual(plan({age:0,source:'address'}),[['1',1],['2',1],['3',1]])
const current=require('../snapshot.json')
const national=searches.plan([{age:-1,scope:''}],current,index)
assert.equal(national.length,current.length)
assert(national.length<=3200&&JSON.stringify(national).length<62000)
assert(national.every(([id,mask])=>/^\d+$/.test(id)&&mask===7))
async function testSync(){
 searches.init()
 await queued()
 assert.equal(calls.length,0,'Do not narrow a union while provider data is loading')
 providerState='offline'
 listeners['provider-status']()
 await queued()
 assert.equal(calls.length,0,'An unavailable gallery service is not an empty result')
 providerState='ready'
 vm.runInContext('listingFailed=true',ctx)
 listeners.online()
 await queued()
 assert.equal(calls.length,0,'Missing directory files must preserve the existing subscription')
 vm.runInContext('listingFailed=false',ctx)
 listeners['provider-status']()
 await queued()
 assert.deepEqual(JSON.parse(JSON.stringify(calls)),[[[['2',2],['5',1]],['north','south']]])
 console.log('Regional search subscriptions verified against framework type, partial availability, location, age, saved filter overlap and provider status.')
}
testSync().catch(e=>{console.error(e);process.exitCode=1})
