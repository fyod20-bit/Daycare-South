'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const escapeHTML=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const h=escapeHTML, key=d=>String(d.id||d.name)
const button=(act,body,cls='plain',val='',label='')=>`<button type="button" class="${cls}" data-a="${act}" data-v="${h(val)}" ${label?'title="'+h(label)+'" aria-label="'+h(label)+'"':''}>${body}</button>`
const ib=(act,g,label,v='',cls='')=>button(act,icon(g),'ib '+cls,v,label)
const link=(url,title,cls='external')=>`<a href="${h(url)}" target="_blank" rel="noopener noreferrer" class="${cls}">${title}</a>`
const check=(act,label,on,v='')=>`<label class="check"><input type="checkbox" data-change="${act}" data-v="${h(v)}" ${on?'checked':''}>${h(label)}</label>`
const option=(v,t,selected)=>`<option value="${h(v)}" ${String(selected)===String(v)?'selected':''}>${h(t)}</option>`
const options=(list,sel)=>list.map(([v,t])=>option(v,t,sel)).join('')
const navs=[['search','search','חיפוש'],['towns','pin','יישובים'],['saved','heart','שמורים'],['compare','compare','השוואה'],['family','family','משפחה'],['updates','bell','עדכונים']]
const modes=[['list','רשימה'],['split','משולב'],['map','מפה']]
const stages=['טרם בדקתי','התקשרתי','נקבע ביקור','מעוניין','לא מתאים']
const questions=['ביררתי שיש מקום לקבוצת הגיל ולמועד הכניסה שלנו','ראיתי את הכיתה, החצר ואזורי השינה','שאלתי כמה אנשי צוות נמצאים עם הילדים בכל משמרת','בדקתי את הרישיון ואת פרטי המפעיל','שאלתי על מרחב מוגן ועל פינוי כל הילדים בשעת הצורך','ביררתי על הכשרת הצוות ועזרה ראשונה','שאלתי על הסתגלות, שינה, תזונה ואלרגיות','ביררתי איך מתקבלים דיווחים ועדכונים מהצוות','וידאתי שעות, ימי שישי, חופשות ועלויות']
const ages=['תינוקות','פעוטות','בוגרים'], sources=[['','כל סוגי המידע'],['gallery','גלריות ותמונות סניף'],['verified','נציג המסגרת אומת'],['phone','טלפון למסגרת, למפעיל או לרשות'],['contact','דרך פנייה למפעיל או לרשות'],['supplement','מידע משלים ללא דיווח'],['site','אתר הסניף או הרשת'],['hours','שעות פעילות שפורסמו לסניף'],['address','מיקום ברמת כתובת'],['directions','כתובת לניווט'],['reviews','חוות דעת ודירוגים'],['media','כתבות'],['posts','פוסטים וסרטונים'],['channels','עמודים רשמיים ברשתות'],['operator','פרסומי מפעילים ורשויות'],['directory','דף במדריך ציבורי'],['testimonials','עדויות באתרי המפעילים'],['all','כל פרסום נוסף']]
const sizeSmall=()=>matchMedia('(max-width: 800px)').matches
const storage='maon-national-27:', homeURL=new URL('./',location.href).href
const query=$('#query'),opts=$('#options'),modal=$('#modal'),mb=$('#modalBody')

const defaults={category:'',reportOnly:false,frame:'',age:-1,recent:false,scope:'',owner:'',vacant:false,source:'',order:'auto',mode:'',theme:'system',program:'',license:'',auto:false,pauseDaily:false}
let storageWarn=false,timer
function read(k,f){try{return JSON.parse(localStorage.getItem(storage+k))??f}catch{return f}}
function save(k,x){try{localStorage.setItem(storage+k,JSON.stringify(x));return true}catch{if(!storageWarn){storageWarn=true;toast('האחסון במכשיר אינו זמין. השינויים יישמרו רק עד לסגירת העמוד.')}return false}}
// One atomic profile separates V4.1 data from stale V4.0 tabs. Even an
// empty profile is authoritative: never re-import an old note after deletion.
let profileText=null
const profileKey='profile41',legacyKeys=['records','compare','prefs']
const storageProblem='לא ניתן לאמת את המחיקה. סגרו לשוניות ישנות ונקו את נתוני האתר בהגדרות הדפדפן.'
function removeStored(keys){
 let ok=true
 for(const k of keys){
  try{
   localStorage.removeItem(storage+k)
   if(localStorage.getItem(storage+k)!==null)ok=false
  }catch{ok=false}
 }
 return ok
}
function loadProfile(){
 const p=read(profileKey,null)
 if(p){profileText=JSON.stringify(p);removeStored(legacyKeys);return p}
 const legacy={records:read('records',{}),compare:read('compare',[]),prefs:read('prefs',{})}
 if(Object.keys(legacy.records).length||legacy.compare.length||Object.keys(legacy.prefs).length){
  if(save(profileKey,legacy)){profileText=JSON.stringify(legacy);removeStored(legacyKeys)}
  return legacy
 }
 return null
}
let initialProfile=loadProfile()
let epoch=initialProfile?.epoch||0
let prefs={...defaults,...initialProfile?.prefs},age=prefs.age,mode=prefs.mode||(sizeSmall()?'list':'split')
if(sizeSmall()&&mode==='split')mode='list'
let page='search',ready=false,centers=[],visible=[],geo,config,facts,notes,localAddresses,mapView,origin=null,originLabel='',originHint='',radius=0,area=null,keyword='',dob=''
let records=initialProfile?.records||{},compare=initialProfile?.compare||[],historyList=read('history',[]),lastCheck=read('lastOnlineCheck',0),lastFailed=0
let savedView='all',stageFilter='',eventFilter=false,shareKeys=[],shared=[],selectedKey='',tab='details',suggested=[],cursor=-1
// Published reports stay separate from device-only refreshes and CSV imports.
let archive=null,archiveState='loading',publishedAreas=null,publicSnapshot=[],localFile=false,pendingSnapshot=null
let changeFilter='',weekScope='',weekAge=-1,weekAll=false,weekKind='',weekSaved=false,weekLimit=36
const changeKinds=[['','כל השינויים'],['up','התפנו או נוספו מקומות'],['filled','אזלו המקומות'],['other','שינויים אחרים']]
const changeGroup=event=>!event?'':event.kind==='opened'||event.kind==='more'?'up':event.kind==='filled'?'filled':'other'
const changeChoices=changeKinds.slice(1).map(([k,label])=>[k,label+' · 7 ימים'])
 .concat(changeKinds.slice(1).map(([k,label])=>['all-'+k,label+' · כל התקופה']))
const filledFilter=kind=>kind==='filled'||kind==='all-filled'
function matchesChange(d){
 if(d.supplemental)return false
 const points=Timeline.points(archive,d)
 if(changeFilter.startsWith('all-'))return changeGroup(Timeline.last(points,age))===changeFilter.slice(4)
 return changeGroup(Timeline.recent(points,age))===changeFilter
}
let addressRequest
let previous='',currentModal='',manualCheck=false,locationRequest=0
const item=k=>centers.find(x=>key(x)===k)
const entry=k=>records[k]||{}
const isSaved=k=>!!entry(k).star
const tracked=k=>{let e=entry(k);return !!(e.star||e.stage||e.notes||e.checks?.length||e.visit||e.hours||e.ratio||e.shelter||e.opens||e.closes||e.orientation||e.shelterStatus||e.visitTime)}
const trackKeys=()=>centers.filter(d=>tracked(key(d))).map(key)
// Drop startup references immediately so a subsequent wipe clears all notes.
initialProfile=null
function persistProfile(){
 // Recheck the stored version even if the storage event hasn't arrived yet.
 if(syncPersonal())return false
 const profile={epoch,records,compare,prefs}
 if(!save(profileKey,profile))return false
 if(profileText===null)removeStored(legacyKeys)
 profileText=JSON.stringify(profile)
 window.SavedAlerts?.queue()
 return true
}
function updateRec(k,v){
 const old=records[k],oldEpoch=epoch
 // Merge independent changes but never accept a stale tracking form.
 if(syncPersonal()&&!('star' in v)&&(epoch!==oldEpoch||JSON.stringify(old)!==JSON.stringify(records[k])))return false
 records[k]={...entry(k),...v}
 return persistProfile()
}
const remember=persistProfile
let registry,extension
function registryEntry(d){
 const m=registry?.entries?.[key(d)]
 return m&&m.moe===d.moe?m:{}
}
function extra(d){
 const x=extension?.centers?.[key(d)]
 return x&&x.moe===d.moe&&x.owner===d.owner?x:{}
}
function factsFor(d,type){if(type==='hours'&&d.kind&&d.hours)return {text:d.hours,by:d.hoursSource?.includes('hasadna.org.il')?'מפת הטף':'אתר הסניף',url:d.hoursSource||d.website||d.source,scope:'branch'};return extra(d)[type]||facts[key(d)]?.[type]}
const policies=d=>extension?.policies?.[d.owner]||[]
function stories(d){
 const first=notes.stories[key(d)]||[],added=extra(d).stories||[]
 return first.concat(added.filter(s=>!first.some(p=>p.url===s.url&&p.kind===s.kind)),policies(d))
}
const networks=d=>notes.networks?.filter(o=>o.ids.includes(key(d)))||[]
const isReview=s=>['חוות דעת','דירוג גולשים','ביקורת היסטורית'].includes(s.kind)
const isPost=s=>['פוסט בארכיון','יוטיוב','טלגרם','פייסבוק','אינסטגרם','X','טיקטוק'].includes(s.kind)
const isOrg=s=>['מידע מהמפעיל','פרסום הרשות','פרסום המפעיל','מידע מהיישוב','פרסום עמותה','מידע קהילתי','עלון הקיבוץ'].includes(s.kind)
function hasSource(d,type){
 if(type==='gallery')return hasGallery(d)
 if(type==='verified')return Providers.verified(key(d))
 if(type==='phone')return !!window.MaonGuide?.fields(d,'phone')||hasPhone(d)||!!(d.office?.phone||d.municipal?.phone||extraSources?.reviewed?.[d.id]?.phone)
 if(type==='contact')return !!window.MaonGuide?.fields(d,'website')||!!(d.contactUrl||d.office?.url||d.municipal?.url||d.website||extraSources?.reviewed?.[d.id]?.url)
 if(type==='supplement')return !!d.supplemental
 if(!type)return true
 if(type==='directory')return !!(extra(d).directory||extra(d).listing||notes.refs[key(d)]?.length)
 if(type==='site')return !!branchWebsite(d)
 if(type==='directions')return d.kind?!!ListingContact.route(d,d.office):!!MaonContact.route(d,extra(d).caution)
 if(type==='address')return d.level==='exact'&&!extra(d).caution
 if(type==='hours'){if(window.MaonGuide?.get(d)?.edit?.fields.hours||window.MaonGuide?.get(d)?.items?.some(b=>b.fields.hours&&b.scope==='branch'))return true;const f=factsFor(d,'hours');return !!f&&f.scope!=='network'&&!/תקנון/.test(f.by)}
 if(type==='channels')return networks(d).length>0
 const filter={reviews:isReview,media:s=>s.kind==='כתבה',posts:isPost,operator:isOrg,testimonials:s=>s.kind==='עדות באתר הרשת',all:()=>true}
 return stories(d).some(filter[type]||(()=>true))
}
const latest=list=>Math.max(...list.map(d=>stamp(d.date)))
const day=t=>new Date(t).toLocaleDateString('he-IL',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric'})
const when=t=>day(t)+' · '+new Date(t).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jerusalem'})
const total=v=>v.reduce((s,t)=>s+t,0)
const shortDist=m=>m<1000?Math.round(m)+' מ׳':Number((m/1000).toFixed(2))+' ק״מ'
const dist=d=>origin&&!d.pos?'מרחק לא ידוע':origin&&d.level==='town'?'למרכז היישוב ≈ '+shortDist(d.distance):origin?(originHint||d.level==='near'||d.level==='town'?'≈ ':'')+shortDist(d.distance):''
const addr=d=>[d.city,d.office?.address||(d.addr==='כתובת לא מאומתת'?'':d.addr)].filter(Boolean).join(' · ')
const approx=d=>!d.pos?'אין מיקום מאומת במפה':d.level==='town'?'מיקום לפי מרכז היישוב':d.level==='near'?'מיקום משוער':''
const available=(d,i)=>d.available==null?'לא ידוע':!d.total[i]?'—':d.available[i]
const countLabel=n=>n===1?'מסגרת אחת':n.toLocaleString('he-IL')+' מסגרות'
const placeLabel=d=>d.free===null?'אין מידע':(age>=0?!d.total[age]:!total(d.total))?'אין כיתה מדווחת':d.free===0?'מלא':d.free===1?'מקום פנוי אחד':d.free+' פנויים'
const hasPhone=d=>!!MaonContact.type(d)
const phone=d=>hasPhone(d)?`<a class="call" href="tel:${h(d.phone.replace(/[^\d+]/g,''))}" aria-label="חיוג אל ${h(d.name)} ${h(d.phone)}">${icon('phone')}<bdi>${h(d.phone)}</bdi></a>`:''
function toast(message,ms=4300){
 clearTimeout(timer);let el=$('#toast')
 if(modal.open){if(!modal.contains(el))modal.append(el)}else if(el.parentElement!==document.body)document.body.append(el)
 el.textContent=message;el.hidden=false;timer=setTimeout(()=>el.hidden=true,ms)
}
// Redrawing cards, lists and dialogs replaces their DOM nodes. Restore the
// corresponding control in its original region, never another card by index.
function pageHeading(){return $(page==='search'?'#browse h1':'#other h1')}
function focusOn(el){el?.focus({preventScroll:true})}
function rememberFocus(root=document){
 const el=document.activeElement
 if(!el||el===document.body||!root.contains(el))return null
 const area=el.closest('#modal,#nav,#views,#chips,#panel,#rows,#other')||root
 const attrs=['data-a','data-v','data-change','data-rec','href']
 const selector=el.id?'#'+CSS.escape(el.id):el.matches('.mv-pin')?
   '.mv-pin[aria-label="'+CSS.escape(el.getAttribute('aria-label'))+'"]':
   attrs.some(a=>el.hasAttribute(a))?el.localName+attrs.filter(a=>el.hasAttribute(a)).map(a=>'['+a+'="'+CSS.escape(el.getAttribute(a))+'"]').join('')+
    (el.matches('.readmore')?'.readmore':''):''
 const selection=el.matches('textarea,input[type=search]')?[el.selectionStart,el.selectionEnd]:null
 return ()=>{
  if(el.isConnected&&document.activeElement===el)return
  const target=el.isConnected?el:selector&&area.querySelector(selector)
  if(target&&target.getClientRects().length){
   focusOn(target)
   if(selection)target.setSelectionRange(...selection)
  }else if(area===modal)focusOn($('#modalTitle'))
  else if(area.id==='panel')focusOn($('#map'))
  else if(area.id==='chips')focusOn($('#filterBtn'))
  else focusOn(page==='search'?$('#count'):pageHeading())
 }
}
let returnFocus=null
function dialog(name,title,html,cls=''){
 const alreadyOpen=modal.open
 if(!alreadyOpen)returnFocus=rememberFocus()
 const restore=alreadyOpen&&currentModal===name?rememberFocus(modal):null
 currentModal=name;modal.className=cls;$('#modalTitle').textContent=title;mb.innerHTML=html;mb.scrollTop=0
 $('#toast').hidden=true
 if(!alreadyOpen){modal.showModal();focusOn(modal.querySelector('[data-a="close"]'))}
 else if(restore)restore()
 else focusOn($('#modalTitle'))
}
function closeDialog(){
 currentModal=''
 modal.close()
 returnFocus?.()
 if(document.activeElement===query)closeSuggestions()
 returnFocus=null
 document.body.append($('#toast'));$('#toast').hidden=true
}
function dismissDialog(){
 const cancel=currentModal==='areas'&&$('#areaCancel')
 if(cancel)cancel.click()
 else closeDialog()
}
modal.addEventListener('cancel',e=>{e.preventDefault();dismissDialog()})
modal.onclick=e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dismissDialog()}}
function palette(){
 const dark=prefs.theme==='dark'||(prefs.theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)
 document.body.classList.toggle('dark',dark);$('meta[name="theme-color"]').content=dark?'#332f4c':'#fff4d1';mapView?.theme()
}
palette()
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',palette)
$$('[data-i]').forEach(e=>e.outerHTML=icon(e.dataset.i))
function nav(){
 const counters={saved:centers.filter(d=>isSaved(key(d))).length,compare:compare.length,updates:historyList.filter(r=>r.at>read('seen',0)).length}
 $('#nav').innerHTML=navs.map(([p,g,t])=>`<button data-a="goto" data-v="${p}" ${p===page?'aria-current="page"':''}><span>${icon(g)}${counters[p]?' <b>'+counters[p]+'</b>':''}</span>${t}</button>`).join('')
 const asOf=centers.length?day(latest(reported)):'תשפ״ז'
 $('#asof').textContent=asOf
 $('#refresh').title='רענון נתוני הזמינות · דיווח מ־'+asOf
}
function calendar(d,ymd,time){
 if(!/^\d{4}-\d\d-\d\d$/.test(ymd))return ''
 const timed=/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
 const start=Date.parse(ymd+'T'+(timed?time:'00:00')+':00Z')
 if(!Number.isFinite(start))return ''
 const fmt=ms=>new Date(ms).toISOString().slice(0,timed?19:10).replace(/[-:]/g,'')
 const dates=fmt(start)+'/'+fmt(start+(timed?1800000:86400000))
 return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'ביקור במעון · '+d.name,location:addr(d),dates,ctz:'Asia/Jerusalem'})
}
function calendarButton(d,r){
 const href=calendar(d,r.visit,r.visitTime)
 return href?link(href,icon('calendar')+'פתיחה ביומן Google עם פרטי הביקור','soft'):''
}

