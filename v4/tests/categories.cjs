'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {id,label,titles}=require('../categories.js')
const source=path.join(__dirname,'../listings')
const rows=fs.readdirSync(source).filter(f=>/^(education|families)-\d+\.json$/.test(f)).flatMap(f=>require(path.join(source,f)))
const reports=require('../snapshot.json')
const official=new Set(reports.map(d=>String(d.moe)))
const additional=rows.filter(d=>!d.moe||![d.moe,...(d.alsoMoe||[])].some(n=>official.has(String(n))))
const examples=[
 ['גני אור','garden'],['הגן הכחול','garden'],['פעוטון קטן','nursery'],
 ['משפחתון לדוגמה','family'],['מעון יום לדוגמה','daycare'],
 ['גן מעון לדוגמה','unknown'],['מעון יום · מוסד 123','unknown'],
 ['גן פרטי · מוסד 4321','unknown'],['כפר גנים','unknown'],
 ['מגן לדוגמה','unknown'],['משפחתון-פעוטון לדוגמה','unknown'],
 ['גן','unknown'],['حضانة النور','nursery'],['روضة النور','garden']
]
for(const [name,result] of examples)for(const kind of ['private','other']){
 const d={kind,name}
 assert.equal(id(d),result)
 assert.equal(label(d).includes('לפי השם'),result!=='unknown')
}
assert.equal(id({kind:'private',name:'גן לדוגמה',owner:'גן לדוגמה'}),'unknown')
assert.equal(id({kind:'other',name:'גן לדוגמה',city:'גן לדוגמה'}),'unknown')
assert.equal(id({kind:'family',name:'גן לדוגמה'}),'family')
assert.equal(id({name:'גן לדוגמה',available:[0,0,0]}),'daycare')
assert.equal(id({name:'גן לדוגמה',supplemental:true}),'unknown')
const counted={}
for(const d of [...additional,...reports,...require('../supplement.json')]){
 const category=id(d)
 assert(category&&Object.hasOwn(titles,category)&&label(d))
 counted[category]=(counted[category]||0)+1
 if(d.kind==='family')assert.equal(category,'family')
 if(d.moe&&d.name.includes('· מוסד ')){
  const entry=require('../categories.js').evidence(d)
  assert.equal(category,entry?.[2]||(['p10262','p14969'].includes(d.id)?'nursery':'unknown'))
  if(entry)assert.equal(id({...d,city:'יישוב אחר'}),'unknown')
 }
}
const dist=path.resolve(__dirname,'../../pages-dist')
if(process.argv.includes('--dist')){
 const review=new Map(JSON.parse(fs.readFileSync(path.join(dist,'review-index.json'))).index.map(x=>[x.id,x]))
 for(const r of [...additional,...reports]){
  const card=review.get(String(r.id))
  assert(card&&label(card)===label(r),'Editor category mismatch for '+r.id)
  const page=fs.readFileSync(path.join(dist,r.kind?'care':'daycares',String(r.id),'index.html'),'utf8')
  assert(page.includes(label(r)),'Profile category mismatch for '+r.id)
 }
}
console.log('Category checks passed',counted)
