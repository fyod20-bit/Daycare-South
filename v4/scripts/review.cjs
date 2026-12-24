'use strict'
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {enrich,identity}=require('./enrich.cjs')
const {validate,values,filename}=require('../review.js')
const check=require('./check-contacts.cjs')
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,32)
function readFiles(){
 const dir=path.join(__dirname,'../approved')
 return fs.readdirSync(dir).sort().filter(f=>f!=='README.md').map(f=>{
  assert(/^[fp]?\d+-\d{5}\.json$/.test(f),'Unexpected review file')
  const r=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'))
  assert.strictEqual(filename(r),f)
  return r
 })
}
function prepare(all,live,official,edits=readFiles(),publicRows){
 const {contacts,municipal}=enrich(all)
 const reviewed={},targets={},index=[], groups=new Map(),byId=new Map()
 const centers=publicRows||require('./directory-data.cjs').buildDirectory(official).centers
 const profiles=new Map(centers.map(r=>[String(r.id),r]))
 for(const r of live)if(r.kind==='family'){
  if(!groups.has(r.owner))groups.set(r.owner,[])
  groups.get(r.owner).push(r.id)
 }
 for(const ids of groups.values())ids.sort()
 for(const r of [...live,...official]){
  const family=r.kind==='family',id=String(r.id),profile=profiles.get(id)
  const target=family?groups.get(r.owner)[0]:id
  assert(/^[pf]?\d+$/.test(id)&&!byId.has(id))
  byId.set(id,r)
  if(id===target){
   const base=family?contacts.offices[r.owner]:contacts.branches[id]
   const stamp=digest(family?[r.owner,r.contactUrl,groups.get(r.owner)]:[id,r.moe,r.name,r.city,r.owner,r.website,!!(profile?.addr||profile?.addressConflict||r.caution||r.addressConflict)])
   targets[id]={target,stamp,family,version:0,history:[],fields:values(base),checked:base?.checked||'',
    count:family?groups.get(r.owner).length:1,blockRoute:!!(family||r.caution||r.addressConflict||profile?.addressConflict||profile?.addr)}
  }
  index.push({id,target,city:r.city,name:r.name,...(r.kind&&r.name===r.owner?{owner:r.owner}:{}),code:r.moe||r.symbol,kind:r.kind||'official',
   phone:!!(profile?.phone||profile?.mobile),address:!!profile?.addr,website:!!(r.website||profile?.website),
   municipal:!!(r.moe&&r.kind&&municipal[r.city])})
 }
 const versions=new Map()
 const skipped=[]
 for(const entry of edits){
  assert(typeof entry.id==='string'&&/^[pf]?\d+$/.test(entry.id))
  const id=entry.id,t=targets[id]
  // Never let a reassigned or retired ID block the daily availability refresh.
  if(!t||t.locked||entry.stamp!==t.stamp){
   if(t)t.locked=true
   skipped.push(filename(entry));continue
  }
  validate(entry,t)
  const list=versions.get(id)||[null]
  const rec=entry.fields?{...entry.fields,checked:entry.date.split('-').reverse().join('.')}:list[entry.restore]
  list.push(rec)
  versions.set(id,list)
  t.version=entry.version
  t.history.push({version:t.version,date:entry.date,restore:entry.restore??null})
 }
 for(const [id,list] of versions){
  const t=targets[id],r=byId.get(id),rec=list.at(-1)
  if(!rec)continue
  t.fields=values(rec);t.checked=rec.checked
  if(t.family)contacts.offices[r.owner]={...rec,contactUrl:r.contactUrl||''}
  else if(r.kind)contacts.branches[id]={...identity(r),...rec}
  else reviewed[id]=rec
 }
 check(contacts,all)
 const catalog={index,targets,skipped}
 return {sources:{contacts,municipal,reviewed},catalog}
}
module.exports={prepare,readFiles}
