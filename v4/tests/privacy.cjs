'use strict'
// Offline regression for the national app's storage logic, including delayed
// delivery of storage events. Only browser bindings and redraws are stubbed.
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const path=require('node:path')
const js=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8')
const prefix='maon-national-27:'
const rows=new Map()
const write=(k,v)=>rows.set(prefix+k,JSON.stringify(v))
const read=k=>JSON.parse(rows.get(prefix+k)||'null')
const store={
 getItem:k=>rows.get(k)??null,
 setItem:(k,v)=>rows.set(k,v),
 removeItem:k=>rows.delete(k)
}
function tab(storage=store){
 const nodes=new Map()
 function element(id){
  if(!nodes.has(id))nodes.set(id,{
   id,dataset:{},hidden:true,classList:{toggle(){}},setAttribute(){},addEventListener(){},focus(){},append(){},removeAttribute(){},
   close(){this.open=false},replaceChildren(){this.innerHTML=''}
  })
  return nodes.get(id)
 }
 const events={}
 const window={addEventListener:(type,fn)=>(events[type]??=[]).push(fn)}
 const doc={body:element('body'),querySelector:element,querySelectorAll:()=>[],addEventListener(){}}
 const context=vm.createContext({localStorage:storage,window,document:doc,URL,location:{href:'https://example.invalid/'},matchMedia:()=>({matches:false,addEventListener(){}}),setInterval(){},setTimeout(){},clearTimeout(){},console,notices:[]})
 const exec=code=>vm.runInContext(code,context)
 exec(js.slice(0,js.indexOf('init().catch(')))
 exec("toast=t=>notices.push(t);draw=()=>{};navigate=()=>{};reconcile=()=>{};ready=true")
 return {exec,element,event:(type,key)=>events[type].forEach(f=>f(type==='storage'?{key:prefix+key,newValue:store.getItem(prefix+key)}:{}))}
}
write('snapshot',[{id:11}]);write('lastOnlineCheck',345)
write('prefs',{age:1,scope:'אשקלון'});write('compare',['11'])
write('records',{'11':{star:true,notes:'private-test',visit:'2026-11-21',checks:[2]}})
const A=tab(),B=tab()
assert.equal(A.exec('age'),1);assert.equal(B.exec('compare[0]'),'11')
assert.equal(B.exec("entry('11').notes"),'private-test')
assert.equal(read('records'),null)
B.exec("currentModal='center';modal.open=true;selectedKey='11';mb.innerHTML='private-test'")
A.exec("selectedKey='11';deleteTracking()")
assert.deepEqual(read('profile41').records['11'],{star:true})
B.event('storage','profile41')
assert.equal(B.exec('modal.open'),false)
assert.equal(B.exec('mb.innerHTML'),'')
B.exec("updateRec('12',{star:true})")
assert.deepEqual(read('profile41').records,{'11':{star:true},'12':{star:true}})
// Simulate a delayed storage event while another tab edits a different note.
A.exec("updateRec('11',{notes:'note-A'})")
B.exec("updateRec('12',{notes:'note-B'})")
assert.equal(read('profile41').records['11'].notes,'note-A')
assert.equal(read('profile41').records['12'].notes,'note-B')
A.exec("syncPersonal();selectedKey='11';deleteTracking()")
assert.equal(B.exec("updateRec('11',{notes:'stale form'})"),false)
assert.equal(read('profile41').records['11'].notes,undefined)
B.exec("currentModal='center';modal.open=true;selectedKey='12';mb.innerHTML='note-B';query.value='TEST';dob='2025-03-07';origin=[30,35]")
A.exec('eraseProfile()')
B.event('pageshow')
assert.ok(B.exec("!origin&&!dob&&!query.value&&!modal.open&&!mb.innerHTML&&!compare.length&&age===-1&&!prefs.scope"))
assert.deepEqual(read('snapshot'),[{id:11}]);assert.equal(read('lastOnlineCheck'),345)
B.exec("updateRec('13',{star:true})")
assert.deepEqual(read('profile41').records,{'13':{star:true}})
// A V4.0 page can only write legacy keys. It cannot undo a V4.1 erasure.
write('records',{'11':{notes:'private-test'}})
const C=tab()
assert.equal(C.exec("entry('11').notes"),undefined)
assert.equal(read('records'),null)
C.exec("updateRec('17',{notes:'another note'})")
A.exec("syncPersonal();eraseProfile()")
C.exec("updateRec('18',{star:true})")
assert.deepEqual(read('profile41').records,{'18':{star:true}})
const denied=()=>{throw new Error('storage unavailable')}
const D=tab({...store,setItem:denied,removeItem:denied})
D.exec('eraseProfile()')
assert.equal(D.exec('notices.at(-1)===storageProblem'),true)
assert.equal(D.exec('query.value'),'')
assert.ok(read('profile41').records['18'].star)
console.log('Cross-tab profile, migration, tracking deletion, wipe and denied-storage checks passed')
