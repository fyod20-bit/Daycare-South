// Offline address regression, run as node v4/tests/addresses.cjs.
'use strict'
const {readFileSync}=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'..')
const read=p=>readFileSync(path.join(dir,p))
const legacy=JSON.parse(read('addresses.json'))
const urls=[]
const context=vm.createContext({TextDecoder,console,L:{latLng:a=>({distanceTo:b=>Math.hypot((b[0]-a[0])*111100,(b[1]-a[1])*95000)})},
 fetch:async(url,options)=>{
  assert.match(url,/^addr-0[0-3]\.bin(?:\?ui=[.\d]+)?$/)
  assert.equal(options.credentials,'omit')
  assert.equal(options.referrerPolicy,'no-referrer')
  urls.push(url.split('?')[0])
  return {ok:true,arrayBuffer:async()=>read(url.split('?')[0])}
 }})
vm.runInContext(read('../address.js').toString(),context)
const api=vm.runInContext(read('national-address.js').toString()+'\nnationalAddresses',context)
async function verify(){
 let done
 const ready=new Promise(resolve=>{done=resolve})
 api.suggest('רוטשילד 1, תל אביב',legacy,'',done)
 const timer=setTimeout(()=>{throw Error('address index failed to load')},12000)
 await ready
 clearTimeout(timer)
 for(const [q,scope,town,x,y] of [
  ['רוטשילד 1, תל אביב','','תל אביב-יפו',32.06303,34.76899],
  ['שדרות רוטשילד 1','תל אביב-יפו','תל אביב-יפו',32.06303,34.76899],
  ['שדרות רוטשילד 1',['תל אביב-יפו','אשקלון'],'תל אביב-יפו',32.06303,34.76899],
  ['הרצל 10, חיפה',['שדרות','אשקלון'],'חיפה',32.8124,34.99653],
  ['הרצל 10, חיפה','','חיפה',32.8124,34.99653],
  ['חיפה הרצל 5','','חיפה',32.81281,34.99609]
 ]){
  const item=api.suggest(q,legacy,scope)[0]
  assert.equal(item.town,town)
  assert.equal(item.type,'מספר בית')
  assert.deepEqual([...item.p],[x,y])
 }
 const local=api.suggest('סמולנסקין 7',legacy,['אשקלון','שדרות'])
 assert.equal(local[0].town,'אשקלון')
 assert(local.every(x=>['אשקלון','שדרות'].includes(x.town)))
 const approx=api.suggest('יפו 10',legacy,'ירושלים')[0]
 assert.equal(approx.town,'ירושלים')
 assert.notEqual(approx.s,'')
 assert.deepEqual(urls.sort(),['addr-00.bin','addr-01.bin','addr-02.bin','addr-03.bin'])
 console.log('National address search and fixed-request checks passed')
}
verify().catch(e=>{console.error(e);process.exitCode=1})
