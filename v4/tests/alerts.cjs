'use strict'
// Simulated service worker, browser and server. No real endpoints are contacted.
const assert=require('node:assert/strict')
const {webcrypto}=require('node:crypto')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')
const source=file=>readFileSync(require.resolve('../'+file),'utf8')
const plain=value=>JSON.parse(JSON.stringify(value))
const scope='https://maon-karov.pages.dev/', name='maon-national-27:push'
const url='https://fcm.googleapis.com/fcm/send/EXAMPLE'
const pair={id:'18648',age:0}, other={id:'18648',age:2}, third={id:'2004',age:1}
const valid=[pair,other,third]
const testKey=Buffer.from([4,...Array(64).fill(14)]).toString('base64url')

function build({permission='default',deny=false,unsupported=false,store={},blocked=false}={}){
  const events={},calls=[],updates=[]
  const srv={sub:null,requests:0,registrations:0,calls,store,events,updates,fail:null,endpoint:url}
  const listen=(type,fn)=>events[type]=fn
  const pm={
    getSubscription:async()=>srv.sub,
    subscribe:async options=>{
      assert.equal(options.userVisibleOnly,true)
      assert.equal(Buffer.from(options.applicationServerKey).toString('base64url'),testKey)
      const endpoint=srv.endpoint
      return srv.sub={
        endpoint,options,
        toJSON:()=>({endpoint,keys:{p256dh:'one',auth:'two',private:'never'},site:'never'}),
        unsubscribe:async()=>{srv.sub=null;return true}
      }
    }
  }
  const reg={scope,pushManager:pm,active:{scriptURL:scope+'alerts-sw.js'}}
  const localStorage={
    getItem:k=>store[k]??null,
    setItem(k,v){if(blocked)throw Error('storage');store[k]=v},
    removeItem:k=>delete store[k]
  }
  const ctx={
    location:{href:scope+'#daycare=18648'},isSecureContext:true,crypto:webcrypto,
    URL,TextEncoder,Uint8Array,AbortController,atob,btoa,
    setTimeout:(f,n)=>setTimeout(f,n).unref(),clearTimeout,localStorage,
    addEventListener:listen,document:{addEventListener:listen,hidden:false},
    navigator:{
      locks:{request:async(k,f)=>{assert.equal(k,name);return f()}},
      serviceWorker:{
        register:async(script,options)=>{
          srv.registrations++
          assert.equal(script,scope+'alerts-sw.js')
          assert.equal(options.scope,scope)
          return reg
        },
        getRegistration:async()=>reg
      }
    },
    Notification:{permission,requestPermission:async function(){
      srv.requests++
      return this.permission=deny?'denied':'granted'
    }},
    fetch:async(target,opts)=>{
      const {method,body,headers}=opts
      const path=new URL(target).pathname
      assert.equal(opts.credentials,'omit')
      assert.equal(opts.referrerPolicy,'no-referrer')
      assert.equal(opts.redirect,'error')
      assert.equal(opts.cache,'no-store')
      if(method!=='GET'){
        assert.match(headers['X-Maon-Key'],/^[\w-]{43}$/)
        assert.equal(JSON.parse(store[name]).key,headers['X-Maon-Key'])
      }
      calls.push({path,method,body:body?JSON.parse(body):undefined,key:headers['X-Maon-Key']})
      if(method==='POST'&&srv.pause){srv.started();await srv.pause}
      if(srv.fail===method)throw Error('offline')
      const status=method==='GET'?200:srv.nextStatus?.shift()||srv.status||200
      return {ok:status===200,status,json:async()=>({ok:true,publicKey:testKey,regional:true})}
    }
  }
  if(!unsupported)ctx.PushManager={}
  ctx.window=ctx
  runInNewContext(source('alerts.js'),ctx)
  srv.alerts=ctx.VacancyAlerts
  srv.start=srv.alerts.init(()=>updates.push(plain(srv.alerts.state())))
  srv.ctx=ctx
  return srv
}

async function regional(){
  const s=build(),p=s.alerts
  const regions=Array.from({length:2043},(_,i)=>[String(i+2000),7])
  assert(!await p.saveRegions([['2001',8]],['test']))
  assert.equal(s.requests,0)
  assert(await p.saveRegions(regions,['localName']))
  assert.equal(s.requests,1)
  assert.deepEqual(s.calls.at(-1).body.regions,regions)
  assert(!JSON.stringify(s.calls).includes('localName'))
  assert.deepEqual(plain(p.state().watches),[])
  assert(await p.save([pair]))
  assert.deepEqual(s.calls.at(-1).body.regions,regions)
  assert(await p.save([]))
  assert(p.state().enabled)
  assert.deepEqual(plain(p.state().searchIds),['localName'])
  assert(await p.save([pair]))
  assert(await p.saveRegions([],[]))
  assert.deepEqual(s.calls.at(-1).body.watches,[pair])
  assert(!('regions' in s.calls.at(-1).body))
  assert(await p.saveRegions([['2000',1]],['again']))
  assert(await p.clear())
  assert.equal(s.calls.at(-1).method,'DELETE')
  assert(!p.state().enrolled)
}

