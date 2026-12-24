'use strict'
// Standalone test. No browser permissions, remote data or installed client required.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const {webcrypto}=require('node:crypto')
const {setOffline}=require('../scripts/offline.cjs')
const scope='https://maon-karov.pages.dev/'
const template=fs.readFileSync(path.join(__dirname,'../alerts-sw.js'),'utf8')
const data=new Map([['unrelated',new Map()],['maon-karov-south-3',new Map()]])
const caches={
  keys:async()=>[...data.keys()],
  delete:async name=>data.delete(name),
  open:async name=>{
    if(!data.has(name))data.set(name,new Map())
    const db=data.get(name)
    return {match:async key=>db.get(key)?.clone(),put:async(key,res)=>{db.set(key,res)}}
  }
}
const sample=new Map([
  ['index.html','<html><meta name="maon-build" content="4.7.0"><script src="app.js?ui=4.7.0"></script></html>'],
  ['alerts-sw.js',template],['offline.js','registration'],['app.js','script'],['shared/style.css','style'],
  ['shared/family.js','public family UI'],['shared/facts.json','{}'],['registry.json','{}'],['supplement.json','[]'],
  ['timeline.json','{"v":1,"days":{},"moe":{}}'],['snapshot.json','[{"id":1}]'],
  ['addr-03.bin',Buffer.from([1,2,3,4])],['overview.json','{}'],['directory.js','unrelated'],
  ['private.json','secret'],['cities/ashkelon/index.html','seo'],['/api/push','secret']
])
function build(entries){
  const sources=new Map(entries)
  setOffline(sources)
  const script=sources.get('alerts-sw.js')
  const events={},downloads=[]
  let offline=false,activated=false,staged=false
  const self={
    registration:{scope},caches,
    skipWaiting:async()=>{staged=true},
    clients:{claim:async()=>{activated=true}},
    addEventListener:(type,f)=>{events[type]=f}
  }
  async function fetch(url,opts){
    if(offline)throw Error('No network')
    if(typeof url==='string'){
      assert.equal(opts.credentials,'omit')
      assert.equal(opts.referrerPolicy,'no-referrer')
      assert(url.startsWith(scope))
      downloads.push(url)
    }
    const f=new URL(url.url||url).pathname.slice(1)||'index.html'
    return sources.has(f)?new Response(sources.get(f)):new Response(null,{status:404})
  }
  vm.runInNewContext(script,{self,caches,crypto:webcrypto,URL,AbortSignal,fetch})
  function dispatch(type,event={}){
    let result
    events[type]({...event,waitUntil:r=>result=r,respondWith:r=>result=r})
    return result
  }
  const get=(name,options={})=>dispatch('fetch',{request:{url:(name.startsWith('https://')?'':scope)+name,
    headers:new Headers(),method:'GET',mode:'cors',...options}})
  return {get,dispatch,sources,downloads,offline:()=>{offline=true},ready:()=>activated&&staged}
}
const owned=()=>[...data.keys()].filter(k=>k.startsWith('maon-national-public-'))

;(async()=>{
 const first=build(sample)
 await first.dispatch('install')
 await first.dispatch('activate')
 assert(first.ready())
 assert.equal(owned().length,1)
 assert(first.downloads.includes(scope+'shared/family.js'))
 assert(first.downloads.includes(scope+'supplement.json'))
 for(const file of ['private.json','cities/ashkelon/index.html','directory.js','alerts-sw.js','/api/push'])assert(!first.downloads.includes(scope+file))
 for(const dest of ['https://tiles.openfreemap.org/planet/0/0/0.pbf','https://tile.openstreetmap.org/0/0/0.png','https://example.invalid/v4/push','snapshot.json?email=private',
    'v4/room','notes-private.json','app.js?ui=4.9.0','api/push','private.json','daycares/18648/'])assert.equal(first.get(dest),undefined)
 assert.equal(first.get('app.js',{method:'POST'}),undefined)
 assert.equal(first.get('app.js',{headers:new Headers({authorization:'secret'})}),undefined)
 assert.equal(first.get('app.js',{headers:new Headers({range:'bytes=0-1'})}),undefined)
 first.sources.set('snapshot.json','[{"id":2}]')
 assert.equal((await (await first.get('snapshot.json')).json())[0].id,2)
 first.sources.set('snapshot.json','<html>Error</html>')
 assert.equal((await (await first.get('snapshot.json')).json())[0].id,1)
 first.sources.set('index.html','<html>Interruption</html>')
 assert.equal(await (await first.get('',{mode:'navigate'})).text(),sample.get('index.html'))
 first.offline()
 for(const [dest,expected] of [['app.js?ui=4.7.0','script'],['overview.json','{}'],['shared/style.css','style'],['snapshot.json?ui=4.7.0',sample.get('snapshot.json')]])assert.equal(await (await first.get(dest)).text(),expected)
 assert.deepEqual(Buffer.from(await (await first.get('addr-03.bin?ui=4.3.0')).arrayBuffer()),sample.get('addr-03.bin'))
 assert.equal(await (await first.get('index.html?private=yes',{mode:'navigate'})).text(),sample.get('index.html'))
 assert(![...data.get(owned()[0]).keys()].some(k=>k.includes('private')))
 const initial=owned()[0]
 const next=new Map(sample)
 next.set('snapshot.json','[{"id":3}]')
 const broken=build(next)
 broken.sources.set('snapshot.json','[{"id":4}]')
 await assert.rejects(broken.dispatch('install'),/interrupted/)
 assert.deepEqual(owned(),[initial])
 const good=build(next)
 await good.dispatch('install')
 assert.deepEqual(good.downloads,[scope+'snapshot.json'])
 assert.equal(owned().length,2)
 await good.dispatch('activate')
 good.offline()
 assert.equal((await (await good.get('snapshot.json')).json())[0].id,3)
 assert.equal(owned().length,1)
 assert(!data.has(initial))
 assert(data.has('unrelated')&&data.has('maon-karov-south-3'))
 console.log('National offline bundle, update rollback, network freshness and cache privacy checks passed.')
})().catch(e=>{console.error(e);process.exitCode=1})
