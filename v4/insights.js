'use strict'

// One public observation per branch is enough for the visit summary. Calendar
// trends use the source archive, never the number of times the page was opened.
;(function(root){
 const timeline=typeof module!=='undefined'?require('./timeline.js'):Timeline
 const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'})
 const ages=['תינוקות','פעוטות','בוגרים'], all=[0,1,2]
 const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
 const dateText=s=>s?'<time dir="ltr" datetime="'+s+'">'+s.split('-').reverse().join('.')+'</time>':''
 const indices=age=>all.includes(age)?[age]:all
 const plural=n=>n===1?'מעון אחד':n.toLocaleString('he-IL')+' מעונות'
 const recent=(date,today)=>date<=today&&Date.parse(today)-Date.parse(date)<14*86400000
 const slotsValid=slots=>Array.isArray(slots)&&slots.length===3&&slots.every(x=>x===null||Number.isSafeInteger(x)&&x>=0&&x<=9999)
 const storageKey='visit48'
 let baseline=null, current=null, mode='first', rows=[], pinCache=null
 function reset(){
  baseline=null;current=null;rows=[];mode='first';pinCache=null
 }
 function unpack(record){
  if(record?.v!==1||!Array.isArray(record.rows)||!record.rows.length||record.rows.length!==record.size)return null
  const byId=new Map(),codes=new Set()
  let date=''
  for(const tuple of record.rows){
   if(!Array.isArray(tuple)||tuple.length!==4)return null
   const [id,moe,at,slots]=tuple
   if(!Number.isSafeInteger(id)||id<=0||byId.has(id)||typeof moe!=='string'||!/^\d{1,10}$/.test(moe)||
      typeof at!=='string'||!at||timeline.dayOf(at)!==at||!slotsValid(slots))return null
   byId.set(id,{moe,date:at,slots})
   codes.add(moe)
   if(at>date)date=at
  }
  return {byId,codes,date}
 }

 // Retain the previous visit for the entire open tab. A background reload may
 // replace this tab's current report without erasing the comparison it just made.
 function capture(centers,localFile,read,save){
  pinCache=null;rows=[];current=null
  if(localFile){mode='local';return}
  const packed=[]
  for(const d of centers){
   if(d.supplemental)continue
   const point=timeline.fromRow(d)
   if(!point){mode='missing';return}
   packed.push([d.id,String(d.moe??''),point.date,point.slots])
  }
  const record={v:1,size:packed.length,rows:packed}
  current=unpack(record)
  if(!current){mode='missing';return}
  const saved=unpack(read(storageKey,null))
  if(!baseline)baseline=saved||current
  if(current.date<baseline.date){mode='older';return}
  mode=baseline===current?'first':'ready'
  for(const d of centers){
   if(d.supplemental)continue
   const before=baseline.byId.get(d.id),after=current.byId.get(d.id)
   if(before&&(before.moe!==after.moe||before.date>after.date))continue
   // The same institution under a new symbol is not a newly added daycare.
   if(!before&&baseline.codes.has(after.moe))continue
   rows.push({d,key:String(d.id),before,after})
  }
  // An old cached tab must not replace a newer public report in storage.
  if(!saved||saved.date<=current.date)save(storageKey,record)
 }

 const groups=[
  ['favorites','שינויים במועדפים','♥'],
  ['opened','התפנו מקומות בכיתות מלאות','↗'],
  ['filled','התמלאו כל המקומות בכיתה','↘'],
  ['added','מעונות שנוספו למאגר','+'],
  ['counts','שינויים נוספים במספר המקומות','↕']
 ]
 function summary({age=-1,allowed=null,isSaved=()=>false,scope='כל הארץ',include=null}={}){
  const categories=Object.fromEntries(groups.map(([k])=>[k,[]]))
  const result={age,scope,mode,categories,count:0,comparable:0,newReport:false,from:baseline?.date,to:current?.date}
  if(mode!=='ready')return result
  const selected=indices(age)
  for(const row of rows){
   const {d,key,before,after}=row
   if((allowed&&!allowed.has(d.city))||(include&&!include(d)))continue
   const events=[]
   let comparable=false
   for(const i of selected){
    const a=before?.slots[i],b=after.slots[i]
    if(b===null)continue
    if(!before){events.push({i,b,kind:'added'});continue}
    if(a===null)continue
    comparable=true
    if(a!==b)events.push({i,a,b,kind:a===0?'opened':b===0?'filled':'counts'})
   }
   if(comparable){
    result.comparable++
    if(after.date>before.date)result.newReport=true
   }
   if(!events.length)continue
   result.count++
   const entry={d,key,events,fav:isSaved(key),date:after.date,previous:before?.date}
   if(entry.fav)categories.favorites.push(entry)
   for(const kind of new Set(events.map(e=>e.kind))){
    categories[kind].push({...entry,events:events.filter(e=>e.kind===kind)})
   }
  }
  return result
 }

 function banner(news){
  if(!news?.count)return ''
  const saved=news.categories.favorites.length
  const count=news.count===1?'במעון אחד':'ב־'+plural(news.count)
  const label=saved?(saved===1?'כולל מעון ששמרתם':saved+' מהם במועדפים'):(ages[news.age]||'כל הגילים')
  return `<button type="button" class="insBanner" data-a="insights" aria-haspopup="dialog">
   <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h8M7 16l3-4 2 2 3-4"/><circle cx="19" cy="5" r="3" fill="currentColor"/></svg>
   <span><strong>מה חדש מאז הביקור האחרון?</strong><small>שינויים ${count} · ${label}</small></span></button>`
 }
 function entryHTML(entry){
  const {d,key,events,fav,date,previous}=entry
  const label=events.map(({i,a,b})=>ages[i]+' '+(a===undefined?'<bdi>'+b+'</bdi> פנויים':'מ־<bdi>'+a+'</bdi> ל־<bdi>'+b+'</bdi>')).join(' · ')
  const dates=previous&&previous!==date?dateText(previous)+' לעומת '+dateText(date):dateText(date)+(previous?' · תיקון לדיווח':'')
  return `<button type="button" class="insEntry" data-a="open" data-v="${esc(key)}">
   <strong>${fav?'<span role="img" aria-label="במועדפים">♥</span> ':''}${esc(d.name)} · ${esc(d.city)}</strong>
   <span>${label}</span><small>${dates}</small></button>`
 }
 function panel(news){
  const intro=`<p class="insScope">${esc(news.scope)} · ${ages[news.age]||'כל הגילים'}</p>`
  const reason={
   local:'כעת מוצג קובץ מהמכשיר. ההשוואה תחזור לאחר חידוש הנתונים מהמקור הציבורי.',
   missing:'אין כרגע דיווח ציבורי שאפשר להשוות אליו.',
   first:'זו נקודת ההתחלה במכשיר הזה. אחרי עדכון הנתונים תוכלו לראות כאן אילו כיתות התפנו או התמלאו ואילו מעונות נוספו.',
   older:'הדיווח המוצג ישן מהדיווח בביקור הקודם. נמתין לעדכון כדי להציג השוואה.'
  }[news.mode]
  const report=news.to?'הדיווח האחרון במכשיר מ־'+dateText(news.to)+'.':''
  if(!news.count){
   const empty=reason||(!news.comparable?'אין דיווחים מקבילים לאזור ולקבוצת הגיל שבחרתם.':
    news.newReport?'לא זוהה שינוי במקומות הפנויים בכיתות שדווחו בשני המועדים.':'טרם התקבל דיווח חדש לכיתות שאפשר להשוות באזור הזה.')
   return `<section class="insNews">${intro}<p>${empty}</p><small>${report}</small></section>`
  }
  const lists=groups.map(([kind,title,symbol])=>{
   const entries=news.categories[kind]
   if(!entries.length)return ''
   return `<details class="insGroup ins-${kind}"><summary><span class="insGlyph" aria-hidden="true">${symbol}</span>
    <strong>${title}</strong><b>${entries.length}</b><span class="insSR"> מעונות</span></summary>
    <div>${entries.map(entryHTML).join('')}</div></details>`
  }).join('')
  return `<section class="insNews">${intro}<p>${news.count===1?'מעון אחד התעדכן':plural(news.count)+' התעדכנו'} מאז הביקור האחרון במכשיר הזה. לחצו על קבוצה כדי לראות את המעונות.</p>
   ${lists}<small>לכל מעון נספרו רק כיתות שדווחו בשני המועדים. מעון שנוסף למאגר מוצג בנפרד. מעון אחד יכול להופיע בכמה קבוצות ונספר פעם אחת בסך הכול. התאריכים הם מועדי הדיווח. מומלץ לבדוק זמינות מול המעון.</small></section>`
 }

 // A transition needs two observations. A direction or repeated state needs
 // three. Unsupported ages and changes in age coverage interrupt comparisons.
 function trend(points,age=-1,now=Date.now()){
  if(!points||points.length<2)return null
  const end=points.at(-1),days=points.slice(-3)
  if(!recent(end.date,calendar.format(now)))return null
  const values=[]
  for(let k=days.length-1;k>=0;k--){
   const p=days[k]
   if(k<days.length-1&&p.date>=days[k+1].date)break
   if(age===-1&&p.slots.some((n,i)=>(n===null)!==(end.slots[i]===null)))break
   const value=timeline.value(p,age)
   if(value===null)break
   values.unshift(value)
  }
  if(values.length<2)return null
  const first=values.length===3?values[0]:null,before=values.at(-2),after=values.at(-1)
  if(before>0&&after===0)return {kind:'filled',label:'דיווח חדש על תפוסה מלאה',values:values.slice(-2)}
  if(before===0&&after>0)return first===0?
   {kind:'opened',label:'שוב יש מקום אחרי שני דיווחים על תפוסה מלאה',values}:
   {kind:'opened',label:'התפנה מקום בדיווח האחרון',values:values.slice(-2)}
  if(first===null||after===0)return null
  if(first===before&&before===after&&(age!==-1||days.every(p=>p.slots.every((n,i)=>n===end.slots[i]))))
   return {kind:'stable',label:'זמינות יציבה',values}
  if(first>before&&before>after)return {kind:'falling',label:'פחות מקומות בכל דיווח',values}
  return null
 }
 function badge(points,age=-1,now=Date.now()){
  const t=trend(points,age,now)
  return t?`<span class="tv-badge ins-${t.kind}">${t.label}</span>`:''
 }
 function details(points,age=-1,now=Date.now()){
  const list=all.map(i=>{
   const t=trend(points,i,now)
   if(!t)return ''
   const title={opened:t.values.length===3?'שוב יש מקום':'התפנה מקום',filled:'התמלאה הכיתה',falling:'מגמת ירידה',stable:'זמינות יציבה'}[t.kind]
   return `<div class="insTrendRow"><span>${ages[i]}</span><b class="ins-${t.kind}">${title}</b>
    <bdi dir="ltr">${t.values.join(' → ')}</bdi></div>`
  })
  if(!list.some(Boolean))return ''
  if(age>=0&&list[age])list.unshift(...list.splice(age,1))
  return `<section class="insTrends"><h3>מגמת הזמינות לפי גיל</h3>${list.join('')}
   <small>מקומות פנויים מהדיווח הישן לחדש. הדיווח האחרון הוא מ־14 הימים האחרונים. מעבר לתפוסה מלאה או ממנה נבדק לפי שני דיווחים. יציבות או ירידה דורשות שלושה. מועד השינוי המדויק אינו ידוע.</small></section>`
 }
 function opened(archive,age=-1,now=Date.now()){
  const today=calendar.format(now)
  if(pinCache&&pinCache.day===today&&pinCache.archive===archive&&pinCache.age===age)return pinCache.ids
  const ids=new Set(),selected=indices(age)
  if(mode==='ready'||mode==='first')for(const row of rows){
   const {key,d,after,before}=row
   const changed=prev=>prev&&selected.some(i=>prev.slots[i]===0&&after.slots[i]>0)
   if(!recent(after.date,today))continue
   if(changed(before)){ids.add(key);continue}
   if(!archive)continue
   const previous=timeline.points(archive,d).at(-2)
   if(changed(previous))ids.add(key)
  }
  pinCache={day:today,archive,age,ids}
  return ids
 }

 const api={capture,reset,summary,banner,panel,trend,badge,details,opened}
 if(typeof module!=='undefined')module.exports=api
 else root.Insights=api
})(globalThis)
