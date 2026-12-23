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
const navs=[['search','search','חיפוש'],['saved','heart','שמורים'],['compare','compare','השוואה'],['family','family','משפחה'],['updates','bell','עדכונים']]
const modes=[['list','רשימה'],['split','משולב'],['map','מפה']]
const stages=['טרם בדקתי','התקשרתי','נקבע ביקור','מעוניין','לא מתאים']
const questions=['ביררתי שיש מקום לקבוצת הגיל ולמועד הכניסה שלנו','ראיתי את הכיתה, החצר ואזורי השינה','שאלתי כמה אנשי צוות נמצאים עם הילדים בכל משמרת','בדקתי את הרישיון ואת פרטי המפעיל','שאלתי על מרחב מוגן ועל פינוי כל הילדים בשעת הצורך','ביררתי על הכשרת הצוות ועזרה ראשונה','שאלתי על הסתגלות, שינה, תזונה ואלרגיות','ביררתי איך מתקבלים דיווחים ועדכונים מהצוות','וידאתי שעות, ימי שישי, חופשות ועלויות']
const ages=['תינוקות','פעוטות','בוגרים'], sources=[['','כל סוגי המידע'],['reviews','חוות דעת ודירוגים'],['media','כתבות'],['posts','פוסטים וסרטונים'],['channels','עמודים רשמיים ברשתות'],['operator','פרסומי מפעילים ורשויות'],['testimonials','עדויות באתרי המפעילים'],['all','כל פרסום נוסף']]
const sizeSmall=()=>matchMedia('(max-width: 800px)').matches
const storage='maon-karov-27:', homeURL=new URL('./',location.href).href
const query=$('#query'),opts=$('#options'),modal=$('#modal'),mb=$('#modalBody')

const defaults={age:-1,scope:'',vacant:false,source:'',order:'auto',mode:'',theme:'system',recent:false,auto:false,notify:false}
let storageWarn=false
function read(k,f){try{return JSON.parse(localStorage.getItem(storage+k))??f}catch{return f}}
function save(k,x){try{localStorage.setItem(storage+k,JSON.stringify(x));return true}catch{if(!storageWarn){storageWarn=true;toast('האחסון במכשיר אינו זמין. השינויים יישמרו רק עד לסגירת העמוד.')}return false}}
function drop(k){try{localStorage.removeItem(storage+k)}catch{}}
let prefs={...defaults,...read('prefs',{})},age=prefs.age,mode=prefs.mode||(sizeSmall()?'list':'split')
if(sizeSmall()&&mode==='split')mode='list'
let page='search',ready=false,centers=[],visible=[],geo,config,facts,notes,cityData,mapView,origin=null,originLabel='',originHint='',radius=0,area=null,keyword='',dob=''
let records=read('records',{}),compare=read('compare',[]),recent=read('recent',[]),historyList=read('history',[]),lastCheck=read('lastOnlineCheck',0),lastFailed=0
let savedView='all',stageFilter='',eventFilter=false,shareKeys=[],shared=[],selectedKey='',tab='details',suggested=[],cursor=-1
let previous='',currentModal='',timer,installPrompt,offlineReady=false,manualCheck=false,locationRequest=0
const item=k=>centers.find(x=>key(x)===k)
const entry=k=>records[k]||{}
const isSaved=k=>!!entry(k).star
const tracked=k=>{let e=entry(k);return !!(e.star||e.stage||e.notes||e.checks?.length||e.visit||e.hours||e.ratio||e.shelter||e.opens||e.closes||e.orientation||e.shelterStatus||e.visitTime)}
const trackKeys=()=>centers.filter(d=>tracked(key(d))).map(key)
const updateRec=(k,v)=>{records[k]={...entry(k),...v};save('records',records)}
const remember=()=>save('prefs',prefs)
const stories=d=>notes.stories[key(d)]||[]
const networks=d=>notes.networks?.filter(o=>o.ids.includes(key(d)))||[]
const isReview=s=>['חוות דעת','דירוג גולשים','ביקורת היסטורית'].includes(s.kind)
const isPost=s=>['פוסט בארכיון','יוטיוב','טלגרם','פייסבוק','אינסטגרם','X','טיקטוק'].includes(s.kind)
const isOrg=s=>['מידע מהמפעיל','פרסום הרשות','פרסום המפעיל','מידע מהיישוב','פרסום עמותה','מידע קהילתי','עלון הקיבוץ'].includes(s.kind)
function hasSource(d,type){
 if(!type)return true
 if(type==='channels')return networks(d).length>0
 const filter={reviews:isReview,media:s=>s.kind==='כתבה',posts:isPost,operator:isOrg,testimonials:s=>s.kind==='עדות באתר הרשת',all:()=>true}
 return stories(d).some(filter[type]||(()=>true))
}
const latest=list=>Math.max(...list.map(d=>stamp(d.date)))
const day=t=>new Date(t).toLocaleDateString('he-IL',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric'})
const when=t=>day(t)+' · '+new Date(t).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jerusalem'})
const total=v=>v.reduce((s,t)=>s+t,0)
const shortDist=m=>m<1000?Math.round(m)+' מ׳':Number((m/1000).toFixed(2))+' ק״מ'
const dist=d=>origin?(originHint||d.level==='near'||d.level==='town'?'≈ ':'')+shortDist(d.distance):''
const addr=d=>[d.city,d.addr==='כתובת לא מאומתת'?'':d.addr].filter(Boolean).join(' · ')
const approx=d=>d.level==='town'?'מיקום לפי מרכז היישוב':d.level==='near'?'מיקום משוער':''
const available=(d,i)=>d.available==null?'לא ידוע':!d.total[i]?'—':d.available[i]
const countLabel=n=>n===1?'מעון אחד':n+' מעונות'
const placeLabel=d=>d.free===null?'אין מידע':age>=0&&!d.total[age]?'אין כיתה':d.free===0?'מלא':d.free===1?'מקום פנוי אחד':d.free+' פנויים'
const phone=d=>d.phone?`<a class="call" href="tel:${h(d.phone.replace(/[^\d+]/g,''))}" aria-label="חיוג אל ${h(d.name)}">${icon('phone')}<bdi>${h(d.phone)}</bdi></a>`:''
function toast(message,ms=4300){
 clearTimeout(timer);let el=$('#toast')
 if(modal.open){if(!modal.contains(el))modal.append(el)}else if(el.parentElement!==document.body)document.body.append(el)
 el.textContent=message;el.hidden=false;timer=setTimeout(()=>el.hidden=true,ms)
}
function dialog(name,title,html,cls=''){
 currentModal=name;modal.className=cls;$('#modalTitle').textContent=title;mb.innerHTML=html;mb.scrollTop=0
 $('#toast').hidden=true
 if(!modal.open){modal.showModal();modal.querySelector('[data-a="close"]').focus({preventScroll:true})}
}
function closeDialog(){currentModal='';modal.close();$('#toast').hidden=true}
modal.addEventListener('close',()=>{if(!modal.open){currentModal='';document.body.append($('#toast'));$('#toast').hidden=true}})
modal.onclick=e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeDialog()}}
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
 const asOf=centers.length?day(latest(centers)):'תשפ״ז'
 $('#asof').textContent=asOf
 $('#refresh').setAttribute('aria-label','רענון הזמינות · נתונים מ־'+asOf)
}
const api='https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v3'
let profile=read('profile',null)
const scores=new Map(),gains=new Map()
function editProfile(){
 MatchProfile.show({profile:profile?{...profile,age}:null,geo,age,origin,originLabel,originHint,dialog,close:closeDialog,save:saveProfile,notice:toast})
}
function profileOrigin(){
 if(!profile?.home)return
 origin=profile.home;query.value=originLabel=profile.homeLabel||'הבית שלי'
 originHint=profile.homeApprox?'מיקום משוער של הבית':''
}
function saveProfile(p){
 profile=p;clearQuery();radius=0;area=null;dob=''
 if(profile){
  const safe={...p}
  if(!p.persistLocation){
   safe.refill=!!(p.home||p.work)
   for(const k of ['home','work'])for(const suffix of ['','Label','Approx'])delete safe[k+suffix]
  }
  save('profile',safe)
  age=prefs.age=p.age
  Object.assign(prefs,{scope:'',source:'',vacant:false,order:'match'})
  profileOrigin()
 }else{drop('profile');prefs.order='auto';age=prefs.age=-1}
 remember();navigate('search');PushAlerts.sync()
 if(p){requestAnimationFrame(()=>$('.resulthead').scrollIntoView({block:'start'}))}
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
 return href?link(href,icon('calendar')+'הוספה ליומן Google','soft'):''
}
function startServices(){
 setPals()
 const hasData=d=>d.available&&d.id
 FamilyBoard.init({api,getCenters:()=>centers,local:entry,open:k=>openCenter(k),notice:toast,home:homeURL,calendar,changed:()=>{if(page==='family')drawOther()}})
 PushAlerts.init({api,getFavorites:()=>centers.filter(d=>hasData(d)&&isSaved(key(d))).map(key),getAge:()=>age,notice:toast,
  redraw:()=>{if(page==='updates')drawOther()},today:()=>new Date(latest(centers)).toISOString().slice(0,10),
  getCounts:()=>Object.fromEntries(centers.filter(hasData).map(d=>[key(d),d.available]))})
}
function gainLabel(d){
 const rec=gains.get(key(d))
 if(!rec?.n)return ''
 return `<small class="newplaces">${icon('plus')}${rec.n===1?'מקום נוסף':rec.n+' מקומות נוספים'} ${age<0?'· ':ages[age]+' · '}${rec.to.split('-').reverse().join('.')}</small>`
}
function sortCenters(a,b){
 const k=key(a),l=key(b)
 if(profile&&prefs.order==='match')return DaycareMatch.compare(scores.get(k),scores.get(l))
 if(prefs.order==='gain')return (gains.get(l)?.n??-1)-(gains.get(k)?.n??-1)
 if(prefs.order==='free')return (b.free??-1)-(a.free??-1)
 return origin&&prefs.order==='auto'?a.distance-b.distance:0
}

