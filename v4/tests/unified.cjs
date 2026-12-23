'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8')
const window={addEventListener(){},VacancyAlerts:{}}
vm.runInNewContext(read('watch-saved.js'),{window,document:{addEventListener(){}}})
const plan=(...args)=>JSON.parse(JSON.stringify(window.SavedAlerts.plan(...args)))
const manual=[{id:'18648',age:0}]
const a=plan(manual,null,[0,1],['18648','4153','4153'])
assert.deepEqual(a.rule.added,['18648/1','4153/0','4153/1'])
assert.equal(a.watches.length,4)
assert.deepEqual(plan(a.watches,a.rule,[0,1],['18648','4153']),a)
const b=plan(a.watches,a.rule,[2],['4153'])
assert.deepEqual(b.watches,[...manual,{id:'4153',age:2}])
assert.deepEqual(plan(b.watches,b.rule,[],[]).watches,manual)
const c=plan(b.watches,{...b.rule,exclude:['4153']},[2],['4153','13993'])
assert.deepEqual(c.watches,[...manual,{id:'13993',age:2}])
assert.deepEqual(manual,[{id:'18648',age:0}])
const supplemental=JSON.parse(read('supplement.json'))
const key=d=>String(d.id||d.name)
assert.equal(new Set(supplemental.map(key)).size,8)
for(const d of supplemental){
 assert.equal(d.supplemental,true)
 assert.equal(d.available,null)
 assert.equal(d.total,null)
 assert(!/^05/.test(d.phone||''))
}
const app=read('app.js'),html=read('index.html')
const add=vm.runInNewContext('('+app.slice(app.indexOf('function withSupplement('),app.indexOf('function indexCenters('))+')',{key,supplemental})
const current={...supplemental[0],supplemental:false,available:[0,0,1]}
const out=add([current])
assert.equal(out.length,8)
assert.equal(out[0],current)
const build=html.match(/<meta name="maon-build" content="([0-9.]+)">/)[1]
for(const name of ['unified-match.js','transfer.js','watch-saved.js','offline.js','family.js']) assert(html.includes(name+'?ui='+build))
// Keep the main search uninterrupted and all eight crawlable links below results.
const bar=html.match(/<footer class="guideBar"[\s\S]*?<\/footer>/)[0]
assert(html.indexOf(bar)>html.indexOf('id="rows"'))
assert(!html.slice(html.indexOf('id="chips"'),html.indexOf('class="resulthead"')).includes('<nav'))
const destinations=[...bar.matchAll(/<a href="([^"]+)"/g)].map(m=>new URL(m[1],'https://maon-karov.pages.dev/'))
assert.deepEqual(destinations.map(u=>u.pathname+u.hash),['/daycares/','/cities/','/networks/','/guides/','/info.html#accessibility','/info.html#privacy','/info.html#terms','/info.html#contact'])
assert(destinations.every(u=>u.origin==='https://maon-karov.pages.dev'))
assert(app.includes("menuLinks('.directoryLinks')")&&app.includes("menuLinks('.guideLinks')"))
assert(app.includes('FamilyBoard')&&app.includes('SavedAlerts')&&app.includes('publicSnapshot'))
console.log('Unified search, supplemental precedence, opt-in favorite notifications and preservation of manual alerts passed.')
require('./areas.cjs')