// Keep one compact search index for the national list. No user query is saved.
const collator=new Intl.Collator('he',{numeric:true})
const abc=(a,b)=>collator.compare(a,b)
const norm=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').replace(/[^\p{L}\p{N}]/gu,'').replace(/יי+/g,'י').replace(/וו+/g,'ו')
const terms=q=>q.split(/[\s,]+/).map(norm).filter(Boolean)
const townVariants={'תל אביב-יפו':['תל אביב','ת״א','ת״א יפו','יפו','tel aviv'],'ירושלים':['י-ם','jerusalem'],'חיפה':['haifa'],'באר שבע':['ב״ש','באר-שבע','beer sheva'],'פתח תקווה':['פ״ת','פתח תקוה'],'ראשון לציון':['ראשל״צ','ראשון לציון'],'רמת גן':['ר״ג'],'אשקלון':['ashkelon'],'שדרות':['sderot'],'כפר סבא':['כפ״ס'],'מודיעין-מכבים-רעות':['מודיעין']}
const towns=new Map(),searchText=new Map()
const matches=(d,parts)=>parts.every(s=>searchText.get(key(d)).includes(s))
let areaIndex,regions
let townList=[],owners=[],programs=[],licenses=[],directorySearch='',directoryOrder='size'
const popular=['אשקלון','שדרות','ירושלים','תל אביב-יפו','חיפה','באר שבע']
// Supplemental cards are available in the app, never in the official feed,
 // vacancy totals, historical reporting or notification targets. City pages use aggregate counts.
let supplemental=[],reported=[]
function withSupplement(rows){
 const ids=new Set(rows.map(key)),moes=new Set(rows.map(r=>r.moe).filter(Boolean).map(String))
 return rows.concat(supplemental.filter(d=>!ids.has(key(d))&&(!d.moe||![d.moe,...(d.alsoMoe||[])].some(code=>moes.has(String(code))))))
}
function indexCenters(){
 reported=centers
 centers=withSupplement(reported)
 if(window.MaonGuide)centers=centers.map(d=>MaonGuide.correct(d))
 Insights.capture(reported,localFile,read,save)
 towns.clear();searchText.clear();setPals()
 for(const d of centers){
  if(!towns.has(d.city))towns.set(d.city,{name:d.city,rows:[],variants:new Set([norm(d.city)])})
  towns.get(d.city).rows.push(d)
  searchText.set(key(d),Searches.searchFields(d))
 }
 for(const [raw,t] of Object.entries(geo.aliases||{}))towns.get(t)?.variants.add(norm(raw))
 for(const [name,aliases] of Object.entries(townVariants)){
  const town=towns.get(name)||[...towns.values()].find(t=>norm(t.name)===norm(name))
  aliases.forEach(a=>town?.variants.add(norm(a)))
 }
 townList=[...towns.values()].sort((a,b)=>abc(a.name,b.name))
 areaIndex=DaycareAreas.build(townList,regions.byTown,norm,abc,popular)
 const choices=k=>[...new Set(centers.map(d=>d[k]).filter(Boolean))].sort(abc)
 owners=choices('owner');programs=choices('program');licenses=choices('license')
}
function findTowns(q){
 const n=norm(q)
 const out=[]
 for(const t of townList){
  let score=3
  for(const v of t.variants)score=Math.min(score,v===n?0:v.startsWith(n)?1:v.includes(n)?2:3)
  if(score<3)out.push({t,score})
 }
 return out.sort((a,b)=>a.score-b.score||b.t.rows.length-a.t.rows.length)
}
// The full profile can include a home and work point for this tab only.
// prefs.match always holds a sanitized copy for the shared local profile.
let sessionMatch=null
const scores=new Map(),gains=new Map()
function currentMatch(){return sessionMatch||prefs.match||null}
function matchOrigin(){
 const p=currentMatch()
 const k=p?.home?'home':p?.work?'work':''
 if(k){
  origin=p[k]
  query.value=originLabel=p[k+'Label']||(k==='home'?'הבית שלי':'העבודה שלי')
  originHint=p[k+'Approx']?'נקודת המוצא משוערת':''
 }
}
function editProfile(){
 if(!window.MatchProfile||!window.UnifiedMatch)return toast('החיפוש האישי לא נטען. רעננו ונסו שוב.')
 prepareAddresses()
 const p=currentMatch()
 MatchProfile.show({profile:p?{...p,age}:null,geo,age,origin,originLabel,originHint,dialog,close:closeDialog,
  save:saveMatch,notice:toast,lookup:(q,reload)=>{
   const locations=nationalAddresses.suggest(q,localAddresses,'',reload)
   const city=findTowns(q).find(t=>t.score===0)?.t.name
   if(city&&geo.towns[city])locations.unshift({p:geo.towns[city],name:city,type:'מרכז היישוב',s:'מיקום משוער'})
   return locations
  }})
}
function saveMatch(p){
 if(syncPersonal())return
 changeFilter='';clearQuery();opts.replaceChildren();suggested=[];radius=0;area=null;dob=''
 sessionMatch=null
 if(p){
  prefs.match=UnifiedMatch.portable(p)
  if(prefs.match.refill)sessionMatch={...p}
  age=prefs.age=p.age
  Object.assign(prefs,{category:'',reportOnly:false,frame:'',owner:'',source:'',program:'',license:'',vacant:false,order:'match'})
  matchOrigin()
 }else{
  delete prefs.match;prefs.order='auto';age=prefs.age=-1
 }
 remember();navigate('search')
 if(p)requestAnimationFrame(()=>$('.resulthead').scrollIntoView({block:'start'}))
}
function computeMatches(){
 scores.clear();gains.clear()
 const p=currentMatch(),matching=p&&window.DaycareMatch
 if(!window.UnifiedMatch||!matching&&prefs.order!=='gain')return
 const today=UnifiedMatch.today()
 for(const d of centers){
  const id=key(d)
  const gain=(p?.recentOpen||prefs.order==='gain')&&archive&&d.available?
   UnifiedMatch.gain(Timeline.points(archive,d),age,today):null
  if(gain)gains.set(id,gain)
  if(!matching)continue
  const facts={hours:hasSource(d,'hours')?factsFor(d,'hours'):null,shelter:factsFor(d,'shelter')}
  const center=extra(d).caution?{...d,level:'near'}:d
  scores.set(id,DaycareMatch.calculate(center,{...p,age},facts,p.reviews?stories(d):[],entry(id),gain))
 }
}
function byPreference(a,b){
 if(prefs.order==='match'&&scores.size)return DaycareMatch.compare(scores.get(key(a)),scores.get(key(b)))
 if(prefs.order==='gain')return (gains.get(key(b))?.n??-1)-(gains.get(key(a))?.n??-1)
 return 0
}
function scoreTitle(s){
 if(!s)return ''
 if(s.score!=null)return s.score+'% התאמה'
 return s.criteria?'נדרש בירור':'לפי ההעדפות שלי'
}
function scoreBlock(d,expanded=false){
 const s=scores.get(key(d))
 if(!s||!s.reasons.length)return ''
 const status={yes:'מתאים',no:'לא מתאים',partial:'לבירור',unknown:'לבירור'}
 const sub=[s.matched?s.matched===1?'אושרה דרישה אחת':s.matched+' אושרו':'',s.failed?s.failed===1?'פער אחד':s.failed+' פערים':'',s.unknown?s.unknown+' לבירור':''].filter(Boolean).join(' · ')
 return `<details class="scorebox" ${expanded?'open':''}><summary><strong>${scoreTitle(s)}</strong><small>${sub}</small>${icon('down')}</summary>
 <div class="explain">${s.reasons.map(r=>`<div class="decision"><b>${h(r.name)}</b>${r.weight?'<span class="'+r.status+'">'+status[r.status]+'</span>':''}<small>${h(r.detail)}</small></div>`).join('')}
 <small>${s.criteria?`${s.matched} מתוך ${s.criteria} דרישות אושרו. לכל דרישה משקל שווה. ${s.unknown?'ייתכן שההתאמה גבוהה יותר לאחר בירור. ':''}`:''}האחוז מתייחס להעדפות שלכם ואינו דירוג של המעון. אפשר לעדכן פרטים ב״המעקב שלי״.</small>
 <div class="wrap">${button('track',icon('check')+'עדכון לאחר בירור','linkbtn',key(d))}${button('profile','עריכת ההעדפות','linkbtn')}</div></div></details>`
}
function calc(){
 window.MaonJourney?.sync()
 computeMatches()
 if(!currentMatch()&&prefs.order==='match')prefs.order='auto'
 if(!origin&&prefs.order==='name')prefs.order='auto'
 const allowed=areaIndex.cities(prefs.scope)||(listingFailed&&prefs.scope?new Set():null)
 const home=origin&&L.latLng(origin),parts=terms(keyword)
 for(const d of centers){
  d.free=d.available?(age===-1?total(d.available):d.available[age]):null
  d.state=d.free===null||(age===-1?!total(d.total):!d.total[age])?'unknown':d.free?'open':'full'
  d.distance=home&&d.pos?home.distanceTo(d.pos):Infinity
 }
 frameCounts=Object.fromEntries(Object.keys(categoryNames).map(v=>[v,0]))
 privateCount=reportCount=0
 visible=centers.filter(d=>{
  if(allowed&&!allowed.has(d.city)||prefs.owner&&d.owner!==prefs.owner||prefs.vacant&&!d.free)return false
  if(changeFilter&&!matchesChange(d))return false
  if(prefs.program&&d.program!==prefs.program||prefs.license&&d.license!==prefs.license)return false
  if(keyword&&!matches(d,parts))return false
  if(origin&&radius&&d.distance>radius*1000)return false
  if(area&&(!d.pos||d.pos[0]<area[0]||d.pos[1]<area[1]||d.pos[0]>area[2]||d.pos[1]>area[3]))return false
  if(!hasSource(d,prefs.source))return false
  if(window.MaonJourney&&!window.MaonJourney.matches(d))return false
  const type=MaonCategories.id(d),ok=!prefs.category||type===prefs.category
  const frameOK=frameMatches(d,prefs.frame),reportOK=!needsReport(prefs)||isReported(d)
  if(ok&&reportOK&&privateFlag(d))privateCount++
  if(ok&&frameOK&&isReported(d))reportCount++
  if(!frameOK||!reportOK)return false
  frameCounts['']++
  frameCounts[type]++
  return ok
 })
 visible.sort((a,b)=>byPreference(a,b)||(prefs.order==='free'&&b.free-a.free)||(origin&&prefs.order==='auto'&&a.distance-b.distance)||abc(a.name,b.name)||abc(a.city,b.city)||a.id-b.id)
 visible.forEach((d,i)=>d.rank=i+1)
}

function syncMap(fit=true){
 if(mode==='list'||page!=='search')return
 if(!mapView)buildMap()
 if(!mapView)return
 mapView.update({rows:visible,origin,radius:origin?radius:0,age,fit,area:!!area,mode,
  home:currentMatch()?.home,work:currentMatch()?.work,homeApprox:currentMatch()?.homeApprox,workApprox:currentMatch()?.workApprox,
  opened:localFile?new Set():Insights.opened(archive,age),hasSaved:Searches.any()})
}
const pals=new Map()
const pal=(id,extra='')=>`<span class="pal pal${id} ${extra}" aria-hidden="true"></span>`
function setPals(){
 pals.clear()
 centers.forEach((d,i)=>pals.set(key(d),[0,3,2,5,1,4][i%6]))
}
function choice(action,value,label,current){
 return `<button type="button" class="pickAge${current?' current':''}" data-a="${action}" data-v="${h(value)}" aria-pressed="${current}">${label}${current?icon('check'):''}</button>`
}
function agepicker(){
 const labels=['כל הגילים',...ages]
 dialog('age','לאיזו קבוצת גיל?',`<div class="ageChoices">${labels.map((name,i)=>choice('setage',i-1,pal(i+1)+'<strong>'+h(name)+'</strong>',i-1===age)).join('')}</div>
 ${button('personal',icon('calendar')+'חישוב לפי תאריך לידה'+icon('left'),'soft calculateAge')}
 <p class="help">המספר בכרטיס ובמפה יתעדכן לפי קבוצת הגיל שתבחרו.</p>`)
}

const orderOptions=()=>[...(currentMatch()?[['match','לפי התאמה אישית']]:[]),['gain','לפי מקומות שנוספו לאחרונה'],['auto',origin?'לפי מרחק אווירי':'לפי שם המעון'],['free','הכי הרבה מקומות פנויים'],...(origin?[['name','לפי שם המעון']]:[])]
function sorter(){
 dialog('sorter','איך לסדר את המעונות?',`<div class="sortChoices">${orderOptions().map(([k,l])=>choice('chooseOrder',k,h(l),prefs.order===k)).join('')}</div>
 <p class="help">מיון לפי תוספות מבוסס על שני דיווחים בני השוואה ב־14 הימים האחרונים.</p>
 <p class="help">לחישוב מרחק בקו אווירי, בחרו נקודת מוצא. גם מיקום משוער נכלל במיון ומסומן ב־≈.</p><div class="wrap">
 ${button('here',icon('gps')+'המיקום שלי','soft')+button('pick',icon('pin')+'בחירה במפה','soft')+button('findaddress',icon('search')+'חיפוש כתובת','soft')}</div>`)
}
function closeSuggestions(){
 opts.hidden=true;cursor=-1
 query.setAttribute('aria-expanded','false')
 query.removeAttribute('aria-activedescendant')
}
function showSuggestions(){
 cursor=-1
 query.removeAttribute('aria-activedescendant')
 opts.querySelectorAll('button').forEach((node,i)=>{
  node.id='suggestion-'+i
  node.setAttribute('role','option')
  node.setAttribute('aria-selected','false')
  node.tabIndex=-1
 })
 opts.hidden=false;opts.scrollTop=0
 query.setAttribute('aria-expanded','true')
}
function suggestionsQuick(){
 suggested=prefs.recent?UnifiedMatch.recent(prefs.recentList):[];cursor=-1
 const history=suggested.map((it,i)=>button('suggest',icon('pin')+'<span>'+h(it.name)+'</span><small>חיפוש אחרון</small>','opt',i)).join('')
 opts.innerHTML=history+`<div class="nearby" role="presentation"><strong aria-hidden="true">באיזה אזור לחפש?</strong><div class="wrap" role="presentation">${popular.filter(t=>towns.has(t)).map(t=>button('town',t,'townBtn',t)).join('')}</div></div>${button('areas',icon('pin')+'בחירת כמה יישובים או אזור שלם','opt')}${button('pick',icon('map')+'בחירת נקודה במפה','opt')}`
 showSuggestions()
}
function countTowns(scope){
 if(!localFile&&window.MaonMetrics?.enabled()){
  for(const id of areaIndex.keys(scope))if(id.startsWith('t:'))window.MaonMetrics.town(id.slice(2))
 }
}
function setTown(t){
 if(t&&!towns.has(t))return
 if(t)countTowns(t)
 setScope(t,true)
}
function setScope(scope,replaceSearch=false){
 if(replaceSearch){clearQuery();radius=0}
 else{
  locationRequest++
  keyword='';query.value=originLabel
  closeSuggestions()
 }
 area=null;prefs.scope=scope;remember();query.blur()
 if(page!=='search')navigate('search')
 else{draw();window.scrollTo(0,0)}
 if(mode==='map')showMap()
 focusOn($('#count'))
}
function areaTrigger(index,scope,id,where){
 const label=h(index.title(scope,true))
 return `<div class="areaField"><span id="${id}Title">יישובים ואזורים</span>
  <button id="${id}" data-a="areas" data-v="${where}" aria-haspopup="dialog" aria-labelledby="${id}Title ${id}Text" class="areaTrigger" type="button">
  ${icon('pin')}<span id="${id}Text">${label}</span>${icon('down')}</button></div>`
}
function openAreas(from){
 const nested=from==='filter'&&currentModal==='filter',week=from==='week'
 const index=week?publishedAreas:areaIndex
 const field=nested?$('#scope'):null
 const initial=week?weekScope:nested?field.selection:prefs.scope
 // Keep unsaved filters in their original controls while the picker is open.
 const form=nested?mb.firstElementChild:null,scroll=mb.scrollTop
 const back=scope=>{
  if(!nested){closeDialog();return}
  dialog('filter','מיקוד החיפוש','')
  mb.append(form)
  field.selection=scope
  $('#scopeText').textContent=index.title(scope,true)
  $('#changeFilter').disabled=!archive
  $('#changeHint').textContent=filterHint($('#changeFilter').value)
  mb.scrollTop=scroll;focusOn(field)
 }
 DaycareAreas.picker(index,initial,{dialog,host:mb,h,icon,countLabel,
  applyText:nested?'שמירת הבחירה':week?'הצגת עדכונים':'הצגת מעונות',
  cancel:()=>back(initial),
  finish:scope=>{
   if(syncPersonal()||currentModal!=='areas')return
   if(index!==(week?publishedAreas:areaIndex)){
    back(initial);return toast('הנתונים עודכנו. פתחו שוב את הבחירה.')
   }
   back(scope)
   if(nested)return
   if(week){weekScope=scope;weekLimit=pageSize;drawOther();focusOn($('#weekScope'));return}
   countTowns(scope)
   setScope(scope)
  }
 })
}
function showFilters(){
 const radii=[[0,'ללא הגבלה'],...[1,2,3,5,10,15,20,30,50].map(n=>[n,'עד '+n+' ק״מ'])]
 const selectOpts=(values,k,label)=>option('',label,prefs[k])+values.map(t=>option(t,t,prefs[k])).join('')
 dialog('filter','מיקוד החיפוש',`<div class="stack focusFilters">
 ${areaTrigger(areaIndex,prefs.scope,'scope','filter')}
 <label>סוג מסגרת<select id="categorySelect">${options(Object.entries(categoryNames),prefs.category)}</select></label>
 <label>מקור ובעלות<select id="frameSelect">${options(Object.entries(frameNames).filter(([k])=>k!=='official'),prefs.frame==='official'?'':prefs.frame)}</select></label>
 <label class="toggle"><input id="reportSelect" type="checkbox" ${needsReport(prefs)?'checked':''}><span></span>עם דיווח זמינות בלבד</label>
 <label>מרחק מנקודת המוצא<select id="radius" ${!origin?'disabled':''}>${options(radii,radius)}</select></label>
 ${!origin?'<div class="wrap">'+button('here',icon('gps')+'לידי','soft')+button('pick',icon('map')+'בחירת נקודה במפה','soft')+'</div>':`<small>מרחק בקו אווירי מ${h(originLabel)}</small>`}
 <label>שינוי אחרון בזמינות<select id="changeFilter" aria-describedby="changeHint" ${!archive?'disabled':''}>${option('','ללא סינון לפי שינוי',changeFilter)+options(changeChoices,changeFilter)}</select></label>
 <small id="changeHint">${filterHint()}</small>
 <label>רשת או מפעיל<select id="owner">${selectOpts(owners,'owner','כל המפעילים')}</select></label>
 <label>תוכנית במעון עם סמל<select id="program">${selectOpts(programs,'program','כל הסוגים')}</select></label>
 <label>רישוי מדווח<select id="license">${selectOpts(licenses,'license','כל המצבים')}</select></label>
 <label>מידע זמין על המעון<select id="source">${options(sources,prefs.source)}</select></label>
 <label>סדר התוצאות<select id="order">${options(orderOptions(),prefs.order)}</select></label>
 <div class="actionline">${button('apply-filters','הצגת תוצאות','primary')+button('reset','איפוס הכול','soft')}</div></div>`)
 $('#scope').selection=prefs.scope
 $('#reportSelect').onchange=e=>{
  if(!e.target.checked)return
  if($('#categorySelect').value!=='daycare')$('#categorySelect').value=''
  if(['family','other','south'].includes($('#frameSelect').value))$('#frameSelect').value=''
 }
 $('#categorySelect').onchange=e=>{
  const v=e.target.value,source=$('#frameSelect')
  if(v&&v!=='daycare')$('#reportSelect').checked=false
  if(v&&((source.value==='family'&&v!=='family')||(source.value==='south'&&v!=='unknown')))source.value=''
 }
 $('#frameSelect').onchange=e=>{
  const v=e.target.value
  if(['family','other','south'].includes(v))$('#reportSelect').checked=false
  if(v==='family'||v==='south')$('#categorySelect').value=''
 }
 $('#changeFilter').onchange=e=>{$('#changeHint').textContent=filterHint(e.target.value)}
}
function filterHint(kind=changeFilter){
 if(!archive)return archiveState==='loading'?'טוענים דיווחים קודמים…':'היסטוריית הזמינות אינה זמינה כרגע.'
 if(filledFilter(kind)&&prefs.vacant)return 'בחירה באפשרות זו תכבה את הסינון למקומות פנויים בלבד.'
 if(Object.keys(archive.days).length===1&&latest(reported)<=latest(publicSnapshot))return 'יש כרגע דיווח אחד. אפשר יהיה לזהות שינויים מהדיווח הבא.'
 return 'לפי קבוצת הגיל שנבחרה ודיווחי הזמינות. במעון עם דיווח יחיד אין עדיין שינוי להשוואה.'
}