function calc(){
 if(!origin&&prefs.order==='name')prefs.order='auto'
 scores.clear();gains.clear()
 for(const d of centers){
  const k=key(d),gain=Trends.increase(d,age)
  if(gain)gains.set(k,gain)
  if(profile)scores.set(k,DaycareMatch.calculate(d,{...profile,age},facts[k]||{},stories(d),entry(k),gain))
  d.free=d.available?(age===-1?total(d.available):d.available[age]):null
  d.state=d.free===null?'unknown':d.free?'open':'full'
  d.distance=origin?L.latLng(origin).distanceTo(d.pos):0
 }
 visible=centers.filter(d=>{
  if(prefs.scope&&d.city!==prefs.scope||prefs.vacant&&!d.free)return false
  if(keyword&&!normalize([d.name,d.city,d.addr,d.id,d.owner].join(' ')).includes(normalize(keyword)))return false
  if(origin&&radius&&d.distance>radius*1000)return false
  if(area&&(d.pos[0]<area[0]||d.pos[1]<area[1]||d.pos[0]>area[2]||d.pos[1]>area[3]))return false
  return hasSource(d,prefs.source)
 })
 visible.sort((a,b)=>sortCenters(a,b)||Number(!a.available)-Number(!b.available)||a.name.localeCompare(b.name,'he'))
 visible.forEach((d,i)=>d.rank=i+1)
}
function syncMap(fit=true){
 if(!mapView||mode==='list'||page!=='search')return
 mapView.update({rows:visible,origin,radius:origin?radius:0,age,fit,area:!!area,mode})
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
const orderOptions=()=>[...(profile?[['match','לפי התאמה אישית']]:[]),['auto',origin?'לפי מרחק אווירי':'לפי שם המעון'],['free','הכי הרבה מקומות פנויים'],...(origin?[['name','לפי שם המעון']]:[]),['gain','לפי מקומות שנוספו לאחרונה']]
function sorter(){
 dialog('sorter','איך לסדר את המעונות?',`<div class="sortChoices">${orderOptions().map(([k,l])=>choice('chooseOrder',k,h(l),prefs.order===k)).join('')}</div>
 ${!origin?button('findaddress',icon('pin')+'בחירת כתובת למיון לפי מרחק','soft calculateAge'):''}
 ${!profile?button('profile',icon('spark')+'התאמה לפי העדפות המשפחה','soft calculateAge'):''}`)
}
function suggestionsQuick(){
 opts.innerHTML=`<div class="nearby"><strong>באיזה אזור לחפש?</strong><div class="wrap">${['אשקלון','שדרות','נתיבות'].map(t=>button('town',t,'townBtn',t)).join('')}</div></div>${button('pick',icon('pin')+'בחירת נקודה במפה','opt')}${button('gps',icon('gps')+'שימוש במיקום שלי','opt')}`
 opts.hidden=false
}

function setTown(t){
 clearQuery();area=null;radius=0;prefs.scope=t;remember();query.blur();draw()
}
function showFilters(){
 const towns=[...new Set(centers.map(d=>d.city))].sort((a,b)=>a.localeCompare(b,'he'))
 const sorted=['אשקלון','שדרות','נתיבות',...towns.filter(x=>!['שדרות','אשקלון','נתיבות'].includes(x))]
 const radii=[[0,'ללא הגבלה'],...[1,2,3,5,10,15,20].map(n=>[n,'עד '+n+' ק״מ'])]
 dialog('filter','מיקוד החיפוש',`<div class="stack focusFilters">
 <label>יישוב<select id="scope">${option('','כל האזור',prefs.scope)}${sorted.map(t=>option(t,t,prefs.scope)).join('')}</select></label>
 <label>מרחק מהכתובת שבחרתם<select id="radius" ${!origin?'disabled':''}>${options(radii,radius)}</select></label>
 ${!origin?button('findaddress',icon('pin')+'בחירת כתובת לחישוב המרחק','linkbtn'):`<small>מרחק בקו אווירי מ${h(originLabel)}</small>`}
 <label>סוג מידע<select id="source">${options(sources,prefs.source)}</select></label>
 <label>סדר התוצאות<select id="order">${options(orderOptions(),prefs.order)}</select></label>
 ${button('pick',icon('map')+'בחירת נקודה במפה','soft')}
 <div class="actionline">${button('apply-filters','הצגת תוצאות','primary')+button('reset','איפוס הכול','soft')}</div></div>`)
}
function syncControls(){
 $('#vacant').checked=prefs.vacant
 $('#dobCaption').textContent=ages[age]||'כל הגילים'
 $('[data-a=agepicker]').classList.toggle('active',age!==-1)
 $('#count').textContent=countLabel(visible.length)
 $('#myProfile').innerHTML=icon('spark')+(profile?'ההעדפות שלי':'התאמה אישית')+icon('left')
 $('#profileHint').hidden=!profile?.refill
 $('#profileHint').textContent=profile?.refill?'לחישוב מרחק הזינו שוב כתובת.':''
 $('#sort').textContent=prefs.order==='match'?'לפי התאמה':prefs.order==='gain'?(gains.size?'מקומות שנוספו':'אין עדיין שני דיווחים להשוואה'):prefs.order==='free'?'לפי זמינות':origin&&prefs.order==='auto'?'לפי מרחק אווירי':'לפי שם'
 $('#views').innerHTML=modes.filter(([v])=>!sizeSmall()||v!=='split').map(([v,t])=>`<button data-a="mode" data-v="${v}" aria-pressed="${mode===v}" title="${t}" aria-label="${t}">${icon(v)}<span>${t}</span></button>`).join('')
 $('#browse').className=mode
 $('#clear').hidden=!query.value&&!origin&&!keyword
 let chips=[['scope',prefs.scope],['radius',radius?'עד '+radius+' ק״מ':''],['source',prefs.source?sources.find(x=>x[0]===prefs.source)?.[1]:''],['area',area?'אזור המפה':''],['keyword',keyword]]
 let items=chips.filter(c=>c[1]).map(([k,t])=>button('remove-filter',h(t)+icon('close'),'chip',k)).join('')
 $('#chips').innerHTML=items+((items||age!==-1||prefs.vacant||origin||prefs.order!=='auto')?button('reset','איפוס החיפוש','resetAll'):'')
 $('#filterBtn').classList.toggle('on',!!items)
 $('#hint').textContent=originHint;$('#hint').hidden=!originHint
}
function card(d,tracking=false){
 const k=key(d),r=entry(k),fav=isSaved(k),com=compare.includes(k)
 const counts=d.available?`<div class="stats" aria-label="מקומות פנויים לפי גיל">${ages.map((a,i)=>`<div class="${age===i?'chosen':''}" title="${d.total[i]?a+' · '+d.available[i]+' מקומות פנויים':'אין כיתה מדווחת'}"><span>${a}</span><strong class="${d.available[i]?'':'zero'}">${available(d,i)}</strong></div>`).join('')}</div>`:`<div class="warn">אין דיווח על מקומות פנויים לתשפ״ז</div>`
 const sample=[r.visit?'ביקור ב־'+day(r.visit+'T12:00:00'):'',r.checks?.length?r.checks.length+' מתוך '+questions.length+' נבדקו':''].filter(Boolean).join(' · ')
 const label=d.free>0?(d.free===1?'מקום פנוי אחד':d.free+' מקומות פנויים')+(age>=0?' · '+ages[age]:''):placeLabel(d)
 const address=[d.addr==='כתובת לא מאומתת'?'':d.addr,d.city].filter(Boolean).join(', ')
 return `<article data-k="${h(k)}" class="card ${d.state}">
 <div class="cardtop">${pal(pals.get(k)??0)}
 <div class="cardtitle"><button class="name" data-a="open" data-v="${h(k)}">${h(d.name)}</button>
 <div class="location">${icon('pin')}<span>${h(address)}</span>${origin?'<b>· '+dist(d)+'</b>':''}</div>
 ${approx(d)?'<small class="accuracy">'+approx(d)+'</small>':''}
 <div class="badge">${label}</div></div>
 ${ib('fav','heart',fav?'הסרה מהמועדפים':'שמירה במועדפים',k,fav?'loved':'')}</div>
 ${gainLabel(d)}${scoreBlock(d)}${counts}
 ${tracking?`<div class="tracker">${button('track',icon('check')+stages[r.stage||0],'chip',k)}<small>${h(sample)}</small></div>${r.notes?'<p class="excerpt">'+h(r.notes)+'</p>':''}`:''}
 <footer>${button('open','לפרטים'+icon('left'),'linkbtn readmore',k)}${button('review',icon('book')+'מידע וביקורות','linkbtn',k)}${button('compare',icon(com?'check':'compare')+(com?'בהשוואה':'השוואה'),com?'linkbtn added':'linkbtn',k)}${d.phone?`<a class="call" href="tel:${h(d.phone.replace(/[^\d+]/g,''))}" aria-label="חיוג אל ${h(d.name)}" title="${h(d.phone)}">${icon('phone')}</a>`:''}</footer></article>`
}

const empty=(g,title,body,action='',label='')=>`<div class="empty">${pal(({heart:3,compare:5,search:0,bell:2})[g]??1)}<h3>${h(title)}</h3><p>${h(body)}</p>${action?button(action,label,'primary'):''}</div>`
function draw(fit=true){
 if(!ready)return
 document.body.dataset.page=page
 calc();nav()
 const on=page==='search'
 $('#browse').hidden=!on;$('#other').hidden=on
 if(!on){drawOther();return}
 syncControls()
 $('#rows').innerHTML=visible.length?visible.map(d=>card(d)).join(''):empty('search','לא נמצאו מעונות מתאימים','אפשר להגדיל את המרחק או לשנות את הסינון.','reset','איפוס החיפוש')
 syncMap(fit)
}
function navigate(p){
 if(!ready)return
 if(modal.open)closeDialog()
 opts.hidden=true
 if(p==='map'){mode='map';p='search'}
 else if(p==='search'&&mode==='map')mode=sizeSmall()?'list':'split'
 page=p
 if(p==='updates')save('seen',Date.now())
 if(p==='saved'){savedView='all';stageFilter=''}
 if(p!=='shared'&&location.hash)history.replaceState(null,'',homeURL)
 draw(!area);window.scrollTo(0,0)
 if(mode==='map'&&p==='search')showMap()
}
function showMap(){
 requestAnimationFrame(()=>{if(mode!=='list'&&page==='search'){
  mapView?.resize()
  if(sizeSmall())$('.resulthead').scrollIntoView({block:'start'})
 }})
}
function changeMode(v){
 mode=v;prefs.mode=v;remember();draw(!area);if(!sizeSmall())return requestAnimationFrame(()=>mapView?.resize())
 if(v==='list')$('.resulthead').scrollIntoView({block:'start'})
 else if(v==='map'||sizeSmall())showMap()
}
function reset(){
 Object.assign(prefs,{scope:'',source:'',vacant:false,order:'auto',age:-1});age=-1;area=null;radius=0;dob='';clearQuery();remember();PushAlerts.sync();draw();window.scrollTo(0,0)
}
function clearQuery(){
 locationRequest++;origin=null;originHint=originLabel=keyword=query.value='';opts.hidden=true;$('#clear').hidden=true
}
function setOrigin(p,name,hint='',saveAddress=false){
 locationRequest++;origin=p;originLabel=name;originHint=hint;keyword='';query.value=name;opts.hidden=true;query.blur();area=null;prefs.order='auto'
 if(saveAddress&&prefs.recent){recent=[{p,name,s:hint},...recent.filter(it=>it.name!==name)].slice(0,5);save('recent',recent)}
 remember();draw()
 if(mode==='map')showMap()
}
function locate(){
 if(!navigator.geolocation)return toast('המיקום אינו זמין. אפשר לבחור נקודה במפה.')
 const req=++locationRequest;toast('מאתרים את המיקום במכשיר…')
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
  if(req!==locationRequest)return
  if(c.latitude<31.29||c.latitude>31.91||c.longitude<34.19||c.longitude>35.02)return toast('המיקום מחוץ למפה. אפשר לבחור כתובת באזור אשקלון ושדרות.')
  prefs.scope='';setOrigin([c.latitude,c.longitude],'המיקום שלי','דיוק המכשיר כ־'+Math.ceil(c.accuracy)+' מ׳')
  toast('המיקום עודכן')
 },()=>{if(req===locationRequest)toast('אין גישה למיקום. אפשר להזין כתובת או לסמן נקודה במפה.')},{timeout:11000,maximumAge:300000})
}
function suggest(){
 if(!ready)return
 cursor=-1;const q=query.value.trim(),n=normalize(q)
 const named=q?centers.filter(d=>normalize(d.name).includes(n)||String(d.id)===q||normalize(d.name+d.city)===n).slice(0,4):[]
 suggested=q?suggestions(q,geo,prefs.scope):(prefs.recent?recent.map(it=>({...it,type:'חיפוש אחרון'})):[])
 if(named.length){
  const names=named.map(d=>({center:key(d),name:d.name,type:d.city+' · מעון'}))
  if(suggested[0]?.type==='מרכז היישוב'||suggested[0]?.type==='מספר בית')suggested.push(...names)
  else suggested.unshift(...names)
 }
 if(q)suggested.push({term:q,name:'חיפוש ברשימה',type:q})
 opts.innerHTML=suggested.map((it,i)=>button('suggest',icon(it.center?'book':it.term?'search':'pin')+'<span>'+h(it.name)+'</span><small>'+h(it.type)+'</small>','opt',i)).join('')
 if(!q&&!suggested.length)return suggestionsQuick()
 opts.hidden=!suggested.length;$('#clear').hidden=!q&&!origin&&!keyword
}
function choose(it){
 if(!it){if(!query.value.trim()){query.focus();suggest()}return}
 opts.hidden=true
 if(it.center){query.value=keyword||originLabel;query.blur();return openCenter(it.center)}
 if(it.term){keyword=query.value=it.term;query.blur();area=null;draw();if(!visible.length)toast('לא נמצאו תוצאות. אפשר לנסות שם רחוב או יישוב אחר.');return}
 if(it.town&&it.type==='מרכז היישוב'&&!radius)prefs.scope=it.town
 else if(it.town!==prefs.scope)prefs.scope=''
 setOrigin(it.p,it.name,it.s,true)
}
query.oninput=()=>{locationRequest++;if(!query.value){clearQuery();radius=0;draw()}suggest()}
query.onfocus=()=>{if(origin||keyword)query.select();else suggest()}
query.onclick=()=>{if(!query.value&&opts.hidden)suggest()}
$('#address').addEventListener('focusout',e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))opts.hidden=true})
query.onkeydown=e=>{
 if(e.key==='Escape'){opts.hidden=true;return}
 if(!['ArrowUp','ArrowDown'].includes(e.key))return
 if(opts.hidden)suggest()
 if(!suggested.length)return
 e.preventDefault();cursor=(cursor+(e.key==='ArrowDown'?1:-1)+suggested.length)%suggested.length
 ;[...opts.children].forEach((el,i)=>el.classList.toggle('focus',i===cursor));opts.children[cursor].scrollIntoView({block:'nearest'})
}
$('#address').onsubmit=e=>{e.preventDefault();if(query.value===originLabel&&origin){query.blur();return draw()}if(cursor<0)suggest();choose(suggested[Math.max(0,cursor)])}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#address'))opts.hidden=true})


