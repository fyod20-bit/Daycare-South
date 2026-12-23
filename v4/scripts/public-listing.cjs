'use strict'
// Explicit public fields only. Never spread research inputs into published data.
// A source can include home coordinates and a direct number even for a licensed institution.
const assert=require('node:assert/strict')
const shared=['city','date','id','kind','source','owner']
const fields={
 family:[...shared,'symbol','contactUrl','contactLabel'],
 education:[...shared,'moe','alsoMoe','license','brand','brandSource','hours','hoursSource','website','gallery']
}
const institutional=/^(?:מעון(?: יום)?|מעונות|פעוטון|פעוטונים|משפחתון|גן|גני|הגן|הפעוטון|בית הילדים|בית התינוקות|בית לקטנטנים|حضانة|روضة)\s/u
const organization=/(?:בע["״'.]?מ|\(?ע["״']ר\)?|\(?חל["״']צ\)?)$/u
function publish(input,town){
 const family=input.kind==='family'
 const keys=fields[family?'family':'education']
 const r=Object.fromEntries(keys.filter(k=>input[k]!=null).map(k=>[k,input[k]]))
 r.pos=town||null
 r.level=r.pos?'town':'unknown'
 if(family){
  assert(r.owner&&r.symbol)
  r.name='משפחתון '+r.owner+' · סמל '+r.symbol
 }else{
  if(r.owner)assert(organization.test(r.owner))
  // Keep clear institution labels, never use a person's name as the fallback.
  const trade=r.website||institutional.test(input.name)||organization.test(input.name)
  const label=r.kind==='private'?'מעון פרטי':'מעון יום'
  r.name=trade&&!/[0-9@<>]/u.test(input.name)?input.name:(r.owner||label)+' · מוסד '+r.moe
 }
 return r
}
function validate(r){
 const keys=new Set([...fields[r.kind==='family'?'family':'education'],'name','pos','level'])
 assert(Object.keys(r).every(k=>keys.has(k)),'Nonpublic field in '+r.id)
 assert(r.level===(r.pos?'town':'unknown'),'Invalid map precision '+r.id)
 assert(!/\b0[2-9][\s-]?\d{2,3}[\s-]?\d{4}\b|@/.test([r.name,r.owner].join(' ')))
 assert.deepEqual(publish(r,r.pos),r,'Unreviewed label '+r.id)
}
module.exports={publish,validate}