function personalNews(){
 const q=Searches.current()
 const scope=[areaIndex.title(prefs.scope,true),radius?'עד '+radius+' ק״מ':'',area?'אזור המפה':'',prefs.owner,keyword].filter(Boolean).join(' · ')
 return Insights.summary({age,allowed:areaIndex.cities(prefs.scope),include:Searches.predicate(q,areaIndex),isSaved,scope})
}
function syncControls(){
 frameFilters()
 $('#vacant').checked=prefs.vacant
 $('#dobCaption').textContent=ages[age]||'כל הגילים'
 $('[data-a=agepicker]').classList.toggle('active',age!==-1)
 $('#count').textContent=countLabel(visible.length)
 $('#myProfile').innerHTML=icon('pin')+'<span>'+h(prefs.scope?areaIndex.title(prefs.scope):'יישובים ואזורים')+'</span>'+icon('left')
 $('#profileHint').hidden=false
 $('#profileHint').textContent=countLabel(centers.length)+' ב־'+towns.size+' יישובים'
 const personal=$('#personalize')
 if(personal?.querySelector('span')){
  personal.classList.toggle('hasMatch',!!currentMatch())
  personal.querySelector('span').textContent=currentMatch()?'ההעדפות שלי':'התאמה אישית'
 }
 $('#sort').textContent=prefs.order==='match'?'לפי התאמה':prefs.order==='gain'?(gains.size?'לפי תוספות':'אין דיווחים קרובים להשוואה'):prefs.order==='free'?'לפי זמינות':origin&&prefs.order==='auto'?'לפי מרחק':'לפי שם'

 $('#views').innerHTML=modes.filter(([v])=>!sizeSmall()||v!=='split').map(([v,t])=>`<button data-a="mode" data-v="${v}" aria-pressed="${mode===v}" title="${t}" aria-label="${t}">${icon(v)}<span>${t}</span></button>`).join('')
 $('#browse').className=mode
 $('#clear').hidden=!query.value&&!origin&&!keyword
 const geoKeys=areaIndex.keys(prefs.scope)
 const areaChips=geoKeys.slice(0,3).map(id=>{
  const label=areaIndex.entries.get(id).label
  return button('remove-area',h(label)+icon('close'),'chip',id,'הסרת '+label)
 }).join('')+(geoKeys.length>3?button('areas','עוד '+(geoKeys.length-3)+' · עריכה','geoMore'):'')
 let chips=[['category',prefs.category?categoryNames[prefs.category]:''],['reportOnly',prefs.reportOnly?'עם דיווח זמינות':''],['frame',prefs.frame?frameNames[prefs.frame]:''],['change',changeFilter?changeChoices.find(([k])=>k===changeFilter)[1]:''],['owner',prefs.owner],['program',prefs.program],['license',prefs.license],['radius',radius?'עד '+radius+' ק״מ':''],['source',prefs.source?sources.find(x=>x[0]===prefs.source)?.[1]:''],['area',area?'אזור המפה':''],['keyword',keyword]]
 let items=areaChips+chips.filter(c=>c[1]).map(([k,t])=>button('remove-filter',h(t)+icon('close'),'chip',k)).join('')
 $('#chips').innerHTML=items+((items||age!==-1||prefs.vacant||origin||prefs.order!=='auto')?button('reset','איפוס החיפוש','resetAll'):'')
 $('#filterBtn').classList.toggle('on',!!items)
 const hint=[originHint,currentMatch()?.refill?'כתובות החיפוש האישי לא נשמרו. פתחו את ההעדפות שלי כדי להזין אותן שוב.':''].filter(Boolean).join(' · ')
 $('#hint').textContent=hint;$('#hint').hidden=!hint
 const news=$('#news48')
 news.innerHTML=localFile?'':Insights.banner(personalNews())
 news.hidden=!news.innerHTML
 Searches.track()
 window.SearchComfort?.sync()
}
function card(d,tracking=false){
 const k=key(d),r=entry(k),fav=isSaved(k),com=compare.includes(k)
 const counts=d.kind?`<div class="frameSource"><strong>${d.kind==='family'?'משרד העבודה':'משרד החינוך'}</strong><span>${h(d.license||d.owner||'לפרטים אצל הרכזת')}</span></div>`:d.available?`<div class="stats" role="group" aria-label="מקומות פנויים לפי גיל">${ages.map((a,i)=>`<div class="${age===i?'chosen':''}" title="${d.total[i]?a+' · '+d.available[i]+' מקומות פנויים':'אין כיתה מדווחת'}"><span>${a}</span><strong class="${d.available[i]?'':'zero'}">${available(d,i)}</strong></div>`).join('')}</div>`:`<div class="warn">אין דיווח על מקומות פנויים לתשפ״ז</div>`
 const sample=[r.visit?'ביקור ב־'+day(r.visit+'T12:00:00'):'',r.checks?.length?r.checks.length+' מתוך '+questions.length+' נבדקו':''].filter(Boolean).join(' · ')
 const label=d.kind?'זמינות לבירור':d.supplemental?'מידע משלים בלבד':d.free>0?(d.free===1?'מקום פנוי אחד':d.free+' מקומות פנויים')+(age>=0?' · '+ages[age]:''):placeLabel(d)
 const address=[d.office?.address||(d.addr==='כתובת לא מאומתת'?'':d.addr),d.city].filter(Boolean).join(', ')
 return `<article data-k="${h(k)}" class="card ${d.state}">
 <div class="cardtop">${pal(pals.get(k)??0)}
 <div class="cardtitle"><button class="name" data-a="open" data-v="${h(k)}">${h(d.name)}</button>
 <div class="location">${icon('pin')}<span>${h(address)}</span>${origin?'<b>· '+dist(d)+'</b>':''}</div>
 ${approx(d)?'<small class="accuracy">'+approx(d)+'</small>':''}
 ${frameTags(d)}<div class="badge">${label}</div></div>
 ${ib('fav','heart',(fav?'הסרה מהמועדפים':'שמירה במועדפים')+' · '+titleLabel(d),k,fav?'loved':'')}</div>
 ${counts}
 ${window.MaonGuide?.stamp(MaonGuide.get(d))||''}
 ${!tracking&&page==='search'?window.MaonJourney?.summary(d)||'':''}
 ${d.kind?ListingContact.quick(d,d.office,d.municipal):''}
 ${scoreBlock(d)}
 ${!d.supplemental&&archive&&typeof TrendView!=='undefined'?(Insights.badge(Timeline.points(archive,d),age)||TrendView.badge(Timeline.points(archive,d),age)):''}
 <div class="sourceStamp"><span>${d.kind?'ללא דיווח זמינות · '+(d.kind==='family'?'קובץ מ־':'נבדק ב־')+h(d.date):d.supplemental?'אין דיווח זמינות מאומת לתשפ״ז':'דיווח מ־<bdi>'+h(d.date)+'</bdi>'}</span>${link('info.html#contact/'+encodeURIComponent(k),'דיווח על טעות','contactRoute')}</div>
 ${tracking?`<div class="tracker">${button('track',icon('check')+stages[r.stage||0],'chip',k)}<small>${h(sample)}</small></div>${r.notes?'<p class="excerpt">'+h(r.notes)+'</p>':''}`:''}
 <footer>${button('open',(d.kind?'קשר ופרטים':'לפרטים')+icon('left'),'linkbtn readmore',k)}${button('review',icon('book')+(d.kind?'מקורות':'מידע וביקורות'),'linkbtn',k)}${button('compare',icon(com?'check':'compare')+(com?'בהשוואה':'השוואה'),com?'linkbtn added':'linkbtn',k)}${hasPhone(d)?`<a class="call" href="tel:${h(d.phone.replace(/[^\d+]/g,''))}" aria-label="חיוג אל ${h(d.name)}" title="${h(d.phone)}">${icon('phone')}</a>`:''}</footer></article>`
}

const empty=(g,title,body,action='',label='')=>`<div class="empty">${pal(({heart:3,compare:5,search:0,bell:2})[g]??1)}<h3>${h(title)}</h3><p>${h(body)}</p>${action?button(action,label,'primary'):''}</div>`
function draw(fit=true){
 if(!ready)return
 const restore=modal.open?null:rememberFocus()
 document.body.dataset.page=page
 calc();nav()
 const on=page==='search'
 $('#browse').hidden=!on;$('#other').hidden=on
 if(!on){drawOther();restore?.();return}
 syncControls()

 const resultKey=visible.map(key).join(',')
 if(resultKey!==previous){previous=resultKey;shown=pageSize}
 const rows=$('#rows')
 rows.innerHTML=visible.length?visible.slice(0,shown).map(d=>card(d)).join('')+moreButton():
  changeFilter?empty('search','לא נמצאו שינויים מתאימים','אפשר לבחור תקופה אחרת או להסיר את הסינון לפי שינוי בזמינות.','filter','שינוי הסינון'):
  empty('search','לא נמצאו מסגרות מתאימות','אפשר להרחיב את אזור החיפוש או לשנות את הסינון.','reset','איפוס החיפוש')
 syncMap(fit)
 restore?.()
}
const pageSize=36
let shown=pageSize
function moreButton(){
 return shown>=visible.length?'':`<div class="loadNext">${button('more','עוד מסגרות'+icon('down'),'soft')}<small>${shown} מתוך ${countLabel(visible.length)}</small></div>`
}
function showMore(){
 const next=visible.slice(shown,shown+pageSize)
 shown+=next.length
 const el=$('.loadNext')
 if(!el)return
 el.outerHTML=next.map(d=>card(d)).join('')+moreButton()
 if(next[0])$('#rows [data-k="'+key(next[0])+'"] .name')?.focus({preventScroll:true})
}

function navigate(p){
 if(!ready)return
 if(modal.open)closeDialog()
 closeSuggestions()
 if(p==='map'){mode='map';p='search'}
 else if(p==='search'&&mode==='map')mode=sizeSmall()?'list':'split'
 if(p==='updates'&&page!=='updates'){
  weekScope=publishedAreas.pack(publishedAreas.keys(prefs.scope))
  weekAge=age;weekAll=false;weekKind='';weekSaved=page==='saved';weekLimit=pageSize
 }
 page=p
 if(p==='updates')save('seen',Date.now())
 if(p==='saved'){savedView='all';stageFilter=''}
 if(p!=='shared'&&location.hash)history.replaceState(null,'',homeURL)
 draw(!area);window.scrollTo(0,0);focusOn(pageHeading())
 if(mode==='map'&&p==='search')showMap()
}
function showMap(){
 requestAnimationFrame(()=>{if(mode!=='list'&&page==='search'){
  mapView?.resize()
  if(sizeSmall()||mode==='map')SearchComfort.scrollResults()
 }})
}
function changeMode(v){
 mode=v;prefs.mode=v;remember();draw(!area)
 requestAnimationFrame(()=>{
  if(v!=='list')mapView?.resize()
  if(sizeSmall()||v==='map')SearchComfort.scrollResults()
 })
}
function reset(){
 window.MaonJourney?.clear(false)
 changeFilter=''
 Object.assign(prefs,{scope:'',category:'',reportOnly:false,frame:'',owner:'',source:'',program:'',license:'',vacant:false,order:'auto',age:-1});age=-1;area=null;radius=0;dob='';clearQuery();remember();draw();window.scrollTo(0,0)
}
function clearQuery(){
 locationRequest++;origin=null;originHint=originLabel=keyword=query.value='';closeSuggestions();$('#clear').hidden=true
}
function setOrigin(p,name,hint=''){
 locationRequest++;origin=p;originLabel=name;originHint=hint;keyword='';query.value=name;closeSuggestions();query.blur();area=null;prefs.order='auto'
 radius=prefs.scope?0:10
 remember();draw()
 if(mode==='map')showMap()
}
function locate(){
 if(!navigator.geolocation)return toast('המיקום אינו זמין. אפשר לבחור נקודה במפה.')
 const req=++locationRequest;toast('מאתרים את המיקום במכשיר…')
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
  if(req!==locationRequest)return
  if(!validPoint([c.latitude,c.longitude]))return toast('המיקום מחוץ לתחום המפה. אפשר לבחור נקודה בארץ.')
  setOrigin([c.latitude,c.longitude],'המיקום שלי','דיוק המכשיר כ־'+Math.ceil(c.accuracy)+' מ׳')
  toast('המיקום עודכן')
 },()=>{if(req===locationRequest)toast('אין גישה למיקום. אפשר לסמן נקודה במפה.')},{timeout:11000,maximumAge:300000})
}