async function client(){
  const s=build(),p=s.alerts
  assert(!p.state().enabled)
  assert.equal(s.requests,0)
  assert.equal(s.registrations,0)
  assert.deepEqual(s.calls,[])
  // Validation is all-or-nothing. Do not prompt or truncate an invalid selection.
  for(const selection of [[{id:'invalid',age:2}],[{id:'1',age:-1}],Array.from({length:121},(_,i)=>({id:String(i+1),age:1}))])
    assert.equal(await p.save(selection),false)
  assert.equal(s.requests,0)
  const pending=p.save([{...pair,private:'never'},pair,other,third])
  assert.equal(s.requests,1)
  assert(p.state().busy)
  assert(await pending)
  assert(p.state().enabled)
  assert(!p.state().busy)
  assert.deepEqual(plain(p.state().watches),valid)
  assert.deepEqual(s.calls.map(c=>[c.method,c.path]),[['GET','/v4/config'],['POST','/v4/push']])
  assert.deepEqual(s.calls[1].body,{
    subscription:{endpoint:url,expirationTime:null,keys:{p256dh:'one',auth:'two'}},
    watches:valid
  })
  const key=s.calls[1].key
  assert(!s.store[name].includes(url))
  assert(!JSON.stringify(s.updates).includes(key))
  const exposed=p.state()
  exposed.watches[0].age=2
  assert.equal(p.state().watches[0].age,0)
  await s.events.online()
  assert.equal(s.calls.length,2)
  assert(await p.save([third]))
  assert.equal(s.calls.at(-1).key,key)
  assert.deepEqual(s.calls.at(-1).body.watches,[third])
  assert.equal(s.requests,1)
  assert(await p.test())
  assert.deepEqual(s.calls.at(-1),{method:'POST',path:'/v4/push/test',key,body:{}})
  s.store[name]=JSON.stringify({...JSON.parse(s.store[name]),time:Date.now()-90000000})
  await s.events.pageshow()
  assert.equal(s.calls.at(-1).path,'/v4/push')
  assert.equal(s.calls.at(-1).key,key)
  assert.equal(s.requests,1)
  s.status=422
  assert(!await p.save(valid))
  assert.match(p.state().error,/מעונות/)
  assert.deepEqual(plain(p.state().watches),[third])
  s.status=null
  s.fail='POST'
  assert(!await p.save(valid))
  assert(!p.state().enabled)
  assert(p.state().enrolled)
  s.fail=null
  assert(await p.save(valid))
  s.fail='DELETE'
  assert(!await p.save([]))
  assert(p.state().pendingDelete&&!p.state().enabled)
  assert.equal(s.sub,null)
  assert.deepEqual(JSON.parse(s.store[name]),{mode:'deleting',key})
  s.fail=null
  assert(await s.events.online())
  assert.equal(s.calls.at(-1).method,'DELETE')
  assert.equal(s.calls.at(-1).key,key)
  assert(!s.store[name])
  assert(!p.state().enrolled)
  assert(await p.save([pair]))
  assert.notEqual(s.calls.at(-1).key,key)
  s.sub=null
  await s.events.online()
  assert(!p.state().enabled)
  assert.match(p.state().error,/בתוקף/)
  s.endpoint=url+'-2'
  assert(await p.save([pair]))
  assert.equal(s.calls.at(-2).method,'DELETE')
  assert.notEqual(s.calls.at(-2).key,s.calls.at(-1).key)
  const beforeExpiry=s.calls.length
  s.store[name]=JSON.stringify({...JSON.parse(s.store[name]),time:Date.now()-181*86400000})
  await s.events.pageshow()
  assert.equal(s.calls.length,beforeExpiry)
  assert(!p.state().enabled)
  assert(await p.clear())
  assert(!s.store[name])
}

