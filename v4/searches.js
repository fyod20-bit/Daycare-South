'use strict'

// The saved filter stays on this device. A push registration contains only
// the resolved union of center IDs and age masks, never a name or location.
window.Searches=(()=>{
 const api=window.VacancyAlerts
 const list=()=>Array.isArray(prefs.searches)?prefs.searches:[]
 const recent=()=>Array.isArray(prefs.recentFilters)?prefs.recentFilters:[]
 const get=id=>list().find(q=>q.id===id)
 const state=()=>api?.state()||{searchIds:[],regions:[],watches:[]}
 const active=id=>state().searchIds.includes(id)
 const any=()=>!!(list().length||recent().length)
 let updating=false,delayed=false,pendingTimer,problem='',lastFilter='',draft
 function current(){
  return {category:prefs.category,reportOnly:prefs.reportOnly,frame:prefs.frame,scope:prefs.scope,age,vacant:prefs.vacant,owner:prefs.owner,program:prefs.program,license:prefs.license,
   source:prefs.source,order:prefs.order,change:changeFilter,keyword,area:area&&area.slice(),
   origin:origin&&origin.slice(),originLabel,originHint,radius:origin?radius:0}
 }
 function scopeReady(scope){
  if(!scope)return true
  if(typeof scope==='string')return areaIndex.keys(scope).length>0
  // Legacy subdistricts expand to multiple towns through the area index.
  return Array.isArray(scope)&&scope.length>0&&scope.every(id=>areaIndex.keys([id]).length)
 }
 function short(q){
  const label=!scopeReady(q.scope)?'האזור השמור אינו זמין כרגע':q.scope?areaIndex.title(q.scope,true):q.area?'אזור המפה':q.radius?'לפי מרחק':'כל הארץ'
  return [label,q.category?categoryNames[q.category]:'',q.reportOnly?'עם דיווח זמינות':'',q.frame?frameNames[q.frame]:"",ages[q.age]||'כל הגילים',q.radius?'עד '+q.radius+' ק״מ':'',q.vacant?'רק פנויים':'',q.owner,q.program,q.license,
   q.source?sources.find(([k])=>k===q.source)?.[1]:'',q.change?changeChoices.find(([k])=>k===q.change)?.[1]:'',
   q.keyword,q.origin?q.originLabel:'',q.area&&q.scope?'אזור המפה':''].filter(Boolean).join(' · ')
 }
 function track(){
  const counter=$('#savedSearches span')
  if(counter)counter.textContent='החיפושים שלי'+(list().length?' ('+list().length+')':'')
  // Recent shortcuts never store typed queries, map coordinates or origins.
  const {category,reportOnly,frame,scope,age:a,vacant,owner,program,license,source,change}=current()
  const q={category,reportOnly,frame,scope,age:a,vacant,owner,program,license,source,change}
  const sig=JSON.stringify(q)
  if(lastFilter===sig)return
  lastFilter=sig
  if(!category&&!reportOnly&&!frame&&!scope&&!owner&&!program&&!license&&!source&&!change&&a===-1&&!vacant)return
  if(JSON.stringify(recent()[0])===sig)return
  prefs.recentFilters=[q,...recent().filter(x=>JSON.stringify(x)!==sig)].slice(0,5)
  remember()
 }
 function reset(){
  lastFilter='';problem='';draft=null;delayed=false;clearTimeout(pendingTimer)
 }
 function allowed(q,index){
  if(!q.scope)return null
  const ids=typeof q.scope==='string'?['t:'+q.scope]:q.scope
  if(!Array.isArray(ids)||!ids.length)return new Set()
  // A scope can include a town with only family-care listings. Intersect
  // the requested union with this index, never expand an empty result.
  return index.cities(q.scope)||new Set()
 }
 function searchFields(d){
  const label=MaonCategories.single[MaonCategories.id(d)]+(privateFlag(d)?' פרטי':'')
  return [d.city,d.name,d.addr,d.office?.address,d.office?.phone,d.id,d.moe,d.owner,d.note,d.symbol,...(d.alsoMoe||[]),label].map(norm).join(' ')
 }
 function predicate(q,index){
  const cities=allowed(q,index),point=q.origin&&validPoint(q.origin)?L.latLng(q.origin):null
  const parts=terms(q.keyword||''),box=q.area
  return d=>{
   if(!matchesFilters(d,q))return false
   if(cities&&!cities.has(d.city)||q.owner&&d.owner!==q.owner||q.program&&d.program!==q.program||q.license&&d.license!==q.license)return false
   if(q.radius&&(!point||!d.pos||point.distanceTo(d.pos)>q.radius*1000))return false
   if(box&&(!d.pos||d.pos[0]<box[0]||d.pos[1]<box[1]||d.pos[0]>box[2]||d.pos[1]>box[3]))return false
   if(parts.length){
    const fields=searchFields(d)
    if(!parts.every(p=>fields.includes(p)))return false
   }
   return hasSource(d,q.source)
  }
 }
 // Never restrict the watch list to currently vacant rooms or recent changes.
 function plan(items,rows=publicSnapshot,index=publishedAreas){
  const pairs=new Map()
  for(const q of items){
   if(![-1,0,1,2].includes(q.age))continue
   const accepts=predicate(q,index),mask=q.age===-1?7:1<<q.age
   for(const d of rows){
    if(d.supplemental||!d.available||!accepts(d))continue
    const id=key(d)
    pairs.set(id,(pairs.get(id)||0)|mask)
   }
  }
  return [...pairs].sort((a,b)=>Number(a[0])-Number(b[0]))
 }
 function apply(q){
  if(!q)return
  if(!scopeReady(q.scope))return toast('חלק מהאזורים השמורים אינם זמינים כרגע. נסו לרענן את האתר.')
  if(q.origin&&!validPoint(q.origin)||q.radius&&!q.origin)return toast('נקודת המוצא אינה זמינה. בחרו אותה שוב.')
  closeDialog();clearQuery();dob=''
  for(const k of ['category','reportOnly','frame','scope','age','vacant','owner','program','license','source','order'])prefs[k]=q[k]??defaults[k]
  age=prefs.age
  changeFilter=q.change||'';keyword=q.keyword||'';area=q.area||null
  origin=q.origin||null;originLabel=q.originLabel||'';originHint=q.originHint||'';radius=q.radius||0
  query.value=keyword||originLabel
  remember()
  if(page!=='search')navigate('search')
  else{
   draw(true)
   if(mode==='map')showMap()
   else if(mode==='split')requestAnimationFrame(()=>SearchComfort.scrollResults())
   else window.scrollTo(0,0)
  }
  focusOn($('#count'))
 }
 function open(){
  const s=state()
  const rows=list().map(q=>{
   const on=s.searchIds.includes(q.id),label=on?(s.enabled?'התראות פעילות':'חידוש התראות'):'הפעלת התראות'
   const noFeed=!on&&(noReport(q)||['contact','supplement'].includes(q.source))
   return `<article class="savedQuery">
    ${button('run-search',icon('pin')+'<span><strong>'+h(q.name)+'</strong><small>'+h(short(q))+'</small></span>'+icon('left'),'runQuery',q.id)}
    <div class="sqBtns">${noFeed?'<small>למסגרות אלו אין דיווח זמינות להתראות.</small>':button('search-alert',icon('bell')+label,'soft'+(on&&s.enabled?' on':''),q.id)}
    ${button('edit-search','עריכה','linkbtn',q.id,'עריכת '+q.name)}${button('drop-search','מחיקה','linkbtn',q.id,'מחיקת '+q.name)}</div>
   </article>`
  }).join('')
  dialog('searches','החיפושים שלי',`<div class="stack myQueries">
   <div class="newQuery"><strong>החיפוש הנוכחי</strong><small>${h(short(current()))}</small>
   ${button('save-search',icon('plus')+'שמירת החיפוש הנוכחי','primary')}</div>
   ${rows||'<p>שמרו חיפוש בשם כמו ״ליד הבית״ או ״ליד העבודה״ כדי לחזור אליו בלחיצה ולהגדיר התראות.</p>'}
   ${problem?'<p role="status">'+h(problem)+'</p>':''}
   ${button('insights',icon('clock')+'מה חדש מאז הביקור האחרון?','soft')}
   ${recent().length?`<div class="recentHead"><strong>סינונים אחרונים</strong>${button('clear-recent-filters','ניקוי','linkbtn')}</div>
    ${recent().map((q,i)=>button('run-recent',icon('clock')+h(short(q)),'recentQuery',i)).join('')}`:''}
   </div>`)
 }
 function edit(id){
  const prior=get(id)
  draft=current()
  const locationChoice=draft.origin||draft.area
  const replace=prior&&!active(id)
  dialog('saveSearch',prior?'עריכת חיפוש':'שמירת חיפוש',`<div class="stack myQueries">
   <label>שם החיפוש<input id="queryName" type="text" maxlength="48" autocomplete="off" placeholder="למשל, ליד הבית" value="${h(prior?.name||'')}"></label>
   ${prior?'<small>'+h(short(prior))+'</small>':''}
   ${replace?'<label class="check"><input type="checkbox" id="replaceQuery">להחליף את הסינון השמור בחיפוש הנוכחי</label>':''}
   ${prior&&!replace?'<p>כדי להחליף את המסננים, כבו קודם את ההתראות של החיפוש.</p>':''}
   <div id="newQueryData" ${prior?'hidden':''}><small>${h(short(draft))}</small>
    ${locationChoice?'<label class="check"><input type="checkbox" id="storePoint">לשמור במכשיר גם את נקודת המוצא או גבולות המפה שבחיפוש</label>':''}</div>
   <small>השם והמסננים נשמרים בדפדפן הזה בלבד. הפעלת התראות נעשית בנפרד.</small>
   <div role="status" id="sqStatus"></div>
   <div class="sqBtns">${button('save-query','שמירה','primary',id)}${button('searches','ביטול','soft')}</div></div>`)
  const replaceBox=$('#replaceQuery')
  if(replaceBox)replaceBox.onchange=()=>{$('#newQueryData').hidden=!replaceBox.checked}
  $('#queryName').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();storeQuery(id)}}
  focusOn($('#queryName'))
 }
 function storeQuery(id){
  if(!draft||syncPersonal()||currentModal!=='saveSearch')return
  const name=$('#queryName').value.trim(),status=$('#sqStatus')
  if(!name){status.textContent='בחרו שם לחיפוש.';return}
  if(list().some(q=>q.id!==id&&q.name===name)){status.textContent='כבר שמרתם חיפוש בשם הזה. בחרו שם אחר.';return}
  const prior=get(id),replace=!prior||$('#replaceQuery')?.checked
  if(prior&&replace&&active(id))return open()
  if(replace&&$('#storePoint')&&!$('#storePoint').checked){
   status.textContent='כדי לשמור את החיפוש הזה צריך לאשר שמירת מיקום במכשיר. אפשר גם לחזור לחיפוש ולהסיר את המיקום.';return
  }
  const next={...(replace?draft:prior),id:prior?.id||crypto.randomUUID(),name}
  const old=list()
  prefs.searches=prior?old.map(q=>q.id===id?next:q):[next,...old]
  if(!remember()){prefs.searches=old;status.textContent='לא ניתן לשמור במכשיר כרגע.';return}
  draft=null;open();draw(false);toast('החיפוש נשמר')
 }
 function manage(s){
  const n=s.searchIds?.length||0
  return `<div class="watchBulk"><small>${n?n+' חיפושים במעקב לפי אזור וגיל':'אפשר לקבל התראה גם על מעונות שלא שמרתם במועדפים.'}</small>${button('searches',icon('search')+'החיפושים שלי','soft')}</div>`
 }
 // The server holds a union for all saved searches. Replacing it on a
 // partial load could silently remove watches from unrelated searches.
 function incomplete(items){
  if(!items.length)return ''
  if(listingFailed)return 'המאגר הנוסף לא נטען במלואו. רעננו את האתר לפני עדכון ההתראות.'
  if(items.some(q=>['gallery','verified'].includes(q.source))&&window.Providers?.status()!=='ready')
   return 'ממתינים לנתוני האימות והגלריות. המעקב הקודם נשמר. נסו שוב כשהנתונים יהיו זמינים.'
  return ''
 }
 function alertDialog(id){
  const q=get(id)
  if(!q)return
  const s=state(),on=s.searchIds.includes(id),n=plan([q]).length
  const unavailable=incomplete([q])||(localFile?'כדי להפעיל מעקב יש לחזור לדיווח הארצי.':!n?'אין במאגר הארצי מעונות מדווחים שתואמים לחיפוש.':!s.supported?'התראות אינן זמינות בדפדפן הזה. ב־iPhone פתחו את האתר ממסך הבית.':s.denied?'כדי להפעיל התראות יש לאפשר אותן בהגדרות הדפדפן.':s.pendingDelete?'הביטול הקודם ממתין לאישור.':'')
  dialog('searchAlert','התראות לחיפוש',`<div class="stack myQueries"><h3>${h(q.name)}</h3>
   <small>${h(short(q))}</small>
   <div class="newQuery"><strong>${countLabel(n)} · ${ages[q.age]||'כל הגילים'}</strong>
    <p>המעקב כולל רק מעונות עם דיווח זמינות רשמי. נבדוק מדי יום אם נוספו מקומות בקבוצת הגיל שנבחרה, גם במעונות מלאים ובלי קשר לסימון הלב. סינוני ״רק פנויים״ ושינויים קודמים לא מגבילים את המעקב.</p></div>
   <small>לשירות נשלחים סמלי המעונות, קבוצות הגיל וכתובת ההתראות של המכשיר. שם החיפוש והמיקום נשארים אצלכם. הרשימה מתעדכנת בפתיחת האתר. המינוי בתוקף עד 180 יום מהסנכרון האחרון. ${link('info.html#alerts','פרטיות')}</small>
   ${unavailable?'<p>'+h(unavailable)+'</p>':''}
   <p role="status" id="sqStatus">${on&&s.enabled?'ההתראות לחיפוש הזה פעילות.':''}</p>
   ${!unavailable&&(!on||!s.enabled)?button('enable-search',icon('bell')+(on?'חידוש התראות':'הפעלת התראות לחיפוש'),'primary',id):''}
   ${on?button('disable-search','כיבוי התראות לחיפוש הזה','danger',id):''}
   ${button('searches','חזרה לחיפושים','soft')}</div>`)
 }
 function drop(id){
  const q=get(id)
  if(q)dialog('dropSearch','מחיקת חיפוש',`<div class="stack myQueries"><p>למחוק את ״${h(q.name)}״${active(id)?' ולבטל את ההתראות שלו':''}? חיפושים והתראות אחרים יישמרו.</p>
  <p id="sqStatus" role="status"></p><div class="sqBtns">${button('delete-search','מחיקת החיפוש','danger',id)}${button('searches','ביטול','soft')}</div></div>`)
 }
 async function update(id,enable,remove=false){
  const status=$('#sqStatus'),s=state(),generation=epoch
  if(!status||!get(id)||syncPersonal())return
  if(updating||s.busy){status.textContent='מתבצע עדכון. נסו שוב בעוד רגע.';return}
  const ids=s.searchIds.filter(x=>x!==id)
  if(enable)ids.push(id)
  if(enable||s.searchIds.includes(id)){
   const queries=ids.map(get)
   if(queries.some(q=>!q)){status.textContent='חסר חיפוש במכשיר. יש לבדוק את המינויים במסך העדכונים.';return}
   const waiting=incomplete(queries)
   if(waiting){status.textContent=waiting;return}
   if(enable&&(localFile||!plan([get(id)]).length)){status.textContent='אין התאמות למעקב במאגר הארצי. בדקו את החיפוש השמור.';return}
   const regions=plan(queries)
   if(ids.length&&!regions.length){status.textContent='אין התאמות למעקב. בדקו את החיפושים השמורים.';return}
   updating=true;status.textContent='מעדכנים את המינוי…'
   const ok=await api.saveRegions(regions,ids)
   updating=false
   if(epoch!==generation)return
   if(!ok){status.textContent=state().error||'העדכון לא הושלם. נסו שוב.';return}
   problem=''
  }
  if(remove){
   if(syncPersonal())return
   const old=list()
   prefs.searches=old.filter(q=>q.id!==id)
   if(!remember()){prefs.searches=old;status.textContent='השינוי לא נשמר במכשיר.';return}
   draw(false)
  }
  if(status.isConnected)open()
  toast(remove?'החיפוש נמחק':enable?'ההתראות הופעלו לחיפוש הזה':'ההתראות לחיפוש הזה כובו')
 }
 // Refresh membership from published centers only, never a local CSV or
 // current vacancy values. Do not prompt for permission in the background.
 function queue(){
  clearTimeout(pendingTimer)
  pendingTimer=setTimeout(sync,650)
 }
 function settled(){if(delayed&&!updating&&!state().busy){delayed=false;queue()}}
 async function sync(){
  if(!ready||!api||!navigator.onLine||localFile||syncPersonal())return
  const s=state()
  if(!s.enabled||!s.searchIds.length)return
  if(s.busy||updating){delayed=true;return}
  const queries=s.searchIds.map(get)
  if(queries.some(q=>!q)||incomplete(queries))return
  const regions=plan(queries)
  if(!regions.length||JSON.stringify(regions)===JSON.stringify(s.regions))return
  const generation=epoch
  updating=true
  const ok=await api.saveRegions(regions,s.searchIds)
  updating=false
  if(generation===epoch)problem=ok?'':'עדכון אזורי המעקב טרם הושלם. נסו שוב כשיש חיבור.'
 }
 function init(){
  window.addEventListener('online',queue)
  window.addEventListener('provider-status',queue)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)queue()})
  queue()
 }
 return {open,any,track,reset,manage,plan,predicate,searchFields,current,init,queue,settled,
  actions:{searches:open,'save-search':()=>edit(''),'edit-search':edit,'save-query':storeQuery,'drop-search':drop,
   'delete-search':id=>update(id,false,true),'run-search':id=>apply(get(id)),'run-recent':i=>apply(recent()[+i]),
   'clear-recent-filters':()=>{prefs.recentFilters=[];remember();open();draw(false)},
   'search-alert':alertDialog,'enable-search':id=>update(id,true),'disable-search':id=>update(id,false)}}
})()
