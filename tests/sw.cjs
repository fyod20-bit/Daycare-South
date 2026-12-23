'use strict'
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const path=require('node:path')

const root=path.resolve(__dirname,'..'), scope='https://example.org/Daycare-South/'
const events={}, stored=new Map(), removed=[], notices=[], pages=[], opened=[]
let version, network, claimed=false, waiting=false
const store={
 async addAll(requests){
  for(const request of requests){
   assert.ok(request.url.startsWith(scope))
   assert.equal(request.cache,'reload')
   assert.ok(!stored.has(request.url),request.url)
   const file=new URL(request.url).pathname.split('/').pop()||'index.html'
   const html=file.endsWith('.html')
   stored.set(request.url,html?new Response(fs.readFileSync(path.join(root,file),'utf8')):Response.json({original:true}))
  }
 },
 async match(url){return stored.get(url)?.clone()},
 async put(url,response){stored.set(url,response)}
}
const caches={
 async open(name){version=name;return store},
 async keys(){return [version,'maon-karov-south-2.1.0','unrelated']},
 async delete(name){removed.push(name)}
}
const self={
 registration:{scope,showNotification:async(title,options)=>notices.push({title,...options})},
 addEventListener(name,fn){events[name]=fn},
 skipWaiting:async()=>{waiting=true},
 clients:{
  claim:async()=>{claimed=true},matchAll:async()=>pages,
  openWindow:async url=>opened.push(url)
 }
}
vm.runInNewContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),{
 self,caches,Request,URL,AbortSignal,fetch:(...args)=>network(...args)
})
function fire(name,details={}){
 let result
 const save=p=>{result=p}
 events[name]({...details,waitUntil:save,respondWith:save})
 return result
}
function read(name){return fire('fetch',{request:new Request(scope+name)})}
async function run(){
 await fire('install')
 assert.ok(waiting)
 assert.match(version,/^maon-karov-south-3\./)
 const build=version.slice('maon-karov-south-'.length)
 const key=f=>scope+f+(f.endsWith('.json')?'':'?ui='+build)
 for(const name of ['index.html','update.html']){
  const markup=fs.readFileSync(path.join(root,name),'utf8')
  assert.ok(markup.includes('<meta name="maon-build" content="'+build+'">'))
  for(const [,path] of markup.matchAll(/(?:src|href)="([\w.-]+\.(?:js|css|svg|png|webp|ttf|woff2|webmanifest)(?:\?[^"]*)?)"/g)){
   assert.ok(path.endsWith('?ui='+build),path)
   assert.ok(stored.has(scope+path),'missing asset '+path)
  }
 }
 for(const f of fs.readdirSync(root)){
  if(f!=='sw.js'&&/\.(css|js|ttf|woff2|png|webp|svg|html|webmanifest|json)$/.test(f))
   assert.ok(stored.has(key(f)),'missing from precache: '+f)
 }
 for(const f of ['landscape.svg','v3.css','history.json'])assert.ok(stored.has(key(f)))
 await fire('activate')
 let reply
 fire('message',{data:'maon:version',source:{postMessage:r=>{reply=r}}})
 assert.equal(reply.type,'maon:version')
 assert.equal(reply.build,build)
 assert.equal(read('app.js?ui=99.1.0'),undefined)
 assert.ok(claimed)
 assert.deepEqual(removed,['maon-karov-south-2.1.0'])
 assert.equal(read('private'),undefined)
 assert.equal(fire('fetch',{request:new Request('https://other.example.org/history.json')}),undefined)
 assert.equal(fire('fetch',{request:new Request(scope+'history.json',{method:'POST'})}),undefined)
 let fetched=false
 network=()=>{fetched=true;throw Error()}
 assert.ok((await (await read('app.js?v=3')).json()).original)
 assert.equal(fetched,false)
 assert.match(await (await read('')).text(),/maon-build/)
 assert.ok(fetched,'navigation should try network first')
 assert.match(await (await read('update.html')).text(),/upgrade.js/)
 network=async()=>new Response('stale cached markup')
 assert.match(await (await read('index.html')).text(),/maon-build/)
 network=async()=>new Response('<meta name="maon-build" content="3.0.0"></html>')
 assert.match(await (await read('')).text(),/garden.css/)
 const freshHTML='<meta name="maon-build" content="99.1.0">new UI</html>'
 network=async()=>new Response(freshHTML)
 assert.equal(await (await read('')).text(),freshHTML)
 network=async()=>new Response('offline',{status:503})
 assert.match(await (await read('?ui='+build)).text(),/garden.css/)
 assert.equal((await (await read('app.js?ui='+build)).json()).original,true)
 for(const [name,fresh,invalid] of [
  ['history.json',{v:1,days:{'2026-12-15':{123:[0,1,2]}}},[{v:0,days:{}},{v:1},{v:1,days:[]}]],
  ['centers.json',Array.from({length:80},(_,id)=>({id})),[[],{bad:true}]]
 ]){
  network=async()=>Response.json(fresh)
  assert.deepEqual(await (await read(name+'?t=1')).json(),fresh)
  for(const response of [...invalid.map(x=>Response.json(x)),new Response('bad'),new Response('',{status:500}),null]){
   network=async()=>{if(!response)throw Error('offline');return response}
   assert.deepEqual(await (await read(name+'?t=2')).json(),fresh)
  }
 }
 for(const raw of ['{','null','{}','{"kind":"open","count":0}','{"kind":"open","count":"private"}'])
  await fire('push',{data:{json:()=>JSON.parse(raw)}})
 assert.equal(notices.length,0)
 for(const message of [{kind:'test'},{kind:'open',count:1},{kind:'open',count:3}]){
  await fire('push',{data:{json:()=>({...message,text:'private',url:'https://other.example.org/'})}})
  assert.doesNotMatch(JSON.stringify(notices.at(-1)),/private|other\.example/)
  assert.equal(notices.at(-1).dir,'rtl')
  assert.equal(notices.at(-1).icon,scope+'icon-192.png')
 }
 assert.match(notices[0].body,/בדיקה/)
 assert.match(notices[1].body,/אחד/)
 assert.match(notices[2].body,/3/)
 let closed=0,focused=false,posted
 const notification={close(){closed++},data:{url:'https://other.example.org/'}}
 pages.push({url:'https://example.org/ignore'})
 await fire('notificationclick',{notification})
 assert.deepEqual(opened,[scope+'#updates'])
 pages.push({url:scope+'#map',focus:async()=>{focused=true},postMessage:value=>{posted=value}})
 await fire('notificationclick',{notification})
 assert.ok(focused)
 assert.equal(posted,'updates')
 assert.equal(opened.length,1)
 pages[1].focus=async()=>{throw Error('closed')}
 await fire('notificationclick',{notification})
 assert.equal(opened.at(1),scope+'#updates')
 assert.equal(closed,3)
 console.log('OK V3 precache, scoped cache cleanup, data refresh and fallback, push and notification navigation')
}
run().catch(err=>{console.error(err);process.exitCode=1})