async function edgeCases(){
  for(const opts of [{permission:'denied'},{unsupported:true},{deny:true}]){
    const s=build(opts)
    assert(!await s.alerts.save(valid))
    assert(!s.calls.length)
    assert(!s.sub)
    assert.equal(s.requests,opts.deny?1:0)
  }
  const blocked=build({blocked:true})
  assert(!await blocked.alerts.save(valid))
  assert(!blocked.sub)
  assert.match(blocked.alerts.state().error,/אחסון/)
  assert(!blocked.calls.some(c=>c.method==='POST'))

  const invalid=build()
  invalid.status=422
  assert(!await invalid.alerts.save(valid))
  assert(!invalid.sub)
  assert(!invalid.alerts.state().enrolled)

  const orphan=build()
  orphan.nextStatus=[409,200]
  assert(await orphan.alerts.save(valid))
  const writes=orphan.calls.filter(c=>c.method==='POST')
  assert.equal(writes.length,2)
  assert.notEqual(writes[0].key,writes[1].key)
  assert.equal(orphan.requests,1)
  for(const status of [409,423]){
    orphan.status=status
    const before=orphan.calls.length
    const sub=orphan.sub
    assert(!await orphan.alerts.save([pair]))
    assert.equal(orphan.calls.length,before+2)
    assert.equal(orphan.sub,sub)
    assert.deepEqual(plain(orphan.alerts.state().watches),valid)
  }
  orphan.status=410
  assert(!await orphan.alerts.test())
  assert(!orphan.alerts.state().enabled)
  assert.match(orphan.alerts.state().error,/בתוקף/)
  const repeated=build()
  repeated.status=409
  assert(!await repeated.alerts.save([pair]))
  assert.equal(repeated.calls.filter(c=>c.method==='POST').length,2)
  assert(!repeated.alerts.state().enrolled&&!repeated.sub)

  const raced=build()
  let done
  raced.pause=new Promise(r=>done=r)
  const posting=new Promise(r=>raced.started=r)
  const adding=raced.alerts.save(valid)
  await Promise.race([posting,adding])
  assert.equal(raced.calls.length,2)
  assert(!await raced.alerts.save([pair]))
  const removing=raced.alerts.save([])
  done()
  await adding
  assert(await removing)
  assert(!raced.sub)
  assert(!raced.alerts.state().enabled)
  assert.equal(raced.calls.at(-1).method,'DELETE')

  const tab=build()
  await tab.alerts.save([pair])
  delete tab.store[name]
  assert(!await tab.alerts.save([third]))
  assert(!tab.alerts.state().enrolled)
  assert.match(tab.alerts.state().error,/לשונית/)
  assert.equal(tab.calls.length,2)
  await tab.alerts.save([pair])
  tab.fail='DELETE'
  await tab.alerts.clear()
  const retry=build({store:tab.store})
  await retry.start
  assert.equal(retry.calls[0].method,'DELETE')
  assert(!retry.store[name]&&!retry.requests)
}

async function worker(){
  const events={},notes=[],opened=[]
  const self={
    registration:{scope,showNotification:async(title,data)=>notes.push({title,data})},
    clients:{openWindow:async url=>opened.push(url)},
    addEventListener:(name,fn)=>events[name]=fn
  }
  runInNewContext(source('alerts-sw.js'),{self})
  assert(!events.fetch)
  const dispatch=async(name,e)=>{
    let work
    events[name]({...e,waitUntil:x=>work=x})
    await work
  }
  const push=data=>dispatch('push',{data:{json:()=>data}})
  const click=data=>dispatch('notificationclick',{notification:{data,close(){}}})
  await push({kind:'open',count:0})
  await push({kind:'open',count:9721})
  await push({kind:'invalid',count:1})
  assert.equal(notes.length,0)
  await push({kind:'open',count:6129})
  assert.equal(notes.length,1)
  await push({kind:'test',url:'https://evil.invalid/'})
  await click(notes.at(-1).data.data)
  assert.equal(opened.at(-1),scope+'#alerts')
  await push({kind:'open',count:1,id:pair.id,age:0,url:'https://evil.invalid/',title:'secret'})
  const {title,data}=notes.at(-1)
  assert(!/18648|secret|evil.invalid|תינוקות/.test(title+data.body))
  await click(data.data)
  assert.equal(opened.at(-1),scope+'#daycare=18648')
  await push({kind:'open',count:2,id:pair.id})
  await click(notes.at(-1).data.data)
  assert.equal(opened.at(-1),scope+'#alerts')
  await click({id:'https://evil.invalid/'})
  assert.equal(opened.at(-1),scope+'#alerts')
  assert.equal(JSON.parse(source('manifest.webmanifest')).display,'standalone')
}

;(async()=>{
  await client()
  await regional()
  await edgeCases()
  await worker()
  console.log('National alerts passed opt-in, minimal payloads, age changes, test, renewals, removal, retry, privacy, concurrency and click routing.')
})().catch(e=>{console.error(e);process.exitCode=1})
