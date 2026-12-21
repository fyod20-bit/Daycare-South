const {webcrypto:crypto}=require('node:crypto'), vm=require('node:vm'), {readFileSync}=require('node:fs'), assert=require('node:assert/strict')
const code=readFileSync(require.resolve('../push.js'),'utf8')
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const build=({initial={},permission='default',unsupported=false,noStorage=false}={})=>{
 const data = {...initial}, listeners={}, server={calls:[],payloads:[],toasts:[],fail:false,prompts:0,start:false,sub:null}
 const opts={ids:['8251','invalid','8251','8255','1','8340'],age:0,day:'2026-12-10',counts:{'8251':[0,3,1],'8255':[0,'2',2],'8252':[3,0,1],'8340':[0,0,0], invalid:[0,1,4]}}
 const testConfig={publicKey:Buffer.from([4,...Array(64).fill(74)]).toString('base64url'),ok:true}
 const endpoint='https://fcm.googleapis.com/fcm/send/test'
 const pushManager={
   getSubscription:async()=>server.sub,
   subscribe:async config=>{
     assert.equal(config.userVisibleOnly,true)
     assert.equal(Buffer.from(config.applicationServerKey).toString('base64url'),testConfig.publicKey)
     server.sub={endpoint,options:{applicationServerKey:config.applicationServerKey},toJSON:()=>({endpoint,keys:{p256dh:'a',auth:'b',foo:'excluded'},notes:'excluded'}), unsubscribe:async()=>{server.sub=null;return true}}
     return server.sub
   }
 }
 const localStorage={setItem(k,v){if(noStorage)throw new Error('Storage access');data[k]=v},getItem(k){return data[k]??null},removeItem(k){delete data[k]}}
 const ctx={isSecureContext:true,crypto,AbortController, Uint8Array,atob,btoa,URL,TextEncoder,location:{href:'https://fyod20-bit.github.io/Daycare-South/#updates'},document:{addEventListener(type,cb){listeners[type]=cb},querySelector(){return true}}, addEventListener(type,cb){listeners[type]=cb},
 navigator:{serviceWorker:{ready:Promise.resolve({scope:'https://fyod20-bit.github.io/Daycare-South/',pushManager})}},localStorage,
 Notification:{permission,async requestPermission(){server.prompts++;return this.permission='granted'}},
 fetch:async(url,args)=>{
    const {method,credentials,headers,body,referrerPolicy}=args
    server.calls.push({url,method,headers,body})
    assert.equal(credentials,'omit')
    assert.equal(referrerPolicy,'no-referrer')
    if(method!=='GET'){
      const token=headers['X-Maon-Key']
      assert.ok(/^[\w-]{43}$/.test(token))
      assert.equal(JSON.parse(data['maon-karov-27:push']).key,token)
    }
    if(method==='POST'){
      assert.equal(headers['Content-Type'],'application/json')
      server.payloads.push(JSON.parse(body))
    }
    if (server.delayPost && method==='POST') await delay(100)
    if(server.fail) throw new Error('offline')
    return {ok:true,status:200,json:async()=>testConfig}
 },
 setTimeout:(f,n)=>setTimeout(f,n).unref(),clearTimeout}
 if(!unsupported)ctx.PushManager={}
 ctx.window=ctx
 vm.runInNewContext(code,ctx)
 const p=ctx.PushAlerts
 const click=async id=>{listeners.click({target:{closest:()=>({dataset:{push:id}})}});await delay(100)}
 p.init({api:'https://example.com',getFavorites:()=>opts.ids,getAge:()=>opts.age,notice:s=>server.toasts.push(s),redraw:()=>{},today:()=>opts.day,getCounts:()=>opts.counts})
 return {p,server,opts,click,data,ctx,listeners}
}
;(async()=>{
 const {p,server,opts,click,data,ctx,listeners}=build()
 assert.equal(p.enabled(),false)
 assert.ok(p.panel().includes('data-push="on"'))
 await p.sync()
 assert.equal(server.calls.length,0)
 assert.equal(server.prompts,0)
 await click('on')
 assert.equal(server.prompts,1)
 assert.ok(p.enabled(),p.panel())
 assert.equal(server.calls.length,2)
 assert.equal(server.calls[0].method,'GET')
 assert.equal(server.calls[1].url,'https://example.com/push')
 const token=server.calls[1].headers['X-Maon-Key']
 assert.deepEqual(server.payloads[0],{subscription:{endpoint:server.sub.endpoint,expirationTime:null,keys:{p256dh:'a',auth:'b'}},age:0,ids:['8251','8340'],day:opts.day,centers:{'8251':[0,3,1],'8340':[0,0,0]}})
 await p.sync()
 opts.counts['8251'][1]=2
 opts.ids.reverse()
 await p.sync()
 assert.equal(server.calls.length,2)
 opts.ids.push('8252')
 await p.sync()
 assert.equal(server.calls.length,3)
 assert.deepEqual(server.payloads.at(-1).ids,['8251','8252','8340'])
 opts.age=1
 await p.sync()
 assert.equal(server.calls.length,4)
 assert.equal(server.payloads.at(-1).age,1)
 opts.ids=[]
 await p.sync()
 assert.deepEqual(server.payloads.at(-1).ids,[])
 assert.deepEqual(server.payloads.at(-1).centers,{})
 assert.ok(p.panel().includes('מושהה'))
 assert.equal(server.calls.length,5)
 await click('test')
 assert.equal(server.calls.at(-1).url,'https://example.com/push/test')
 assert.deepEqual(server.payloads.at(-1),{})
 opts.ids=[...Array(150)].map((_,i)=>String(i+1))
 opts.counts=Object.fromEntries(opts.ids.map(k=>[k,[0,1,2]]))
 await p.sync()
 assert.equal(server.payloads.at(-1).ids.length,120)
 await p.clear()
 assert.equal(server.calls.at(-1).method,'DELETE')
 assert.equal(server.calls.at(-1).headers['X-Maon-Key'],token)
 assert.equal(server.sub,null)
 assert.equal(server.calls.at(-1).body,undefined)
 assert.equal(p.enabled(),false)
 assert.equal(Object.keys(data).length,0)
 await click('on')
 assert.ok(p.enabled())
 assert.notEqual(server.calls.at(-1).headers['X-Maon-Key'],token)
 server.fail=true
 await p.clear()
 assert.equal(p.enabled(),false)
 assert.equal(server.sub,null)
 assert.equal(JSON.parse(data['maon-karov-27:push']).mode,'deleting')
 server.fail=false
 await listeners.online()
 assert.equal(Object.keys(data).length,0)
 assert.equal(server.calls.at(-1).method,'DELETE')
 const denied=build({permission:'denied'}),unsupported=build({unsupported:true})
 assert.ok(denied.p.panel().includes('חסומות'))
 assert.ok(!denied.p.panel().includes('data-push="on"'))
 assert.ok(unsupported.p.panel().includes('iPhone'))
 assert.ok(!unsupported.p.panel().includes('data-push="on"'))
 const blocked=build({noStorage:true})
 await blocked.click('on')
 assert.equal(blocked.server.sub,null)
 assert.equal(blocked.server.calls.length,1)
 assert.ok(blocked.p.panel().includes('אחסון'))
 const lost=build()
 await lost.click('on')
 lost.server.sub=null
 await lost.listeners.online(true)
 assert.equal(lost.p.enabled(),false)
 assert.ok(lost.p.panel().includes('בתוקף'))
 await lost.click('on')
 assert.equal(lost.p.enabled(),true)
 const race=build()
 race.server.delayPost=true
 const entering=race.click('on')
 await delay(30)
 const wiped=race.p.clear()
 await Promise.all([entering,wiped])
 assert.equal(race.p.enabled(),false)
 assert.equal(race.server.sub,null)
 assert.equal(race.server.calls.at(-1).method,'DELETE')
 const competing=build()
 competing.server.delayPost=true
 const started=competing.click('on')
 await delay(25)
 competing.opts.age=2
 const changed=competing.p.sync()
 await Promise.all([started,changed])
 assert.equal(competing.p.enabled(),true)
 assert.equal(competing.server.payloads.at(-1).age,2)
 assert.equal(competing.server.calls.length,3)
 console.log('PASS expired subscriptions, re-opt-in, racing opt-in with delete and changed preferences')
 console.log('PASS opt-in, payload whitelist, browser permission, key persistence and rotation, deduplication, age, limits, pause, manual test, unsubscribe, offline retry, blocked/unsupported, storage denied')
})().catch(err=>{console.error(err);process.exitCode=1})
