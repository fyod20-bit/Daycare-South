'use strict'
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {stamp}=require('../feed.js')
const rows=require('../snapshot.json')
const quality=require('../scripts/quality.cjs')
const report=quality()
const {coverage,centers,reportDate}=report

assert.deepEqual(Object.keys(report),['reportDate','coverage','centers'])
assert.equal(reportDate,new Date(Math.max(...rows.map(d=>stamp(d.date)))).toISOString().slice(0,10))
assert.equal(coverage.total,rows.length)
assert.equal(coverage.towns,new Set(rows.map(d=>d.city)).size)
assert.equal(coverage.exact+coverage.estimated+coverage.unmapped,rows.length)
assert.ok(coverage.unmapped>=rows.filter(d=>d.level==='unknown').length)
assert.equal(Object.keys(centers).length,rows.length)
for(const d of rows)assert.deepEqual(centers[d.id],[String(d.moe??''),d.name,d.city])
const cli=execFileSync(process.execPath,[require.resolve('../scripts/quality.cjs')],{encoding:'utf8'})
assert.equal(cli,JSON.stringify(report))

// Simulate the public projection independently of the current catalog.
const directory=require('../scripts/directory-data.cjs')
const branches=require('../branches.json')
const facts=require('../../facts.json')
const previous=[directory.buildDirectory,branches.centers]
const source={text:'דיווח קודם',by:'מקור',url:'https://example.invalid/'}
const base={moe:'0123',owner:'מפעיל',name:'מעון',city:'יישוב',reviews:[]}
const fixture=[
 {id:900001,level:'exact',hours:{scope:'network'},website:'https://example.invalid/'},
 {id:900002,level:'near',reviews:[{},{}],hours:{scope:'branch'},phone:'03-555-1234'},
 {id:900003,level:'town',addr:'מקלט שכונתי'},
 {id:900004,level:'unknown'},
 {id:900005,level:'town'},
 {id:900006,level:'exact'}
].map(d=>({...base,...d}))
try{
 directory.buildDirectory=()=>({centers:fixture,cities:[{}],date:'9/2/2026'})
 branches.centers={
  900001:{...base,shelter:source},
  900002:base,
  900003:base,
  900004:{...base,shelter:source,moe:'9999'},
  900005:{...base,shelter:source,owner:'מפעיל אחר'},
  900006:{...base,shelter:{text:'לא ידוע'}}
 }
 facts[900002]={shelter:source}
 delete require.cache[require.resolve('../scripts/quality.cjs')]
 const sample=require('../scripts/quality.cjs')()
 assert.equal(sample.reportDate,'2026-02-09')
 assert.deepEqual(sample.centers[900001],['0123','מעון','יישוב'])
 assert.deepEqual(sample.coverage,{
  total:6,towns:1,exact:2,estimated:3,unmapped:1,
  withSite:1,withReviews:1,withHours:1,withShelter:2,withPhone:1
 })
}finally{
 directory.buildDirectory=previous[0]
 branches.centers=previous[1]
 delete facts[900002]
 delete require.cache[require.resolve('../scripts/quality.cjs')]
}
console.log('Directory quality and public ID allowlist passed')
