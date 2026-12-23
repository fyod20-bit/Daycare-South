'use strict'

// The same parser runs on the former GitHub Pages entry point and here.
// This immutable crosswalk is the public 3.1.1 list at retirement. Do not
// let a later re-use of an old branch ID inherit a family's personal notes.
;(function(root){
 const national='https://maon-karov.pages.dev',south='https://fyod20-bit.github.io'
 const former=south+'/Daycare-South/'
 const official=new Map('8251/65425 8449/66100 8486/66258 65383/65383 18648/18648 14444/11144 8384/65821 8580/66324 8854/67108 8447/66084 72173/72173 8814/66761 8704/66506 8191/65227 100126/72405 65656/65656 11400/10400 8822/66811 8144/64998 8439/66068 8249/65417 8608/66373 22997/22996 8349/65755 22117/12117 8837/66944 8810/66738 8859/67157 8817/66787 79418/79418 8214/65342 8611/66381 65888/65888 8713/66563 8243/65409 8855/67116 66472/66472 8210/65300 8719/66605 15523/11523 6617/62802 100096/77214 8393/65854 8816/66779 8858/67140 8220/65367 8869/67256 65607/65607 28787/28787 8701/66480 8171/65110 80176/71522 15557/11507 80152/71423 88199/88195 62687/62687 15015/10015 6654/62950 67322/67322 8804/66712 8402/65912 100009/71662 8413/65987 72397/72397 8488/66274 8616/66407 86835/86835 71548/71548 67264/67264 8341/65714 8340/65706 8852/67082 8398/65896 61862/61861 11832/10832 11988/10988 80175/71514 66415/66415 38976/38976 8847/67033 8347/65748 8660/66423 8308/65649 8845/67017 8880/67306 8272/65557 8274/65565 8186/65185 24679/24679 19985/11985 8446/66076 8215/65359 8337/65698 8812/66746 11831/10831 6768/63602 6268/61747 11174/11074 67389/67389 8887/67348 83352/83352 66449/66449 18857/11857 8192/65235 8336/65680 8602/66357 8204/65284 18834/11834 8603/66365 66522/66522 67330/67330'.split(' ').map(t=>t.split('/')))
 const supplemental=new Set(['8700','8395','71530','83378','כרמים','אנאל שדרות','72546','אנאל שקדיה'])
 const known=k=>typeof k==='string'&&(official.has(k)||supplemental.has(k))
 const valid=(k,d)=>d && (official.has(k)?String(d.moe||'')===official.get(k):supplemental.has(k)&&d.available==null)
 const own=(o,k)=>Object.hasOwn(o,k)
 const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
 const ensure=x=>{if(!x)throw Error('invalid')}
 const format='maon-south-2026-27',max=2500000
 const familyKey='maon-karov-27:family'
 function room(value){
  if(!object(value))return null
  const {secret,me,version,blob}=value
  if(typeof secret!=='string'||!/^[\w-]{42}[AEIMQUYcgkosw048]$/.test(secret)||
     typeof me!=='string'||!/^[\w-]{16}$/.test(me)||!Number.isSafeInteger(version)||version<1||
     typeof blob!=='string'||blob.length<38||blob.length>65536||!/^[\w-]+$/.test(blob))return null
  return {secret,me,version,blob}
 }
 function canRestoreBoard(){
  try{return root.FamilyBoard&&!root.FamilyBoard.connected()&&localStorage.getItem(familyKey)===null}
  catch{return false}
 }
 const clock=s=>typeof s==='string'&&(!s||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))
 const date=s=>typeof s==='string'&&(!s||/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s)
 const text=(s,n)=>typeof s==='string'&&s.length<=n
 const fields={
  star:x=>typeof x==='boolean',
  stage:x=>Number.isInteger(x)&&x>=0&&x<=4,
  checks:x=>Array.isArray(x)&&x.length<=9&&x.every(i=>Number.isInteger(i)&&i>=0&&i<9),
  notes:x=>text(x,2600),visit:date,visitTime:clock,opens:clock,closes:clock,
  orientation:x=>['','religious','secular','mixed'].includes(x),
  shelterStatus:x=>['','yes','no'].includes(x),
  hours:x=>text(x,170),ratio:x=>text(x,170),shelter:x=>text(x,170)
 }
 const profileFields={
  age:x=>[-1,0,1,2].includes(x),entry:date,start:clock,end:clock,
  orientation:x=>['any','religious','secular','mixed'].includes(x),
  radius:x=>Number.isFinite(x)&&x>=0&&x<=50,workRadius:x=>Number.isFinite(x)&&x>=0&&x<=50
 }
 for(const k of ['availability','shelter','reviews','recentOpen','refill'])profileFields[k]=x=>typeof x==='boolean'
 function values(src,allowed){
  ensure(object(src))
  const out={}
  for(const [k,x] of Object.entries(src)){
   ensure(own(allowed,k)&&allowed[k](x))
   out[k]=Array.isArray(x)?[...new Set(x)]:x
  }
  return out
 }
 function clean(src){
  ensure(object(src)&&src.format===format&&src.v===1&&object(src.records)&&Array.isArray(src.compare))
  ensure(Object.keys(src).every(k=>['format','v','records','compare','profile'].includes(k)))
  ensure(src.compare.length<=4&&src.compare.every(known))
  const records={}
  for(const [k,r] of Object.entries(src.records)){
   ensure(known(k))
   records[k]=values(r,fields)
  }
  const result={format,v:1,records,compare:[...new Set(src.compare)]}
  if(src.profile)result.profile=values(src.profile,profileFields)
  return result
 }
 // Never serialize imported CSV data, addresses, previous searches, board
 // credentials, device subscription keys or browser history in a backup.
 function collect(old,comparison,profile){
  let omitted=0
  const out={format,v:1,records:{},compare:[]}
  if(object(old))for(const [k,r] of Object.entries(old)){
   if(!known(k)||!object(r)){omitted++;continue}
   const safe={}
   for(const [field,x] of Object.entries(r)){
    if(!own(fields,field)||!fields[field](x)){omitted++;continue}
    if(x&&(field!=='checks'||x.length))safe[field]=x
   }
   if(Object.keys(safe).length)out.records[k]=safe
  }
  if(Array.isArray(comparison))for(const k of comparison){
   if(!known(k)||out.compare.length>=4){omitted++;continue}
   if(!out.compare.includes(k))out.compare.push(k)
  }
  if(object(profile)){
   const p={}
   for(const k of Object.keys(profileFields))if(own(profile,k)&&profileFields[k](profile[k]))p[k]=profile[k]
   if(profile.home||profile.work)p.refill=true
   if(Object.keys(p).length)out.profile=p
  }
  return {data:clean(out),omitted}
 }
 function allowedHash(hash){
  if(typeof hash!=='string'||hash.length>5000)return ''
  if(/^#(?:saved|compare|updates|map|family|alerts|towns)$/.test(hash)||/^#family=[\w-]{43}$/.test(hash))return hash
  try{
   const [,name,value]=/^#(list|daycare|alert)=(.+)$/.exec(hash)||[]
   if(!value)return ''
   const keys=[...new Set(value.split(',').map(decodeURIComponent))]
   if(!keys.every(known)||keys.length>(name==='list'?119:1))return ''
   return '#'+name+'='+keys.map(encodeURIComponent).join(',')
  }catch{return ''}
 }
 function plan(data,existing,comparison,find){
  const merged={...existing},selected=[...comparison],unavailable=new Set()
  let changed=0,conflicts=0,overflow=0
  const eligible=k=>{
   if(valid(k,find(k)))return true
   unavailable.add(k)
   return false
  }
  for(const [k,r] of Object.entries(data.records)){
   if(!eligible(k))continue
   const old=existing[k]||{},next={...old}
   let conflict=false
   for(const [f,v] of Object.entries(r)){
    if(f==='checks'){
     const all=[...new Set([...(old.checks||[]),...v])]
     if(all.length)next.checks=all
    }else if(f==='star'){
     if(v)next.star=true
    }else if(v!==''&&old[f]!==v){
     if(!own(old,f)||old[f]==='')next[f]=v
     else conflict=true
    }
   }
   if(conflict)conflicts++
   if(JSON.stringify(old)!==JSON.stringify(next)){merged[k]=next;changed++}
  }
  for(const k of data.compare){
   if(!eligible(k)||selected.includes(k))continue
   if(selected.length<4)selected.push(k)
   else overflow++
  }
  return {merged,selected,changed,added:selected.length-comparison.length,conflicts,overflow,unavailable:unavailable.size}
 }
 const api={clean,collect,allowedHash,plan,former,national,max,room}
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
 // On the archived southern origin the landing page only needs the export functions.
 if(root.location.origin===south&&!root.location.pathname.includes('/v4/')){
  root.SouthTransfer=api
  return
 }
 function open(){
  dialog('transfer','ייבוא מגרסת הדרום',`<div class="stack southImport">
   <p>אפשר להעביר לכאן מועדפים, השוואה, הערות ותיעוד ביקורים. המידע נשאר בדפדפן הזה.</p>
   <p id="southResult" role="status">להעברה ישירה פתחו את הקישור הישן באותו דפדפן ובחרו ״העברה לאתר הארצי״. אפשר גם לבחור קובץ גיבוי שכבר שמרתם.</p>
   <div id="southPreview" hidden></div>
   <button class="primary" id="southChoose" type="button">בחירת קובץ גיבוי</button>
   <input id="southInput" type="file" hidden accept=".json,application/json">
   <a href="${former}#transfer" class="soft" target="_blank" referrerpolicy="no-referrer" rel="noopener noreferrer">לפתיחת הגרסה הישנה</a>
   <small>הכתובות שחיפשתם, הלוח המשפחתי והתראות המכשיר אינם כלולים בקובץ. אפשר לפתוח את הלוח דרך הקישור הישן ולהגדיר התראות בנפרד.</small>
  </div>`)
  const status=$('#southResult'),preview=$('#southPreview'),input=$('#southInput'),choose=$('#southChoose')
  const active=()=>currentModal==='transfer'&&modal.open&&preview.isConnected
  const initialEpoch=epoch
  const parent=root.location.origin===national?root.opener:null
  let serial=0
  const fail=msg=>{if(active()){preview.replaceChildren();preview.hidden=true;status.textContent=msg}}
  const invalid=()=>fail('לא ניתן לקרוא את הקובץ. בחרו קובץ גיבוי שנוצר בגרסת הדרום.')
  function show(data,peer,privateBoard){
   if(!active()||initialEpoch!==epoch)return
   try{data=clean(data)}catch{return invalid()}
   const match=data.profile&&!prefs.match&&root.UnifiedMatch?.portable(data.profile)
   // Board keys can arrive only from the explicit former-origin handshake.
   // A downloaded backup never contains or imports membership credentials.
   const board=peer&&room(privateBoard)
   const reuse=board&&canRestoreBoard()
   const prior=profileText
   function summary(){
    if(!active())return
    if(localFile)return fail('בטעינה מקובץ מקומי אין אפשרות לזהות את המעונות בבטחה. חזרו לנתונים הארציים ונסו שוב.')
    const p=plan(data,records,compare,k=>item(k))
    const stats=[]
    if(p.changed)stats.push('כרטיסים לעדכון · '+p.changed)
    if(p.added)stats.push('מעונות להוספה להשוואה · '+p.added)
    if(match)stats.push('העדפות התאמה אישית ללא כתובות')
    if(reuse)stats.push('חיבור ללוח המשפחתי עם הכינוי והדירוגים שכבר שמרתם.')
    if(board&&!reuse)stats.push('חיבור הלוח הקיים באתר הארצי לא יוחלף.')
    if(p.conflicts)stats.push('ב־'+p.conflicts+' כרטיסים יש נתונים שונים. הערכים הקיימים באתר הארצי יישמרו.')
    if(p.unavailable)stats.push('לא נמצאה התאמה ודאית ל־'+p.unavailable+' מעונות. הנתונים שלהם יישארו בגיבוי.')
    if(p.overflow)stats.push('לא כל המעונות נכנסים להשוואה. אפשר להשוות עד ארבעה יחד.')
    if(prefs.match&&data.profile)stats.push('ההעדפות האישיות שכבר בחרתם נשמרות.')
    const useful=!!(p.changed||p.added||match||reuse)
    status.textContent=useful?'הנתונים מוכנים לייבוא. האישור יוסיף את המידע החסר וישמור את ההערות הקיימות.':'אין נתונים חדשים שאפשר להוסיף.'
    preview.innerHTML=`<ul>${stats.map(t=>'<li>'+h(t)+'</li>').join('')}</ul>${useful?'<button type="button" class="primary" id="southConfirm">אישור הייבוא</button>':''}`
    preview.hidden=!stats.length
    if(!useful)return
    $('#southConfirm').onclick=()=>{
     if(!active())return
     if(syncPersonal()||profileText!==prior||initialEpoch!==epoch||localFile||reuse&&!canRestoreBoard())return fail('הנתונים במכשיר השתנו. פתחו את הייבוא מחדש.')
     const next=plan(data,records,compare,k=>item(k))
     if(next.unavailable!==p.unavailable||next.added!==p.added||next.changed!==p.changed)return fail('רשימת המעונות השתנתה. פתחו את הייבוא מחדש.')
     const before={records,compare,prefs,age}
     records=next.merged;compare=next.selected
     if(match){prefs={...prefs,match,order:'match',age:match.age};age=prefs.age}
     if(!persistProfile()){
      if(profileText===prior){records=before.records;compare=before.compare;prefs=before.prefs;age=before.age}
      return fail('השמירה לא הושלמה. בדקו שיש מקום פנוי בדפדפן ונסו שוב.')
     }
     if(reuse){
      try{
       const stored=JSON.stringify(board)
       localStorage.setItem(familyKey,stored)
       ensure(localStorage.getItem(familyKey)===stored)
      }catch{return fail('הנתונים האישיים נשמרו. החיבור ללוח לא נשמר. אפשר לחזור לקישור הישן ולפתוח את ההזמנה ללוח.')}
     }
     if(peer)peer.postMessage({type:'south-accepted-v1'},south)
     closeDialog();mb.replaceChildren()
     if(reuse){
      history.replaceState(null,'',homeURL+'#family')
      location.reload()
      return
     }
     navigate(next.changed?'saved':next.added?'compare':'search')
     toast('הייבוא הושלם. הנתונים המקוריים נשארו בגרסת הדרום.')
    }
   }
   summary()
  }
  choose.onclick=()=>input.click()
  input.onchange=async()=>{
   const n=++serial, file=input.files?.[0]
   input.value=''
   if(!file)return
   fail('בודקים את הגיבוי…')
   if(file.size>max)return invalid()
   try{
    const data=JSON.parse(await file.text())
    if(serial===n)show(data)
   }catch{invalid()}
  }
  if(parent){
   const receive=e=>{
    if(e.source!==parent||e.origin!==south||e.data?.type!=='south-data-v1'||!active())return
    root.removeEventListener('message',receive)
    serial++
    show(e.data.value,parent,e.data.board)
   }
   root.addEventListener('message',receive)
   modal.addEventListener('close',()=>root.removeEventListener('message',receive),{once:true})
   parent.postMessage({type:'south-ready-v1'},south)
  }
 }
 root.SouthTransfer={open}
})(typeof window==='undefined'?globalThis:window)
