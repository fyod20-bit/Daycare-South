'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const js=fs.readFileSync(path.join(__dirname,'../comfort.js'),'utf8')

// Exercise the profile and keyboard behavior without a real browser or storage.
function start(prefs={},hash='',profileText=null){
 const nodes=new Map()
 function $(selector){
  if(!nodes.has(selector)){
   const flags=new Set()
   nodes.set(selector,{
    flags,classList:{contains:f=>flags.has(f),toggle:(f,on)=>on?flags.add(f):flags.delete(f)},
    setAttribute(k,v){this[k]=v},
    remove(){this.removed=true},
    insertAdjacentHTML(_,html){this.body=(this.body||'')+html},
    getBoundingClientRect:()=>({bottom:55})
   })
  }
  return nodes.get(selector)
 }
 const state={window:{scrollBy:opts=>state.scrolledBy=opts.top},document:{},location:{hash},$, $$:()=>[],mode:'list',prefs,profileText,age:-1,
   page:'search',getComputedStyle:()=>({getPropertyValue:()=>state.mast||''}),
   icon:()=>'',ib:()=>'',button:()=>'',saved:0,remember(){state.saved++},dialog:name=>state.dialogName=name,
   focusOn:el=>state.focused=el}
 vm.runInNewContext(js,state)
 const api=state.window.SearchComfort
 api.sync()
 return {state,api,$}
}
const {state,api,$}=start()
assert.match($('#browse .intro').body,/welcomeTour/)
assert.equal(state.saved,0)
$('#welcomeTour').contains=()=>true
api.actions['skip-tour']()
assert($('#welcomeTour').removed)
assert.equal(state.focused,$('#myProfile'))
assert.equal(state.prefs.tourDone,true)
api.actions['quick-tour']()
assert.equal(state.dialogName,'quick-tour')
api.actions['compact-results']()
assert.equal(state.prefs.compact,true)
assert.equal($('#compactToggle')['aria-pressed'],'true')
assert($('#rows').flags.has('compactResults'))
state.mode='map'
api.sync()
assert.equal($('#compactToggle').hidden,true)
state.mode='list'
state.prefs={}
api.sync()
assert(!$('#rows').flags.has('compactResults'))
assert.equal(($('#views').body.match(/id="dockFilter"/g)||[]).length,1)
api.scrollResults()
assert.equal(state.scrolledBy,55)
state.mast='56px'
api.scrollResults()
assert.equal(state.scrolledBy,-1)
for(const existing of [start({compact:true},'','{}'),start({},'#alerts'),start({tourDone:true})])
 assert(!existing.$('#browse .intro').body)
assert(start({compact:true},'','{}').$('#rows').flags.has('compactResults'))
console.log('Compact results, guide, focus, existing visits, deep links and reset passed.')