// This fallback dictionary isn't needed until the user enters the search box.
function prepareAddresses(){
 if(!addressRequest)addressRequest=asset('addresses').then(a=>{
  localAddresses=a
  if(!opts.hidden&&query.value&&cursor<0)suggest()
 }).catch(()=>{addressRequest=null})
}
function suggest(){
 if(!ready)return
 prepareAddresses()
 const q=query.value.trim()
 if(!q)return suggestionsQuick()
 cursor=-1
 const found=findTowns(q).slice(0,4)
 const places=found.map(({t})=>({place:t.name,name:t.name,type:countLabel(t.rows.length)}))
 const parts=terms(q)
 const allowed=areaIndex.cities(prefs.scope)
 const addressScope=Array.isArray(prefs.scope)?[...(allowed||[])]:prefs.scope
 const groups=q.length>=2?areaIndex.options(q).filter(r=>r.k!=='t').slice(0,3).map(r=>({zone:r.id,name:r.label,type:countLabel(r.count)})):[]
 const local=q.length>2?nationalAddresses.suggest(q,localAddresses,addressScope,()=>{
  if(!opts.hidden&&query.value&&cursor<0)suggest()
 }):[]
 const output=centers.filter(d=>matchesFilters(d,prefs)&&(!allowed||allowed.has(d.city))&&(!prefs.owner||d.owner===prefs.owner)&&matches(d,parts))
 const names=output.slice(0,3).map(d=>({center:key(d),name:d.name,type:d.city+' · '+key(d)}))
 const search={term:q,name:'חיפוש ברשימה',type:q}
 const coordinates=q.match(/^(3[0-3]\.\d+|29\.\d+)[,\s]+(3[4-6]\.\d+)$/)
 suggested=[...places,...groups,...local,search,...names]
 if(coordinates&&validPoint(coordinates.slice(1).map(Number)))suggested.unshift({name:'נקודה לפי קואורדינטות',type:q,p:coordinates.slice(1).map(Number)})
 else if(found.length&&found[0].score>0&&output.length&&!places[0].name.startsWith(q))suggested=[search,...places,...groups,...local,...names]
 opts.innerHTML=suggested.map((it,i)=>button('suggest',icon(it.center?'book':it.term?'search':'pin')+'<span>'+h(it.name)+'</span><small>'+h(it.type)+'</small>','opt',i)).join('')
 showSuggestions();$('#clear').hidden=false
}
function choose(it){
 if(!it){query.focus();suggest();return}
 closeSuggestions()
 if(it.place)return setTown(it.place)
 if(it.zone)return setScope([it.zone])
 if(it.center){query.value=keyword||originLabel;return openCenter(it.center)}
 if(it.term){
  keyword=query.value=it.term;query.blur();area=null;draw();focusOn($('#count'))
  if(!visible.length)toast('לא נמצאו תוצאות. אפשר לנסות לחפש יישוב או רחוב אחר.')
  return
 }
 if(prefs.recent&&it.name!=='נקודה לפי קואורדינטות')prefs.recentList=UnifiedMatch.remember(prefs.recentList,it)
 setOrigin(it.p,it.name,it.s);focusOn($('#count'))
}

