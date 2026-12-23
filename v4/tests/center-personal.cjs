'use strict'
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const {panel}=require('../directory/center-personal.js')
const {buildDirectory}=require('../scripts/directory-data.cjs')
const M=require('../../match.js')
const U=require('../unified-match.js')
const T=require('../timeline.js')
const archive=require('../timeline.json')
const rows=require('../snapshot.json')
const facts=require('../../facts.json')
const notes=require('../../notes.json')
const branches=require('../branches.json')
const source=fs.readFileSync(require.resolve('../directory/center-personal.js'),'utf8')
const app=fs.readFileSync(require.resolve('../app.js'),'utf8')
for(const name of ['stages','questions','ages']){
  const values=app.match(new RegExp('const '+name+'=(\\[[^\\]]+\\])'))[1]
  assert(source.includes('const '+name+'='+values),'Update the directory labels for '+name)
}
const settings=U.portable({age:1,availability:true,persistLocation:true,home:[31.53,34.61],work:[32.09,34.77],radius:3,workRadius:10,
  start:'07:00',end:'16:30',orientation:'secular',shelter:true,reviews:true,recentOpen:true})
const htmlData=html=>html.match(/data-center-match="([^"]+)"/)[1].replaceAll('&quot;','"')
  .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
const originals=new Map(rows.map(d=>[d.id,d]))
let example
for(const r of buildDirectory().centers){
  const d=originals.get(r.id)
  const points=T.points(archive,d)
  const html=panel(r,points)
  assert(html.includes('/#daycare='+r.id+'&amp;tab=track'))
  if(r.id===86835)example=htmlData(html)
  const data=JSON.parse(htmlData(html))
  for(const k of ['phone','notes','addr','home','work','records','prefs'])assert(!Object.hasOwn(data,k))
  const b=branches.centers[d.id]
  const extra=b && b.moe===d.moe && b.owner===d.owner ? b : {}
  const sources=[...(notes.stories[d.id]||[]),...(extra.stories||[]),...(branches.policies[d.owner]||[])]
  const hours=extra.hours || facts[d.id]?.hours
  const info={shelter:extra.shelter || facts[d.id]?.shelter,hours:hours && hours.scope!=='network' && !/תקנון/.test(hours.by)?hours:null}
  const gain=pts=>U.gain(pts,1,'2026-12-16')
  const expected=M.calculate(extra.caution?{...d,level:'near'}:d,settings,info,sources,{},gain(points))
  const actual=M.calculate(data,settings,data.facts,data.stories,{},gain(data.points))
  assert.deepEqual(actual,expected,'Personal match parity at '+r.id)
}
assert(example)
const key='maon-national-27:profile41'
const events={}
const register=(type,cb)=>{events[type]=cb}
class Node {
  constructor(){this.children=[];this.textContent=''}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(){this.children.length=0}
  get childElementCount(){return this.children.length}
  get text(){return this.textContent+this.children.map(e=>e.text).join(' ')}
  set innerHTML(value){throw Error('Unsafe rendering')}
}
const view=new Node()
const box={open:false,dataset:{centerMatch:example},addEventListener:register,querySelector:()=>view}
const window={DaycareMatch:M,UnifiedMatch:U,addEventListener:register}
const document={hidden:false,querySelector:()=>box,addEventListener:register,createElement:()=>new Node()}
const profile={
  records:{86835:{star:true,stage:2,visit:'2026-12-26',checks:[2,4],notes:'<i>private-note</i>',shelterStatus:'yes'},123:{notes:'other center'}},
  prefs:{age:1,match:{...settings,homeLabel:'private address'}},compare:['86835']
}
let reads=0, stored=JSON.stringify(profile)
const localStorage={getItem:k=>{assert.equal(k,key);reads++;return stored}}
vm.runInNewContext(source,{window,document,localStorage})
events.pageshow()
assert.equal(reads,0)
box.open=true;events.toggle()
for(const label of ['private-note','מועדפים','השוואה','נקבע ביקור','26.12.2026','2 מתוך 9','מרחק מהבית','מרחק מהעבודה','התאמה להעדפות שלי'])assert(view.text.includes(label),label)
assert(!/private address|other center/.test(view.text))
profile.prefs.match.persistLocation=false
stored=JSON.stringify(profile);events.storage({key})
assert(!view.text.includes('מרחק מהבית'))
document.hidden=true;events.visibilitychange()
assert.equal(view.text,'')
document.hidden=false;events.visibilitychange()
assert(view.text.includes('private-note'))
stored=null;events.storage({key:null})
assert(!view.text.includes('private-note'))
localStorage.getItem=()=>{throw Error('denied')}
events.pageshow()
assert(view.text.includes('אין גישה'))
box.open=false;events.toggle()
assert.equal(view.text,'')
console.log('Directory match parity across '+rows.length+' centers, opt-in location and local-only tracking verified.')
