'use strict'
// Fetch one public feed, verify it against the last published country-wide
// snapshot and build the pair to commit together. Never persist the raw CSV.
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const {makeData,csvUrl} = require('../feed.js')
const {validateVacancySnapshot,vacancyChanges} = require('../changes.js')
const Timeline = require('../timeline.js')
const root = path.resolve(__dirname,'..')
const snapshotPath = path.join(root,'snapshot.json')
const archivePath = path.join(root,'timeline.json')

function checkPair(rows,archive) {
  if(!Timeline.valid(archive))throw Error('Invalid national report history')
  const dates=Object.keys(archive.days).sort().reverse()
  for(const r of rows){
    const report=Timeline.fromRow(r)
    const last=dates.find(d=>Object.hasOwn(archive.days[d],r.id))
    if(!report || archive.moe[r.id]!==r.moe || last!==report.date ||
      report.slots.some((n,i)=>archive.days[last][r.id][i]!==n))throw Error('History out of sync for symbol '+r.id)
  }
}
function merge(previous,rows,checkedAt) {
  // One observation per source date. Repeated downloads of the same report
  // update its verification time, never backfill calendar days in between.
  const archive=previous ? structuredClone(previous) : {v:1,year:'2026-27',days:{},moe:{}}
  if(previous && (!Timeline.valid(previous) || checkedAt<previous.checkedAt))throw Error('Invalid prior check')
  archive.checkedAt=checkedAt
  for(const r of rows){
    const report=Timeline.fromRow(r)
    if(!report || typeof r.moe!=='string' || !/^\d{1,10}$/.test(r.moe))throw Error('Invalid center or report')
    // Do not join the series of two different institutions sharing a symbol.
    if(archive.moe[r.id]!==undefined && archive.moe[r.id]!==r.moe){
      for(const day of Object.values(archive.days))delete day[r.id]
    }
    archive.moe[r.id]=r.moe
    const bucket=archive.days[report.date]??={}
    bucket[r.id]=report.slots
  }
  for(const [date,day] of Object.entries(archive.days))if(!Object.keys(day).length)delete archive.days[date]
  checkPair(rows,archive)
  return archive
}
function prepare(csv,previous,archive,checkedAt=new Date().toISOString()){
  if(archive)checkPair(previous,archive)
  const next=makeData(csv,require('../towns.json'),require('../../fixes.json'))
  validateVacancySnapshot(previous,next)
  // Fail closed on abrupt national data loss even when row count looks normal.
  const sum=(rows,k,i)=>rows.reduce((n,r)=>n+r[k][i],0)
  for(let i=0;i<3;i++){
    if(sum(next,'total',i)<sum(previous,'total',i)*0.8)throw Error('Unusual decrease in age group capacity')
    if(sum(previous,'available',i)>100 && sum(next,'available',i)===0)throw Error('Missing age group counts')
  }
  const baseline=archive??merge(null,previous,checkedAt)
  const timeline=merge(baseline,next,checkedAt)
  const changes=vacancyChanges(previous,next)
  return {next,timeline,changes}
}
function download(){
  return execFileSync('curl',[
    '--fail','--silent','--show-error','--location','--max-redirs','5','--proto','=https',
    '--proto-redir','=https','--connect-timeout','15','--max-time','60','--retry','2',
    '--max-filesize','12000000','-H','Cache-Control: no-cache',csvUrl
  ],{encoding:'utf8',maxBuffer:12000000})
}
function refresh(csv,mode='update'){
  const prev=JSON.parse(fs.readFileSync(snapshotPath,'utf8'))
  const archive=fs.existsSync(archivePath)?JSON.parse(fs.readFileSync(archivePath,'utf8')):null
  if(!archive && mode!=='init')throw Error('Missing archive. Restore it before refreshing.')
  if(archive && mode==='init')throw Error('Archive already exists')
  const {next,timeline,changes}=prepare(csv,prev,archive)
  const data=JSON.stringify(next)+'\n', history=JSON.stringify(timeline)+'\n'
  if(Buffer.byteLength(history)>23*1024*1024)throw Error('History must be split before publishing')
  const same=JSON.stringify(next)===JSON.stringify(prev)
  if(mode==='check' && !same)throw Error('Snapshot differs from input')
  console.log({
    centers:next.length, towns:new Set(next.map(d=>d.city)).size,
    open:next.filter(d=>d.available.some(Boolean)).length,
    changedCenters:changes.length, sourceDates:[...new Set(next.map(d=>d.date))],
    reportDays:Object.keys(timeline.days).length, checkedAt:timeline.checkedAt
  })
  if(mode==='check'||mode==='dry-run')return
  const pending=[]
  try{
    for(const [dest,contents] of [[snapshotPath,data],[archivePath,history]]){
      const tmp=dest+'.'+process.pid+'.tmp'
      fs.writeFileSync(tmp,contents,{flag:'wx'})
      pending.push([tmp,dest])
    }
    // Publication is atomic in Git. A failed local run never reaches git push.
    for(const [tmp,dest] of pending)fs.renameSync(tmp,dest)
  } finally {
    for(const [tmp] of pending)fs.rmSync(tmp,{force:true})
  }
}
if(require.main===module){
  const args=process.argv.slice(2)
  if(args.length>1 || (args.length && !['--init','--dry-run'].includes(args[0])))throw Error('Usage: node v4/scripts/refresh.cjs [--init|--dry-run]')
  refresh(download(),args[0]?.slice(2))
}
module.exports={checkPair,merge,prepare,refresh}
