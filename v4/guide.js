'use strict'
;(function(root){
 const labels={category:'סוג המסגרת',phone:'טלפון עסקי',website:'אתר או עמוד קשר',address:'כתובת',age:'גילי קבלה',hours:'שעות פעילות',friday:'ימי שישי',price:'מחיר לחודש',fee:'דמי רישום',children:'מספר ילדים',staff:'צוות ויחס מטפלות',training:'הכשרת הצוות',shelter:'מיגון',cameras:'מצלמות',yard:'חצר',nap:'מנוחה',play:'פעילויות ומשחק',food:'ארוחות',allergy:'התאמות למזון',registration:'הרשמה',status:'מצב הפעילות'}
 const kinds={garden:'גן',family:'משפחתון',daycare:'מעון יום',nursery:'פעוטון'}
 const status={active:'פעילות אושרה במקור',check:'יש לברר אם המסגרת פעילה',closed:'לפי המקור המסגרת נסגרה. יש לברר לפני הגעה.'}
 const scopes={registry:'מרשם משרד החינוך',branch:'פרטי הסניף',operator:'מידע כללי מהמפעיל',policy:'הנחיות כלליות',archive:'רשומה היסטורית',directory:'מדריך חיצוני'}
 const escape=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const safe=url=>/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(url)&&!/[\s<>"@\\]/.test(url)
 const link=(url,title)=>safe(url)?'<a target="_blank" rel="noreferrer noopener" href="'+escape(url)+'">'+escape(title)+' ↗</a>':''
 const key=d=>String(d.id||d.name)
 function correct(d){
  const g=data[key(d)],f=g?.edit?.fields
  if(!f)return d
  const r={...d}
  if(f.phone&&/^0(?:[23489]|7\d)-?\d{7}$/.test(f.phone))r.phone=f.phone
  if(f.website&&safe(f.website))r.website=f.website
  if(f.address&&f.address!==r.addr){
   r.addr=f.address;r.pos=null;r.level='unknown';r.caution='המיקום החדש טרם אומת במפה'
  }
  if(['closed','check'].includes(f.status)){r.pos=null;r.caution=status[f.status]}
  if(d.kind&&d.kind!=='family'&&(f.phone||f.address||f.website)){
   r.office={...d.office,checked:g.edit.checked,url:r.website||d.office?.url||g.edit.source}
   if(f.website)r.office.webLabel='אתר מעודכן'
   if(f.phone){r.office.phone=r.phone;r.office.label=f.phoneLabel||'טלפון עסקי מעודכן'}
   if(f.address){r.office.address=f.address;r.office.route=false}
  }
  return r
 }
 // Keep country-wide rules out of the per-record data. They are separate
 // from operator facts and cannot supply a site's actual opening times.
 const tuition='https://www.gov.il/he/pages/tuition-daycare-and-supervised-nurseries?chapterIndex=1'
 const familyRules=[
  ['https://www.gov.il/BlobFolder/guide/tuition-daycare-and-supervised-nurseries/he/daycare_daycare-tuition.pdf',
   {price:'בתשפ״ז התעריף המלא במשפחתון עם סמל הוא 2,982 ₪ לחודש לפני סבסוד. ההשתתפות בפועל תלויה בדרגה.'}],
  ['https://www.gov.il/BlobFolder/service/nursery-registration/he/daycare_procedures-guidelines-operation-day-care-centers_parents-reg-info.pdf',
   {age:'בתשפ״ז גיל הכניסה המזערי הוא שלושה חודשים. הרישום הרגיל לילידי 1.1.2024 ואילך, בכפוף לחריגים.',
    children:'לפי הנחיות משרד העבודה התפוסה המרבית היא חמישה ילדים. בררו את התפוסה הנוכחית עם הרכזת.',
    fee:'בתשפ״ז דמי רישום עד 133 ₪. לאחר קבלה סופית ניתן לגבות עד 570 ₪ על חשבון החודש הראשון.',
    registration:'ההרשמה דרך רכזת המשפחתונים. ציינו את היישוב ואת סמל המשפחתון בבירור מקום פנוי.'}],
  ['https://www.gov.il/he/pages/activity-times-and-vacations',
   {hours:'מתכונת משרד העבודה לשבוע של חמישה ימים היא 07:00–16:30. בשבוע של שישה ימים יש חמישה ימים מלאים בשעות 07:00–16:00 ויום קצר. בררו באילו ימים המשפחתון פועל.',
    friday:'בשבוע של שישה ימים, היום הקצר הוא 07:00–12:00. לרוב זהו יום שישי ובחלק מהיישובים יום שבת.'}]
 ]
 const regularRules=[[tuition,{price:'תעריף מלא לחודש בתשפ״ז במעון שבפיקוח מחירים בתקינה בסיסית, לפי סוג המפעיל ובטרם סבסוד. בקבוצת 0–15 חודשים 3,701–4,038 ₪, בקבוצת 15–24 חודשים 2,866–3,127 ₪ ומגיל 24 חודשים 2,511–2,740 ₪. יש לוודא את התקינה והתעריף של הסניף.'}]]
 function details(g){
  const blocks=[...(g.items||[])]
  if(g.registry)blocks.push({scope:'registry',source:'https://data.gov.il/he/datasets/ministry_of_education/mosdot_edu/2055063b-93e8-4d6a-b2c5-c253d18c0cf6',checked:'24.12.2026',fields:{category:g.registry[0]}})
  for(const [source,fields] of g.family2027?familyRules:g.regular?regularRules:[])blocks.push({scope:'policy',source,fields,checked:'24.12.2026'})
  if(g.edit)blocks.unshift(g.edit)
  const known=new Set(g.base),seen=new Set(),rows=[]
  const family=g.family||g.edit?.fields.category==='family'
  for(const b of blocks){
   if(!safe(b.source)||!Object.hasOwn(scopes,b.scope))continue
   const parts=[]
   for(const k of Object.keys(labels)){
    if(family&&['phone','address'].includes(k))continue
    const v=b.fields[k]
    if(!v||seen.has(k))continue
    let text=escape(v)
    if(k==='website')text=link(v,b.scope==='operator'?'אתר המפעיל':'לעמוד המידע')
    if(k==='category')text=escape(kinds[v])+(b.scope==='registry'?(g.registry[1]==='title'?' · לפי השם במרשם. יש לוודא מול המסגרת.':' · סיווג כללי של משרד החינוך. יש לברר את אופי המסגרת.'):'' )
    if(k==='status')text=escape(status[v])
    if(k==='phone')text=/^0(?:[23489]|7\d)-?\d{7}$/.test(v)?'<a dir="ltr" href="tel:'+v.replace(/\D/g,'')+'">'+escape(v)+'</a>':''
    if(!text)continue
    seen.add(k);known.add(k)
    parts.push('<div><dt>'+escape(k==='phone'&&b.fields.phoneLabel?b.fields.phoneLabel:k==='price'&&b.scope==='policy'?'מחיר לחודש · תעריף כללי':labels[k])+'</dt><dd>'+text+'</dd></div>')
   }
   if(parts.length)rows.push('<div class="mkGroup" data-scope="'+b.scope+'"><div class="mkSource">'+(b===g.edit?'עדכון שאושר · ':'')+link(b.source,scopes[b.scope])+'<span>נבדק ב־<bdi>'+escape(b.checked)+'</bdi></span></div><dl>'+parts.join('')+'</dl></div>')
  }
  const keys=Object.keys(labels).filter(k=>k!=='status'&&!(family&&['phone','address'].includes(k)))
  const missing=keys.filter(k=>!known.has(k))
  return {rows,missing,total:keys.length,count:keys.length-missing.length}
 }
 function stamp(g){
  if(!g)return ''
  const {count,total}=details(g)
  return '<span class="mkCount">מידע זמין ב־'+count+' מתוך '+total+' סעיפים</span>'+(g.edit?.fields.status&&g.edit.fields.status!=='active'?'<strong class="mkWarn">'+escape(status[g.edit.fields.status])+'</strong>':'')
 }
 function panel(g){
  if(!g)return ''
  const {rows,missing}=details(g)
  return '<section class="mkGuide" data-guide="'+escape(g.id)+'" data-stamp="'+escape(g.stamp.replace(/.{4}/g,'$&:'))+'"><h2>לפני שמחליטים</h2>'+stamp(g)+
   '<p>הספירה כוללת מידע כללי. תעריפים ושעות של רשת או משרד ממשלתי דורשים אישור מהסניף.</p>'+
   (g.duplicate?'<p class="mkWarn">קיימת רשומה נוספת בשם ובכתובת האלה. כדאי לוודא את הסמל בשיחה.</p>':'')+
   (g.multi?'<p class="mkWarn">כמה סמלי מוסד רשומים באותו שם ובאותה כתובת. בררו איזה סמל שייך למסגרת המבוקשת.</p>':'')+
   (g.stale?'<p class="mkWarn">דיווח הזמינות ישן. בררו אם המסגרת עדיין פעילה.</p>':'')+
   rows.join('')+(missing.length?'<details><summary>מה עוד כדאי לשאול? ('+missing.length+')</summary><ul>'+missing.map(k=>'<li>'+labels[k]+'</li>').join('')+'</ul></details>':'')+
   '<p>מועד הבדיקה מציין מתי קראנו את המקור. יש לאמת את הפרטים והזמינות מול המסגרת.</p><a href="/info#contact'+(g.legacy?'':'/'+encodeURIComponent(g.id))+'">הצעת תיקון או השלמת מידע</a></section>'
 }
 const endpoint='https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/curated'
 const updates=async()=>{try{
  const res=await fetch(endpoint,{referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5500)})
  if(res.ok){const body=await res.json();if(body.ok&&Array.isArray(body.updates))return body.updates}
 }catch{}return []}
 let data={}
 function merge(index,list){
  for(const e of list){
   const g=index[e.id]
   if(!g||g.stamp!==e.stamp||!e.fields||!safe(e.source)||!Object.hasOwn(scopes,e.scope))continue
   g.edit={...e,checked:e.checked.split('-').reverse().join('.')}
  }
  return index
 }
 async function hydrate(){
  const el=document.querySelector('[data-guide]')
  if(!el)return
  const id=el.dataset.guide,stamp=el.dataset.stamp.replaceAll(':','')
  const list=(await updates()).filter(e=>e.id===id&&e.stamp===stamp)
  if(!list.length)return
  const base=await (await fetch('/guides-data.json')).json()
  const g=merge(base,list)[id]
  if(g?.edit){
   const f=g.edit.fields
   el.outerHTML=panel(g)
   const section=document.querySelector('[data-guide]')
   section.classList.add('mkEdited')
   // A revised address must never drive an old pin or old directions.
   const hero=document.querySelector('#contactCenter')
   if(hero){
    const hide=selector=>hero.querySelectorAll(selector).forEach(node=>node.hidden=true)
    if(f.phone)hide('.dial,.lcDial')
    if(f.website)hide('.branchSite')
    if(f.address||['closed','check'].includes(f.status))hide('.directions,.lcLine a[href*="waze"],.lcLine a[href*="maps.google"],.lcLine a[href*="google.com/maps"]')
    if(f.address)hide('.centerName p,.lcAddr')
    if(f.category)hide('.introCenter .tag:first-child')
    hero.after(section)
   }
  }
 }
 const api={labels,scopes,correct,details,stamp,panel,safe,merge,updates,load(index){data=index},get(d){return data[key(d)]},fields(d,k){
  const g=data[key(d)]
  return g?.edit?.fields[k]||g?.items?.find(b=>b.fields[k])?.fields[k]
 }}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else{root.MaonGuide=api;if(/^\/(care|daycares)\//.test(location.pathname))hydrate().catch(()=>{})}
})(globalThis)