query.oninput=()=>{locationRequest++;if(!query.value){clearQuery();radius=0;draw()}suggest()}
query.onfocus=()=>{prepareAddresses();if(origin||keyword)query.select();else suggest()}
query.onclick=()=>{if(opts.hidden)suggest()}
// Options are one tab stop with the input. Keep pointer activation available
// without moving focus out of the combobox before the click is processed.
opts.addEventListener('mousedown',e=>e.preventDefault())
$('#address').addEventListener('focusout',e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))closeSuggestions()})
query.onkeydown=e=>{
 if(e.isComposing)return
 if(e.key==='Escape'){if(!opts.hidden)e.preventDefault();closeSuggestions();return}
 if(e.key==='Tab'){closeSuggestions();return}
 if(!['ArrowUp','ArrowDown'].includes(e.key)||e.shiftKey||e.ctrlKey||e.metaKey)return
 if(opts.hidden)suggest()
 const items=opts.querySelectorAll('[role="option"]')
 if(opts.hidden||!items.length)return
 e.preventDefault()
 const down=e.key==='ArrowDown'
 cursor=cursor<0?(down?0:items.length-1):(cursor+(down?1:-1)+items.length)%items.length
 items.forEach((el,i)=>{
  el.classList.toggle('focus',i===cursor)
  el.setAttribute('aria-selected',String(i===cursor))
 })
 query.setAttribute('aria-activedescendant',items[cursor].id)
 items[cursor].scrollIntoView({block:'nearest'})
}
$('#address').onsubmit=e=>{
 e.preventDefault()
 if(!ready)return
 if(cursor>=0&&!opts.hidden)return opts.querySelector('[aria-selected="true"]')?.click()
 if(query.value===originLabel&&origin){closeSuggestions();draw();focusOn($('#count'));return}
 suggest()
 if(!query.value.trim()){query.focus();return}
 choose(suggested[0])
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#address'))closeSuggestions()})


function personal(){
 dialog('personal','התאמה לפי תאריך לידה',`<div class="stack"><p>נציע קבוצת גיל לשנת תשפ״ז לפי הגיל בתחילת השנה. אפשר לשנות את הקבוצה ידנית בכל שלב.</p>
 <label>תאריך לידה<input type="date" id="birth" dir="ltr" autocomplete="off" value="${dob}" max="${new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date())}"></label>
 <div id="ageHelp" role="status"></div>
 <small>אפשר לבחור גיל גם ידנית. רק הקבוצה נשמרת במכשיר. התאריך משמש לחישוב בלשונית הזאת בלבד.</small>
 <div class="actionline">${button('apply-age','בחירת קבוצה','primary')+button('clear-age','ללא תאריך','soft')}</div></div>`)
 $('#birth').oninput=()=>{const x=ageForDOB($('#birth').value)
  $('#ageHelp').innerHTML=x.message?h(x.message)+' '+link(x.source,'הנחיות'):''
  const b=$('[data-a=apply-age]');b.disabled=x.age===-1;b.textContent=x.age===-1?'בחירת קבוצה':'הצגת '+ages[x.age]
 };$('#birth').oninput()
}
const factLabels={hours:'שעות פעילות',shelter:'מיגון',ratio:'יחס צוות וילדים'}
// A source for opening hours may be a rulebook or directory. Promote only
// links identified as the specific branch's own page in the source data.
function branchWebsite(d){
 const edited=window.MaonGuide?.get(d)?.edit?.fields.website
 if(edited&&MaonGuide.safe(edited))return edited
 if(d.kind)return d.symbol?'':d.website||d.office?.url||''
 const direct=window.MaonGuide?.get(d)?.items?.find(b=>b.scope==='branch'&&b.fields.website&&b.fields.website===b.source)
 if(direct)return direct.fields.website
 const official=extra(d).website
 if(official&&/^https:\/\//i.test(official))return official
 const hours=facts[key(d)]?.hours
 const url=(hours?.isBranchPage?hours:stories(d).find(s=>s.isBranchPage))?.url
 return /^https?:\/\//i.test(url)?url:''
}
function fact(d,type,shownSite=''){
 const data=factsFor(d,type),rec=entry(key(d))[type]
 const source=data && data.url!==shownSite?' '+link(data.url,h(data.by)+icon('ext')):''
 const scope=data?.scope==='network'?'<span class="scopeLabel">מידע כללי של הרשת</span>':''
 return (data?scope+h(data.text)+source:!rec?'<small>יש לברר מול המעון</small>':'')+(rec?'<div class="own">רשמתי · '+h(rec)+'</div>':'')
}
const titleLabel=d=>d.name+' · '+d.city
function navigation(d,website){
 if(d.kind)return ListingContact.panel(d,d.office,d.municipal)
 const site=website?link(website,icon('ext')+'אתר המעון','soft branchSite'):''
 const route=content=>ListingContact.supplement(extraSources?.reviewed?.[d.id])+`<div class="route${site?' has-site':''}">${phone(d)}${content}</div>`
 const routeLinks=MaonContact.route(d,d.caution||extra(d).caution)
 if(!routeLinks)return route(site+'<small>כדאי לוודא את הכתובת עם המעון לפני היציאה.</small>')
 return route(link(routeLinks.waze,icon('nav')+'Waze','soft')+link(routeLinks.maps,icon('map')+'Google Maps','soft')+site)
}
function ageStats(d){
 return d.available?`<div class="stats big">${ages.map((a,i)=>`<div class="${age===i?'chosen':''}"><span>${a}</span><strong>${available(d,i)}${d.total[i]?'<small> מתוך '+d.total[i]+'</small>':''}</strong></div>`).join('')}</div><small>מקומות פנויים מתוך סך המקומות המדווחים · ${h(d.date)}</small>`:'<div class="warn">אין נתוני זמינות לתשפ״ז</div>'
}
function displayDate(str){return str.split('-').reverse().join('.')}
function publicRows(d){
 const r=registryEntry(d),a=[]
 if(r.opened)a.push(['פתיחה לפי המאגר',link(registry.labor,'<bdi>'+h(displayDate(r.opened))+'</bdi> · משרד העבודה')])
 if(r.symbolDate&&r.symbolDate!==r.opened)a.push(['קבלת הסמל',link(registry.labor,'<bdi>'+h(displayDate(r.symbolDate))+'</bdi>')])
 if(r.supervision)a.push(['סוג פיקוח',link(registry.edu,h(r.supervision)+' · משרד החינוך')])
 if(r.status)a.push(['מעמד המוסד',h(r.status)])
 if(d.corrected&&r.sources)a.push(['מקור המיקום',r.sources.map(([t,url])=>link(url,h(t))).join('<br>')])
 return a
}
// New IDs arriving via a live refresh may not have a published page yet.
const publishedCenters=new Set()
const publicCenter=k=>publishedCenters.has(k)?'https://maon-karov.pages.dev/'+(/^[pf]\d+$/.test(k)?'care/':'daycares/')+encodeURIComponent(k)+'/':''
// Share just the displayed distance with the newly opened profile on this origin.
// Neither coordinates nor the search label are persisted or added to a URL.
document.addEventListener('click',e=>{
 if(!e.target.closest?.('a.publicProfile')||!origin||localFile||!window.BroadcastChannel)return
 const d=item(selectedKey)
 if(!d||!Number.isFinite(d.distance))return
 try{
  const channel=new BroadcastChannel('maon-distance-'+key(d)),text=dist(d)
  channel.onmessage=event=>{
   if(event.data==='ready'){channel.postMessage({text});channel.close()}
  }
  setTimeout(()=>channel.close(),15000)
 }catch{/* This capability is optional. */}
})
function details(d){
 const yr=notes.years[key(d)],website=branchWebsite(d),profileURL=publicCenter(key(d))
 const details=[['סוג מסגרת',h(MaonCategories.label(d))],['מפעיל',h(d.owner||'לא ידוע')],...(d.program?[['תוכנית',h(d.program)]]:[]),...(d.committee!=null?[['ועדת קבלה',d.committee?'מסומנת במאגר':'לא מסומנת במאגר']]:[]),['רישוי',d.license?h(d.license)+' · '+h(d.date):'אין מידע'],...(d.kind==='family'?[['סמל משפחתון',h(d.symbol)]]:d.kind?[['סמל מוסד',h([d.moe,...(d.alsoMoe||[])].join(', '))]]:[['סמל מעון',h(d.id||'לא אומת')],['סמל מוסד',h(d.moe||'לא אומת')]]),...publicRows(d),...(!registryEntry(d).opened&&yr?[['שנת פתיחה',link(yr[1],h(yr[0])+' · eduGO')]]:[]),...Object.entries(factLabels).map(([type,label])=>[label,fact(d,type,website)])]
 return `<div class="identity">${pal(pals.get(key(d))??0)}<div><b>${h(d.name)}</b><p class="locality">${icon('pin')}${h(addr(d))} ${origin?' · '+dist(d):''}</p>
 <div class="wrap">${profileURL?link(profileURL,'לעמוד המעון'+icon('ext'),'publicProfile'):''}
 ${d.supplemental?'':button('refresh',icon('refresh')+'רענון זמינות','linkbtn')}</div></div></div>
 ${approx(d)||d.note||extra(d).caution?'<p class="warn">'+h([approx(d),d.note,extra(d).caution].filter(Boolean).join(' · '))+'</p>':''}
 ${frameTags(d)}${d.kind?navigation(d,website)+ageStats(d):ageStats(d)+navigation(d,website)}${d.pos?button('locate',icon('pin')+(d.level==='town'?'הצגת מרכז היישוב במפה':'הצגה על המפה'),'linkbtn',key(d)):''}

 ${window.MaonJourney?.panel(d)||''}
 ${d.kind?frameSource(d):d.supplemental?'<p class="help">כרטיס מידע משלים מגרסת הדרום. פרטי הפעילות לא אומתו לשנת תשפ״ז. יש לברר אותם ישירות מול המפעיל.</p>':window.AlertControls?.entryPoint(d)||''}
 ${window.MaonGuide?.panel(MaonGuide.get(d))||''}
 ${providerCard(d)}
 ${window.Community?.panel(d)||''}
 ${scoreBlock(d)}
 <div id="centerHistory">${centerHistory(d)}</div>
 ${badges(d)}
 <dl>${details.map(([name,v])=>'<div><dt>'+name+'</dt><dd>'+v+'</dd></div>').join('')}</dl>
 ${d.kind?'<p class="help">לפני הרשמה יש לברר את הרישוי, הפיקוח והזמינות מול המסגרת והגורם המוסמך.</p>':`<p class="help">נתוני הרישוי מופיעים כפי שדווחו במאגר. לפני הרשמה מומלץ לאמת זמינות, רישיון ופיקוח מול המעון ובאתר ${link('https://daycareclasssearch.labor.gov.il/','משרד העבודה')}.</p>`}`
}
function centerHistory(d){
 if(d.supplemental)return ''
 const status=archiveState==='loading'?'טוענים את היסטוריית הזמינות…':'היסטוריית הזמינות אינה זמינה כרגע.'
 if(!archive||typeof TrendView==='undefined')return `<p class="help" role="status">${status}</p>`
 return (localFile?'<p class="help">הדיווח האחרון בתצוגה זו נטען מקובץ במכשיר.</p>':'')+Insights.details(Timeline.points(archive,d),age)+TrendView.panel(Timeline.points(archive,d),age)
}
function badges(d){
 const labels=[]
 if(stories(d).some(isReview))labels.push('חוות דעת')
 if(stories(d).some(s=>s.kind==='כתבה'))labels.push('כתבות')
 if(policies(d).length)labels.push('מידע מהרשת')
 if(!labels.length&&(stories(d).length||extra(d).directory||extra(d).listing))labels.push('מידע נוסף')
 return labels.length?button('tab',icon('book')+labels.join(' · ')+icon('left'),'soft dossierMore','evidence'):''
}
function publicText(txt){
 return txt.split(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|0[2-9]\d?-\d{3}-?\d{4})/ig).map((part,i)=>{
  if(i%2===0)return h(part)
  const url=part.includes('@')?'mailto:'+part:'tel:'+part.replace(/\D/g,'')
  return '<a href="'+h(url)+'"><bdi>'+h(part)+'</bdi></a>'
 }).join('')
}
function evidence(d){
 if(d.kind)return frameTags(d)+frameSource(d,true)+providerCard(d)+(window.MaonGuide?.panel(MaonGuide.get(d))||'')
 const k=key(d),term=(d.name.startsWith('מעון')?'':'מעון ')+d.name+(d.name.includes(d.city)?'':' '+d.city)
 const q=encodeURIComponent(term), google=extra=>'https://www.google.com/search?q='+encodeURIComponent(extra+' '+term)
 const refs=[...new Set([...(notes.refs[k]||[]),extra(d).directory].filter(Boolean))].map(u=>link(u,u.includes('baderechlagan')?'בדרך לגן':u.includes('edudata')?'מפתח החינוך':u.includes('edugo')?'eduGO':'Israel.com','soft'))
 const listing=extra(d).listing
 if(listing)refs.push(link(listing[1],h(listing[0]),'soft'))
 const groups={positive:[],critical:[],reviews:[],news:[],posts:[],official:[],testimonials:[],other:[]}
 for(const s of stories(d)){
  if(s.kind==='חוות דעת'&&k==='8171'){
   groups.positive.push({...s,txt:'אם אחת שיבחה את היחס החם ואת תחושת הביטחון של הילד.'})
   groups.critical.push({...s,txt:'באותה חוות דעת ציינה האם שיש לשפר את הסדר במעון ואת ניקיון החצר.'})
  }else if(isReview(s))groups.reviews.push(s)
  else if(isPost(s))groups.posts.push(s)
  else if(s.kind==='כתבה'||s.kind==='מידע לבדיקה')groups.news.push(s)
  else if(policies(d).includes(s))continue
  else if(isOrg(s))groups.official.push(s)
  else if(s.kind==='עדות באתר הרשת')groups.testimonials.push(s)
  else groups.other.push(s)
 }
 function section(arr,title,x){
  if(!arr.length)return ''
  return `<h3>${title}</h3>`+arr.map(s=>`<article class="story ${x}"><small>${h(s.kind)} · ${h(s.date||'ללא תאריך פרסום')}</small><p>${publicText(s.txt)}</p>${link(s.url,h(s.by)+icon('ext'))}</article>`).join('')
 }
 const urls=[['https://www.facebook.com/search/posts/?q='+q,'פייסבוק'],[google('site:instagram.com'),'אינסטגרם'],['https://x.com/search?q='+q+'&src=typed_query&f=live','X'],['https://www.tiktok.com/search?q='+q,'טיקטוק'],['https://www.youtube.com/results?search_query='+q,'יוטיוב'],[google('site:t.me'),'טלגרם'],['https://www.google.com/maps/search/?api=1&query='+q,'Google Maps'],['https://www.google.com/search?tbm=nws&q='+q,'חדשות'],[google('חוות דעת'),'ביקורות']]
 const channels=networks(d).map(o=>`<div class="profiles"><div>${link(o.url,h(o.name)+icon('ext'))}</div><div class="wrap">${Object.entries(o.social).map(([label,url])=>link(url,h(label)+icon('ext'),'soft')).join('')}</div></div>`).join('')
 const social=channels?`<section class="channelbox"><h3>עמודים רשמיים ברשתות</h3><small>העמודים שייכים למפעיל או לרשות ומכסים גם מסגרות אחרות.</small>${channels}</section>`:''
 const search=`<details class="searchweb"><summary>חיפוש נוסף ברשתות ובחדשות</summary><p class="help">חיפוש חיצוני לפי ״${h(term)}״. ייתכן שתידרש כניסה לחשבון. כדאי לבדוק את הכתובת ואת שם המפעיל בכל תוצאה.</p><div class="wrap">${urls.map(([url,t])=>link(url,t+icon('ext'),'soft')).join('')}</div></details>`
 return `<p class="help">${h(titleLabel(d))} · ${d.id?'סמל '+h(d.id):'סמל לא מאומת'}<br>${h(addr(d))}${stories(d).length||refs.length?' · איסוף מקורות עד '+h(extension?.checked||notes.reviewed):''}</p>
 ${window.Community?.panel(d)||''}
 ${groups.reviews.length||groups.positive.length?'<p class="mkCount">'+new Set([...groups.reviews,...groups.positive].map(s=>s.url)).size+' מקורות עם חוות דעת חיצוניות</p>':'<p class="help">אין כרגע חוות דעת חיצונית משויכת. עדויות המפעיל מוצגות בנפרד.</p>'}
 ${social}${search}
 ${section(groups.posts,'פוסטים וסרטונים','posts')}
 ${section(groups.positive,'מה ההורים אהבו','positive')+section(groups.critical,'מה כדאי לשפר','critical')+section(groups.reviews,'חוות דעת ודירוגים','reviews')}
 ${!groups.positive.length&&!groups.critical.length&&!groups.reviews.length?'<p class="callout">עדיין לא קישרנו חוות דעת עצמאית ממקור חיצוני למעון הזה. אין בכך עדות לאיכות הטיפול.</p>':''}
 ${section(policies(d),'מדיניות הרשת · יש לוודא מול הסניף','networkPolicy')}
 ${section(groups.news,'כתבות ודיווחים','press')+section(groups.testimonials,'עדויות שפרסם המפעיל','')+section(groups.official,'פרסומי מפעילים, יישובים ורשויות','')+section(groups.other,'מדריכים ומקורות נוספים','')}
 ${refs.length?'<h3>פרטי המסגרת במאגרים</h3><div class="wrap">'+refs.join('')+'</div>':''}
 <p class="help">המידע מבוסס על מקורות פומביים. פרסומים ישנים עשויים להתייחס לצוותים קודמים. כיסוי הרשתות חלקי ואינו כולל קבוצות פרטיות. עדכון הזמינות אינו מרענן את הפרסומים.</p>`
}
function track(d){
 const k=key(d),r=entry(k),checked=r.checks||[]
 return `<p class="callout">המעקב נשמר בדפדפן הזה, וכל מי שמשתמש בו עשוי לראות אותו. אל תכתבו פרטים מזהים או רפואיים של ילדים. ההערות אינן כלולות בקישור שיתוף. <a href="info.html#privacy" target="_blank" rel="noopener noreferrer">פרטיות ומחיקה</a></p>
 <div class="stack">
 <label>סטטוס<select data-rec="stage">${stages.map((t,i)=>option(i,t,r.stage||0)).join('')}</select></label>
 <div class="visitPair"><label>מועד ביקור<input type="date" data-rec="visit" value="${h(r.visit)}"></label><label>שעה<input type="time" data-rec="visitTime" value="${h(r.visitTime)}"></label></div>
 <div id="calendarLink">${calendarButton(d,r)}</div>
 <label>הערות אישיות<textarea autocomplete="off" spellcheck="false" rows="3" data-rec="notes" maxlength="2600" placeholder="מה התרשמתם מהצוות? מה עוד חשוב לשאול?">${h(r.notes)}</textarea></label>
 <details class="verified"><summary>פרטים שביררתי מול המעון</summary>
 <small>הפרטים שתזינו יישמרו במכשיר הזה בלבד.</small>
 <div class="visitPair">${[['opens','שעת פתיחה'],['closes','שעת סגירה']].map(([field,label])=>`<label>${label}<input type="time" data-rec="${field}" value="${h(r[field])}"></label>`).join('')}</div>
 <label>אופי המסגרת<select data-rec="orientation">${options([['','טרם ביררתי'],['religious','דתי'],['secular','חילוני'],['mixed','משולב']],r.orientation)}</select></label>
 <label>קיים מיגון<select data-rec="shelterStatus">${options([['','טרם ביררתי'],['yes','כן'],['no','לא']],r.shelterStatus)}</select></label>${Object.entries(factLabels).map(([type,label])=>`<label>${label}<input maxlength="170" data-rec="${type}" value="${h(r[type])}"></label>`).join('')}<small>הפרטים האלה יופיעו גם בטבלת ההשוואה במכשיר זה.</small></details>

 ${!localFile&&window.FamilyBoard?FamilyBoard.center(d):''}
 <div><h3>רשימת בדיקה לביקור <span id="progress">${checked.length} / ${questions.length}</span></h3>${questions.map((t,i)=>check('visit',t,checked.includes(i),i)).join('')}</div>
 ${button('close','סיום ושמירה','primary')+button('remove-notes','מחיקת המעקב האישי למעון','danger')}</div>`
}
function openCenter(k,section='details'){
 const d=item(k);if(!d)return
 if(!localFile&&!d.supplemental&&section==='details')window.MaonMetrics?.center(key(d))
 selectedKey=k;tab=section
 const buttons=[['details','פרטים'],['evidence',d.kind?'מקורות':'ביקורות ומידע'],['track','המעקב שלי']]
 const toolbar=`<div class="toolbar">${button('fav',icon('heart')+(isSaved(k)?'במועדפים':'למועדפים'),isSaved(k)?'soft loved':'soft',k)}
 ${button('compare',icon(compare.includes(k)?'check':'plus')+(compare.includes(k)?'בהשוואה':'להשוואה'),'soft',k)}
 ${ib('share-one','share','שיתוף המעון',k)}</div>
 <div class="segment tabs">${buttons.map(([v,t])=>`<button data-a="tab" data-v="${v}" aria-pressed="${tab===v}">${t}</button>`).join('')}</div>`
 const contact=link('info.html#contact/'+encodeURIComponent(k)+(tab==='evidence'?'/review':''),'דיווח על טעות או בקשה להסרה','correction')
 dialog('center',d.name,toolbar+(tab==='track'?track(d):tab==='evidence'?evidence(d):details(d))+contact,'dossier')
 if(tab!=='track'){window.Community?.mount(d);window.Providers?.mount(mb.querySelector('[data-provider]'))}
 if(tab==='details')refreshControls()
}
function toggle(k,what){
 if(what==='fav'){
  updateRec(k,{star:!isSaved(k)})
 }else{
  if(compare.includes(k))compare=compare.filter(v=>v!==k)
  else if(compare.length===4)return toast('אפשר להשוות עד ארבעה מעונות. הסירו אחד כדי להוסיף אחר.')
  else compare.push(k)
  persistProfile()
 }
 const old=mb.scrollTop
 const current=$$('article[data-k]').find(el=>el.dataset.k===k)
 const offset=current?.getBoundingClientRect().top
 draw(false)
 if(page==='search'&&current){
  const next=$$('article[data-k]').find(el=>el.dataset.k===k)
  if(next)window.scrollBy(0,next.getBoundingClientRect().top-offset)
 }
 if(modal.open&&currentModal==='center'){openCenter(selectedKey,tab);mb.scrollTop=old}
 toast(what==='fav'?(isSaved(k)?'נשמר במועדפים':'הוסר מהמועדפים'):(compare.includes(k)?'נוסף להשוואה · '+compare.length+' מתוך 4':'הוסר מההשוואה'),1900)
}
function compareTable(list){
 function td(d,i){return d.total?.[i]?'<strong>'+d.available[i]+'</strong> מתוך '+d.total[i]:d.total?'אין כיתה':'אין מידע'}
 const rows=[

 ...(currentMatch()?[['התאמה אישית',d=>scoreBlock(d)]]:[]),
 ['אתר המעון',d=>branchWebsite(d)?link(branchWebsite(d),'אתר המעון'+icon('ext')):'לא זמין'],['תאריך פתיחה',d=>registryEntry(d).opened?h(displayDate(registryEntry(d).opened)):'אין מידע'],['סוג פיקוח',d=>h(registryEntry(d).supervision||'אין מידע')],['מרחק אווירי',d=>dist(d)||'חסר מיקום מוצא'],['כתובת',d=>h(addr(d))+'<small>'+approx(d)+'</small>'],
 ...ages.map((a,i)=>[a,d=>td(d,i)]),
 ['מפעיל',d=>h(d.owner||'לא ידוע')],['סוג מעון',d=>h(d.program||'אין מידע')],['רישיון מדווח',d=>h(d.license||'אין מידע')+(d.date?'<small>'+h(d.date)+'</small>':'')],
 ...Object.entries(factLabels).map(([type,label])=>[label,d=>fact(d,type)]),
 ['חוות דעת',d=>{const reviews=stories(d).filter(isReview);return reviews.length?reviews.map(s=>h(s.txt)).join(' '):'אין חוות דעת משויכות'}],
 ['מידע ומקורות',d=>button('review',icon('book')+(stories(d).length?'מידע ('+stories(d).length+')':'פתיחה'),'linkbtn',key(d))],
 ['המעקב שלי',d=>button('track',stages[entry(key(d)).stage||0],'linkbtn',key(d))+'<div class="own">'+h(entry(key(d)).notes)+'</div>'],
 ['טלפון',d=>phone(d)||ListingContact.dial(d.office)||ListingContact.dial(d.municipal)||ListingContact.dial(extraSources?.reviewed?.[d.id])||'אין מידע']
 ]
 return `<p class="help">השורות לפי גיל מציגות מקומות פנויים מתוך סך המקומות המדווחים. בטלפון אפשר לגלול לצדדים.</p>
 <div class="matrix" role="region" aria-label="השוואת מעונות בגלילה לרוחב" tabindex="0"><table aria-label="פרטי המעונות להשוואה"><thead><tr><th scope="col">פרטי המעון</th>${list.map(d=>`<th scope="col">${ib('compare','close','הסרה מההשוואה · '+titleLabel(d),key(d))}${button('open',h(d.name),'linkbtn',key(d))}<small>${h(d.city)}</small></th>`).join('')}</tr></thead>
 <tbody>${rows.map(([a,f])=>`<tr class="${a===ages[age]?'highlight':''}"><th scope="row">${a}</th>${list.map(d=>'<td>'+f(d)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`
}

function drawOther(){
 const main=$('#other'),restore=rememberFocus(main)
 let list=[],title,actions='',content='',desc=''
 if(page==='saved'){
  title='המעונות ששמרתם'
  const saved=centers.filter(d=>isSaved(key(d)))
  list=centers.filter(d=>(savedView==='all'?isSaved(key(d)):tracked(key(d)))&&(stageFilter===''||Number(stageFilter)===(entry(key(d)).stage||0)))
  if(saved.length)actions=button('share-saved',icon('share')+'שיתוף רשימה','soft')
  content=`<div class="toolstrip"><div class="segment">${[['all','מועדפים'],['track','כל המעקב']].map(([v,t])=>`<button data-a="saved-view" data-v="${v}" aria-pressed="${v===savedView}">${t}</button>`).join('')}</div>
  <select aria-label="סינון לפי סטטוס" data-change="status">${option('','כל הסטטוסים',stageFilter)+stages.map((v,i)=>option(i,v,stageFilter)).join('')}</select></div>`
  if(!list.length)content+=empty('heart',stageFilter!==''?'אין מעונות בסטטוס הזה':'כאן תופיע הרשימה שלכם','לחצו על הלב בכרטיס מעון. למעקב אחר שיחות וביקורים היכנסו ל״המעקב שלי״.','home','חיפוש מעונות')
  if(saved.length>1)actions+=button('compare-saved','השוואת מועדפים','primary')
  if(saved.length)actions+=button('goto',icon('bell')+'התראות ועדכונים','soft','updates')
 }else if(page==='family'){
  title='הלוח המשפחתי'
  content=window.FamilyBoard?.panel()||'<p>הלוח אינו זמין כרגע. נסו לרענן את העמוד.</p>'
 }else if(page==='towns'){
  title='איפה מחפשים מעון?'
  actions=button('areas',icon('pin')+'בחירה מרובה ואזורים','primary')+button('town','כל הארץ','soft','')+button('agepicker',icon('baby')+(ages[age]||'כל הגילים'),'soft')
  desc='לחצו על יישוב לחיפוש מהיר או שלבו כמה יישובים, מחוזות ומועצות אזוריות. הזמינות כאן מחושבת לפי קבוצת הגיל בלבד.'
  content=`<div class="townBar"><label>${icon('search')}<input autocomplete="off" type="search" id="townQuery" placeholder="שם היישוב" value="${h(directorySearch)}" aria-label="שם היישוב לחיפוש"></label>
   <select id="townOrder" aria-label="מיון יישובים">${options([['size','לפי מספר מעונות'],['open','לפי זמינות'],['name','לפי א-ב']],directoryOrder)}</select></div>
   <div class="rail">${popular.filter(t=>towns.has(t)).map(t=>button('town',t,'townBtn',t)).join('')}</div>
   <p role="status" id="townStatus"></p><div id="townResults"></div>`

 }else if(page==='compare'){
  title='השוואת מעונות'
  const selected=compare.map(item).filter(Boolean)
  actions=(selected.length?button('share-compare',icon('share')+'שיתוף','soft'):'')+(selected.length<4?button('add-pick',icon('plus')+'הוספת מעון','primary'):'')
  content=selected.length?compareTable(selected)+button('clear-compare','ניקוי השוואה','linkbtn weak'):empty('compare','מה חשוב לכם במעון?','אפשר להשוות עד ארבעה מעונות ולראות זה לצד זה את הזמינות, המרחק והמידע שאספתם.','add-pick','בחירת מעונות')
 }else if(page==='shared'){
  title='רשימה משותפת'
  list=shared.map(item).filter(Boolean)
  desc='רשימה שנשלחה אליכם. לבבות, הערות וסטטוסים משקפים את הפעילות שלכם בלבד.'
  if(shared.length>list.length)desc+=' חלק מהמעונות כבר אינם מופיעים במאגר.'
  if(list.length)actions=button('share-list',icon('share')+'שיתוף','soft')+button('save-list',icon('heart')+'שמירת הרשימה','primary')
  else content=empty('share','אין מעונות בקישור הזה','ייתכן שהקישור חלקי או שהרשימה השתנתה.','home','לכל המעונות')
  if(list.length>1)content=button('compare-list',icon('compare')+'השוואת מעונות מהרשימה','soft')
 }else{
  title='עדכונים וזמינות';actions=button('refresh',icon('refresh')+'בדיקה עכשיו','primary')
  content=(window.AlertControls?.panel()||'')+updatePage()
 }
 main.innerHTML=`<div class="pagehead"><h1 tabindex="-1">${title}</h1><div class="wrap">${actions}</div></div>${desc?'<p class="help">'+desc+'</p>':''}${content}
 <div class="grid">${list.map(d=>card(d,page==='saved')).join('')}</div>`
 if(page==='towns'){
  $('#townQuery').oninput=e=>{directorySearch=e.target.value;drawDirectory()}
  $('#townOrder').onchange=e=>{directoryOrder=e.target.value;drawDirectory()}
  drawDirectory()
 }
 if(page==='updates')refreshControls()
 if(page==='family')window.FamilyBoard?.onView()
 restore?.()
}

function drawDirectory(){
 const list=findTowns(directorySearch).map(({t,score})=>({name:t.name,score,n:t.rows.length,open:t.rows.filter(d=>d.free>0).length}))
 list.sort((a,b)=>a.score-b.score||(directoryOrder==='size'&&b.n-a.n)||(directoryOrder==='open'&&b.open-a.open)||abc(a.name,b.name))
 $('#townStatus').textContent=(list.length===1?'יישוב אחד':list.length+' יישובים')+' · '+countLabel(total(list.map(t=>t.n)))+' · '+(ages[age]||'כל הגילים')
 $('#townResults').innerHTML=list.length?list.map(t=>button('town',`<span><strong>${h(t.name)}</strong><small>${countLabel(t.n)}</small></span><b class="${t.open?'':'none'}">${t.open?t.open+' עם מקום':'אין מקום מדווח'}</b>${icon('left')}`,'townRow',t.name)).join(''):empty('search','היישוב לא נמצא','כדאי לנסות כתיב שונה או לחפש ביישוב סמוך.')
}
let picked=new Set()
function picker(keys=centers.map(key),preset=compare){
 picked=new Set(preset.filter(k=>keys.includes(k)))
 const ids=new Set(keys)
 dialog('picker','בחירה להשוואה',`<div class="stack"><input placeholder="חיפוש לפי מעון, יישוב או סמל" id="picksearch" type="search" aria-label="חיפוש לפי מעון, יישוב או סמל להשוואה">
 <div class="picker"></div>
 ${button('use-picked','השוואה ('+picked.size+'/4)','primary')}</div>`)
 const all=centers.filter(d=>ids.has(key(d))).sort((a,b)=>Number(picked.has(key(b)))-Number(picked.has(key(a)))||Number(visible.includes(b))-Number(visible.includes(a))||abc(a.name,b.name))
 const redraw=()=>{
  const parts=terms($('#picksearch').value),res=all.filter(d=>matches(d,parts))
  $('.picker').innerHTML=res.slice(0,40).map(d=>check('select',titleLabel(d)+' · '+key(d),picked.has(key(d)),key(d))).join('')+(res.length>40?'<small>מוצגות 40 התאמות ראשונות. הקלידו שם או יישוב כדי לצמצם.</small>':!res.length?'אין התאמות':'')
 }
 $('#picksearch').oninput=redraw;redraw()
}

function comparisonFrom(keys){
 if(keys.length>4)return picker(keys,[])
 compare=keys;persistProfile();navigate('compare')
}
function encodeKey(k){return encodeURIComponent(k)}
const shareSource=source=>['gallery','verified','phone','contact','site','directions'].includes(source)
function sharedLink(keys){
 if(keys.length)return homeURL+'#list='+keys.map(encodeKey).join(',')
 if(page==='updates')return homeURL+'#updates'
 if(page==='search'&&(prefs.scope||prefs.owner||prefs.category||prefs.reportOnly||prefs.frame||shareSource(prefs.source))){
  const filters=new URLSearchParams()
  if(prefs.scope)areaIndex.append(filters,prefs.scope)
  if(prefs.owner)filters.set('owner',prefs.owner)
  if(prefs.category)filters.set('category',prefs.category)
  if(prefs.frame)filters.set('frame',prefs.frame)
  if(prefs.reportOnly)filters.set('report','1')
  if(shareSource(prefs.source))filters.set('source',prefs.source)
  filters.set('age',age)
  filters.set('free',+prefs.vacant)
  return homeURL+'#'+filters
 }
 return homeURL
}
function sharing(keys=[],single=false){
 shareKeys=[...new Set(keys.filter(k=>item(k)))]
 const general=!shareKeys.length
 const publicURL=single&&shareKeys.length===1?publicCenter(shareKeys[0]):''
 const areaName=page==='search'?[prefs.scope?areaIndex.title(prefs.scope,true):'',prefs.owner,categoryNames[prefs.category]&&prefs.category?categoryNames[prefs.category]:'',prefs.reportOnly?'עם דיווח זמינות':'',frameNames[prefs.frame]&&prefs.frame?frameNames[prefs.frame]:'',shareSource(prefs.source)?sources.find(x=>x[0]===prefs.source)[1]:''].filter(Boolean).join(' · '):''
 const saved=centers.filter(d=>isSaved(key(d))).map(key)
 const chooseButtons=(saved.length?button('share-saved','מועדפים ('+saved.length+')','soft'):'')+(compare.length?button('share-compare','השוואה ('+compare.length+')','soft'):'')
 dialog('share',general?(page==='updates'?'שיתוף עדכונים':'שיתוף המפה'):publicURL?'שיתוף המעון':'שיתוף רשימה',`<div class="stack">
 <p>${publicURL?'הקישור פותח את עמוד המעון הציבורי של '+h(titleLabel(item(shareKeys[0])))+'.':general&&page==='updates'?'הקישור פותח את עמוד העדכונים הארצי. המסננים וההיסטוריה במכשיר לא יועברו.':general?(areaName?'הקישור יפתח את '+h(areaName)+' עם קבוצת הגיל ובחירת ״רק פנויים״. שאר המסננים לא יועברו.':'הקישור פותח את האתר לכל מי שיקבל אותו.'):'רק מזהי המעונות שבחרתם ייכללו בקישור. מי שיקבל אותו יוכל לפתוח את הרשימה ולשמור עותק משלו.'}</p>
 ${publicURL?'':general?(chooseButtons?'<div class="wrap">'+chooseButtons+'</div>':''):'<div class="picker">'+shareKeys.map(k=>check('share',titleLabel(item(k))+' · '+(item(k).id||item(k).addr),true,k)).join('')+'</div>'}
 <small>כתובת המוצא, תאריך הלידה, הסטטוסים וההערות האישיות נשארים פרטיים.</small>
 <input aria-label="קישור לשיתוף" readonly id="url" dir="ltr" value="${h(publicURL||sharedLink(shareKeys))}">
 <div class="actionline">${button('copy',icon('copy')+'העתקת קישור','primary')+(navigator.share?button('send',icon('share')+'שיתוף','soft'):'')}</div>
 ${!general?button('share',publicURL?'שיתוף המפה':'שיתוף האתר ללא הרשימה','linkbtn'):''}</div>`)
 $('#url').onclick=()=>$('#url').select()
}
async function shareAction(send){
 const url=$('#url').value
 if(!url)return
 if(send){
  try{await navigator.share({title:'מעון קרוב',text:shareKeys.length===1&&url===publicCenter(shareKeys[0])&&item(shareKeys[0])?titleLabel(item(shareKeys[0])):shareKeys.length?'רשימת מעונות לבדיקה ביחד':'מעונות יום בכל הארץ · תשפ״ז',url})}
  catch(e){if(e.name!=='AbortError')toast('אפשר להעתיק את הקישור במקום זאת.')}
 }else{
  try{await navigator.clipboard.writeText(url);toast('הקישור הועתק')}
  catch{$('#url')?.select();toast('הקישור מסומן ומוכן להעתקה.')}
 }
}
function hashPage(){
 if(!ready)return
 const hash=location.hash.slice(1)
 if(hash==='searches'){navigate('search');Searches.open();return}
 if(hash==='transfer'){navigate('search');window.SouthTransfer?.open();return}
 if(hash.startsWith('family=')){window.FamilyBoard?.receive(location.hash);navigate('family');return}
 if(hash==='alerts'||hash.startsWith('alert=')){
  navigate('updates')
  if(hash!=='alerts')window.AlertControls?.actions['watch-edit'](new URLSearchParams(hash).get('alert'))
  return
 }
 if(hash.startsWith('daycare=')){
  const params=new URLSearchParams(hash),id=params.get('daycare'),view=params.get('tab')
  navigate('search')
  if(item(id)){
   if(view==='map'&&item(id).pos)showPoint(item(id))
   else {
    openCenter(id,['track','evidence'].includes(view)?view:'details')
    if(view==='refresh'&&!item(id).supplemental)refresh()
   }
  }
  else toast('המעון אינו מופיע בנתונים הנוכחיים. אפשר לחפש לפי יישוב או שם.')
  return
 }
 if(/^(?:town|district|council|subdistrict|owner|frame|category|report|source)=/.test(hash)){
  const p=new URLSearchParams(hash),scope=areaIndex.parse(p),owner=p.get('owner')||''
  const frame=Object.hasOwn(frameNames,p.get('frame'))?p.get('frame'):'',source=shareSource(p.get('source'))?p.get('source'):''
  const category=Object.hasOwn(categoryNames,p.get('category'))?p.get('category'):'',reportOnly=p.get('report')==='1'
  if(scope!==null&&(scope||owner||frame||source||category||reportOnly)&&(!owner||owners.includes(owner))){
   age=prefs.age=['0','1','2'].includes(p.get('age'))?+p.get('age'):-1
   dob='';changeFilter=''
   Object.assign(prefs,{category,reportOnly,frame,owner,vacant:p.get('free')==='1',source,license:'',program:'',order:'auto'})
   normalizeFilters()
   history.replaceState(null,'',homeURL)
   return setScope(scope,true)
  }
  navigate('search')
  return toast('אחד האזורים או המפעילים בקישור אינו מופיע במאגר.')
 }
 if(hash.startsWith('list=')){
  try{shared=[...new Set(hash.slice(5,5000).split(',').filter(Boolean).map(decodeURIComponent))].slice(0,160)}
  catch{shared=[]}
  navigate('shared')
 }else if(['saved','compare','updates','map','towns','family'].includes(hash))navigate(hash)
 else navigate('search')
}
window.addEventListener('hashchange',hashPage)
function delta(c){
 if(c.kind==='removed')return 'הרשומה אינה מופיעה עוד במקור'
 if(c.kind==='new')return 'נוסף מעון למאגר'
 if(!c.after)return 'אין עוד נתוני זמינות'
 if(!c.before)return 'התקבלו לראשונה נתוני זמינות'
 return c.before.map((v,i)=>{
  const n=c.after[i]-v
  if(!n)return ''
  const msg=c.after[i]===0?'הכיתה התמלאה':n>0?(n===1?'התפנה מקום אחד':'התפנו '+n+' מקומות'):'נותרו '+c.after[i]+' מקומות'
  return `<div class="${n>0?'positive':'critical'}">${ages[i]} · ${msg} <bdi dir="ltr">(${v} → ${c.after[i]})</bdi></div>`
 }).filter(Boolean).join('')
}
function archiveChecked(){
 if(archive)return when(archive.checkedAt)
 return archiveState==='loading'?'בבדיקה…':'אין מידע'
}
const weekTexts={opened:'התפנו מקומות',more:'נוספו מקומות',filled:'אזלו המקומות',less:'פחות מקומות פנויים',coverage:'שינוי בכיתות המדווחות',mix:'שינוי בין קבוצות הגיל'}
function weekRow({d,event,free}){
 const title=event?event.kind==='opened'&&event.after===1?'התפנה מקום':event.kind==='more'&&event.after-event.before===1?'נוסף מקום':weekTexts[event.kind]:free===1?'מקום פנוי אחד':free+' מקומות פנויים'
 const value=event&&!['coverage','mix'].includes(event.kind)?`<bdi dir="ltr">${event.before} → ${event.after}</bdi>`:''
 const details=event?`${displayDate(event.previousDate)} עד ${displayDate(event.date)}`:`דיווח מ־${h(d.date)}`
 return `<article class="weekRow">
 <div><h3>${link(publicCenter(key(d)),h(d.name)+icon('ext'),'weekLink')}</h3>
 <small>${h(addr(d))}</small></div>
 <div><strong class="weekPill ${event?changeGroup(event):'up'}">${title} ${value}</strong>
 <small>${details}</small></div></article>`
}
function weekResults(rows){
 const changes=rows.filter(r=>r.event)
 const found=changes.filter(r=>!weekKind||changeGroup(r.event)===weekKind)
 const enough=rows.some(r=>r.comparable)
 const counts=changeKinds.map(([kind,label])=>{
  const n=kind?changes.filter(r=>changeGroup(r.event)===kind).length:changes.length
  return `<button type="button" data-a="week-kind" data-v="${kind}" aria-pressed="${kind===weekKind}">${label}<b>${enough?n:'—'}</b></button>`
 }).join('')
 let result=''
 if(found.length){
  found.sort((a,b)=>b.event.date.localeCompare(a.event.date)||abc(a.d.name,b.d.name))
  result=`<p role="status" class="weekCount">${countLabel(found.length)} · ${weekAll?'השינוי האחרון בכל התקופה':'השינוי האחרון ב־7 הימים האחרונים'} · ${ages[weekAge]||'סך כל הגילים'}</p>
  <div class="weekRows">${found.slice(0,weekLimit).map(weekRow).join('')}</div>
  ${found.length>weekLimit?button('week-more','עוד מסגרות'+icon('down'),'soft'):''}`
 }else{
  const available=rows.filter(r=>r.free>0)
  const older=!weekAll&&rows.some(r=>r.older&&(!weekKind||changeGroup(r.older)===weekKind))
  const title=!rows.length?weekSaved?'אין מועדפים בבחירה הזו':'אין מעונות בבחירה הזו':
    !enough?'מחכים לדיווח נוסף להשוואה':weekAll?'לא נמצאו שינויים בבחירה הזו':'לא נרשמו שינויים תואמים ב־7 הימים האחרונים'
  const msg=rows.length&&!enough?'נדרשים שני דיווחים מתאריכים שונים כדי לזהות שינוי.':
    !rows.length?'אפשר לבחור יישוב אחר או לבטל את הסינון למועדפים.':
    'הנתונים מתעדכנים עם פרסום דיווח חדש. כדאי לבדוק זמינות ישירות מול המעון.'
  result=`<div class="weekEmpty">${pal(2)}<div><h3 role="status">${title}</h3><p>${msg}</p>
   <div class="wrap">${older?button('week-older','לשינויים מכל התקופה'+icon('left'),'primary'):''}
   ${changes.length?button('week-kind','לכל סוגי השינויים','soft',''):''}
   ${button('week-search',icon('search')+'חיפוש כל המעונות עם מקום פנוי','soft')}</div></div></div>`
  if(available.length){
   result+=`<h3 class="weekSamples">מקומות פנויים בדיווח האחרון · ${ages[weekAge]||'כל הגילים'}</h3>
    <div class="weekRows">${available.slice(0,3).map(weekRow).join('')}</div>`
  }
 }
 return `<div class="weekKinds" role="group" aria-label="סינון לפי סוג השינוי">${counts}</div>${result}`
}
function publicUpdates(){
 const status=`<div class="weekDates">
  <span>דיווח ארצי אחרון <bdi>${day(latest(publicSnapshot))}</bdi></span>
  <span>בדיקת האתר האחרונה <bdi>${archiveChecked()}</bdi></span>
  <span>בדיקה במכשיר <bdi class="deviceCheck">${lastCheck?when(lastCheck):'טרם הושלמה'}</bdi></span></div>`
 const warning=archiveState==='failed'?`<div class="callout">${archive?'לא הצלחנו לרענן את ההיסטוריה. מוצגים הנתונים הקודמים.':'לא הצלחנו לטעון את ההיסטוריה. אפשר להמשיך לחפש מעונות.'} ${button('week-retry','ניסיון נוסף','linkbtn')}</div>`:''
 if(!archive)return status+(warning||'<p role="status">טוענים את היסטוריית הזמינות…</p>')
 const rows=[],allowed=publishedAreas.cities(weekScope)
 for(const d of publicSnapshot){
  if(allowed&&!allowed.has(d.city)||weekSaved&&!isSaved(key(d)))continue
  const points=Timeline.points(archive,d)
  const event=weekAll?Timeline.last(points,weekAge):Timeline.recent(points,weekAge)
  rows.push({d,event,comparable:points.length>1,older:!weekAll&&!event&&Timeline.last(points,weekAge),free:weekAge<0?total(d.available):d.available[weekAge]})
 }
 return `${status}${warning}<section class="week box stack" aria-labelledby="weekTitle">
 <div><h2 id="weekTitle">מה השתנה במעונות?</h2>
 <p>לכל מעון מוצג השינוי האחרון בין דיווחים ציבוריים. התאריכים מציינים את מועדי הדיווחים, וייתכן שהזמינות השתנתה קודם לכן.</p></div>
 <div class="weekFilters">
 <label>תקופה<select data-change="week-period">${options([['recent','7 הימים האחרונים'],['all','כל התקופה']],weekAll?'all':'recent')}</select></label>
 ${areaTrigger(publishedAreas,weekScope,'weekScope','week')}
 <label>קבוצת גיל<select data-change="week-age">${option(-1,'כל הגילים יחד',weekAge)+ages.map((a,i)=>option(i,a,weekAge)).join('')}</select></label>
 ${check('week-saved','רק מועדפים',weekSaved)}</div>
 ${weekResults(rows)}</section>`
}

function updatePage(){
 const events=historyList.map(log=>{
  const relevant=log.changes.filter(c=>!eventFilter||isSaved(c.key))
  return relevant.length?`<h3>${when(log.at)} · ${relevant.length} שינויים</h3>`+relevant.map(c=>`<article class="story">${item(c.key)?button('open',h(c.name)+' · '+h(c.city),'linkbtn',c.key):h(c.name)+' · '+h(c.city)}<div>${delta(c)}</div></article>`).join(''):''
 }).join('')
 return `${publicUpdates()}<details class="weekLocal" id="localUpdates" ${$('#localUpdates')?.open?'open':''}><summary>היסטוריה והגדרות רענון במכשיר הזה</summary>
 <div class="box stack">
 <p><strong>נתוני ${localFile?'הקובץ המקומי':'החיפוש במכשיר'} מ־${day(latest(reported))}</strong><br><small>${checkStatus()}</small></p>
 <div class="callout">${prefs.pauseDaily?'הבדיקות האוטומטיות כבויות. אפשר לרענן ידנית או להפעיל מחדש בהגדרות.':'בפתיחה הראשונה בכל יום לפי שעון ישראל נבדק אם התפרסמו נתונים חדשים. אחרי פתיחה ללא חיבור, הבדיקה תתבצע כשהרשת תחזור.'}</div>
 ${prefs.pauseDaily?button('menu','הגדרות רענון','soft','settings'):check('auto','בדיקה נוספת כל ארבע שעות כשהאתר פתוח',prefs.auto)}
 ${button('about','מקורות וטעינה מקובץ','linkbtn')}</div>
 <div class="toolstrip"><strong>היסטוריה במכשיר</strong>${check('chgfilter','רק מועדפים',eventFilter)}</div>
 ${events||empty('bell','טרם נצפו שינויים'+(eventFilter?' במועדפים':''),'כשיתפרסמו נתונים חדשים, כאן יופיעו מקומות שהתפנו, כיתות שהתמלאו ומעונות שנוספו.') }</details>`
}
function logChanges(changes){
 if(!changes.length)return
 historyList.unshift({at:Date.now(),changes});historyList=historyList.slice(0,10);save('history',historyList)
}
function checkStatus(){
 const info=lastCheck?'בדיקה מוצלחת אחרונה מול המקור ב־'+when(lastCheck):'טרם הושלמה בדיקה מול המקור במכשיר'
 return '<span class="lastcheck">'+(manualCheck?'בודקים את המקור… ':lastFailed?'הבדיקה האחרונה נכשלה. הנתונים הקודמים נשמרו. ':'')+info+'</span>'
}
function refreshControls(){
 const waiting=manualCheck
 for(const b of $$('[data-a="refresh"]')){b.disabled=waiting||!ready;b.classList.toggle('busy',waiting);b.setAttribute('aria-busy',String(waiting))}
 for(const s of $$('.deviceCheck'))s.textContent=manualCheck?'בבדיקה…':lastCheck?when(lastCheck):'טרם הושלמה'
 for(const s of $$('.lastcheck'))s.outerHTML=checkStatus()
}
function snapshot(data){
 save('localFile',localFile)
 const rows=data.map(({distance,rank,free,state,...d})=>d)
 save('snapshot',rows)
}
function useRefresh(data,changes,file=false){
 const changed=JSON.stringify(reported.map(({distance,rank,free,state,...d})=>d))!==JSON.stringify(data)
 // A background check with no changes should leave the map, selection and scroll alone.
 if(!changed&&file===localFile)return
 localFile=file
 centers=data;indexCenters();snapshot(data);logChanges(changes);reconcile()
 draw(!area)
 if(currentModal==='center'&&tab==='details'&&item(selectedKey)){
  const y=mb.scrollTop;openCenter(selectedKey,tab);mb.scrollTop=y
 }
}
async function refresh(file=null,quiet=false){
 if(manualCheck||!ready)return
 manualCheck=true;refreshControls()
 if(!file&&archiveState!=='loading'&&(!quiet||archiveState==='failed'||archive&&needsDailyCheck(Date.parse(archive.checkedAt))))loadArchive(true)
 if(!quiet)toast('בודקים את פרסום הזמינות האחרון…',30000)
 try{
  const res=file||await fetch(csvUrl,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)})
  if(!file&&!res.ok)throw Error('network')
  const csv=await res.text()
  if(csv.includes('�')||csv.length>12000000)throw Error('file')
  const data=validateVacancySnapshot(reported,makeData(csv,geo,config))
  if(latest(data)>Date.now()+86400000)throw Error('future')
  const changes=vacancyChanges(reported,data)
  useRefresh(data,changes,!!file)
  if(!file){
   lastCheck=Date.now();lastFailed=0;save('lastOnlineCheck',lastCheck)
  }
  if(!quiet||changes.length)toast((changes.length?changes.length+' שינויים · ראו עדכונים':'לא נמצאו שינויים בזמינות')+' · מקור '+day(latest(data)),5700)
 }catch(e){
  if(!file){lastFailed=Date.now();window.MaonMetrics?.error('refresh')}
  const msg=e.message==='old'?'הקובץ ישן יותר.':file?'הקובץ חסר או אינו מתאים לתשפ״ז.':'הרענון לא הושלם. אפשר לנסות שוב או לטעון קובץ דרך התפריט.'
  if(!quiet||!file)toast(msg+' נשארו נתוני '+day(latest(reported)),7200)
 }finally{manualCheck=false;refreshControls()}
}
function syncFromTab(){
 const checked=read('lastOnlineCheck',0)
 if(!checked||checked<=lastCheck)return
 try{
  const data=applyLocationUpdates(validateVacancySnapshot(reported,read('snapshot',[])),geo)
  lastCheck=checked;lastFailed=0
  historyList=read('history',historyList)
  useRefresh(data,[],read('localFile',false));refreshControls()
 }catch{}
}
async function maybeRefresh(){
 if(!ready||prefs.pauseDaily||manualCheck||document.visibilityState!=='visible'||!navigator.onLine)return
 const task=async()=>{
  syncFromTab()
  if(manualCheck||prefs.pauseDaily||!checkDue(lastCheck,prefs.auto))return
  if(lastFailed&&Date.now()-lastFailed<60000)return
  await refresh(null,true)
 }
 // Only one visible tab needs to download today's CSV.
 if(navigator.locks){
  try{return await navigator.locks.request(storage+'daily',task)}catch{}
 }
 await task()
}
document.addEventListener('visibilitychange',maybeRefresh)
window.addEventListener('pageshow',maybeRefresh)
function clearPrivateViews(){
 window.MaonJourney?.clear(false)
 window.Insights?.reset()
 window.Searches?.reset()
 sessionMatch=null;scores.clear();gains.clear()
 clearQuery();opts.replaceChildren();suggested=[];cursor=-1
 dob='';radius=0;area=null;selectedKey='';stageFilter='';savedView='all'
 shared=[];shareKeys=[];picked.clear();directorySearch='';eventFilter=false
 changeFilter='';weekScope='';weekKind='';weekAge=-1;weekAll=false;weekSaved=false;weekLimit=pageSize
 if(modal.open)closeDialog()
 mb.replaceChildren();$('#other').replaceChildren()
 $('#csv').value='';$('#toast').textContent=''
 if(location.hash)history.replaceState(null,'',homeURL)
 mapView?.reset?.()
 mapView?.pick(false)
 mapView?.update({rows:[],origin:null,radius:0,age:-1,fit:true,area:false,mode:'list'})
}
function syncPersonal(){
 let profile,text
 try{
  text=localStorage.getItem(storage+profileKey)
  if(text===profileText)return false
  profile=JSON.parse(text)
 }catch{return false}
 const cleared=!profile||epoch!==(profile.epoch||0)
 const staleCenter=JSON.stringify(records[selectedKey])!==JSON.stringify(profile?.records?.[selectedKey])
 const changedPrefs=JSON.stringify(prefs)!==JSON.stringify({...defaults,...profile?.prefs})
 const changedComparison=JSON.stringify(compare)!==JSON.stringify(profile?.compare||[])
 profileText=text;epoch=profile?.epoch||0
 records=profile?.records||{};compare=profile?.compare||[]
 if(changedPrefs||cleared){
  const changedMatch=JSON.stringify(prefs.match)!==JSON.stringify(profile?.prefs?.match)
  if(changedMatch||cleared){
   const p=currentMatch()
   if(origin&&[p?.home,p?.work].some(pt=>pt&&pt[0]===origin[0]&&pt[1]===origin[1]))clearQuery()
   sessionMatch=null
  }
  if(changedMatch||prefs.recent!==profile?.prefs?.recent||JSON.stringify(prefs.recentList)!==JSON.stringify(profile?.prefs?.recentList)){
   closeSuggestions();opts.replaceChildren();suggested=[]
  }
  prefs={...defaults,...profile?.prefs};age=prefs.age;dob=''
  if(filledFilter(changeFilter)&&prefs.vacant)changeFilter=''
  mode=prefs.mode||(sizeSmall()?'list':'split')
  if(sizeSmall()&&mode==='split')mode='list'
  palette()
 }
 if(cleared){
  historyList=[];clearPrivateViews()
  if(ready){navigate('search');toast('נתוני האתר נמחקו בלשונית אחרת.')}
 }else if(ready){
  if(!modal.open||currentModal==='share'||currentModal==='picker'||currentModal==='confirm'||
     (currentModal==='center'&&(staleCenter||changedComparison||changedPrefs))||
     (changedPrefs&&['age','personal','filter','sorter','menu','profile','areas','searches','saveSearch','searchAlert','dropSearch','insights'].includes(currentModal))){
   if(modal.open){closeDialog();toast('הנתונים עודכנו בלשונית אחרת. פתחו מחדש כדי לערוך.')}
   mb.replaceChildren()
  }
  if(page==='search')$('#other').replaceChildren()
  reconcile();draw(changedPrefs)
 }
 return true
}
function eraseProfile(){
 // Replace the whole profile in one write, including a new generation to
 // invalidate a suspended form even if the profile was previously empty.
 window.FamilyBoard?.clear()
 const alerts=window.VacancyAlerts
 const revoke=alerts?.clear()
 const empty={epoch:Math.max(Date.now(),epoch+1)}
 const retained=save(profileKey,empty)
 let ok=removeStored([...legacyKeys,'seen','history','visit48','tickets'])
 if(window.MaonMetrics)ok=window.MaonMetrics.wipe()&&ok
 if(window.Providers)ok=window.Providers.wipe()&&ok
 if(!retained)ok=removeStored([profileKey])&&ok
 profileText=retained?JSON.stringify(empty):null
 try{ok=localStorage.getItem(storage+profileKey)===profileText&&ok}catch{ok=false}
 epoch=retained?empty.epoch:0
 records={};historyList=[];compare=[];prefs={...defaults};age=-1
 clearPrivateViews()
 mode=sizeSmall()?'list':'split';palette();navigate('search')
 toast(ok&&retained?'הנתונים האישיים של הגרסה הארצית נמחקו מהדפדפן הזה.':storageProblem,ok&&retained?4300:9000)
 revoke?.then(success=>{
  if(!success)toast('ביטול ההתראות טרם הושלם. להשלמת הביטול חזרו לרשת ופתחו את מסך העדכונים.',9000)
 })
}
function deleteTracking(){
 const current=records[selectedKey],before=profileText
 if(isSaved(selectedKey))records[selectedKey]={star:true}
 else delete records[selectedKey]
 if(!persistProfile()){
  if(current&&before===profileText)records[selectedKey]=current
  toast(storageProblem,9000)
  return
 }
 const ok=removeStored(legacyKeys)

 closeDialog();mb.replaceChildren()
 if(page==='search')$('#other').replaceChildren()
 draw(false)
 if(!ok)toast(storageProblem,9000)
}
window.addEventListener('storage',e=>{
 if(ready&&e.key===storage+'lastOnlineCheck')syncFromTab()
 if(e.key===null||e.key===storage+profileKey)syncPersonal()
 if(legacyKeys.some(k=>e.key===storage+k)&&e.newValue!=null&&read(profileKey,null))removeStored(legacyKeys)
})
window.addEventListener('pageshow',syncPersonal)
window.addEventListener('focus',syncPersonal)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncPersonal()})
// A suspended tab may receive an interaction before its queued storage event.
// Don't dispatch the old form's action if syncing has removed its controls.
for(const type of ['input','change','click','submit']){
 document.addEventListener(type,e=>{
  if(!syncPersonal()||e.target.isConnected)return
  const button=e.target.closest('button[data-a]')
  e.preventDefault();e.stopImmediatePropagation()
  if(type==='click'&&button&&['fav','compare'].includes(button.dataset.a)&&item(button.dataset.v)){
   toggle(button.dataset.v,button.dataset.a)
  }
 },true)
}
setInterval(maybeRefresh,300000)
function online(){$('#network').hidden=navigator.onLine;if(navigator.onLine){lastFailed=0;maybeRefresh()}}
window.addEventListener('online',online);window.addEventListener('offline',online)
// The static footer is also the source for the menu. All destinations
// remain discoverable before the data loads and without JavaScript.
function menuLinks(selector){
 return $$('.guideBar '+selector+' a').map(a=>{
  const label=h(a.dataset.label||a.textContent)
  const glyph=a.dataset.icon
  const content=glyph?'<span class="menuGlyph">'+icon(glyph)+'</span><span>'+label+'</span>'+icon('left'):label
  return link(a.getAttribute('href'),content,glyph?'directoryJump':'infoJump')
 }).join('')
}
function menu(section){
 dialog('menu','תפריט',`<div class="stack siteMenu">
 <section><h3 id="directoryTitle">מעונות ומדריכים</h3>
 <nav class="menuDirectory" aria-labelledby="directoryTitle">${menuLinks('.directoryLinks')}</nav></section>
 <section><h3 id="helpTitle">מידע ועזרה</h3>
 <nav class="menuInfo" aria-labelledby="helpTitle">${menuLinks('.guideLinks')}</nav></section>
 <h3 id="preferencesTitle" tabindex="-1">הגדרות ומידע</h3>
 <div class="wrap">${button('searches',icon('search')+'החיפושים שלי','soft')}${button('quick-tour',icon('book')+'היכרות קצרה עם האתר','soft')}</div>
 <label>תצוגה<select data-change="theme">${options([['system','לפי המכשיר'],['light','מצב בהיר'],['dark','מצב כהה']],prefs.theme)}</select></label>
 ${button('profile',icon('spark')+'התאמה אישית','soft')}
 <div class="box">${check('rememberAddresses','לזכור את חמש הכתובות האחרונות במכשיר',prefs.recent)}
 <small>נשמרות רק כתובות שנבחרו מההצעות. כיבוי מוחק אותן. השמירה של כתובות הבית והעבודה בהעדפות נפרדת.</small></div>
 ${window.MaonMetrics?`<div class="box"><label class="check"><input type="checkbox" data-change="usageMetrics" aria-describedby="metricsHelp" ${window.MaonMetrics.enabled()?'checked':''} ${window.MaonMetrics.blocked()?'disabled':''}>שיתוף נתוני שימוש לשיפור האתר</label>
 <small id="metricsHelp">${window.MaonMetrics.blocked()?'המדידה מושבתת בדפדפן או בכתובת הזאת.':'רק באישורכם נספור ביקורים בעזרת מזהה אקראי שמתחלף מדי חודש. בחירת יישוב, צפייה במעון וסוגי תקלות נספרים בנפרד, בלי המזהה. ניתן לכבות בכל עת.'} ${link('info.html#privacy','פרטיות')}</small></div>`:''}
 ${check('daily','בדיקה יומית אוטומטית במכשיר',!prefs.pauseDaily)}
 <small>הבדיקה מורידה את קובץ המעונות מהסדנא לידע ציבורי. אפשר לכבות אותה ולרענן ידנית בכל עת.</small>
 ${button('pick',icon('pin')+'בחירת נקודה במפה','soft')}
 ${button('about',icon('info')+'מקורות, תאריך עדכון וייבוא קובץ','soft')}
 ${button('goto',icon('bell')+'התראות ושינויים בזמינות','soft','updates')}
 ${button('import-south','ייבוא מגרסת הדרום','soft')}
 <small>המועדפים וההעדפות נשמרים בדפדפן הזה.</small>
 <p id="offlineStatus" role="status"></p>
 ${button('wipe','מחיקת הנתונים האישיים במכשיר','danger')}
 <small>מעון קרוב · גרסה ${h(document.querySelector('meta[name="maon-build"]').content)} · תשפ״ז · ${link('https://github.com/fyod20-bit/Daycare-South','קוד המקור')}</small></div>`,'navigationMenu')
 if(section==='settings'){
  const heading=$('#preferencesTitle')
  heading.scrollIntoView({block:'start'})
  focusOn(heading)
 }
}
function about(){
 dialog('about','מקורות ועדכונים',`<div class="stack"><div class="box">בדיקת האתר האחרונה · ${archiveChecked()}<br>נתוני החיפוש במכשיר מ־${day(latest(reported))}<br><small>${checkStatus()}</small>
 <div class="wrap">${link(csvUrl,'הורדת CSV','soft')+button('import','טעינת CSV','soft')}</div></div></div>
 ${$('#aboutText').innerHTML}<p>הצעת קבוצת הגיל היא אומדן ליום 1.9.2026. היא אינה קובעת זכאות. ${link('https://www.gov.il/he/pages/tashpav-qa','מידע להורים')}</p>
 `)
 $('#vdate').textContent=day(latest(reported))
}
function changeAge(i){age=prefs.age=i;remember();draw(!area)}
function showPoint(d){
 const keep=visible.includes(d)
 if(!keep){changeFilter='';prefs.reportOnly=false;prefs.category=prefs.frame=prefs.owner=prefs.program=prefs.license=prefs.scope='';prefs.source='';prefs.vacant=false;area=null;keyword='';query.value=originLabel;radius=0}
 navigate('map');requestAnimationFrame(()=>{mapView?.focus(d);if(!keep)toast('הסינון הורחב כדי להציג את המעון שנבחר')})
}
const actions={
 category:v=>changeCategory(v),
 'only-private':()=>toggleFlag('private'),
 'only-reported':()=>toggleFlag('reported'),
 ...window.Community?.actions,
 ...window.Searches?.actions,
 ...window.SearchComfort?.actions,
 insights:()=>dialog('insights','מה חדש מאז הביקור האחרון',Insights.panel(personalNews())),
 ...window.AlertControls?.actions,
 ...window.SavedAlerts?.actions,
 'import-south':()=>window.SouthTransfer?.open(),
 home:()=>navigate('search'),goto:navigate,mode:changeMode,top:()=>{window.scrollTo(0,0);query.focus()},close:dismissDialog,
 'skip-main':()=>pageHeading()?.focus(),
 'skip-results':()=>($('#rows .card .name')||$('#rows')).focus(),
 gps:locate,pick:()=>{navigate('map');mapView?.pick(true)},
 suggest:v=>choose(suggested[+v]),clear:()=>{clearQuery();radius=0;draw(!area);query.focus()},reset:()=>{closeDialog();reset()},
 areas:openAreas,
 'remove-area':id=>{
  prefs.scope=areaIndex.pack(areaIndex.keys(prefs.scope).filter(k=>k!==id))
  area=null;remember();draw()
 },
 profile:editProfile,sorter,agepicker,town:setTown,filter:showFilters,personal,more:showMore,here:()=>{closeDialog();locate()},
 findaddress:()=>{closeDialog();if(page!=='search')navigate('search');window.scrollTo(0,0);query.focus()},
 setage:v=>{closeDialog();dob='';changeAge(+v)},
 chooseOrder:v=>{prefs.order=v;closeDialog();remember();draw(false)},
 'week-older':()=>{weekAll=true;weekLimit=pageSize;drawOther();$('[data-change=week-period]').focus()},
 'week-kind':v=>{weekKind=v;weekLimit=pageSize;drawOther()},
 'week-more':()=>{weekLimit+=pageSize;drawOther();focusOn($$('.weekRows a')[weekLimit-pageSize])},
 'week-search':()=>{
  changeFilter='';dob='';age=prefs.age=weekAge
  Object.assign(prefs,{category:'',reportOnly:false,frame:'',owner:'',program:'',license:'',source:'',order:'free',vacant:true})
  setScope(areaIndex.pack(areaIndex.keys(weekScope)),true)
 },
 'week-retry':()=>loadArchive(true),
 'apply-filters':()=>{changeFilter=$('#changeFilter').value;if(filledFilter(changeFilter))prefs.vacant=false;radius=+$('#radius').value;if(JSON.stringify(prefs.scope)!==JSON.stringify($('#scope').selection))countTowns($('#scope').selection);prefs.scope=areaIndex.pack(areaIndex.keys($('#scope').selection));prefs.category=$('#categorySelect').value;prefs.reportOnly=$('#reportSelect').checked;prefs.frame=$('#frameSelect').value;normalizeFilters();prefs.owner=$('#owner').value;prefs.program=$('#program').value;prefs.license=$('#license').value;prefs.order=$('#order').value;prefs.source=$('#source').value;area=null;closeDialog();remember();draw()},
 'apply-age':()=>{dob=$('#birth').value;const x=ageForDOB(dob);if(x.age===-1)return;closeDialog();changeAge(x.age);toast(x.message,6000)},
 'clear-age':()=>{dob='';closeDialog();changeAge(-1)},
 'remove-filter':v=>{if(v==='change')changeFilter='';else if(v==='radius')radius=0;else if(v==='area')area=null;else if(v==='keyword'){keyword='';query.value=originLabel}else prefs[v]=v==='order'?'auto':v==='reportOnly'?false:'';remember();draw(!area)},
 fav:k=>toggle(k,'fav'),compare:k=>toggle(k,'compare'),review:k=>openCenter(k,'evidence'),open:k=>openCenter(k),track:k=>openCenter(k,'track'),
 tab:t=>openCenter(selectedKey,t),locate:k=>showPoint(item(k)),
 'remove-notes':()=>dialog('confirm','מחיקת המעקב',`<p>למחוק את ההערות, הסטטוס ורשימת הבדיקה של ${h(item(selectedKey).name)}? סימון המועדף יישמר.</p><div class="actionline">${button('delete-track','מחיקה','danger')+button('track','ביטול','soft',selectedKey)}</div>`),
 'delete-track':deleteTracking,
 'saved-view':v=>{savedView=v;stageFilter='';drawOther()},
 'add-pick':()=>picker(), 'use-picked':()=>{const keys=[...picked];if(!keys.length)return toast('בחרו לפחות מעון אחד');comparisonFrom(keys)},
 'clear-compare':()=>comparisonFrom([]),
 'compare-saved':()=>comparisonFrom(centers.filter(d=>isSaved(key(d))).map(key)),
 'compare-list':()=>comparisonFrom(shared.filter(item)),
 'save-list':()=>{shared.filter(item).forEach(k=>updateRec(k,{star:true}));navigate('saved');toast('המעונות נוספו למועדפים במכשיר זה')},
 share:()=>sharing(),'share-one':v=>sharing([v],true),'share-list':()=>sharing(shared),'share-saved':()=>sharing(centers.filter(d=>isSaved(key(d))).map(key)),'share-compare':()=>sharing(compare),
 copy:()=>shareAction(false),send:()=>shareAction(true),
 menu,about,refresh:()=>refresh(),import:()=>$('#csv').click(),
 wipe:()=>dialog('confirm','מחיקת נתוני הגרסה הארצית','<p>למחוק את המועדפים, ההשוואה, המעקב וההעדפות מהגרסה הארצית בדפדפן הזה? גם מפתחות הגישה המקומיים לניהול כרטיסים ולפניות פרטיות יימחקו. למחיקת פנייה מהשירות פתחו תחילה את ״הפניות שלי״ בעמוד המידע. כדי לבטל הרשאה ולמחוק תמונות מהשירות, עשו זאת בכרטיס לפני מחיקת נתוני הדפדפן. גם ההתראות יופסקו והמינוי בשירות ההתראות יבוטל. אם אין חיבור, נשמור מזהה זמני להשלמת הביטול. ההגדרות יחזרו לברירת המחדל, כולל הבדיקה היומית. סגרו לשוניות של גרסאות ישנות. הפעולה אינה מוחקת עותקים ששיתפתם או נתונים בדפדפנים אחרים. אי אפשר לבטל אותה.</p><div class="actionline">'+button('erase','מחיקה','danger')+button('menu','ביטול','soft','settings')+'</div>'),
 erase:eraseProfile
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]')
 if(b){if(b.disabled||!ready&&!['close','share','send','copy'].includes(b.dataset.a))return
  if(b.dataset.a!=='suggest')closeSuggestions()
  actions[b.dataset.a]?.(b.dataset.v)
 }else if(!e.target.closest('a,button,select,input,textarea,label,details')){
  const el=e.target.closest('article[data-k]');if(el)openCenter(el.dataset.k)
 }
})
$('#vacant').onchange=e=>{prefs.vacant=e.target.checked;if(prefs.vacant)allowReports();if(prefs.vacant&&filledFilter(changeFilter))changeFilter='';remember();draw(!area)}

$('#csv').onchange=e=>{const f=e.target.files[0];if(f){closeDialog();refresh(f)}e.target.value=''}
document.addEventListener('input',e=>{
 const input=e.target,type=input.dataset.rec
 if(currentModal==='center'&&type){
  if(!updateRec(selectedKey,{[type]:type==='stage'?+input.value:input.value}))return
  if(type==='visit'||type==='visitTime')$('#calendarLink').innerHTML=calendarButton(item(selectedKey),entry(selectedKey))
  if(page!=='search')drawOther()
 }
})
document.addEventListener('change',async e=>{
 const el=e.target,t=el.dataset.change,v=el.dataset.v,checked=el.checked
 if(currentModal==='center'&&['opens','closes','orientation','shelterStatus'].includes(el.dataset.rec))draw(false)
 if(!t)return
 if(t==='status'){stageFilter=el.value;drawOther()}
 if(t==='visit'){
  const checks=$$('[data-change="visit"]:checked').map(b=>+b.dataset.v)
  if(!updateRec(selectedKey,{checks}))return
  $('#progress').textContent=checks.length+' / '+questions.length
  if(page!=='search')drawOther()
 }
 if(t==='select'){
  if(checked&&picked.size>=4){el.checked=false;return toast('אפשר לבחור עד ארבעה מעונות')}
  if(checked)picked.add(v);else picked.delete(v)
  $('[data-a="use-picked"]').textContent='השוואה ('+picked.size+'/4)'

 }
 if(t==='share'){
  shareKeys=$$('.picker input:checked').map(b=>b.dataset.v);$('#url').value=shareKeys.length?sharedLink(shareKeys):''
  for(const b of $$('[data-a="copy"],[data-a="send"]'))b.disabled=!shareKeys.length
 }
 if(t==='rememberAddresses'){
  prefs.recent=checked
  if(!checked){delete prefs.recentList;closeSuggestions();opts.replaceChildren();suggested=[]}
  remember()
 }
 if(t==='theme'){prefs.theme=el.value;remember();palette()}
 if(t==='week-period'||t==='week-age'||t==='week-saved'){
  if(t==='week-period')weekAll=el.value==='all'
  if(t==='week-age')weekAge=+el.value
  if(t==='week-saved')weekSaved=checked
  weekLimit=pageSize;drawOther()
 }
 if(t==='chgfilter'){eventFilter=checked;drawOther()}
 if(t==='usageMetrics'){
  el.checked=window.MaonMetrics?.set(checked)===true
  toast(el.checked?'שיתוף נתוני השימוש הופעל':checked?'לא ניתן להפעיל מדידה בדפדפן הזה':'שיתוף נתוני השימוש הופסק')
 }
 if(t==='daily'){
  prefs.pauseDaily=!checked
  if(!checked)prefs.auto=false
  remember()
  if(checked)maybeRefresh()
  if(page==='updates')drawOther()
  toast(checked?'הבדיקה היומית פעילה':'הבדיקות האוטומטיות כובו. אפשר לרענן ידנית.')
 }
 if(t==='auto'){prefs.auto=checked;remember();if(checked)maybeRefresh()}
})
function reconcile(){
 if(listingFailed)return // Avoid persisting removals when an optional file is unavailable.
 compare=compare.filter(item).slice(0,4)
 prefs.scope=areaIndex.pack(areaIndex.keys(prefs.scope))
 if(prefs.owner&&!owners.includes(prefs.owner))prefs.owner=''
}
async function asset(n){
 const dynamic=n==='snapshot'||n==='timeline'
 const r=await fetch(n+'.json?ui=5.8.2',dynamic?{cache:'no-store',signal:globalThis.AbortSignal?.timeout?.(25000)}:{})
 if(!r.ok)throw Error(n)
 return r.json()
}
function setPublicSnapshot(data){
 publicSnapshot=data
 const groups=new Map()
 for(const d of data){
  if(!groups.has(d.city))groups.set(d.city,{name:d.city,rows:[],variants:new Set((townVariants[d.city]||[]).map(norm))})
  groups.get(d.city).rows.push(d)
 }
 for(const [raw,t] of Object.entries(geo?.aliases||{}))groups.get(t)?.variants.add(norm(raw))
 publishedAreas=DaycareAreas.build([...groups.values()].sort((a,b)=>abc(a.name,b.name)),regions.byTown,norm,abc,popular)
 weekScope=publishedAreas.pack(publishedAreas.keys(weekScope))
 publishedCenters.clear()
 for(const d of data)publishedCenters.add(key(d))
 for(const d of newListings)publishedCenters.add(key(d))
 if(ready)Searches.queue()
}
// Load independently so a missing or slow history never blocks the main search.
async function loadArchive(reload=false){
 archiveState='loading'
 try{
  const [next,data]=await Promise.all([asset('timeline'),reload?asset('snapshot'):null])
  if(!Timeline.valid(next)||Date.parse(next.checkedAt)>Date.now()+3600000||
     archive&&next.checkedAt<archive.checkedAt)throw Error('timeline')
  if(data)setPublicSnapshot(validateVacancySnapshot(publicSnapshot,data))
  archive=next;archiveState='ready'
 }catch{archiveState='failed';window.MaonMetrics?.error('history')}
 if(!ready)return
 // The feed can correct the counts without changing its report date.
 const sameDate=latest(publicSnapshot)===latest(reported)
 if(archive&&reported!==publicSnapshot&&(!localFile||pendingSnapshot===reported)&&(!sameDate||lastCheck<=Date.parse(archive.checkedAt))){
  try{
   validateVacancySnapshot(reported,publicSnapshot)
   useRefresh(publicSnapshot,vacancyChanges(reported,publicSnapshot))
  }catch{/* A newer or more complete local check wins. */}
 }
 pendingSnapshot=null
 draw(false)
 if(currentModal==='center'&&tab==='details'&&item(selectedKey)&&$('#centerHistory'))$('#centerHistory').innerHTML=centerHistory(item(selectedKey))
 if(currentModal==='filter'&&$('#changeFilter')){
  $('#changeFilter').disabled=!archive
  $('#changeHint').textContent=filterHint($('#changeFilter').value)
 }
}


function group(ds){
 const town=ds.some(d=>d.level==='town')
 const tip=town?'<p class="help">חלק מהסימונים מציינים מרכז יישוב בלבד. בדקו את המיקום מול המסגרת.</p>':''
 const search=ds.length>20?'<label>חיפוש בקבוצה לפי שם, מפעיל או סמל<input type="search" id="clusterQuery" autocomplete="off"></label><p class="help" id="clusterCount" role="status"></p>':''
 const label=d=>d.kind==='family'?'סמל משפחתון '+d.symbol:d.kind?'סמל מוסד '+d.moe:'סמל '+(d.id||'לא אומת')
 const rows=matches=>matches.map(d=>button('open','<span><strong>'+h(d.name)+'</strong><small>'+h(MaonCategories.label(d))+' · '+h(addr(d))+' · '+h(label(d))+'</small><small>'+h(approx(d))+'</small></span><b class="'+(d.free?'':'none')+'">'+placeLabel(d)+'</b>'+icon('left'),'townRow',key(d))).join('')
 dialog('group',countLabel(ds.length)+' באזור הזה',tip+search+'<div class="groupResults">'+rows(ds)+'</div>')
 if(search)$('#clusterQuery').oninput=e=>{
  const parts=terms(e.target.value),found=ds.filter(d=>matches(d,parts))
  $('#clusterCount').textContent=found.length?countLabel(found.length):'לא נמצאו מסגרות בקבוצה הזו'
  $('.groupResults').innerHTML=rows(found)
 }
}
function buildMap(){
 if(mapView||!ready)return
 try{
  mapView=initMapView(null,{group,searches:()=>Searches.open(),open:d=>openCenter(key(d)),setPoint:p=>{
   setOrigin(p,'נקודה במפה','');toast('נקודת המוצא עודכנה')
   if($('#journey details[open]'))requestAnimationFrame(()=>requestAnimationFrame(()=>$('#journey summary')?.scrollIntoView({block:'center'})))
  },
  area:b=>{area=b;draw(!b);toast(b?countLabel(visible.length)+' באזור שנבחר':'סינון המפה בוטל')}})
 }catch(e){window.MaonMetrics?.error('map');console.error(e);toast('המפה לא נטענה. ניתן להמשיך ברשימה.')}
}
window.addEventListener('provider-status',()=>{if(ready&&page==='search')draw(false)})
async function init(){
 loadArchive()
 const guideData=asset('guides-data').catch(()=>({}))
 const edits=window.MaonGuide?.updates()
 const extended=Promise.all([asset('listings'),asset('sources')]).catch(()=>null)
 const [data,g,n,c,f,reg,extraData,south,places]=await Promise.all(['snapshot','towns','../notes','../fixes','../facts','registry','branches','supplement','regions'].map(asset))
 const found=await extended
 if(found){
  newListings=found[0].map(d=>({...d,office:ListingContact.lookup(d,found[1].contacts),municipal:d.moe?found[1].municipal?.[d.city]:null,available:null,total:null,supplemental:true}))
  extraSources=found[1]
  Object.assign(places.byTown,extraSources.byTown)
 }else listingFailed=true
 regions=places
 supplemental=south.concat(newListings)
 registry=reg;extension=extraData
 n.networks=n.networks||[]
 for(const network of extension.networks){
  const same=n.networks.find(o=>o.name===network.name)
  if(same)same.ids=[...new Set([...same.ids,...network.ids])]
  else n.networks.push(network)
 }
 geo=g;notes=n;config=c;facts=f
 const saved=read('snapshot',null)
 centers=data
 setPublicSnapshot(data)
 if(saved?.length){
  try{
   if(latest(saved)>latest(data)||latest(saved)===latest(data)&&lastCheck&&(!archive||lastCheck>Date.parse(archive.checkedAt))){
    centers=applyLocationUpdates(validateVacancySnapshot(data,saved),geo)
    localFile=read('localFile',false)
    if(!archive)pendingSnapshot=centers
   }
   else{validateVacancySnapshot(saved,data);logChanges(vacancyChanges(saved,data))}
  }catch{lastCheck=0}
 }
 const profiles=await guideData
 window.MaonGuide?.load(profiles)
 snapshot(centers)
 indexCenters();reconcile()
 if(sizeSmall()&&mode==='split')mode='list'
 ready=true;$('#refresh').disabled=false
 edits?.then(list=>{
  if(!list.length)return
  MaonGuide.merge(profiles,list)
  for(const d of centers){
   const section=MaonGuide.get(d)
   if(section?.edit?.fields.category)MaonCategories.apply(d,section.edit.fields.category)
  }
  centers=centers.map(d=>MaonGuide.correct(d))
  draw()
  if(modal.open&&currentModal==='center'&&tab==='details'){
   const el=mb.querySelector('[data-guide]'),section=profiles[selectedKey]
   if(el&&section?.edit){
    const savedScroll=mb.scrollTop
    openCenter(selectedKey,tab)
    mb.scrollTop=savedScroll
   }
  }
 }).catch(()=>{})
 window.FamilyBoard?.init({
  api:'https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4',
  getCenters:()=>localFile?withSupplement(publicSnapshot):centers,
  local:entry,open:k=>item(k)?openCenter(k):toast('המעון אינו בקובץ הנוכחי'),notice:toast,
  home:homeURL,calendar,changed:()=>{if(page==='family')drawOther()}
 })
 window.AlertControls?.init()
 Searches.init()
 window.SavedAlerts?.queue()
 if(currentMatch()&&prefs.order==='match'&&!location.hash)matchOrigin()
 window.MaonJourney?.init({
  points:()=>{
   const p=currentMatch()
   return {home:p?.home,work:p?.work,homeApprox:p?.homeApprox,workApprox:p?.workApprox,origin,originApprox:!!originHint}
  },
  caution:d=>extra(d).caution,
  changed:()=>{
   area=null
   if(window.MaonJourney.geometry())radius=0
   draw()
  },
  profile:editProfile,
  pick:()=>{navigate('map');mapView?.pick(true)}
 })
 if(location.hash)hashPage();else draw()
 online()
}
init().catch(e=>{window.MaonMetrics?.error('load');console.error(e);$('#count').textContent='טעינת הנתונים נכשלה';$('#rows').innerHTML='<div class="empty"><p>נדרש חיבור לאינטרנט בפתיחה הראשונה.</p><a href="./">טעינה מחדש</a></div>'})

matchMedia('(max-width: 800px)').addEventListener('change',e=>{
 if(!ready)return
 if(e.matches&&mode==='split')mode='list'
 else if(!e.matches&&mode==='list'&&(!prefs.mode||prefs.mode==='split'))mode='split'
 draw(false);requestAnimationFrame(()=>mapView?.resize())
})
function past(){document.body.classList.toggle('past',window.scrollY>260)};window.addEventListener('scroll',past,{passive:true});past()