function personal(){
 dialog('personal','התאמה לפי תאריך לידה',`<div class="stack"><p>נציע קבוצת גיל לשנת תשפ״ז לפי הגיל בתחילת השנה. אפשר לשנות את הקבוצה ידנית בכל שלב.</p>
 <label>תאריך לידה<input type="date" id="birth" dir="ltr" autocomplete="off" value="${dob}" max="${new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date())}"></label>
 <div id="ageHelp" role="status"></div>
 <small>רק קבוצת הגיל תישמר במכשיר. תאריך הלידה נמחק בסגירת העמוד.</small>
 <div class="actionline">${button('apply-age','בחירת קבוצה','primary')+button('clear-age','ללא תאריך','soft')}</div></div>`)
 $('#birth').oninput=()=>{const x=ageForDOB($('#birth').value)
  $('#ageHelp').innerHTML=x.message?h(x.message)+' '+link(x.source,'הנחיות'):''
  const b=$('[data-a=apply-age]');b.disabled=x.age===-1;b.textContent=x.age===-1?'בחירת קבוצה':'הצגת '+ages[x.age]
 };$('#birth').oninput()
}
const factLabels={hours:'שעות פעילות',shelter:'מיגון',ratio:'יחס צוות וילדים'}
function fact(d,type){
 const data=facts[key(d)]?.[type],rec=entry(key(d))[type]
 return (data?h(data.text)+' '+link(data.url,h(data.by)+icon('ext')):!rec?'<small>יש לברר מול המעון</small>':'')+(rec?'<div class="own">רשמתי · '+h(rec)+'</div>':'')
}
const titleLabel=d=>d.name+' · '+d.city
function navigation(d){
 const known=d.addr!=='כתובת לא מאומתת'
 const nameQ=encodeURIComponent((known?d.addr:'מעון '+d.name)+', '+d.city)
 const waze='https://www.waze.com/ul?'+(d.level==='exact'?'ll='+d.pos.join(',')+'&amp;navigate=yes':'q='+nameQ)
 return `<div class="route">${phone(d)}${link(waze.replace('&amp;','&'),icon('nav')+'Waze','soft')}${link('https://www.google.com/maps/search/?api=1&query='+nameQ,icon('map')+'Google Maps','soft')}</div>`
}
function ageStats(d){
 return d.available?`<div class="stats big">${ages.map((a,i)=>`<div class="${age===i?'chosen':''}"><span>${a}</span><strong>${available(d,i)}${d.total[i]?'<small> מתוך '+d.total[i]+'</small>':''}</strong></div>`).join('')}</div><small>מקומות פנויים מתוך סך המקומות המדווחים · ${h(d.date)}</small>`:'<div class="warn">אין נתוני זמינות לתשפ״ז</div>'
}
function details(d){
 const yr=notes.years[key(d)]
 const details=[['מפעיל',h(d.owner||'לא ידוע')],...(d.program?[['סוג מעון',h(d.program)]]:[]),...(d.committee!=null?[['ועדת קבלה',d.committee?'מסומנת במאגר':'לא מסומנת במאגר']]:[]),['רישוי',d.license?h(d.license)+' · '+h(d.date):'אין מידע'],['סמל מעון',h(d.id||'לא אומת')],['סמל מוסד',h(d.moe||'לא אומת')],['שנת פתיחה',yr?link(yr[1],h(yr[0])+' · eduGO'):'אין מידע'],...Object.entries(factLabels).map(([type,label])=>[label,fact(d,type)])]
 return `<div class="identity">${pal(pals.get(key(d))??0)}<div><b>${h(d.name)}</b><p class="locality">${icon('pin')}${h(addr(d))} ${origin?' · '+dist(d):''}</p></div></div>
 ${approx(d)||d.note?'<p class="warn">'+h([approx(d),d.note].filter(Boolean).join(' · '))+'</p>':''}
 ${ageStats(d)}${navigation(d)}${scoreBlock(d,false)}${button('locate',icon('pin')+'הצגה על המפה','linkbtn',key(d))}
 ${Trends.card(d,age)}
 <dl>${details.map(([name,v])=>'<div><dt>'+name+'</dt><dd>'+v+'</dd></div>').join('')}</dl>
 <p class="help">נתוני הרישוי מופיעים כפי שדווחו במאגר. לפני הרשמה מומלץ לאמת זמינות, רישיון ופיקוח מול המעון ובאתר ${link('https://daycareclasssearch.labor.gov.il/','משרד העבודה')}.</p>`
}
function publicText(txt){
 return txt.split(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|0[2-9]\d?-\d{3}-?\d{4})/ig).map((part,i)=>{
  if(i%2===0)return h(part)
  const url=part.includes('@')?'mailto:'+part:'tel:'+part.replace(/\D/g,'')
  return '<a href="'+h(url)+'"><bdi>'+h(part)+'</bdi></a>'
 }).join('')
}
function evidence(d){
 const k=key(d),term=(d.name.startsWith('מעון')?'':'מעון ')+d.name+(d.name.includes(d.city)?'':' '+d.city)
 const q=encodeURIComponent(term), google=extra=>'https://www.google.com/search?q='+encodeURIComponent(extra+' '+term)
 const refs=(notes.refs[k]||[]).map(u=>link(u,u.includes('baderechlagan')?'בדרך לגן':u.includes('edudata')?'מפתח החינוך':u.includes('edugo')?'eduGO':'Israel.com','soft'))
 const groups={positive:[],critical:[],reviews:[],news:[],posts:[],official:[],testimonials:[],other:[]}
 for(const s of stories(d)){
  if(s.kind==='חוות דעת'&&k==='8171'){
   groups.positive.push({...s,txt:'אם אחת שיבחה את היחס החם ואת תחושת הביטחון של הילד.'})
   groups.critical.push({...s,txt:'באותה חוות דעת ציינה האם שיש לשפר את הסדר במעון ואת ניקיון החצר.'})
  }else if(isReview(s))groups.reviews.push(s)
  else if(isPost(s))groups.posts.push(s)
  else if(s.kind==='כתבה'||s.kind==='מידע לבדיקה')groups.news.push(s)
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
 return `<p class="help">${h(titleLabel(d))} · ${d.id?'סמל '+h(d.id):'סמל לא מאומת'}<br>${h(addr(d))} · נבדק ב־${h(notes.reviewed||'21.12.2026')}</p>
 ${social}${search}
 ${section(groups.posts,'פוסטים וסרטונים','posts')}
 ${section(groups.positive,'מה ההורים אהבו','positive')+section(groups.critical,'מה כדאי לשפר','critical')+section(groups.reviews,'חוות דעת ודירוגים','reviews')}
 ${!groups.positive.length&&!groups.critical.length&&!groups.reviews.length?'<p class="callout">לא נמצאה חוות דעת עצמאית שניתן לשייך בביטחון למעון. אין בכך עדות לאיכות הטיפול.</p>':''}
 ${section(groups.news,'כתבות ודיווחים','press')+section(groups.testimonials,'עדויות שפרסם המפעיל','')+section(groups.official,'פרסומי מפעילים, יישובים ורשויות','')+section(groups.other,'מדריכים ומקורות נוספים','')}
 ${refs.length?'<h3>פרטי המסגרת במאגרים</h3><div class="wrap">'+refs.join('')+'</div>':''}
 <p class="help">המידע מבוסס על מקורות פומביים. פרסומים ישנים עשויים להתייחס לצוותים קודמים. כיסוי הרשתות חלקי ואינו כולל קבוצות פרטיות. עדכון הזמינות אינו מרענן את הפרסומים.</p>`
}
function track(d){
 const k=key(d),r=entry(k),checked=r.checks||[]
 return `<p class="callout">המעקב נשמר בדפדפן הזה בלבד. הערות וסימונים אישיים אינם כלולים בקישור לשיתוף.</p>
 <div class="stack">
 <label>סטטוס<select data-rec="stage">${stages.map((t,i)=>option(i,t,r.stage||0)).join('')}</select></label>
 <div class="visitPair"><label>מועד ביקור<input type="date" data-rec="visit" value="${h(r.visit)}"></label><label>שעה<input type="time" data-rec="visitTime" value="${h(r.visitTime)}"></label></div>
 <div id="calendarLink">${calendarButton(d,r)}</div>
 <label>הערות אישיות<textarea rows="3" data-rec="notes" maxlength="2600" placeholder="מה התרשמתם מהצוות? מה עוד חשוב לשאול?">${h(r.notes)}</textarea></label>
 <details class="verified"><summary>פרטים שביררתי מול המעון</summary>
 <small>שעות הפעילות, אופי המסגרת והמיגון יובאו בחשבון בהתאמה האישית.</small>
 <div class="visitPair">${[['opens','שעת פתיחה'],['closes','שעת סגירה']].map(([field,label])=>`<label>${label}<input type="time" data-rec="${field}" value="${h(r[field])}"></label>`).join('')}</div>
 <label>אופי המסגרת<select data-rec="orientation">${options([['','טרם ביררתי'],['religious','דתי'],['secular','חילוני'],['mixed','משולב']],r.orientation)}</select></label>
 <label>קיים מיגון<select data-rec="shelterStatus">${options([['','טרם ביררתי'],['yes','כן'],['no','לא']],r.shelterStatus)}</select></label>${Object.entries(factLabels).map(([type,label])=>`<label>${label}<input maxlength="170" data-rec="${type}" value="${h(r[type])}"></label>`).join('')}<small>הפרטים האלה יופיעו גם בטבלת ההשוואה במכשיר זה.</small></details>
 ${FamilyBoard.center(d)}
 <div><h3>רשימת בדיקה לביקור <span id="progress">${checked.length} / ${questions.length}</span></h3>${questions.map((t,i)=>check('visit',t,checked.includes(i),i)).join('')}</div>
 ${button('close','סיום ושמירה','primary')+button('remove-notes','מחיקת המעקב האישי למעון','danger')}</div>`
}
function openCenter(k,section='details'){
 const d=item(k);if(!d)return
 selectedKey=k;tab=section
 const buttons=[['details','פרטים'],['evidence','ביקורות ומידע'],['track','המעקב שלי']]
 const toolbar=`<div class="toolbar">${button('fav',icon('heart')+(isSaved(k)?'במועדפים':'למועדפים'),isSaved(k)?'soft loved':'soft',k)}
 ${button('compare',icon(compare.includes(k)?'check':'plus')+(compare.includes(k)?'בהשוואה':'להשוואה'),'soft',k)}
 ${ib('share-one','share','שיתוף המעון',k)}</div>
 <div class="segment tabs">${buttons.map(([v,t])=>`<button data-a="tab" data-v="${v}" aria-pressed="${tab===v}">${t}</button>`).join('')}</div>`
 dialog('center',d.name,toolbar+(tab==='track'?track(d):tab==='evidence'?evidence(d):details(d)),'dossier')
}
function toggle(k,what){
 if(what==='fav'){
  updateRec(k,{star:!isSaved(k)});PushAlerts.sync()
 }else{
  if(compare.includes(k))compare=compare.filter(v=>v!==k)
  else if(compare.length===4)return toast('אפשר להשוות עד ארבעה מעונות. הסירו אחד כדי להוסיף אחר.')
  else compare.push(k)
  save('compare',compare)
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
 ...(profile?[['התאמה אישית',d=>scoreBlock(d)]]:[]),
 ['מרחק אווירי',d=>dist(d)||'חסר מיקום מוצא'],['כתובת',d=>h(addr(d))+'<small>'+approx(d)+'</small>'],
 ...ages.map((a,i)=>[a,d=>td(d,i)]),
 ['מפעיל',d=>h(d.owner||'לא ידוע')],['סוג מעון',d=>h(d.program||'אין מידע')],['רישיון מדווח',d=>h(d.license||'אין מידע')+(d.date?'<small>'+h(d.date)+'</small>':'')],
 ...Object.entries(factLabels).map(([type,label])=>[label,d=>fact(d,type)]),
 ['חוות דעת',d=>{const reviews=stories(d).filter(isReview);return reviews.length?reviews.map(s=>h(s.txt)).join(' '):'לא נמצאו חוות דעת משויכות'}],
 ['מידע ומקורות',d=>button('review',icon('book')+(stories(d).length?'מידע ('+stories(d).length+')':'פתיחה'),'linkbtn',key(d))],
 ['המעקב שלי',d=>button('track',stages[entry(key(d)).stage||0],'linkbtn',key(d))+'<div class="own">'+h(entry(key(d)).notes)+'</div>'],
 ['טלפון',d=>phone(d)||'אין מידע']
 ]
 return `<p class="help">השורות לפי גיל מציגות מקומות פנויים מתוך סך המקומות המדווחים. בטלפון אפשר לגלול לצדדים.</p>
 <div class="matrix"><table><thead><tr><th>פרטי המעון</th>${list.map(d=>`<th>${ib('compare','close','הסרה מההשוואה',key(d))}${button('open',h(d.name),'linkbtn',key(d))}<small>${h(d.city)}</small></th>`).join('')}</tr></thead>
 <tbody>${rows.map(([a,f])=>`<tr class="${a===ages[age]?'highlight':''}"><th>${a}</th>${list.map(d=>'<td>'+f(d)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`
}

function drawOther(){
 const main=$('#other')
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
  if(saved.length)actions+=button('goto',icon('bell')+'התראות','soft','updates')
 }else if(page==='family'){
  title='הלוח המשפחתי';content=FamilyBoard.panel()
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
  content=updatePage()
 }
 main.innerHTML=`<div class="pagehead"><h1>${title}</h1><div class="wrap">${actions}</div></div>${desc?'<p class="help">'+desc+'</p>':''}${content}
 <div class="grid">${list.map(d=>card(d,page==='saved')).join('')}</div>`
 if(page==='family')FamilyBoard.onView()
 if(page==='updates')refreshControls()
}
function picker(keys=centers.map(key),preset=compare){
 const valid=preset.filter(k=>keys.includes(k))
 dialog('picker','בחירה להשוואה',`<div class="stack"><input placeholder="חיפוש לפי מעון או יישוב" id="picksearch" type="search" aria-label="חיפוש מעון להשוואה">
 <div class="picker">${keys.map(k=>check('select',titleLabel(item(k))+' · '+(item(k).id||item(k).addr),valid.includes(k),k)).join('')}</div>
 ${button('use-picked','השוואה ('+valid.length+'/4)','primary')}</div>`)
 $('#picksearch').oninput=()=>$$('.picker label').forEach(l=>l.hidden=!normalize(l.textContent).includes(normalize($('#picksearch').value)))
}
function comparisonFrom(keys){
 if(keys.length>4)return picker(keys,[])
 compare=keys;save('compare',compare);navigate('compare')
}
function encodeKey(k){return encodeURIComponent(k)}
function sharedLink(keys){return homeURL+(keys.length?'#list='+keys.map(encodeKey).join(','):'')}
function sharing(keys=[]){
 shareKeys=[...new Set(keys.filter(k=>item(k)))]
 const general=!shareKeys.length
 const saved=centers.filter(d=>isSaved(key(d))).map(key)
 const chooseButtons=(saved.length?button('share-saved','מועדפים ('+saved.length+')','soft'):'')+(compare.length?button('share-compare','השוואה ('+compare.length+')','soft'):'')
 dialog('share',general?'שיתוף המפה':'שיתוף רשימה',`<div class="stack">
 <p>${general?'הקישור פותח את האתר לכל מי שיקבל אותו.':'רק מזהי המעונות שבחרתם ייכללו בקישור. מי שיקבל אותו יוכל לפתוח את הרשימה ולשמור עותק משלו.'}</p>
 ${general?(chooseButtons?'<div class="wrap">'+chooseButtons+'</div>':''):'<div class="picker">'+shareKeys.map(k=>check('share',titleLabel(item(k))+' · '+(item(k).id||item(k).addr),true,k)).join('')+'</div>'}
 <small>כתובת המוצא, תאריך הלידה, הסטטוסים וההערות האישיות נשארים פרטיים.</small>
 <input aria-label="קישור לשיתוף" readonly id="url" dir="ltr" value="${h(sharedLink(shareKeys))}">
 <div class="actionline">${button('copy',icon('copy')+'העתקת קישור','primary')+(navigator.share?button('send',icon('share')+'שיתוף','soft'):'')}</div>
 ${!general?button('share','שיתוף האתר ללא הרשימה','linkbtn'):''}</div>`)
 $('#url').onclick=()=>$('#url').select()
}
async function shareAction(send){
 const url=$('#url').value
 if(!url)return
 if(send){
  try{await navigator.share({title:'מעון קרוב',text:shareKeys.length?'רשימת מעונות לבדיקה ביחד':'מעונות יום באשקלון, בשדרות ובסביבה',url})}
  catch(e){if(e.name!=='AbortError')toast('אפשר להעתיק את הקישור במקום זאת.')}
 }else{
  try{await navigator.clipboard.writeText(url);toast('הקישור הועתק')}
  catch{$('#url')?.select();toast('הקישור מסומן ומוכן להעתקה.')}
 }
}
function hashPage(){
 if(!ready)return
 const hash=location.hash.slice(1)
 if(hash.startsWith('family=')){FamilyBoard.receive(location.hash);navigate('family');return}
 if(hash.startsWith('list=')){
  try{shared=[...new Set(hash.slice(5,5000).split(',').filter(Boolean).map(decodeURIComponent))].slice(0,160)}
  catch{shared=[]}
  navigate('shared')
 }else if(['saved','compare','updates','map','family'].includes(hash))navigate(hash)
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
function updatePage(){
 const events=historyList.map(log=>{
  const relevant=log.changes.filter(c=>!eventFilter||isSaved(c.key))
  return relevant.length?`<h3>${when(log.at)} · ${relevant.length} שינויים</h3>`+relevant.map(c=>`<article class="story">${item(c.key)?button('open',h(c.name)+' · '+h(c.city),'linkbtn',c.key):h(c.name)+' · '+h(c.city)}<div>${delta(c)}</div></article>`).join(''):''
 }).join('')
 return `${PushAlerts.panel()}<div class="box stack">
 <p><strong>נתוני המקור מ־${day(latest(centers))}</strong><br><small>${checkStatus()}</small></p>
 <div class="callout">בפתיחה הראשונה בכל יום לפי שעון ישראל האתר בודק אם פורסמה זמינות חדשה. אחרי פתיחה ללא חיבור, הבדיקה תתבצע כשהרשת תחזור.</div>
 ${check('auto','בדיקה נוספת כל ארבע שעות כשהאתר פתוח',prefs.auto)}
 ${check('notify','התראות מקומיות כשהאתר פתוח',prefs.notify)}
 <small>הבדיקות הנוספות מתבצעות כשהאתר גלוי או כשחוזרים אליו. התראות מקומיות מיועדות לשינויים במועדפים. התראות רקע מחליפות אותן כדי למנוע כפילויות.</small>
 ${button('about','מקורות וטעינה מקובץ','linkbtn')}</div>
 ${Trends.overview(centers,age,centers.filter(d=>isSaved(key(d))).map(key))}
 <div class="toolstrip"><strong>היסטוריה במכשיר</strong>${check('chgfilter','רק מועדפים',eventFilter)}</div>
 ${events||empty('bell','טרם נצפו שינויים'+(eventFilter?' במועדפים':''),'כשיתפרסמו נתונים חדשים, כאן יופיעו מקומות שהתפנו, כיתות שהתמלאו ומעונות שנוספו.') }`
}
function notify(changes){
 if(PushAlerts.enabled()||!prefs.notify||window.Notification?.permission!=='granted'||!navigator.serviceWorker)return
 const found=changes.filter(c=>isSaved(c.key)&&c.after?.some((n,i)=>n>(c.before?.[i]||0)&&(prefs.age<0||prefs.age===i)))
 if(found.length)navigator.serviceWorker.ready.then(r=>r.showNotification('מעון קרוב',{body:'נוספו מקומות פנויים במועדפים שלכם. פתחו את העדכונים לפרטים.',icon:'icon-192.png',tag:'vacancies'})).catch(()=>{})
}
function logChanges(changes){
 if(!changes.length)return
 historyList.unshift({at:Date.now(),changes});historyList=historyList.slice(0,20);save('history',historyList);notify(changes)
}
function checkStatus(){
 const info=lastCheck?'בדיקה מוצלחת אחרונה מול המקור ב־'+when(lastCheck):'טרם הושלמה בדיקה מול המקור במכשיר'
 return '<span class="lastcheck">'+(manualCheck?'בודקים את המקור… ':lastFailed?'הבדיקה האחרונה נכשלה. הנתונים הקודמים נשמרו. ':'')+info+'</span>'
}
function refreshControls(){
 const waiting=manualCheck
 for(const b of $$('[data-a="refresh"]')){b.disabled=waiting||!ready;b.classList.toggle('busy',waiting);b.setAttribute('aria-busy',String(waiting))}
 for(const s of $$('.lastcheck'))s.outerHTML=checkStatus()
}
function snapshot(data){
 const rows=data.map(({distance,rank,free,state,...d})=>d)
 save('snapshot',rows)
}
function useRefresh(data,changes){
 const changed=JSON.stringify(centers.map(({distance,rank,free,state,...d})=>d))!==JSON.stringify(data)
 // A background check with no changes should leave the map, selection and scroll alone.
 if(!changed)return
 centers=data;setPals();snapshot(data);Trends.observe(data);logChanges(changes);reconcile();PushAlerts.sync()
 draw(!area)
 if(currentModal==='center'&&tab==='details'&&item(selectedKey)){
  const y=mb.scrollTop;openCenter(selectedKey,tab);mb.scrollTop=y
 }
}
async function refresh(file=null,quiet=false){
 if(manualCheck||!ready)return
 manualCheck=true;refreshControls()
 if(!quiet)toast('בודקים את פרסום הזמינות האחרון…',30000)
 try{
  const res=file||await fetch(csvUrl,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(30000)})
  if(!file&&!res.ok)throw Error('network')
  const csv=await res.text()
  if(csv.includes('�')||csv.length>12000000)throw Error('file')
  const data=validateVacancySnapshot(centers,makeData(csv,geo.towns,config))
  if(latest(data)>Date.now()+86400000)throw Error('future')
  const changes=vacancyChanges(centers,data)
  useRefresh(data,changes)
  if(!file){
   lastCheck=Date.now();lastFailed=0;save('lastOnlineCheck',lastCheck)
  }
  if(!quiet||changes.length)toast((changes.length?changes.length+' שינויים · ראו עדכונים':'לא נמצאו שינויים בזמינות')+' · מקור '+day(latest(data)),5700)
 }catch(e){
  if(!file)lastFailed=Date.now()
  const msg=e.message==='old'?'הקובץ ישן יותר.':file?'הקובץ חסר או אינו מתאים לתשפ״ז.':'הרענון לא הושלם. אפשר לנסות שוב או לטעון קובץ דרך התפריט.'
  if(!quiet)toast(msg+' נשארו נתוני '+day(latest(centers)),7200)
 }finally{manualCheck=false;refreshControls()}
}
function syncFromTab(){
 const checked=read('lastOnlineCheck',0)
 if(!checked||checked<=lastCheck)return
 try{
  const data=validateVacancySnapshot(centers,read('snapshot',[]))
  lastCheck=checked;lastFailed=0
  historyList=read('history',historyList)
  useRefresh(data,[]);refreshControls()
 }catch{}
}
async function maybeRefresh(){
 if(!ready||manualCheck||document.visibilityState!=='visible'||!navigator.onLine)return
 const task=async()=>{
  syncFromTab()
  if(manualCheck||!checkDue(lastCheck,prefs.auto))return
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
window.addEventListener('storage',e=>{if(ready&&e.key===storage+'lastOnlineCheck')syncFromTab()})
setInterval(maybeRefresh,300000)
function online(){$('#network').hidden=navigator.onLine;if(navigator.onLine){lastFailed=0;maybeRefresh()}}
window.addEventListener('online',online);window.addEventListener('offline',online)
function menu(){
 const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone
 dialog('menu','הגדרות ומידע',`<div class="stack">
 ${button('profile',icon('settings')+'החיפוש שלי','soft')}
 <label>תצוגה<select data-change="theme">${options([['system','לפי המכשיר'],['light','מצב בהיר'],['dark','מצב כהה']],prefs.theme)}</select></label>
 <div class="box">${check('recent','זכירת חמש הכתובות האחרונות במכשיר',prefs.recent)}<small>כיבוי האפשרות מוחק חיפושים אחרונים. שמירת כתובות בחיפוש האישי מוגדרת בנפרד. תאריך הלידה אינו נשמר.</small></div>
 ${button('pick',icon('pin')+'בחירת נקודה במפה','soft')}
 ${button('about',icon('info')+'מקורות, תאריך עדכון וייבוא קובץ','soft')}
 ${button('goto',icon('bell')+'שינויים והתראות','soft','updates')}
 ${installed?'<p>האפליקציה מותקנת במכשיר.</p>':button('install',icon('install')+'התקנה במסך הבית','primary')}
 <small>${offlineReady?'הגרסה זמינה גם ללא אינטרנט. רענון, ניווט ומקורות חיצוניים דורשים חיבור.':'הורדת קובצי המפה לשימוש ללא אינטרנט תלויה בתמיכת הדפדפן ובמקום הפנוי.'}</small>
 <a class="soft" href="update.html">${icon('refresh')}בדיקת עדכון לגרסת האתר</a>
 ${button('wipe','מחיקת הנתונים האישיים במכשיר','danger')}
 <small>מעון קרוב · גרסה ${h(document.querySelector('meta[name="maon-build"]').content)} · תשפ״ז · ${link('https://github.com/fyod20-bit/Daycare-South','קוד המקור')}</small></div>`)
}
function about(){
 dialog('about','מקורות ועדכונים',`<div class="stack"><div class="box">נתוני המקור מ־${day(latest(centers))}<br><small>${checkStatus()}</small>
 <div class="wrap">${link(csvUrl,'הורדת CSV','soft')+button('import','טעינת CSV','soft')}</div></div></div>
 ${$('#aboutText').innerHTML}<p>הצעת קבוצת הגיל היא אומדן ליום 1.9.2026. היא אינה קובעת זכאות. ${link('https://www.gov.il/he/pages/tashpav-qa','מידע להורים')}</p>
 <p>החיפוש האישי, כתובות והערות פרטיות נשמרים במכשיר בלבד. שיתוף רשימה מעביר מזהי מעונות בקישור לצפייה.</p>
 <p>הלוח המשפחתי מוצפן במכשיר. כל מי שמקבל קישור הזמנה יכול לקרוא את הלוח, לערוך ולמחוק אותו. שמרו על הקישור פרטי. הלוח נמחק אחרי 180 יום ללא עדכון.</p>
 <p>הפעלת התראות רקע שולחת לשירות את פרטי המינוי בדפדפן, סמלי המעונות במועדפים, הזמינות וקבוצת הגיל. אפשר לבטל במסך העדכונים.</p>`)
 $('#vdate').textContent=day(latest(centers))
}
window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();installPrompt=ev})
async function install(){
 if(installPrompt){const p=installPrompt;installPrompt=null;await p.prompt();return}
 dialog('install','הוספה למסך הבית',`<div class="stack"><p><strong>Android · Chrome</strong><br>פתחו את האתר בדפדפן Chrome. בתפריט שלוש הנקודות בחרו ״הוספה למסך הבית״ או ״התקנת אפליקציה״.</p><p><strong>iPhone · Safari</strong><br>בתפריט השיתוף בחרו ״הוספה למסך הבית״ ואשרו את ההוספה.</p><p>בדפדפן פנימי של אפליקציה יש לפתוח קודם בדפדפן הרגיל.</p>${button('share','קבלת הקישור לאתר','soft')}</div>`)
}

function changeAge(i){age=prefs.age=i;remember();PushAlerts.sync();draw(!area)}
function showPoint(d){
 const keep=visible.includes(d)
 if(!keep){prefs.scope='';prefs.source='';prefs.vacant=false;area=null;keyword='';query.value=originLabel;radius=0}
 navigate('map');requestAnimationFrame(()=>{mapView?.focus(d);if(!keep)toast('הסינון הורחב כדי להציג את המעון שנבחר')})
}
const actions={
 home:()=>navigate('search'),goto:navigate,mode:changeMode,top:()=>window.scrollTo(0,0),close:closeDialog,
 gps:locate,pick:()=>{navigate('map');if(mapView)mapView.pick(true);else waitForPick=true},
 suggest:v=>choose(suggested[+v]),clear:()=>{clearQuery();radius=0;draw(!area);query.focus()},reset:()=>{closeDialog();reset()},
 sorter,agepicker,town:setTown,filter:showFilters,personal,profile:editProfile,
 findaddress:()=>{closeDialog();if(page!=='search')navigate('search');window.scrollTo(0,0);query.focus()},
 setage:v=>{closeDialog();dob='';changeAge(+v)},
 chooseOrder:v=>{prefs.order=v;closeDialog();remember();draw(false)},
 'apply-filters':()=>{radius=+$('#radius').value;prefs.scope=$('#scope').value;prefs.order=$('#order').value;prefs.source=$('#source').value;area=null;closeDialog();remember();draw()},
 'apply-age':()=>{dob=$('#birth').value;const x=ageForDOB(dob);if(x.age===-1)return;closeDialog();changeAge(x.age);toast(x.message,6000)},
 'clear-age':()=>{dob='';closeDialog();changeAge(-1)},
 'remove-filter':v=>{if(v==='radius')radius=0;else if(v==='area')area=null;else if(v==='keyword'){keyword='';query.value=originLabel}else prefs[v]=v==='order'?'auto':'';remember();draw(!area)},
 fav:k=>toggle(k,'fav'),compare:k=>toggle(k,'compare'),review:k=>openCenter(k,'evidence'),open:k=>openCenter(k),track:k=>openCenter(k,'track'),
 tab:t=>openCenter(selectedKey,t),locate:k=>showPoint(item(k)),
 'remove-notes':()=>dialog('confirm','מחיקת המעקב',`<p>למחוק את ההערות, הסטטוס ורשימת הבדיקה של ${h(item(selectedKey).name)}? סימון המועדף יישמר.</p><div class="actionline">${button('delete-track','מחיקה','danger')+button('track','ביטול','soft',selectedKey)}</div>`),
 'delete-track':()=>{records[selectedKey]={star:isSaved(selectedKey)};save('records',records);closeDialog();draw(false)},
 'saved-view':v=>{savedView=v;stageFilter='';drawOther()},
 'add-pick':()=>picker(), 'use-picked':()=>{const keys=$$('.picker input:checked').map(el=>el.dataset.v);if(!keys.length)return toast('בחרו לפחות מעון אחד');comparisonFrom(keys)},
 'clear-compare':()=>comparisonFrom([]),
 'compare-saved':()=>comparisonFrom(centers.filter(d=>isSaved(key(d))).map(key)),
 'compare-list':()=>comparisonFrom(shared.filter(item)),
 'save-list':()=>{shared.filter(item).forEach(k=>updateRec(k,{star:true}));PushAlerts.sync();navigate('saved');toast('המעונות נוספו למועדפים במכשיר זה')},
 share:()=>sharing(),'share-one':v=>sharing([v]),'share-list':()=>sharing(shared),'share-saved':()=>sharing(centers.filter(d=>isSaved(key(d))).map(key)),'share-compare':()=>sharing(compare),
 copy:()=>shareAction(false),send:()=>shareAction(true),
 menu,about,install,refresh:()=>refresh(),import:()=>$('#csv').click(),
 wipe:()=>dialog('confirm','מחיקת הנתונים האישיים','<p>הפעולה תמחק במכשיר הזה את המועדפים, ההשוואה, המעקב, הכתובות וההעדפות. המכשיר ינותק מהלוח המשפחתי. למחיקת הלוח לכולם השתמשו ב״ניהול הלוח״ לפני הניתוק. אי אפשר לבטל את המחיקה.</p><div class="actionline">'+button('erase','מחיקה','danger')+button('menu','ביטול','soft')+'</div>'),
 erase:async()=>{FamilyBoard.clear();Trends.clear();profile=null
 const cleared=PushAlerts.clear()
 for(const k of ['profile','records','compare','prefs','recent','seen','history'])drop(k)
 records={};historyList=[];compare=[];recent=[];prefs={...defaults};mode=sizeSmall()?'list':'split';palette();closeDialog();clearQuery();dob='';radius=0;area=null;age=-1;navigate('search');await cleared;toast(read('push',null)?'הנתונים נמחקו. ביטול ההתראות ממתין לחיבור מחדש.':'הנתונים האישיים נמחקו מהמכשיר')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]')
 if(b){if(b.disabled||!ready&&!['close','refresh','menu','install','share','send','copy'].includes(b.dataset.a))return
  if(b.dataset.a!=='suggest')opts.hidden=true
  actions[b.dataset.a]?.(b.dataset.v)
 }else if(!e.target.closest('a,button,select,input,textarea,label,details')){
  const el=e.target.closest('article[data-k]');if(el)openCenter(el.dataset.k)
 }
})
$('#vacant').onchange=e=>{prefs.vacant=e.target.checked;remember();draw(!area)}

$('#csv').onchange=e=>{const f=e.target.files[0];if(f){closeDialog();refresh(f)}e.target.value=''}
document.addEventListener('input',e=>{
 const input=e.target,type=input.dataset.rec
 if(currentModal==='center'&&type){
  updateRec(selectedKey,{[type]:type==='stage'?+input.value:input.value})
  if(type==='visit'||type==='visitTime')$('#calendarLink').innerHTML=calendarButton(item(selectedKey),entry(selectedKey))
  if(page!=='search'&&page!=='family')drawOther()
 }
})
document.addEventListener('change',async e=>{
 const el=e.target,t=el.dataset.change,v=el.dataset.v,checked=el.checked
 if(currentModal==='center'&&['opens','closes','orientation','shelterStatus'].includes(el.dataset.rec))draw(false)
 if(!t)return
 if(t==='status'){stageFilter=el.value;drawOther()}
 if(t==='visit'){
  const checks=$$('[data-change="visit"]:checked').map(b=>+b.dataset.v)
  updateRec(selectedKey,{checks});$('#progress').textContent=checks.length+' / '+questions.length
  if(page!=='search')drawOther()
 }
 if(t==='select'){
  if($$('.picker input:checked').length>4){el.checked=false;toast('אפשר לבחור עד ארבעה מעונות')}
  $('[data-a="use-picked"]').textContent='השוואה ('+$$('.picker input:checked').length+'/4)'
 }
 if(t==='share'){
  shareKeys=$$('.picker input:checked').map(b=>b.dataset.v);$('#url').value=shareKeys.length?sharedLink(shareKeys):''
  for(const b of $$('[data-a="copy"],[data-a="send"]'))b.disabled=!shareKeys.length
 }
 if(t==='theme'){prefs.theme=el.value;remember();palette()}
 if(t==='recent'){prefs.recent=checked;if(!checked){recent=[];drop('recent')}remember()}
 if(t==='chgfilter'){eventFilter=checked;drawOther()}
 if(t==='auto'){prefs.auto=checked;remember();if(checked)maybeRefresh()}
 if(t==='notify'){
  let on=false
  if(checked){
   if('Notification' in window&&'serviceWorker'in navigator){try{on=await Notification.requestPermission()==='granted'}catch{}}
   if(!on)toast('לא התקבלה הרשאה להתראות. ההיסטוריה זמינה במסך העדכונים.',6000)
   else prefs.auto=true
  }
  prefs.notify=on;remember();if(page==='updates')drawOther();if(on)maybeRefresh()
 }
})
function reconcile(){
 compare=compare.filter(item).slice(0,4)
 if(prefs.scope&&!centers.some(d=>d.city===prefs.scope))prefs.scope=''
}
async function asset(n){const r=await fetch(n+'.json');if(!r.ok)throw Error(n);return r.json()}
let waitForPick=false
function buildMap(){
 if(mapView||!cityData||!ready)return
 try{
  mapView=initMapView(cityData,{open:d=>openCenter(key(d)),setPoint:p=>{prefs.scope='';setOrigin(p,'נקודה במפה','');toast('נקודת המוצא עודכנה')},
  area:b=>{area=b;draw(!b);toast(b?countLabel(visible.length)+' באזור שנבחר':'סינון המפה בוטל')}})
  syncMap();if(waitForPick){mapView.pick(true);waitForPick=false}
 }catch(e){console.error(e);toast('המפה לא נטענה. ניתן להמשיך ברשימה.')}
}
async function init(){
 const cityReady=asset('city').then(data=>{cityData=data;buildMap()}).catch(()=>toast('טעינת המפה נכשלה. נסו לרענן את הדף.'))
 const [data,g,n,c,f,trends]=await Promise.all([...['centers','towns','notes','fixes','facts'].map(asset),asset('history').catch(()=>null)])
 Trends.hydrate(trends)
 geo=g;notes=n;config=c;facts=f
 let saved=read('snapshot',null)
 if(!saved){try{saved=JSON.parse(localStorage.getItem('south-daycare-2027-v3'))?.centers}catch{}}
 centers=data
 if(saved?.length){
  try{
   if(latest(saved)>latest(data)||latest(saved)===latest(data)&&lastCheck)centers=validateVacancySnapshot(data,saved)
   else{validateVacancySnapshot(saved,data);logChanges(vacancyChanges(saved,data))}
  }catch{}
 }
 snapshot(centers);reconcile();Trends.observe(centers)
 if(!profile&&prefs.order==='match')prefs.order='auto'
 if(profile&&prefs.order==='match')profileOrigin()
 startServices()
 ready=true;$('#refresh').disabled=false
 if(location.hash)hashPage();else draw()
 buildMap();online()
}
init().catch(e=>{console.error(e);$('#count').textContent='טעינת הנתונים נכשלה';$('#rows').innerHTML='<div class="empty"><p>נדרש חיבור לאינטרנט בפתיחה הראשונה.</p><a href="./">טעינה מחדש</a></div>'})
if('serviceWorker'in navigator){
 navigator.serviceWorker.ready.then(reg=>{offlineReady=reg.scope===homeURL}).catch(()=>{})
 navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='updates')navigate('updates')})
}

matchMedia('(max-width: 800px)').addEventListener('change',e=>{
 if(!ready)return
 if(e.matches&&mode==='split')mode='list'
 else if(!e.matches&&mode==='list'&&(!prefs.mode||prefs.mode==='split'))mode='split'
 draw(false);requestAnimationFrame(()=>mapView?.resize())
})
function past(){document.body.classList.toggle('past',window.scrollY>260)};window.addEventListener('scroll',past,{passive:true});past()
