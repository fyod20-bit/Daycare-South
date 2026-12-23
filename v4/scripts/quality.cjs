'use strict'

const {buildDirectory}=require('./directory-data.cjs')
const {stamp}=require('../feed.js')
const branches=require('../branches.json')
const facts=require('../../facts.json')

// The directory does not project shelter details. Only count a dedicated,
// attributed source for the matching branch. This is coverage, not proof of
// present safety or an inference from the address, network or city.
function hasShelterSource(d){
 const branch=branches.centers[d.id]
 if(!branch||branch.moe!==d.moe||branch.owner!==d.owner)return false
 const source=branch.shelter||facts[d.id]?.shelter
 return Boolean(source?.text?.trim()&&source.by?.trim()&&/^https:\/\//i.test(source.url))
}

function quality(){
 const {centers:rows,cities,date}=buildDirectory()
 const reportDate=new Date(stamp(date)).toISOString().slice(0,10)
 const count=predicate=>rows.filter(predicate).length
 const coverage={
  total:rows.length,towns:cities.length,
  exact:count(d=>d.level==='exact'),
  estimated:count(d=>d.level==='town'||d.level==='near'),
  unmapped:count(d=>d.level==='unknown'),
  withSite:count(d=>d.website),
  withReviews:count(d=>d.reviews.length>0),
  withHours:count(d=>d.hours?.scope==='branch'),
  withShelter:count(hasShelterSource),
  withPhone:count(d=>d.phone)
 }
 const centers=Object.fromEntries(rows.map(d=>[d.id,[String(d.moe??''),d.name,d.city]]))
 return {reportDate,coverage,centers}
}

module.exports=quality
if(require.main===module)process.stdout.write(JSON.stringify(quality()))
