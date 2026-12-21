'use strict'
;(() => {
  const storage = 'maon-karov-27:push'
  const dayMs = 86400000
  let app, state, fault = '', working = '', dirty = false, job, mustClear = false
  function load() {
    try {
      const x = JSON.parse(localStorage.getItem(storage))
      return x && /^[\w-]{43}$/.test(x.key) && ['active','pending','deleting'].includes(x.mode) ? x : null
    } catch { return null }
  }
  function commit(x) {
    if (x) localStorage.setItem(storage, JSON.stringify(x))
    else localStorage.removeItem(storage)
    state = x
  }
  function canPush() {
    return window.isSecureContext && 'PushManager' in window && 'Notification' in window &&
      'serviceWorker' in navigator && !!window.crypto?.subtle
  }
  const permitted = () => canPush() && Notification.permission === 'granted'
  const enabled = () => !!(permitted() && state?.mode === 'active' && Date.now()-state.time < 180*dayMs)
  const encode = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
  const decode = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0))

  function selection() {
    const counts = app.getCounts(), favorites = [...new Set(app.getFavorites().map(String))]
    const ids = favorites.filter(k => /^[1-9]\d{0,8}$/.test(k) &&
      Array.isArray(counts[k]) && counts[k].length === 3 &&
      counts[k].every(n => Number.isInteger(n) && n >= 0 && n < 10000)).sort().slice(0,120)
    const age = app.getAge()
    return {
      ids, age:[-1,0,1,2].includes(age) ? age : -1, day:app.today(),
      centers:Object.fromEntries(ids.map(k => [k, [...counts[k]]]))
    }
  }
  const signature = data => [data.age,...data.ids].join(',')
  async function request(path, method, key, data) {
    const headers = {}
    if (key) headers['X-Maon-Key'] = key
    if (key) headers['Content-Type'] = 'application/json'
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 18000)
    try {
      const r = await fetch(app.api + path, {
        method, headers, credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
        cache:'no-store', signal:ctl.signal, body:data ? JSON.stringify(data) : undefined
      })
      if (!r.ok && !(method === 'DELETE' && r.status === 404)) throw new Error(String(r.status))
      if (!key) return await r.json()
    } finally { clearTimeout(timer) }
  }

  async function manager() {
    let timer
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('worker')), 12000)
    })]).finally(() => clearTimeout(timer))
    if (reg.scope !== new URL('./',location.href).href || !reg.pushManager) throw new Error('worker')
    return reg.pushManager
  }
  async function register(userAction) {
    if (!userAction && (!state || state.mode !== 'active')) return
    if (!permitted()) throw new Error('permission')
    const pm = await manager()
    let sub = await pm.getSubscription()
    if (userAction) {
      const config = await request('/config','GET')
      if (!config?.ok || !config.publicKey) throw new Error('service')
      const key = decode(config.publicKey)
      if (key.length !== 65 || key[0] !== 4) throw new Error('service')
      if (sub?.options?.applicationServerKey &&
          encode(new Uint8Array(sub.options.applicationServerKey)) !== encode(key)) {
        await sub.unsubscribe()
        sub = null
      }
      if (!sub) sub = await pm.subscribe({ userVisibleOnly:true, applicationServerKey:key })
    }
    if (!sub) throw new Error('missing')
    const endpoint = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sub.endpoint))))
    if (state && state.endpoint !== endpoint) {
      if (!userAction) throw new Error('missing')
      await request('/push','DELETE',state.key)
      commit(null)
    }
    if (!state) {
      const key = encode(crypto.getRandomValues(new Uint8Array(32)))
      try { commit({mode:'pending',key,endpoint}) }
      catch { await sub.unsubscribe(); throw new Error('storage') }
    }
    const chosen = selection(), filter = signature(chosen)
    if (!userAction && filter === state.filter && Date.now()-state.time < dayMs) return
    const {endpoint:url,keys} = sub.toJSON()
    const subscription = {endpoint:url, expirationTime:sub.expirationTime||null, keys:{p256dh:keys.p256dh,auth:keys.auth}}
    const token = state.key
    await request('/push','POST',token,{subscription,...chosen})
    const current = load()
    if (current?.key !== token || current.mode === 'deleting') return
    commit({mode:'active',key:token,endpoint,filter,time:Date.now()})
  }
  async function remove() {
    if (!state) return
    const key = state.key
    state = {mode:'deleting',key}
    try { commit(state) } catch { /* Still revoke both registrations if storage is full. */ }
    const [remote,local] = await Promise.allSettled([
      request('/push','DELETE',key),
      (async () => {
        if (!('serviceWorker' in navigator)) return
        const pm = await manager(), sub = await pm.getSubscription()
        if (sub) await sub.unsubscribe()
      })()
    ])
    if (remote.status === 'rejected' || local.status === 'rejected') throw new Error('pending-delete')
    if (load()?.key === key) commit(null)
  }

  function explain(err) {
    if (state?.mode === 'deleting') return 'הביטול טרם הושלם. נשמר מזהה זמני לניסיון נוסף עם החזרה לרשת.'
    if (canPush() && Notification.permission === 'denied') return 'ההתראות חסומות. אפשר לאפשר אותן בהגדרות האתר בדפדפן ובמכשיר.'
    if (err.message === 'permission') return 'להפעלה צריך לאשר התראות בדפדפן ובמכשיר.'
    if (err.message === 'missing') return 'המינוי בדפדפן אינו בתוקף. הפעילו שוב את ההתראות.'
    if (err.message === 'worker') return 'שירות ההתראות עדיין לא מוכן. רעננו את העמוד ונסו שוב.'
    if (err.message === 'storage' || err.name === 'SecurityError') return 'יש לאפשר אחסון מקומי כדי לשמור את המינוי במכשיר.'
    if (err.message === '429') return 'בוצעו כמה בקשות בזמן קצר. נסו שוב בעוד כמה דקות.'
    if (working === 'test') return 'שליחת הבדיקה נכשלה. בדקו את החיבור ואת הרשאות האתר.'
    return 'העדכון מול שירות ההתראות לא הושלם. נסו שוב עם חיבור לרשת.'
  }

  function render() {
    if (document.querySelector('[data-push-panel]')) app.redraw()
  }
  function run(action) {
    if (working) {
      if (action === 'clear') mustClear = true
      if (action === 'sync') dirty = true
      return job
    }
    working = action
    fault = ''
    job = (async () => {
      try {
        if (action === 'on') {
          // Request permission in the click handler, before waiting on the network.
          if (!permitted() && await Notification.requestPermission() !== 'granted') throw new Error('permission')
          await register(true)
          if (enabled()) app.notice('התראות למועדפים הופעלו במכשיר הזה')
        } else if (action === 'test') {
          if (!enabled()) throw new Error('missing')
          await request('/push/test','POST',state.key,{})
          app.notice('הבדיקה נשלחה. בדקו במרכז ההתראות במכשיר.')
        } else if (action === 'sync') {
          await register(false)
        } else {
          await remove()
          if (action === 'off') app.notice('ההתראות במכשיר הזה בוטלו')
        }
      } catch (err) {
        if (err.message === 'missing' && state?.mode === 'active') {
          state = {mode:'pending',key:state.key,endpoint:state.endpoint}
          try { commit(state) } catch {}
        }
        fault = explain(err)
        if (action !== 'sync' && action !== 'retry') app.notice(fault)
      } finally {
        working = ''
        render()
      }
      if (mustClear) { mustClear = dirty = false; return run('clear') }
      if (dirty) { dirty = false; return sync() }
    })()
    if (action !== 'sync') render()
    return job
  }
  function sync(checkBrowser = false) {
    if (!app) return
    if (state?.mode === 'deleting') return run('retry')
    if (!checkBrowser && !working && enabled() && state.filter === signature(selection()) &&
        Date.now()-state.time < dayMs && !fault) return
    if (state?.mode === 'active' || working === 'on') return run('sync')
  }
  function panel() {
    if (!app) return ''
    const data = selection(), n = data.ids.length
    const denied = canPush() && Notification.permission === 'denied'
    const pending = state?.mode === 'deleting', ok = enabled()
    const enrolled = ok && state.filter === signature(data)
    const age = ['תינוקות','פעוטות','בוגרים'][data.age] || 'כל הגילים'
    const status = pending ? 'ממתין לביטול' : enrolled ? (n ? 'פעיל' : 'מושהה') : state ? 'נדרש עדכון' : 'כבוי'
    const blocked = !canPush() || denied
    const reason = !canPush()
      ? 'הדפדפן הזה אינו תומך בהתראות רקע. ב־iPhone פתחו את האתר ב־Safari, הוסיפו אותו למסך הבית ופתחו משם.'
      : denied ? 'ההתראות חסומות. כדי להפעיל אותן, שנו את הרשאת ההתראות בהגדרות האתר בדפדפן ובמכשיר.' : ''
    const btn = (id,label,cls,off=false) => '<button type="button" data-push="'+id+'" class="'+cls+'" '+(working||off?'disabled':'')+'>'+label+'</button>'
    return '<section class="box push-card" data-push-panel aria-busy="'+!!working+'" aria-labelledby="push-title">'+
      '<div><h3 id="push-title">התראות גם כשהאתר סגור</h3><span class="'+(enrolled&&n?'is-on':'')+'">'+status+'</span></div>'+
      '<p>בדיקה יומית מול נתוני המקור. נשלח התראה כשיתווספו מקומות במועדפים לגיל שנבחר.</p>'+
      '<p class="push-selection">'+age+' · '+(n ? n===1?'מעון אחד למעקב':n+' מעונות למעקב':'סמנו לב למעון עם נתוני זמינות כדי להתחיל במעקב')+'</p>'+
      '<small>בהפעלה נשלחים לשירות מזהה התראות למכשיר, סמלי המועדפים עם נתוני הזמינות וקבוצת הגיל. המינוי נשמר עד 180 יום מהסנכרון האחרון. כתובות והערות נשארות במכשיר.</small>'+
      '<p role="status">'+(working?'מעדכנים…':fault||reason)+'</p><footer>'+
      (blocked||pending?'':(!enrolled||fault?btn('on',state?'עדכון המינוי':'הפעלת התראות','primary',!state&&!n):'')+
        (enrolled?btn('test','שליחת בדיקה','soft'):''))+
      (state?btn('off',pending?'השלמת ביטול':'ביטול במכשיר הזה','linkbtn'):'')+'</footer></section>'
  }
  function init(opts) {
    app = opts
    state = load()
    sync(true)
  }
  document.addEventListener('click',e => {
    const b = e.target.closest('[data-push-panel] button[data-push]')
    if (b && !b.disabled && app && !working) run(b.dataset.push)
  })
  window.addEventListener('online',sync)
  window.addEventListener('storage',e => {
    if (app && e.key === storage) { state = load(); fault = ''; render() }
  })
  window.PushAlerts = {init, panel, sync, enabled, clear:() => run('clear')}
})()
