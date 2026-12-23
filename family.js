'use strict'
;(() => {
 // Only the encrypted board is transferred. The invite fragment stays on the device.
 const STORE='maon-karov-27:family', MAX=65536, encoder=new TextEncoder()
 const secretPattern=/^[\w-]{43}$/, idPattern=/^[\w-]{16}$/
 const encode=bytes=>btoa(Array.from(bytes,n=>String.fromCharCode(n)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
 function decode(s){
  if(typeof s!=='string'||!s.length||s.length>MAX||!/^[\w-]+$/.test(s))throw Error('format')
  const bytes=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
  if(s!==encode(bytes))throw Error('format')
  return bytes
 }
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const uid=()=>encode(random(12))
 const available=()=>!!window.crypto?.subtle
 async function keys(secret){
  const {subtle}=crypto
  const seed=await subtle.importKey('raw',decode(secret),'HKDF',false,['deriveKey','deriveBits'])
  const params=info=>({name:'HKDF',hash:'SHA-256',salt:encoder.encode('maon-karov/family/v1'),info:encoder.encode(info)})
  const key=await subtle.deriveKey(params('board'),seed,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const auth=encode(new Uint8Array(await subtle.deriveBits(params('access'),seed,256)))
  return {key,auth}
 }
 const algorithm=(iv,version)=>({name:'AES-GCM',iv,additionalData:encoder.encode('family-v1/'+version)})
 async function seal(key,board,version){
  validate(board)
  const iv=random(12),data=encoder.encode(JSON.stringify(board))
  if(data.length+28>MAX*3/4)throw Error('full')
  const cipher=await crypto.subtle.encrypt(algorithm(iv,version),key,data)
  const out=new Uint8Array(12+cipher.byteLength)
  out.set(iv);out.set(new Uint8Array(cipher),12)
  return encode(out)
 }
 async function unseal(key,{blob,version}){
  try{
   if(!Number.isSafeInteger(version)||version<=0)throw Error()
   const bytes=decode(blob)
   const raw=await crypto.subtle.decrypt(algorithm(bytes.slice(0,12),version),key,bytes.slice(12))
   return validate(JSON.parse(new TextDecoder().decode(raw)))
  }catch{throw Error('format')}
 }
 const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
 const clock=s=>typeof s==='string'&&(!s||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))
 function validate(b){
  const ensure=ok=>{if(!ok)throw Error('format')}
  const valid=(s,len)=>typeof s==='string'&&s.trim()&&s.length<=len
  ensure(b?.v===1&&Array.isArray(b.members)&&Array.isArray(b.picks))
  const ids=new Set(),centers=new Set(),items=new Set()
  for(const m of b.members){
   ensure(typeof m.id==='string'&&idPattern.test(m.id)&&!ids.has(m.id)&&valid(m.name,24))
   ids.add(m.id)
  }
  for(const p of b.picks){
   ensure(valid(p.key,100)&&!centers.has(p.key)&&ids.has(p.by)&&typeof p.id==='string'&&idPattern.test(p.id))
   ensure(!items.has(p.id))
   centers.add(p.key);items.add(p.id)
   ensure(Array.isArray(p.log)&&Array.isArray(p.scores))
   ensure(!p.visit||(iso(p.visit.date)&&clock(p.visit.time)&&ids.has(p.visit.by)))
   const rated=new Set()
   for(const r of p.scores){
    ensure(ids.has(r.by)&&!rated.has(r.by)&&Number.isInteger(r.value)&&r.value>=1&&r.value<=5)
    rated.add(r.by)
   }
   for(const e of p.log)ensure(ids.has(e.by)&&Number.isSafeInteger(e.at)&&e.at>0&&e.at<8640000000000000&&typeof e.call==='boolean'&&(valid(e.text,500)||(e.call&&e.text==='')))
  }
  return b
 }
 const messages={
  format:'לא ניתן לפתוח את הלוח. בדקו אם קישור ההזמנה הועתק במלואו.',
  missing:'הלוח לא נמצא. ייתכן שנמחק, שתוקפו פג או שהקישור לא תקין.',
  conflict:'הנתונים השתנו במכשיר אחר. רעננו את הלוח ונסו שוב.',
  full:'הלוח הגיע למגבלת האחסון. אפשר לקצר הערה או להסיר מעון ישן.',
  duplicate:'הכינוי הזה כבר בשימוש בלוח. בחרו כינוי אחר למכשיר זה.',
  unsupported:'נדרש דפדפן שתומך בהצפנה וחיבור מאובטח.',
  members:'המכשיר אינו חבר בלוח. נסו להצטרף מחדש דרך קישור ההזמנה.',
  limit:'בוצעו בקשות רבות. המתינו מעט ונסו שוב.',
  offline:'אין גישה ללוח המשפחתי כרגע. בדקו את החיבור ונסו שוב.',
  key:'הלוח כבר פתוח במכשיר הזה.',
  stale:'המעון או מועד הביקור עודכנו במכשיר אחר. בדקו את השינוי ונסו שוב.',
  storage:'לא ניתן לשמור את הלוח במכשיר. יש לשמור את הקישור כדי לחזור אליו.'
 }
 const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const $=s=>document.querySelector(s)
 const keyOf=d=>String(d.id||d.name)
 const stamp=t=>new Date(t).toLocaleString('he-IL',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
 const displayDate=ymd=>ymd.split('-').reverse().join('.')
 const alias=(b,id)=>b.members.find(m=>m.id===id)?.name||'משפחה'
 const idFor=(b,k)=>b?.picks.find(p=>p.key===k)
 const mutual=p=>p.scores.filter(r=>r.value>=4).length>=2
 const keyEntry=(k)=>config.getCenters().find(d=>keyOf(d)===k)
 const pristine=()=>({filter:false,adding:false,invite:false,managing:false,confirm:'',drafts:new Map(),selected:'',name:''})
 let config,room=null,pending='',ui=pristine(),busy=false,generation=0,lastSync=0,error='',failedStorage=false
 const connected=()=>!!room
 function save(){
  if(!room)return
  const {secret,me,version,blob}=room
  try{localStorage.setItem(STORE,JSON.stringify({secret,me,version,blob}));failedStorage=false}
  catch{failedStorage=true}
 }
 function restore(){
  try{
   const saved=JSON.parse(localStorage.getItem(STORE))
   if(saved&&typeof saved.secret==='string'&&secretPattern.test(saved.secret)&&decode(saved.secret).length===32&&typeof saved.me==='string'&&idPattern.test(saved.me)){
    room={secret:saved.secret,me:saved.me,version:0,board:null,cache:saved}
   }
  }catch{}
 }
 function clear(){
  generation++
  room=null;pending='';ui=pristine();busy=false;lastSync=attempted=0;error='';failedStorage=pendingRender=false
  try{localStorage.removeItem(STORE)}catch{config?.notice('לא ניתן למחוק את שמירת הלוח מהדפדפן.')}
 }
 function receive(hash){
  const s=String(hash).replace(/^#?family=/,'')
  if(location.hash.startsWith('#family='))history.replaceState(null,'',config.home)
  try{
   if(!secretPattern.test(s)||decode(s).length!==32)throw Error()
  }catch{pending='';error=messages.format;return}
  if(room?.secret===s){pending='';config.notice(messages.key);return}
  pending=s;error='';ui=pristine()
 }
 async function request(auth,method='GET',body){
  const url=new URL(config.api.replace(/\/$/,'')+'/room',location.href)
  if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname))throw Error('unsupported')
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000)
  try{
   const res=await fetch(url,{method,headers:{'X-Maon-Key':auth,'Content-Type':'application/json'},
    cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal,
    body:body?JSON.stringify(body):undefined})
   if(!res.ok)throw Error(({404:'missing',409:'conflict',413:'full',429:'limit'})[res.status]||'offline')
   if(method==='DELETE')return
   const data=await res.json()
   if(!Number.isSafeInteger(data.version)||data.version<=0)throw Error('format')
   return data
  }finally{clearTimeout(timer)}
 }
 async function fetchVersion(r){
  r.keys??=await keys(r.secret)
  const res=await request(r.keys.auth)
  if(res.version<r.version)throw Error('conflict')
  if(res.version!==r.version){
   const board=await unseal(r.keys.key,res)
   r.board=board;r.blob=res.blob;r.version=res.version
  }
 }
 function guard(n){if(generation!==n)throw Error('cancelled')}
 // On competing saves, replay only the explicit intent against the latest board.
 async function edit(r,n,mutate){
  if(!r.board)await fetchVersion(r)
  for(let trial=0;trial<3;trial++){
   guard(n)
   const b=JSON.parse(JSON.stringify(r.board))
   mutate(b)
   const blob=await seal(r.keys.key,b,r.version+1)
   guard(n)
   try{
    const result=await request(r.keys.auth,'PUT',{version:r.version,blob})
    guard(n)
    if(result.version!==r.version+1)throw Error('format')
    r.version=result.version;r.blob=blob;r.board=b
    return
   }catch(e){
    if(e.message!=='conflict'||trial===2)throw e
    await fetchVersion(r)
   }
  }
 }
 function paint(){
  const inline=$('[data-fam-inline]')
  if(inline){
   const d=keyEntry(inline.dataset.famInline)
   if(d)inline.outerHTML=center(d)
  }
  config.changed()
 }
 function updateBusy(){
  document.querySelectorAll('[data-family]').forEach(b=>{
   if(!['open','copy','invite','share'].includes(b.dataset.family))b.disabled=busy
  })
  const status=$('[data-fam-status]')
  if(status)status.textContent=statusText()
  const progress=$('[data-fam-progress]')
  if(progress)progress.hidden=!busy
 }
 const editing=()=>document.activeElement?.matches('.fam input,.fam textarea,.fam select,.fam summary')
 let pendingRender=false
 async function run(fn,quiet=false){
  if(busy)return
  const n=generation,before=room?.version,priorError=error
  busy=true;updateBusy()
  try{
   if(!available())throw Error('unsupported')
   await fn(n)
   guard(n);error=''
   if(room?.board){lastSync=Date.now();save()}
  }catch(e){
   if(n!==generation)return
   error=messages[e.message]||messages.offline
   if(!quiet)config.notice(error)
  }finally{
   if(n===generation){
    busy=false
    if(!quiet||room?.version!==before||priorError!==error){
     if(quiet&&editing())pendingRender=true
     else{pendingRender=false;paint()}
    }
    updateBusy()
   }
  }
 }
 let attempted=0
 function sync(quiet){
  if(!room||pending||busy)return
  attempted=Date.now()
  const r=room
  return run(async n=>{
   if(!r.board&&r.cache){
    try{
     r.keys=await keys(r.secret)
     const board=await unseal(r.keys.key,r.cache)
     guard(n)
     Object.assign(r,{board,version:r.cache.version,blob:r.cache.blob})
     if(!editing())paint()
    }catch{}
    r.cache=null
   }
   guard(n)
   try{await fetchVersion(r)}
   catch(e){
    if(e.message==='missing'){
     r.board=null;r.blob='';r.version=0
     if(n===generation)save()
    }
    throw e
   }
   if(!r.board.members.some(x=>x.id===r.me))throw Error('members')
  },quiet)
 }
 function onView(){
  if(!config?.api||!room||pending||busy||document.visibilityState==='hidden')return
  const target=$('dialog[open] [data-fam-inline]')||$('.fam[data-fam-panel]')
  if(!target||target.closest('[hidden]')||editing())return
  if(pendingRender){pendingRender=false;paint()}
  if((Date.now()-Math.max(attempted,lastSync)>22000)||(!room.board&&!attempted))sync(true)
 }


 const btn=(name,label,g='',cls='soft',extra='')=>`<button type="button" data-family="${name}" class="${cls}" ${extra}>${g?icon(g):''}${label}</button>`
 const pal=n=>`<span class="pal pal${n}" aria-hidden="true"></span>`
 const privacy='רק הכינויים והמידע שתוסיפו ללוח ישותפו. המעקב האישי, הכתובת ותאריך הלידה נשארים במכשיר.'
 const permissions='הלוח מוצפן בדפדפן ומפתח הגישה נשמר במכשיר ובקישור. כל מי שמחזיק בקישור יכול לקרוא, לערוך ולמחוק את הלוח. הלוח נמחק לאחר 180 יום ללא פעילות.'
 const statusText=()=>busy?'מסנכרנים…':error?(room?.board?'מוצג העותק האחרון':'אין חיבור ללוח'):lastSync?'סונכרן ב־'+stamp(lastSync):'ממתין לסנכרון'
 const warning=()=>[error,failedStorage?messages.storage:''].filter(Boolean).map(s=>`<p class="fam-warning" role="alert">${h(s)}</p>`).join('')
 const go=label=>`<button type="button" class="soft" data-a="goto" data-v="family">${icon('family')}${label}</button>`
 const link=()=>config.home+'#family='+room.secret
 function center(d){
  const k=keyOf(d),p=idFor(room?.board,k)
  queueMicrotask(onView)
  return `<div class="fam fam-inline" data-fam-inline="${h(k)}">
   <div class="fam-row">${icon('family')}<strong>הלוח המשפחתי</strong></div>
   <small>${p?'המעון כבר נמצא בלוח.':room?'רק שם המעון יתווסף ללוח. המעקב האישי יישאר פרטי.':'אפשר ליצור רשימה משפחתית ולדרג ביחד. המעקב האישי יישאר פרטי.'}</small>
   ${room&&!p&&!pending&&room.board?btn('add','הוספת המעון ללוח','plus'):go('ללוח המשפחתי')}
  </div>`
 }
 function signup(){
  return `<section class="fam-box fam-join stack">
   <div class="fam-mark">${pal(0)}${pal(3)}${icon('heart')}</div>
   <h2>${pending?'הוזמנתם ללוח משפחתי':'בוחרים מעון ביחד'}</h2>
   <p>${pending?'אחרי ההצטרפות תוכלו לראות ולעדכן את הבחירות של המשפחה.':'הזמינו את המשפחה בקישור, השוו רשמים ותכננו את הביקור הבא.'}</p>
   <label>איך לקרוא לך?<input data-fam-field="name" maxlength="24" placeholder="כינוי למכשיר הזה" autocomplete="off" value="${h(ui.name)}"></label>
   <div class="fam-privacy"><small>${privacy}</small><small>${permissions}</small></div>
   <small hidden data-fam-progress role="status">מתחברים ללוח…</small>
   ${pending&&room?'<p class="fam-warning">הצטרפות תנתק את המכשיר מהלוח הקודם. שמרו את הקישור אליו כדי לחזור בהמשך.</p>':''}
   <div class="fam-row">${pending?btn('start','הצטרפות ללוח','check','primary')+btn('cancel','ביטול'):btn('start','יצירת לוח משפחתי','plus','primary')}</div>
   ${pending?'':'<small>קיבלתם קישור? פתחו אותו במכשיר הזה כדי להצטרף ללוח קיים.</small>'}
  </section>`
 }
 function invite(){
  return `<section class="fam-box stack">
   <h2>קישור הזמנה אישי</h2><small>${permissions}</small>
   <label>שמרו את הקישור לכניסה ממכשיר נוסף<input data-fam-link readonly dir="ltr" value="${h(link())}"></label>
   <div class="fam-row">${btn('copy','העתקת קישור','copy','primary')}${navigator.share?btn('share','שיתוף','share'):''}${btn('invite','הסתרה','','linkbtn')}</div>
  </section>`
 }
 function management(){
  const question=ui.confirm==='delete'?'למחוק את הלוח מהשרת לכל המשפחה? אי אפשר לשחזר את הלוח.':ui.confirm==='leave'?'לנתק את המכשיר? הדירוגים וההערות יישארו בלוח. כדי לחזור תצטרכו את הקישור וכינוי חדש.':''
  return `<section class="fam-box stack">
   <h2>ניהול הלוח</h2><small>${privacy}</small><small>${permissions}</small>
   ${question?`<strong>${question}</strong><div class="fam-row">${btn(ui.confirm+'-yes',ui.confirm==='delete'?'מחיקה לכולם':'ניתוק המכשיר','','danger')}${btn('cancel','ביטול')}</div>`:
    `<div class="fam-row">${btn('leave','ניתוק המכשיר')}${room?.board?btn('delete','מחיקת הלוח לכולם','','danger'):''}</div>`}
  </section>`
 }
 function addPicker(b){
  const remaining=config.getCenters().filter(d=>!idFor(b,keyOf(d)))
  const group=(list,title)=>list.length?`<optgroup label="${title}">${list.map(d=>`<option value="${h(keyOf(d))}" ${keyOf(d)===ui.selected?'selected':''}>${h([d.city,d.name,d.addr].filter(Boolean).join(' · '))}</option>`).join('')}</optgroup>`:''
  const star=d=>config.local(keyOf(d))?.star
  return `<section class="fam-box fam-picker stack">
   ${remaining.length>150?'<label>חיפוש לפי מעון, רחוב, יישוב או סמל<input type="search" data-fam-field="search" autocomplete="off" placeholder="הקלידו כדי לצמצם את הרשימה"></label>':''}
   <label>בחירת מעון לשיתוף<select data-fam-field="selected"><option value="">בחרו מעון</option>${group(remaining.filter(star),'המועדפים שלי')}${group(remaining.filter(d=>!star(d)),'שאר המעונות')}</select></label>
   <div class="fam-row">${btn('add','הוספה ללוח','plus','primary')}${b.picks.length?btn('adding','סגירה','','linkbtn'):''}</div>
   <small>${privacy}</small>
  </section>`
 }
 function card(b,p){
  const d=keyEntry(p.key),score=p.scores.find(r=>r.by===room.me)?.value
  const draft=ui.drafts.get(p.id)||{},date=draft.date??p.visit?.date??'',time=draft.time??p.visit?.time??''
  const calendar=d&&p.visit&&config.calendar?.(d,p.visit.date,p.visit.time)
  const phone=String(d?.phone||'').replace(/[^\d+]/g,'')
  const log=p.log.map(e=>`<li><strong>${h(alias(b,e.by))}${e.call?' · שיחה':''}</strong> <small>${stamp(e.at)}</small>${e.text?`<p dir="auto">${h(e.text)}</p>`:''}</li>`).join('')
  const recent=p.log.find(e=>e.call)
  return `<section class="fam-box fam-card stack" data-fam-pick="${h(p.id)}">
   <div class="fam-row">${mutual(p)?`<strong class="fam-tag">${icon('heart')} בחירה משותפת</strong>`:''}<small>נוסף על ידי ${h(alias(b,p.by))}</small></div>
   <div><h2>${d?btn('open',h(d.name),'','fam-name'):h(p.key)}</h2><small>${h(d?[d.city,d.addr].filter(Boolean).join(' · '):'המעון כבר לא מופיע במאגר')}</small></div>
   <div class="fam-row fam-between"><strong>הדירוג שלי</strong>
    <div class="fam-score" role="group" aria-label="דירוג מ־1 עד 5">${[1,2,3,4,5].map(n=>btn('rate',n,'','fam-value',`data-score="${n}" aria-label="${n} מתוך 5" aria-pressed="${score===n}"`)).join('')}</div>
   </div>
   ${p.scores.length?`<div class="fam-row">${p.scores.map(r=>`<span class="fam-chip">${h(alias(b,r.by))} <bdi>${r.value}/5</bdi></span>`).join('')}</div>`:''}
   ${recent?`<small>שיחה אחרונה · ${h(alias(b,recent.by))} · ${stamp(recent.at)}</small>`:''}
    ${p.visit?`<div class="fam-row fam-visit">${icon('calendar')}<strong>ביקור ב־<bdi>${displayDate(p.visit.date)} ${p.visit.time}</bdi></strong>
    <small>נרשם על ידי ${h(alias(b,p.visit.by))}</small>
    ${calendar&&calendar.startsWith('https://')?`<a href="${h(calendar)}" target="_blank" rel="noopener noreferrer">הוספה ליומן</a>`:''}</div>`:''}
   <div class="fam-row fam-actions">
    ${btn('log','שיחות והערות'+(p.log.length?' ('+p.log.length+')':''),'phone','soft',`aria-expanded="${!!draft.log}"`)}
    ${btn('visit',p.visit?'עריכת ביקור':'תכנון ביקור','calendar','soft',`aria-expanded="${!!draft.visit}"`)}
   </div>
   ${draft.log?`<div class="fam-editor stack">
    ${phone?`<a href="tel:${phone}">חיוג למעון · <bdi>${h(d.phone)}</bdi></a>`:''}
    <label>הערה לכל המשפחה<textarea data-fam-field="text" maxlength="500" rows="2" placeholder="מה ביררנו ומה נשאר לבדוק?">${h(draft.text)}</textarea></label>
    <div class="fam-row">${btn('note','שמירת הערה','','primary')}${btn('call','תיעוד שיחה','phone')}</div>
    <small>תיעוד שיחה ישמור את הכינוי, שעת השיחה וההערה, אם כתבתם אחת.</small>
    ${log?`<ol class="fam-log">${log}</ol>`:''}</div>`:''}
   ${draft.visit?`<div class="fam-editor stack"><div class="fam-row">
    <label>תאריך ביקור<input type="date" data-fam-field="date" value="${h(date)}"></label>
    <label>שעה (רשות)<input type="time" data-fam-field="time" value="${h(time)}"></label></div>
    <small>המועד יישמר בלוח המשפחתי בלבד. לתיאום בפועל פנו למעון.</small>
    <div class="fam-row">${btn('date','שמירת ביקור','check','primary')}${p.visit?btn('undate','ביטול ביקור','','linkbtn'):''}</div></div>`:''}
   <div class="fam-row">${ui.confirm===p.id?`<small>להסיר את המעון עם כל ההערות והדירוגים?</small>${btn('remove-yes','הסרה לכולם','','danger')}${btn('cancel','ביטול')}`:
    `${d?btn('open','פרטי המעון','info','linkbtn'):''}${btn('remove','הסרה מהלוח','','fam-remove')}`}</div>
  </section>`
 }
 function dashboard(){
  const b=room.board
  const count=b?.picks.filter(mutual).length||0
  const cards=b?.picks.filter(p=>!ui.filter||mutual(p)).sort((a,b)=>Number(mutual(b))-Number(mutual(a)))||[]
  return `<section class="fam-box fam-dash stack">
   <div class="fam-row fam-between"><h2>הלוח שלנו</h2><small data-fam-status>${statusText()}</small></div>
   ${b?`<div class="fam-row">${b.members.map((m,i)=>`<span class="fam-avatar">${pal([3,0,5,1,4,2][i%6])}<bdi>${h(m.name)}</bdi>${m.id===room.me?'<small>המכשיר הזה</small>':''}</span>`).join('')}</div>`:''}
   <div class="fam-row">${b?btn('invite','הזמנה למשפחה','share','primary'):''}${btn('refresh','רענון','refresh')}${btn('managing','ניהול','settings','linkbtn')}</div>
  </section>
  ${ui.invite?invite():''}${ui.managing?management():''}
  ${!b?'':`<div class="fam-row fam-between"><h2>${b.picks.length?'המעונות שלנו ('+b.picks.length+')':'נוסיף את המעון הראשון'}</h2>
   ${b.picks.length?btn('adding','הוספת מעון','plus','primary'):''}</div>
   ${ui.adding||!b.picks.length?addPicker(b):''}
   ${b.picks.length?`<div class="fam-row">${btn('filter','בחירות משותפות ('+count+')','heart',ui.filter?'primary':'soft',`aria-pressed="${ui.filter}"`)}
   <small>מעונות שקיבלו 4 או 5 לפחות משני בני משפחה</small></div>`:''}
   <div class="fam-grid">${cards.map(p=>card(b,p)).join('')}</div>
   ${ui.filter&&!cards.length?`<div class="fam-row">עדיין אין בחירות משותפות.${btn('filter','לכל המעונות','','linkbtn')}</div>`:''}`}`
 }
 function panel(){
  queueMicrotask(onView)
  const content=!available()?h(messages.unsupported):!config.api?'<section class="fam-box stack">שירות הלוח המשפחתי עדיין לא זמין. אפשר לשתף רשימה מתוך המועדפים.<button class="soft" data-a="goto" data-v="saved">למועדפים</button></section>':pending||!room?signup():dashboard()
  return `<div class="fam stack" data-fam-panel>${warning()}${content}</div>`
 }

 function start(){
  const name=ui.name.trim(),invitation=pending
  if(!name){config.notice('הקלידו כינוי כדי להמשיך');$('[data-fam-field=name]')?.focus();return}
  return run(async n=>{
   const secret=invitation||encode(random(32)),me=uid()
   const r={secret,me,version:0,keys:await keys(secret)}
   guard(n)
   if(invitation){
    await edit(r,n,b=>{
     if(b.members.some(m=>m.name===name))throw Error('duplicate')
     b.members.push({id:me,name})
    })
   }else{
    const board={v:1,members:[{id:me,name}],picks:[]}
    const blob=await seal(r.keys.key,board,1)
    guard(n)
    const {version}=await request(r.keys.auth,'POST',{blob})
    if(version!==1)throw Error('format')
    Object.assign(r,{board,blob,version})
   }
   guard(n)
   room=r;pending='';ui=pristine();ui.invite=!invitation
   config.notice(invitation?'הצטרפתם ללוח':'הלוח נוצר. שמרו את קישור ההזמנה.')
  })
 }
 function update(action,p,target){
  const r=room,id=p?.id,me=r.me,draft=ui.drafts.get(id)||{}
  const k=target.closest('[data-fam-inline]')?.dataset.famInline||ui.selected
  const text=draft.text?.trim()||'',at=Date.now()
  const rating=Number(target.dataset.score),undo=p?.scores.some(s=>s.by===me&&s.value===rating)
  const date=draft.date??p?.visit?.date??'',time=draft.time??p?.visit?.time??''
  if(action==='add'&&!keyEntry(k))return config.notice('בחרו מעון להוספה')
  if(action==='note'&&!text)return config.notice('כתבו הערה לשיתוף')
  if(action==='date'&&(!iso(date)||!clock(time)))return config.notice('בחרו תאריך ושעה תקינים')
  const notices={add:'המעון נוסף ללוח',rate:undo?'הדירוג הוסר':'הדירוג נשמר',call:'השיחה תועדה',note:'ההערה נשמרה',date:'הביקור נשמר בלוח',undate:'הביקור הוסר מהלוח','remove-yes':'המעון הוסר מהלוח'}
  return run(async n=>{
   await edit(r,n,b=>{
    if(!b.members.some(m=>m.id===me))throw Error('members')
    if(action==='add'){
     if(!idFor(b,k))b.picks.unshift({key:k,id:uid(),by:me,scores:[],log:[],visit:null})
     return
    }
    const q=b.picks.find(x=>x.id===id)
    if(!q)throw Error('stale')
    switch(action){
     case 'remove-yes':
      if(JSON.stringify(q)!==JSON.stringify(p)){ui.confirm='';throw Error('stale')}
      b.picks=b.picks.filter(x=>x.id!==id)
      break
     case 'rate':
      q.scores=q.scores.filter(s=>s.by!==me)
      if(!undo)q.scores.push({by:me,value:rating})
      break
     case 'call':case 'note':
      q.log.unshift({by:me,call:action==='call',text,at})
      break
     case 'date':case 'undate':
      if(JSON.stringify(q.visit)!==draft.originalVisit){
       draft.visit=false;delete draft.time;delete draft.date
       throw Error('stale')
      }
      q.visit=action==='date'?{date,time,by:me}:null
      break
     default:throw Error('format')
    }
   })
   guard(n)
   if(action==='note'||action==='call'){if(draft.text?.trim()===text)draft.text=''}
   if(action==='date'||action==='undate'){draft.visit=false;delete draft.time;delete draft.date}
   if(action==='add'){ui.adding=false;ui.selected='';ui.filter=false}
   if(action==='remove-yes'){ui.drafts.delete(id);ui.confirm='';if(!r.board.picks.length)ui.filter=false}
   config.notice(notices[action])
  })
 }
 function draftFor(id){
  if(!ui.drafts.has(id))ui.drafts.set(id,{})
  return ui.drafts.get(id)
 }
 function input(e){
  const {famField:field}=e.target.dataset||{}
  if(!field)return
  if(field==='search'){
   const sel=$('[data-fam-field=selected]')
   if(!sel)return
   const query=e.target.value.trim().toLowerCase().split(/\s+/)
   const opts=Array.from(sel.options).slice(1)
   let first=null
   for(const opt of opts){
    const text=(opt.text+' '+opt.value).toLowerCase()
    opt.hidden=!query.every(t=>text.includes(t))
    opt.disabled=opt.hidden
    if(!opt.hidden&&!first)first=opt
   }
   for(const g of sel.querySelectorAll('optgroup'))g.hidden=!g.querySelector('option:not([hidden])')
   ui.selected=sel.value=query[0]&&first?first.value:''
   sel.options[0].text=first?'בחרו מעון':'אין התאמות'
   return
  }
  const id=e.target.closest('[data-fam-pick]')?.dataset.famPick
  if(!id&&['name','selected'].includes(field))ui[field]=e.target.value
  if(id&&['text','date','time'].includes(field))draftFor(id)[field]=e.target.value
 }
 async function share(action){
  try{
   if(action==='share')await navigator.share({title:'הלוח המשפחתי שלנו · מעון קרוב',url:link()})
   else{await navigator.clipboard.writeText(link());config.notice('קישור ההזמנה הועתק')}
  }catch(e){
   if(e.name!=='AbortError'){
    $('[data-fam-link]')?.select()
    config.notice('אפשר להעתיק את הקישור ידנית')
   }
  }
 }
 function click(e){
  const target=e.target.closest('[data-family]')
  if(!target||!config||target.disabled)return
  const action=target.dataset.family
  if(action==='start')return start()
  if(action==='cancel'){pending='';error='';ui.confirm='';paint();return}
  if(!room||pending)return
  const id=target.closest('[data-fam-pick]')?.dataset.famPick
  const p=id&&room.board?.picks.find(p=>p.id===id)
  if(id&&!p){config.notice(messages.stale);paint();return}
  switch(action){
   case 'open':return config.open(p.key)
   case 'refresh':return sync(false)
   case 'copy':case 'share':return share(action)
   case 'invite':case 'filter':case 'adding':case 'managing':
    ui[action]=!ui[action];ui.confirm='';break
   case 'log':case 'visit':{
    const draft=draftFor(id)
    draft[action]=!draft[action]
    if(action==='visit'){
     draft.originalVisit=JSON.stringify(p.visit)
     delete draft.time;delete draft.date
    }
    break
   }
   case 'leave':case 'delete':ui.confirm=action;break
   case 'remove':ui.confirm=id;break
   case 'leave-yes':
    if(ui.confirm==='leave'){clear();config.notice('המכשיר נותק מהלוח')}
    break
   case 'delete-yes':
    if(ui.confirm!=='delete')return
    return run(async n=>{
     await request(room.keys.auth,'DELETE',{version:room.version})
     guard(n);clear();paint();config.notice('הלוח נמחק לכל המשפחה')
    })
   case 'remove-yes':if(ui.confirm!==id)return
   default:return update(action,p,target)
  }
  paint()
 }
 function init(options){
  config=options
  restore()
  document.addEventListener('input',input)
  document.addEventListener('change',input)
  document.addEventListener('click',click)
  document.addEventListener('visibilitychange',()=>{
   if(document.visibilityState==='visible'){attempted=lastSync=0;onView()}
  })
  window.addEventListener('online',()=>{attempted=lastSync=0;onView()})
  window.addEventListener('storage',e=>{
   if(e.key!==STORE&&e.key!==null)return
   let next
   try{next=JSON.parse(e.newValue)}catch{return}
   if(room&&next?.me===room.me&&next?.secret===room.secret){
    if(next.version>room.version){attempted=lastSync=0;onView()}
    return
   }
   generation++;room=null;busy=false;ui=pristine();attempted=lastSync=0;error=''
   restore();paint()
  })
  setInterval(onView,15000)
 }
 window.FamilyBoard={init,panel,center,connected,receive,clear,onView}
})()
