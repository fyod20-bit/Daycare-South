'use strict'

;(()=>{
  const api='https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4'
  const storage='maon-national-27:push', day=86400000
  const scope=new URL('./',location.href).href, worker=scope+'alerts-sw.js'
  const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
  const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
  const fail=code=>{throw Error(code)}
  const supported=()=>!!(window.isSecureContext && window.PushManager && window.Notification &&
    navigator.serviceWorker?.register && window.crypto?.subtle)
  const permitted=()=>supported() && Notification.permission==='granted'
  const fresh=r=>r?.mode==='active' && Date.now()-r.time<180*day
  let record=null, busy=false, error='', redraw=()=>{}, job, retryTimer
  const notify=()=>{try{redraw()}catch{/* A closed view must not interrupt a revocation. */}}

  function normalize(list){
    if(!Array.isArray(list)||list.length>120)fail('invalid')
    const watches=new Map()
    for(const w of list){
      if(typeof w?.id!=='string'||!/^[1-9]\d{0,8}$/.test(w.id)||![0,1,2].includes(w.age))fail('invalid')
      watches.set(w.id+'/'+w.age,{id:w.id,age:w.age})
    }
    return [...watches.values()]
  }
  // These are local saved-search handles and their combined set of center
  // and age pairs. Only the deduplicated pairs are sent to the service.
  function regional(r){
    const regions=r?.regions||[],searchIds=r?.searchIds||[]
    if(!Array.isArray(regions)||regions.length>3200||!Array.isArray(searchIds)||
      searchIds.some(id=>typeof id!=='string'||!/^[-\w]{1,64}$/.test(id))||
      regions.some(pair=>!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||!/^[1-9]\d{0,8}$/.test(pair[0])||!Number.isInteger(pair[1])||pair[1]<1||pair[1]>7)||
      new Set(regions.map(p=>p[0])).size!==regions.length||!!regions.length!==!!searchIds.length)fail('invalid')
    return {regions:regions.map(([id,mask])=>[id,mask]),searchIds:[...new Set(searchIds)]}
  }
  function state(){
    return {
      watches:normalize(record?.watches||[]),...regional(record),enabled:permitted()&&fresh(record),
      supported:supported(),denied:supported()&&Notification.permission==='denied',
      busy,pendingDelete:record?.mode==='deleting',enrolled:!!record,error
    }
  }
  function load(){
    let raw
    try { raw=localStorage.getItem(storage) } catch { fail('storage') }
    if(!raw)return null
    try{
      const r=JSON.parse(raw)
      if(typeof r?.key!=='string'||!/^[\w-]{43}$/.test(r.key))return null
      if(r.mode==='deleting')return {mode:'deleting',key:r.key}
      const watches=normalize(r.watches)
      const extra=regional(r)
      if(r.mode==='pending'||((watches.length||extra.regions.length)&&['active','stale'].includes(r.mode)))return {...r,watches,...extra}
    }catch{}
    return null
  }
  function commit(next){
    try{
      if(next)localStorage.setItem(storage,JSON.stringify(next))
      else localStorage.removeItem(storage)
      if((localStorage.getItem(storage)||null)!==(next?JSON.stringify(next):null))fail('storage')
      record=next
    }catch{fail('storage')}
  }
  function unchanged(){
    const current=load()
    if(JSON.stringify(record)===JSON.stringify(current))return
    record=current
    fail('changed')
  }

  async function request(path,method,key,payload){
    const headers={}
    if(key)headers['X-Maon-Key']=key
    if(payload)headers['Content-Type']='application/json'
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),20000)
    try{
      const r=await fetch(api+path,{
        method,headers,body:payload?JSON.stringify(payload):undefined,
        signal:ctrl.signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'
      })
      if(method==='DELETE'&&r.status===404)return
      if(!r.ok)fail(String(r.status))
      if(r.status===204)return
      const data=await r.json()
      if(data?.ok!==true)fail('service')
      return data
    }catch(e){globalThis.MaonMetrics?.error('push');throw e}finally{clearTimeout(timer)}
  }
  async function manager(){
    const sw=navigator.serviceWorker
    let timer
    // A broader service worker can already control a subdirectory on GitHub
    // Pages. Only use the registration matching our exact scope and script.
    try{
      const reg=await Promise.race([
        sw.register(worker,{scope,updateViaCache:'none'}).then(async r=>{
          if(r.scope!==scope||!r.pushManager)fail('worker')
          if(!r.active){
            const w=r.installing||r.waiting
            if(!w)fail('worker')
            await new Promise((resolve,reject)=>{
              const check=()=>{
                if(w.state==='activated'||w.state==='redundant'){
                  w.removeEventListener('statechange',check)
                  if(w.state==='activated')resolve()
                  else reject(Error('worker'))
                }
              }
              w.addEventListener('statechange',check)
              check()
            })
          }
          return r
        }),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('worker')),15000)})
      ])
      if(reg.active?.scriptURL!==worker)fail('worker')
      return reg.pushManager
    }finally{clearTimeout(timer)}
  }
  async function unsubscribe(sub){
    if(sub && !await sub.unsubscribe() && await (await manager()).getSubscription())fail('worker')
  }
  async function unsubscribeHere(){
    if(!navigator.serviceWorker?.getRegistration)return
    const reg=await navigator.serviceWorker.getRegistration(scope)
    if(reg?.scope===scope&&reg.active?.scriptURL===worker&&reg.pushManager)
      await unsubscribe(await reg.pushManager.getSubscription())
  }
  async function remove(){
    // Drop the chosen symbols immediately. Keep only the random revocation
    // capability until both the browser and remote service confirm deletion.
    const token=record?.key
    if(!token)return unsubscribeHere()
    const tombstone={mode:'deleting',key:token}
    try{commit(tombstone)}catch{record=tombstone}
    notify()
    const results=await Promise.allSettled([request('/push','DELETE',token),unsubscribeHere()])
    if(results.some(r=>r.status==='rejected'))fail('delete')
    if(load()?.key===token)commit(null)
    else record=load()
  }
  async function register(watches,manual,extra,mayRotate=manual&&!record){
    const pm=await manager()
    let sub=await pm.getSubscription()
    if(manual){
      const config=await request('/config','GET')
      if(extra.regions.length&&!config.regional)fail('service')
      const publicKey=decode(config?.publicKey||'')
      if(publicKey.length!==65||publicKey[0]!==4)fail('service')
      unchanged()
      const currentKey=sub?.options?.applicationServerKey
      if(currentKey&&encode(new Uint8Array(currentKey))!==encode(publicKey)){
        await unsubscribe(sub)
        sub=null
      }
      if(!sub)sub=await pm.subscribe({userVisibleOnly:true,applicationServerKey:publicKey})
    }
    if(!sub)fail('missing')
    const fingerprint=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sub.endpoint))))
    unchanged()
    if(record&&record.endpoint!==fingerprint){
      if(!manual)fail('missing')
      await request('/push','DELETE',record.key)
      unchanged()
      commit(null)
    }
    if(!manual&&Date.now()-record.time<day)return
    const token=record?.key||encode(crypto.getRandomValues(new Uint8Array(32)))
    const prior=record
    if(manual){
      // Persist the key before making a request whose result might be lost.
      // Keep the previous selection until the server has confirmed the new one.
      try{commit({mode:'pending',key:token,endpoint:fingerprint,watches:prior?.watches||[],...regional(prior)})}
      catch(e){if(!record)await unsubscribe(sub);throw e}
    }
    const {endpoint,keys}=sub.toJSON()
    const subscription={endpoint,expirationTime:sub.expirationTime??null,keys:{auth:keys.auth,p256dh:keys.p256dh}}
    try{
      const payload={subscription,watches}
      if(extra.regions.length)payload.regions=extra.regions
      const answer=await request('/push','POST',token,payload)
      if(extra.regions.length&&!answer?.regional)fail('service')
    }
    catch(e){
      if(manual&&['400','409','422','423','429'].includes(e.message)){
        unchanged()
        if(!prior)await unsubscribe(sub)
        commit(prior)
        // The browser retained an endpoint after the original key was lost.
        // Rotate that orphan once, only on an explicit first enrollment.
        if(!prior&&mayRotate&&e.message==='409')return register(watches,true,extra,false)
      }
      throw e
    }
    unchanged()
    commit({mode:'active',key:token,endpoint:fingerprint,watches,...extra,time:Date.now()})
  }
  function explain(e){
    if(record?.mode==='deleting')return 'הביטול טרם הושלם. ננסה שוב עם החזרה לרשת.'
    if(state().denied)return 'ההתראות חסומות. אפשר לאפשר אותן בהגדרות האתר והמכשיר.'
    switch(e.message){
      case 'permission':return 'להפעלה יש לאשר התראות בדפדפן ובמכשיר.'
      case 'invalid':return 'יש לבחור מעון וקבוצת גיל תקינים. אפשר לעקוב אחרי עד 120 קבוצות.'
      case 'worker':return 'שירות ההתראות במכשיר עדיין לא מוכן. רעננו את העמוד ונסו שוב.'
      case 'missing':case '404':case '410':return 'המינוי אינו בתוקף. הפעילו את ההתראות מחדש.'
      case '409':return 'כתובת ההתראות כבר רשומה. בטלו את המינוי במכשיר ונסו שוב.'
      case '423':return 'בקשה קודמת עדיין בטיפול. נסו שוב בעוד כמה רגעים.'
      case 'changed':return 'ההתראות השתנו בלשונית אחרת. בדקו את הבחירה ונסו שוב.'
      case 'storage':return 'יש לאפשר אחסון מקומי כדי לנהל את ההתראות במכשיר.'
      case '422':return 'אחד המעונות אינו במאגר הארצי העדכני. רעננו את האתר, הסירו את המעון החסר ונסו שוב.'
      case '429':return 'בוצעו כמה בקשות בזמן קצר. נסו שוב בעוד כמה דקות.'
      default:return 'לא התקבל אישור משירות ההתראות. בדקו את החיבור ונסו שוב.'
    }
  }

  async function execute(action,watches,extra){
    if(action==='clear'){
      try{record=load()}catch{/* Still revoke any key held in this tab. */}
      return remove()
    }
    if(action==='sync')record=load()
    else unchanged()
    if(record?.mode==='deleting')return remove()
    if(action==='test'){
      if(!state().enabled)fail('missing')
      await request('/push/test','POST',record.key,{})
      return
    }
    if(action==='sync'){
      if(!permitted()||record?.mode!=='active')return
      if(!fresh(record))fail('missing')
    }
    await register(watches||record.watches,action==='save',extra||regional(record))
  }
  function run(action,list,selection){
    if(action==='save'&&Array.isArray(list)&&!list.length&&!(selection||record)?.regions?.length)action='clear'
    if(busy){
      // Always honor a profile wipe, even in the middle of a slow opt-in.
      if(action==='clear')return job.then(()=>run('clear'))
      return Promise.resolve(false)
    }
    busy=true
    error=''
    clearTimeout(retryTimer)
    job=(async()=>{
      try{
        let watches,extra
        if(action==='save'){
          watches=normalize(list)
          extra=regional(selection||record)
          unchanged()
          if(record?.mode==='deleting')fail('delete')
          if(!supported()||state().denied)fail('permission')
          // Permission requests must start during the user's click.
          if(!permitted()&&await Notification.requestPermission()!=='granted')fail('permission')
        }
        const work=()=>execute(action,watches,extra)
        if(navigator.locks?.request)await navigator.locks.request(storage,work)
        else await work()
        return true
      }catch(e){
        if(['missing','404','410'].includes(e.message)&&record?.mode==='active'){
          try{unchanged();commit({...record,mode:'stale'})}catch{}
        }
        error=explain(e)
        if(record?.mode==='deleting')retryTimer=setTimeout(sync,60000)
        return false
      }finally{
        busy=false
        notify()
      }
    })()
    if(busy)notify()
    return job
  }
  function sync(){
    if(busy)return
    let next
    try{next=load()}catch{return}
    if(JSON.stringify(next)!==JSON.stringify(record)){
      record=next;error='';notify()
    }
    if(record?.mode==='deleting'||permitted()&&record?.mode==='active')
      return run('sync')
  }
  function init(fn){
    redraw=fn
    window.addEventListener('online',sync)
    window.addEventListener('pageshow',sync)
    window.addEventListener('storage',e=>{if(e.key===storage||e.key===null)sync()})
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
    return sync()
  }
  window.VacancyAlerts={init,state,save:w=>run('save',w),
    saveRegions:(regions,searchIds)=>run('save',record?.watches||[],{regions,searchIds}),
    test:()=>run('test'),clear:()=>run('clear')}
})()
